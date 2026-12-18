import { useCallback, useMemo, useRef } from 'react';
import { REACTION_EMOJIS } from '@b-calendar/contracts';
import type {
  ActivityViewDto,
  AnswerActivityRequestDto,
  DoorActivitySettings,
  DoorCommentDto,
  DoorReactionsResponseDto,
  ReactionEmoji,
  ReactionSummary,
} from '@b-calendar/contracts';
import type { RecipientCopy } from '../shared/shared.model';
import { ActivityCard } from './activity-card';
import { DoorComments } from './door-comments';

/**
 * The preview's make-believe: what one member does behind a door, kept in the browser only.
 * Nothing here talks to the server, so trying a door out saves nothing.
 */

type Mine = {
  readonly choice: string | null;
  readonly text: string | null;
  readonly mediaUrl: string | null;
};

/** `HH:MM` today, as an ISO instant: when a meetup would be. */
function today(time: string): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

/** The activity as the member `me` would see it, with only their own answer in it. */
function sandboxView(
  settings: DoorActivitySettings,
  opensAt: string,
  me: string,
  others: readonly string[],
  mine: Mine | null,
  revealed: boolean,
): ActivityViewDto {
  const { activity } = settings;
  const names = [me, ...others];
  const options =
    activity.kind !== 'choice' ? [] : activity.optionsFromMembers ? names : activity.options;
  const paired = others[0] ?? 'Ola';
  const correct =
    activity.kind === 'choice' && activity.scoring === 'correct' && activity.correct !== null
      ? [activity.correct]
      : activity.kind === 'choice' && activity.scoring === 'majority' && mine?.choice != null
        ? [mine.choice]
        : activity.kind === 'guess'
          ? [activity.answer]
          : [];
  const right =
    mine === null || correct.length === 0
      ? null
      : correct.some(
          (answer) =>
            answer.trim().toLowerCase() === (mine.choice ?? mine.text ?? '').trim().toLowerCase(),
        );
  const revealAt = revealed
    ? new Date(Date.now() - 60_000).toISOString()
    : new Date(Date.parse(opensAt) + settings.revealAfterMinutes * 60_000).toISOString();
  return {
    kind: activity.kind,
    prompt: activity.prompt,
    opensAt,
    revealAt,
    image: settings.image,
    sound: settings.sound,
    meetup:
      activity.kind !== 'choice' || activity.meetup === null
        ? null
        : {
            ...activity.meetup,
            at: revealed && mine?.choice != null ? today(mine.choice) : null,
          },
    revealed,
    canAnswer: !revealed,
    role: null,
    answerGroup: null,
    options,
    mine,
    answered: mine === null ? 0 : 1,
    expected: names.length,
    pairedWith: activity.kind === 'pair' ? paired : null,
    // A pair door: show what arriving looks like, with a made-up message.
    received:
      activity.kind === 'pair'
        ? [
            {
              from: activity.anonymous && !revealed ? null : paired,
              to: me,
              text: 'God jul! Dette er et eksempel på en melding du kan få.',
              mediaUrl: null,
            },
          ]
        : [],
    results:
      !revealed || activity.kind === 'telephone'
        ? null
        : {
            correct,
            tally: options.map((option) => ({
              option,
              count: mine?.choice === option ? 1 : 0,
              names: mine?.choice === option ? [me] : [],
            })),
            answers:
              mine === null || activity.kind === 'pair'
                ? []
                : [{ id: 'sandbox', name: me, ...mine, right, late: false }],
            pairs:
              activity.kind === 'pair' && activity.public && mine !== null
                ? [{ from: me, to: paired, text: mine.text, mediaUrl: mine.mediaUrl }]
                : [],
            loneWolves: [],
            points: right === true ? [{ name: me, points: 1 }] : [],
          },
    telephone:
      activity.kind !== 'telephone'
        ? null
        : {
            step: 0,
            expects: 'photo',
            word: activity.words[0] ?? 'Snømann',
            previous: null,
            final: false,
            chains: null,
          },
  };
}

/** Reactions kept in the browser: which emoji the viewer put on what. */
function useSandboxReactions() {
  const picked = useRef<Set<string>>(new Set());
  const summaries = useCallback(
    (target: string, me: string): ReactionSummary[] =>
      REACTION_EMOJIS.filter((emoji) => picked.current.has(`${target}|${emoji}`)).map((emoji) => ({
        emoji,
        count: 1,
        names: [me],
        giver: false,
        mine: true,
      })),
    [],
  );
  const toggle = useCallback((target: string, emoji: ReactionEmoji) => {
    const key = `${target}|${emoji}`;
    if (!picked.current.delete(key)) {
      picked.current.add(key);
    }
  }, []);
  return { summaries, toggle };
}

