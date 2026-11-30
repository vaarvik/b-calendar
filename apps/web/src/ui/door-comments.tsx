import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AddDoorCommentRequestDto,
  CalendarAccess,
  CalendarViewerKind,
  DoorCommentDto,
  DoorReactionsResponseDto,
  ReactionEmoji,
} from '@b-calendar/contracts';
import { useServices } from '../app/services';
import { ReactionBar } from './reaction-bar';
import type { ReactionCopy } from './reaction-bar';

/** The words of the comment section, in her language on her calendar, Norwegian in the admin. */
export interface CommentsCopy extends ReactionCopy {
  readonly comments: string;
  readonly noComments: string;
  readonly writeComment: string;
  readonly yourName: string;
  readonly send: string;
  readonly commentFailed: string;
}

/** Where a door's reactions come from, and how to toggle one; no toggle on the follower link. */
export interface ReactionSource {
  readonly load: () => Promise<DoorReactionsResponseDto>;
  readonly toggle:
    ((commentId: string | null, emoji: ReactionEmoji) => Promise<DoorReactionsResponseDto>) | null;
}

const NO_REACTIONS: DoorReactionsResponseDto = { door: [], comments: {} };

interface DoorCommentsProps {
  readonly copy: CommentsCopy;
  readonly load: () => Promise<readonly DoorCommentDto[]>;
  /** null on the follower link, which only watches. */
  readonly add: ((comment: AddDoorCommentRequestDto) => Promise<DoorCommentDto>) | null;
  readonly reactions: ReactionSource;
  /**
   * Where the writer's name is remembered on this device; null when the writer needs no name (a
   * member's link writes with the member's name).
   */
  readonly nameKey: string | null;
  /** The admin can remove comments. */
  readonly onRemove?: (comment: DoorCommentDto) => Promise<void>;
  /** Shown above the field, e.g. for the giver on a door that has not opened. */
  readonly hint?: string;
  /** Shown instead of the field when there is none. */
  readonly watchOnly?: string;
}

/**
 * A door's comments and a field to add one. The same section on her calendar, a follower's and in
 * the admin; what differs comes in through the props.
 */
export function DoorComments({
  copy,
  load,
  add,
  reactions,
  nameKey,
  onRemove,
  hint,
  watchOnly,
}: DoorCommentsProps) {
  const { names, push } = useServices();
  const [comments, setComments] = useState<readonly DoorCommentDto[] | null>(null);
  const [text, setText] = useState('');
  const [name, setName] = useState(() => (nameKey === null ? '' : (names.find(nameKey) ?? '')));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reacted, setReacted] = useState<DoorReactionsResponseDto>(NO_REACTIONS);
  const format = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  useEffect(() => {
    load().then(setComments, () => {
      setComments([]);
    });
  }, [load]);

  const { load: loadReactions, toggle: toggleReaction } = reactions;
  useEffect(() => {
    loadReactions().then(setReacted, () => undefined);
  }, [loadReactions]);
  const react =
    toggleReaction === null
      ? null
      : (commentId: string | null) => (emoji: ReactionEmoji) => {
          toggleReaction(commentId, emoji).then(setReacted, () => undefined);
        };

  const needsName = nameKey !== null;
  const ready = text.trim() !== '' && (!needsName || name.trim() !== '');
  const send = async () => {
    if (add === null) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      // This phone's own push address, so it is not told about its own comment.
      const endpoint = await push.endpoint();
      const added = await add({
        text,
        ...(needsName ? { author: name.trim() } : {}),
        ...(endpoint === null ? {} : { endpoint }),
      });
      setComments((current) => [...(current ?? []), added]);
      setText('');
      if (nameKey !== null) {
        names.save(nameKey, name.trim());
      }
    } catch {
      setError(copy.commentFailed);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="comments" aria-label={copy.comments}>
      <ReactionBar summaries={reacted.door} onToggle={react?.(null) ?? null} copy={copy} />
      <h3 className="comments__title">💬 {copy.comments}</h3>
      {comments !== null && comments.length === 0 && (
        <p className="comments__empty">{copy.noComments}</p>
      )}
      <ul className="comments__list">
        {comments?.map((comment) => (
          <li
            key={comment.id}
            className={`comments__item comments__item--${comment.memberId === null ? comment.role : 'member'}`}
          >
            <span className="comments__meta">
              {comment.author}
              {comment.role === 'giver' ? ' 🎁' : ''} ·{' '}
              {format.format(Date.parse(comment.createdAt))}
            </span>
            <span className="comments__text">{comment.text}</span>
            <ReactionBar
              summaries={reacted.comments[comment.id] ?? []}
              onToggle={react?.(comment.id) ?? null}
              copy={copy}
              small
            />
            {onRemove !== undefined && (
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  if (confirm('Slette kommentaren?')) {
                    onRemove(comment).then(
                      () => {
                        setComments((current) =>
                          (current ?? []).filter((item) => item.id !== comment.id),
                        );
                      },
                      () => undefined,
                    );
                  }
                }}
              >
                Slett
              </button>
            )}
          </li>
        ))}
      </ul>
      {hint !== undefined && <p className="comments__empty">{hint}</p>}
      {add === null && watchOnly !== undefined && <p className="comments__empty">{watchOnly}</p>}
      {add !== null && (
        <form
          className="comments__form"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) {
              void send();
            }
          }}
        >
          {needsName && (
            <input
              className="comments__name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
              placeholder={copy.yourName}
              maxLength={40}
              autoComplete="given-name"
            />
          )}
          <div className="comments__row">
            <textarea
              className="comments__input"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
              placeholder={copy.writeComment}
              maxLength={1000}
              rows={2}
            />
            <button className="button comments__send" type="submit" disabled={sending || !ready}>
              {copy.send}
            </button>
          </div>
          {error !== null && <p className="error">{error}</p>}
        </form>
      )}
    </section>
  );
}

