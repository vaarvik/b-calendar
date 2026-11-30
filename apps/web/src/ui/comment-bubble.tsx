import { useRef, useState } from 'react';
import { REACTION_EMOJIS } from '@b-calendar/contracts';
import type { DoorCommentDto, ReactionEmoji, ReactionSummary } from '@b-calendar/contracts';

/** The words on a comment and its menu. */
export interface BubbleCopy {
  readonly giver: string;
  readonly edit: string;
  readonly remove: string;
  readonly copy: string;
  readonly save: string;
  readonly cancel: string;
  readonly edited: string;
  readonly removeConfirm: string;
}

interface CommentBubbleProps {
  readonly comment: DoorCommentDto;
  /** Written by whoever is looking: on the right, and theirs to change. */
  readonly mine: boolean;
  readonly reactions: readonly ReactionSummary[];
  readonly copy: BubbleCopy;
  readonly time: string;
  /** null when this viewer cannot react (the follower link). */
  readonly onReact: ((emoji: ReactionEmoji) => void) | null;
  readonly onEdit: ((text: string) => Promise<void>) | null;
  readonly onRemove: (() => Promise<void>) | null;
}

/** Holding a bubble this long opens its menu. */
const HOLD_MS = 450;

/**
 * One comment, the way Messenger shows it: one's own on the right, others' on the left with the
 * name above; reactions as a small badge on the bubble's corner; hold (or right-click) for the
 * emojis and, on one's own, edit and delete.
 */
export function CommentBubble({
  comment,
  mine,
  reactions,
  copy,
  time,
  onReact,
  onEdit,
  onRemove,
}: CommentBubbleProps) {
  const [menu, setMenu] = useState(false);
  const [who, setWho] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const total = reactions.reduce((sum, summary) => sum + summary.count, 0);
  const names = reactions.flatMap((summary) =>
    [...summary.names, ...(summary.giver ? [copy.giver] : [])].map(
      (name) => `${summary.emoji} ${name}`,
    ),
  );
  const giver = comment.role === 'giver';

  const holdStart = () => {
    if (editing) {
      return;
    }
    timer.current = window.setTimeout(() => {
      setMenu(true);
      if ('vibrate' in navigator) {
        navigator.vibrate(10);
      }
    }, HOLD_MS);
  };
  const holdEnd = () => {
    window.clearTimeout(timer.current);
  };

  return (
    <li
      className={`bubble${comment.gifUrl !== null ? ' bubble--gif' : ''}${menu ? ' bubble--menu' : ''}${mine ? ' bubble--mine' : ''}${giver ? ' bubble--giver' : ''}${total > 0 ? ' bubble--reacted' : ''}`}
    >
      {!mine && (
        <span className="bubble__author">
          {comment.author}
          {giver ? ' 🎁' : ''}
        </span>
      )}
      <div className="bubble__wrap">
        {menu && (
          <>
            <button
              type="button"
              className="bubble__backdrop"
              aria-label={copy.cancel}
              onClick={() => {
                setMenu(false);
              }}
            />
            {onReact !== null && (
              <div className="bubble__emojis" role="menu">
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    role="menuitem"
                    className={`bubble__emoji${reactions.some((summary) => summary.emoji === emoji && summary.mine) ? ' bubble__emoji--mine' : ''}`}
                    onClick={() => {
                      setMenu(false);
                      onReact(emoji);
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
            <div className="bubble__actions" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenu(false);
                  void navigator.clipboard.writeText(comment.text);
                }}
              >
                📋 {copy.copy}
              </button>
              {onEdit !== null && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    setDraft(comment.text);
                    setEditing(true);
                  }}
                >
                  ✏️ {copy.edit}
                </button>
              )}
              {onRemove !== null && (
                <button
                  type="button"
                  role="menuitem"
                  className="bubble__danger"
                  onClick={() => {
                    setMenu(false);
                    if (confirm(copy.removeConfirm)) {
                      void onRemove();
                    }
                  }}
                >
                  🗑️ {copy.remove}
                </button>
              )}
            </div>
          </>
        )}
        {editing && onEdit !== null ? (
          <form
            className="bubble__edit"
            onSubmit={(event) => {
              event.preventDefault();
              if (draft.trim() === '') {
                return;
              }
              setBusy(true);
              onEdit(draft.trim())
                .then(() => {
                  setEditing(false);
                })
                .catch(() => undefined)
                .finally(() => {
                  setBusy(false);
                });
            }}
          >
            <textarea
              className="comments__input"
              value={draft}
              maxLength={1000}
              rows={2}
              autoFocus
              onFocus={(event) => {
                const end = event.target.value.length;
                event.target.setSelectionRange(end, end);
              }}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
            />
            <div className="bubble__edit-actions">
              <button
                type="button"
                className="button button--ghost button--small"
                onClick={() => {
                  setEditing(false);
                }}
              >
                {copy.cancel}
              </button>
              <button className="button button--small" type="submit" disabled={busy}>
                {copy.save}
              </button>
            </div>
          </form>
        ) : (
          <div
            className="bubble__body"
            onPointerDown={holdStart}
            onPointerUp={holdEnd}
            onPointerLeave={holdEnd}
            onPointerCancel={holdEnd}
            onContextMenu={(event) => {
              // Copying is always there, so every bubble has a menu.
              event.preventDefault();
              setMenu(true);
            }}
          >
            {comment.gifUrl !== null && (
              <img className="bubble__gif" src={comment.gifUrl} alt="GIF" loading="lazy" />
            )}
            {comment.text !== '' && <span className="bubble__text">{comment.text}</span>}
          </div>
        )}
        {total > 0 && !editing && (
          <button
            type="button"
            className="bubble__badge"
            aria-label={names.join(', ')}
            onClick={() => {
              setWho((current) => !current);
            }}
          >
            {reactions.slice(0, 3).map((summary) => summary.emoji)}
            {total > 1 && <span className="bubble__badge-count">{total}</span>}
          </button>
        )}
      </div>
      <span className="bubble__meta">
        {time}
        {comment.editedAt !== null ? ` · ${copy.edited}` : ''}
      </span>
      {who && <span className="bubble__who">{names.join(' · ')}</span>}
    </li>
  );
}
