import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AddDoorCommentRequestDto,
  CalendarAccess,
  CalendarViewerKind,
  DoorCommentDto,
  DoorReactionsResponseDto,
  Gif,
  ReactionEmoji,
} from '@b-calendar/contracts';
import { useServices } from '../app/services';
import { CommentBubble } from './comment-bubble';
import { GifPicker, useGifsEnabled } from './gif-picker';
import type { GifPickerCopy } from './gif-picker';
import type { BubbleCopy } from './comment-bubble';
import { DoorActionBar } from './door-action-bar';
import type { ReactionCopy } from './reaction-bar';

/** The words of the comment section, in her language on her calendar, Norwegian in the admin. */
export interface CommentsCopy extends ReactionCopy, BubbleCopy, GifPickerCopy {
  /** For the times on comments, e.g. `nb-NO`. */
  readonly intlLocale: string;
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

const NO_REACTIONS: DoorReactionsResponseDto = { door: [], comments: {}, answers: {} };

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
  /** Whether whoever is looking wrote it: on the right, and theirs to edit. */
  readonly isMine: (comment: DoorCommentDto) => boolean;
  /** Changes a comment's text; offered on one's own. */
  readonly onEdit: ((comment: DoorCommentDto, text: string) => Promise<DoorCommentDto>) | null;
  /** Removes a comment; offered where `canRemove`. */
  readonly onRemove: ((comment: DoorCommentDto) => Promise<void>) | null;
  readonly canRemove: (comment: DoorCommentDto) => boolean;
  /** Searches GIFs to post; null when there are none to search. */
  readonly searchGifs: ((query: string) => Promise<readonly Gif[]>) | null;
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
  isMine,
  onEdit,
  onRemove,
  canRemove,
  searchGifs,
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
  const [pickingGif, setPickingGif] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const format = new Intl.DateTimeFormat(copy.intlLocale, {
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
  const send = async (gifUrl?: string) => {
    if (add === null) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      // This phone's own push address, so it is not told about its own comment.
      const endpoint = await push.endpoint();
      const added = await add({
        text: gifUrl === undefined ? text : '',
        ...(gifUrl === undefined ? {} : { gifUrl }),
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
      <DoorActionBar
        reactions={reacted.door}
        commentCount={comments?.length ?? 0}
        onReact={react?.(null) ?? null}
        onComment={
          add === null
            ? null
            : () => {
                field.current?.focus();
                field.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
        }
        copy={copy}
      />
      {comments !== null && comments.length === 0 && (
        <p className="comments__empty">{copy.noComments}</p>
      )}
      <ul className="comments__list">
        {comments?.map((comment) => {
          const mine = isMine(comment);
          return (
            <CommentBubble
              key={comment.id}
              comment={comment}
              mine={mine}
              reactions={reacted.comments[comment.id] ?? []}
              copy={copy}
              time={format.format(Date.parse(comment.createdAt))}
              onReact={react?.(comment.id) ?? null}
              onEdit={
                onEdit !== null && mine
                  ? async (text) => {
                      const edited = await onEdit(comment, text);
                      setComments((current) =>
                        (current ?? []).map((item) => (item.id === edited.id ? edited : item)),
                      );
                    }
                  : null
              }
              onRemove={
                onRemove !== null && canRemove(comment)
                  ? async () => {
                      await onRemove(comment);
                      setComments((current) =>
                        (current ?? []).filter((item) => item.id !== comment.id),
                      );
                    }
                  : null
              }
            />
          );
        })}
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
              ref={field}
              className="comments__input"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
              placeholder={copy.writeComment}
              maxLength={1000}
              rows={2}
            />
            {searchGifs !== null && (
              <button
                type="button"
                className="button button--ghost comments__gif"
                disabled={sending}
                onClick={() => {
                  setPickingGif(true);
                }}
              >
                GIF
              </button>
            )}
            <button className="button comments__send" type="submit" disabled={sending || !ready}>
              {copy.send}
            </button>
          </div>
          {error !== null && <p className="error">{error}</p>}
        </form>
      )}
      {pickingGif && searchGifs !== null && (
        <GifPicker
          search={searchGifs}
          copy={copy}
          onClose={() => {
            setPickingGif(false);
          }}
          onPick={(gif) => {
            setPickingGif(false);
            void send(gif.url);
          }}
        />
      )}
    </section>
  );
}

/** The comment section on a member's calendar or the follower link: by door number, with the key. */
export function RecipientDoorComments({
  access,
  number,
  viewer,
  memberId,
  copy,
}: {
  readonly access: CalendarAccess;
  readonly number: number;
  readonly viewer: CalendarViewerKind;
  /** The member looking; null on the follower link. */
  readonly memberId: string | null;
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
  const isMine = useCallback(
    (comment: DoorCommentDto) => memberId !== null && comment.memberId === memberId,
    [memberId],
  );
  const gifsEnabled = useGifsEnabled();
  const searchGifs = useCallback(
    (query: string) => calendars.gifs(access, query),
    [calendars, access],
  );
  const onEdit = useCallback(
    (comment: DoorCommentDto, text: string) =>
      calendars.editComment(access, number, comment.id, text),
    [calendars, access, number],
  );
  const onRemove = useCallback(
    (comment: DoorCommentDto) => calendars.removeComment(access, number, comment.id),
    [calendars, access, number],
  );
  return (
    <DoorComments
      copy={copy}
      load={load}
      add={member ? add : null}
      reactions={reactions}
      nameKey={null}
      isMine={isMine}
      onEdit={member ? onEdit : null}
      onRemove={member ? onRemove : null}
      canRemove={isMine}
      searchGifs={member && gifsEnabled ? searchGifs : null}
      watchOnly={copy.watchOnly}
    />
  );
}

const GIVER_COPY: CommentsCopy = {
  intlLocale: 'nb-NO',
  comments: 'Kommentarer',
  noComments: 'Ingen kommentarer ennå.',
  writeComment: 'Skriv en kommentar som giver …',
  yourName: 'Navnet ditt',
  send: 'Send',
  commentFailed: 'Kommentaren ble ikke sendt. Er luken publisert?',
  react: 'Reager',
  giver: 'Deg',
  edit: 'Rediger',
  remove: 'Slett',
  copy: 'Kopier',
  save: 'Lagre',
  cancel: 'Avbryt',
  edited: 'redigert',
  removeConfirm: 'Slette kommentaren?',
  searchGifs: 'Søk etter GIF …',
  noGifs: 'Ingen GIF-er funnet.',
  close: 'Lukk',
};

const isGivers = (comment: DoorCommentDto) => comment.role === 'giver';
const anyone = () => true;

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
  const editGiver = useCallback(
    (comment: DoorCommentDto, text: string) => admin.editComment(comment.id, text),
    [admin],
  );
  const gifsEnabled = useGifsEnabled();
  const searchGifs = useCallback((query: string) => admin.gifs(query), [admin]);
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
      isMine={isGivers}
      onEdit={editGiver}
      onRemove={remove}
      canRemove={anyone}
      searchGifs={gifsEnabled ? searchGifs : null}
      {...(opened
        ? {}
        : {
            hint: 'Luken har ikke åpnet: kommentaren venter der, uten varsel. Luken må være publisert.',
          })}
    />
  );
}