/** The comment section on a member's calendar or the follower link: by door number, with the key. */
export function RecipientDoorComments({
  access,
  number,
  viewer,
  copy,
}: {
  readonly access: CalendarAccess;
  readonly number: number;
  readonly viewer: CalendarViewerKind;
  readonly copy: CommentsCopy & { readonly watchOnly: string };
}) {
  const { calendars } = useServices();
  const member = viewer === 'member';
  const load = useCallback(() => calendars.comments(access, number), [calendars, access, number]);
  const add = useCallback(
    (comment: AddDoorCommentRequestDto) => calendars.comment(access, number, comment),
    [calendars, access, number],
  );
  const loadReactions = useCallback(
    () => calendars.reactions(access, number),
    [calendars, access, number],
  );
  const toggle = useCallback(
    (commentId: string | null, emoji: ReactionEmoji) =>
      calendars.react(access, number, { commentId, emoji }),
    [calendars, access, number],
  );
  const reactions = useMemo(
    () => ({ load: loadReactions, toggle: member ? toggle : null }),
    [loadReactions, toggle, member],
  );
  return (
    <DoorComments
      copy={copy}
      load={load}
      add={member ? add : null}
      reactions={reactions}
      nameKey={null}
      watchOnly={copy.watchOnly}
    />
  );
}

const GIVER_COPY: CommentsCopy = {
  comments: 'Kommentarer',
  noComments: 'Ingen kommentarer ennå.',
  writeComment: 'Skriv en kommentar som giver …',
  yourName: 'Navnet ditt (vises med 🎁)',
  send: 'Send',
  commentFailed: 'Kommentaren ble ikke sendt. Er luken publisert?',
  react: 'Reager',
  giver: 'Deg 🎁',
};

/**
 * The comment section in the admin: the giver writes behind any published door, also one that
 * has not opened (it waits there for the members), reads and removes.
 */
export function GiverDoorComments({
  doorId,
  opened,
}: {
  readonly doorId: string;
  /** Whether the door has opened; before that, comments wait quietly. */
  readonly opened: boolean;
}) {
  const { admin } = useServices();
  const load = useCallback(() => admin.doorComments(doorId), [admin, doorId]);
  const add = useCallback(
    (comment: AddDoorCommentRequestDto) => admin.addComment(doorId, comment),
    [admin, doorId],
  );
  const remove = useCallback((comment: DoorCommentDto) => admin.removeComment(comment.id), [admin]);
  const loadReactions = useCallback(() => admin.doorReactions(doorId), [admin, doorId]);
  const toggle = useCallback(
    (commentId: string | null, emoji: ReactionEmoji) => admin.react(doorId, { commentId, emoji }),
    [admin, doorId],
  );
  // Reacting waits for the door to open: before, it would give the door away.
  const reactions = useMemo(
    () => ({ load: loadReactions, toggle: opened ? toggle : null }),
    [loadReactions, toggle, opened],
  );
  return (
    <DoorComments
      copy={GIVER_COPY}
      load={load}
      add={add}
      reactions={reactions}
      nameKey="giver"
      onRemove={remove}
      {...(opened
        ? {}
        : {
            hint: 'Luken har ikke åpnet: kommentaren venter der, uten varsel. Luken må være publisert.',
          })}
    />
  );
}
