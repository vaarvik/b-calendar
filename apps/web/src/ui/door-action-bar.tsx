import { useRef, useState } from 'react';
import { REACTION_EMOJIS } from '@b-calendar/contracts';
import type { ReactionEmoji, ReactionSummary } from '@b-calendar/contracts';

export interface DoorActionCopy {
  readonly react: string;
  readonly comments: string;
  readonly giver: string;
}

interface DoorActionBarProps {
  readonly reactions: readonly ReactionSummary[];
  readonly commentCount: number;
  /** null on the follower link, which only watches. */
  readonly onReact: ((emoji: ReactionEmoji) => void) | null;
  readonly onComment: (() => void) | null;
  readonly copy: DoorActionCopy;
}

/** Holding the reaction button this long opens all the emojis. */
const HOLD_MS = 450;
const DEFAULT: ReactionEmoji = '🎅';

/**
 * The bar under a door, like under a post: react (a tap gives 🎅 or takes one's reaction back, a
 * hold opens the emojis), how many comments (a tap goes to the field), and the emojis used.
 */
export function DoorActionBar({
  reactions,
  commentCount,
  onReact,
  onComment,
  copy,
}: DoorActionBarProps) {
  const [picking, setPicking] = useState(false);
  const [who, setWho] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const total = reactions.reduce((sum, summary) => sum + summary.count, 0);
  const mine = reactions.find((summary) => summary.mine)?.emoji ?? null;
  const used = [...reactions].sort((a, b) => b.count - a.count).slice(0, 3);
  const names = reactions.flatMap((summary) =>
    [...summary.names, ...(summary.giver ? [copy.giver] : [])].map(
      (name) => `${summary.emoji} ${name}`,
    ),
  );

  return (
    <div className="door-actions">
      <div className="door-actions__row">
        <button
          type="button"
          className={`door-actions__button${mine === null ? '' : ' door-actions__button--on'}`}
          aria-label={copy.react}
          disabled={onReact === null}
          onPointerDown={() => {
            held.current = false;
            timer.current = window.setTimeout(() => {
              held.current = true;
              setPicking(true);
            }, HOLD_MS);
          }}
          onPointerUp={() => {
            window.clearTimeout(timer.current);
          }}
          onPointerLeave={() => {
            window.clearTimeout(timer.current);
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            setPicking(true);
          }}
          onClick={() => {
            if (held.current) {
              held.current = false;
              return;
            }
            onReact?.(mine ?? DEFAULT);
          }}
        >
          {mine === null ? <HeartIcon /> : <span className="door-actions__mine">{mine}</span>}
          <span className="door-actions__count">{total}</span>
        </button>
        <button
          type="button"
          className="door-actions__button"
          aria-label={copy.comments}
          disabled={onComment === null}
          onClick={() => {
            onComment?.();
          }}
        >
          <BubbleIcon />
          <span className="door-actions__count">{commentCount}</span>
        </button>
        {used.length > 0 && (
          <button
            type="button"
            className="door-actions__used"
            aria-label={names.join(', ')}
            onClick={() => {
              setWho((current) => !current);
            }}
          >
            {used.map((summary) => (
              <span key={summary.emoji} className="door-actions__emoji">
                {summary.emoji}
              </span>
            ))}
          </button>
        )}
      </div>
      {picking && onReact !== null && (
        <>
          <button
            type="button"
            className="door-actions__backdrop"
            aria-label={copy.react}
            onClick={() => {
              setPicking(false);
            }}
          />
          <div className="reactions__picker" role="group" aria-label={copy.react}>
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className={`reactions__pick${mine === emoji ? ' reactions__pick--mine' : ''}`}
                onClick={() => {
                  setPicking(false);
                  onReact(emoji);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        </>
      )}
      {who && <p className="reactions__who">{names.join(' · ')}</p>}
    </div>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BubbleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        d="M12 3.5c-4.9 0-8.8 3.5-8.8 7.8 0 2.2 1 4.2 2.7 5.6L5 20.5l4-1.6c.9.3 2 .5 3 .5 4.9 0 8.8-3.5 8.8-7.8S16.9 3.5 12 3.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