/** A door's activity in the preview: answer it as a member; nothing is saved. */
export function SandboxActivity({
  settings,
  opensAt,
  me,
  others,
  revealed,
  copy,
}: {
  readonly settings: DoorActivitySettings;
  readonly opensAt: string;
  readonly me: string;
  readonly others: readonly string[];
  readonly revealed: boolean;
  readonly copy: RecipientCopy;
}) {
  const mine = useRef<Mine | null>(null);
  const { summaries, toggle } = useSandboxReactions();
  // The screens around this rebuild `others` on every tick of their clock. A new array would
  // reload the card and wipe what the member is typing, so it only counts when the names change.
  const othersKey = others.join('\n');
  const names = useMemo(() => (othersKey === '' ? [] : othersKey.split('\n')), [othersKey]);
  const view = useCallback(
    () => sandboxView(settings, opensAt, me, names, mine.current, revealed),
    [settings, opensAt, me, names, revealed],
  );
  const load = useCallback(() => Promise.resolve(view()), [view]);
  const answer = useCallback(
    (body: AnswerActivityRequestDto) => {
      mine.current = {
        choice: body.choice ?? null,
        text: body.text ?? null,
        mediaUrl: body.mediaUrl ?? null,
      };
      return Promise.resolve(view());
    },
    [view],
  );
  // A photo stays in this browser: shown from memory, never uploaded.
  const uploadPhoto = useCallback((photo: File) => Promise.resolve(URL.createObjectURL(photo)), []);
  const reactions = useMemo(() => {
    const response = (): DoorReactionsResponseDto => ({
      door: [],
      comments: {},
      answers: { sandbox: summaries('answer', me) },
    });
    return {
      load: () => Promise.resolve(response()),
      toggle: (_answerId: string, emoji: ReactionEmoji) => {
        toggle('answer', emoji);
        return Promise.resolve(response());
      },
    };
  }, [summaries, toggle, me]);
  return (
    <ActivityCard
      load={load}
      answer={revealed ? null : answer}
      uploadPhoto={uploadPhoto}
      searchGifs={null}
      reactions={reactions}
      copy={copy.activity}
      reactionCopy={copy}
    />
  );
}

/** A door's comments in the preview: write, edit, react; gone when the preview closes. */
export function SandboxDoorComments({
  me,
  copy,
}: {
  readonly me: string;
  readonly copy: RecipientCopy;
}) {
  const comments = useRef<DoorCommentDto[]>([]);
  const { summaries, toggle } = useSandboxReactions();
  const load = useCallback(() => Promise.resolve([...comments.current]), []);
  const add = useCallback(
    (body: { readonly text: string; readonly gifUrl?: string }) => {
      const comment: DoorCommentDto = {
        id: `sandbox-${String(comments.current.length)}`,
        author: me,
        role: 'recipient',
        memberId: 'sandbox',
        text: body.text,
        createdAt: new Date().toISOString(),
        editedAt: null,
        gifUrl: body.gifUrl ?? null,
      };
      comments.current = [...comments.current, comment];
      return Promise.resolve(comment);
    },
    [me],
  );
  const onEdit = useCallback((comment: DoorCommentDto, text: string) => {
    const edited = { ...comment, text, editedAt: new Date().toISOString() };
    comments.current = comments.current.map((other) => (other.id === comment.id ? edited : other));
    return Promise.resolve(edited);
  }, []);
  const onRemove = useCallback((comment: DoorCommentDto) => {
    comments.current = comments.current.filter((other) => other.id !== comment.id);
    return Promise.resolve();
  }, []);
  const reactions = useMemo(() => {
    const response = (): DoorReactionsResponseDto => ({
      door: summaries('door', me),
      comments: Object.fromEntries(
        comments.current.map((comment) => [comment.id, summaries(comment.id, me)]),
      ),
      answers: {},
    });
    return {
      load: () => Promise.resolve(response()),
      toggle: (commentId: string | null, emoji: ReactionEmoji) => {
        toggle(commentId ?? 'door', emoji);
        return Promise.resolve(response());
      },
    };
  }, [summaries, toggle, me]);
  return (
    <DoorComments
      copy={copy}
      load={load}
      add={add}
      reactions={reactions}
      nameKey={null}
      isMine={() => true}
      onEdit={onEdit}
      onRemove={onRemove}
      canRemove={() => true}
      searchGifs={null}
    />
  );
}
