import { useRef, useState } from 'react';
import { REACTION_EMOJIS } from '@b-calendar/contracts';
import type { ReactionEmoji, ReactionSummary } from '@b-calendar/contracts';

export interface ReactionCopy {
  readonly react: string;
  readonly giver: string;
}

interface ReactionBarProps {
  readonly summaries: readonly ReactionSummary[];
  /** null on the follower link, which only watches. */
  readonly onToggle: ((emoji: ReactionEmoji) => void) | null;
  readonly copy: ReactionCopy;
  /** Smaller, under a comment. */
  readonly small?: boolean;
}

/** Holding an emoji this long shows who reacted with it. */
const HOLD_MS = 450;

/**
 * The emojis on a door or a comment: tap one to add or take back yours, ➕ for the others, hold
 * one to see who reacted.
 */
export function ReactionBar({ summaries, onToggle, copy, small = false }: ReactionBarProps) {
  const [picking, setPicking] = useState(false);
  const [who, setWho] = useState<ReactionEmoji | null>(null);
  const [popped, setPopped] = useState<ReactionEmoji | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);

  if (summaries.length === 0 && onToggle === null) {
    return null;
  }

  const toggle = (emoji: ReactionEmoji) => {
    if (onToggle === null) {
      return;
    }
    setPopped(emoji);
    onToggle(emoji);
  };
  const names = (summary: ReactionSummary) => [
    ...summary.names,
    ...(summary.giver ? [copy.giver] : []),
  ];
  const shown = summaries.find((summary) => summary.emoji === who);

  return (
    <div className={`reactions${small ? ' reactions--small' : ''}`}>
      <div className="reactions__row">
        {summaries.map((summary) => (
          <button
            key={summary.emoji}
            type="button"
            className={`reactions__chip${summary.mine ? ' reactions__chip--mine' : ''}${popped === summary.emoji ? ' reactions__chip--pop' : ''}`}
            title={names(summary).join(', ')}
            aria-pressed={summary.mine}
            onAnimationEnd={() => {
              setPopped(null);
            }}
            onPointerDown={() => {
              held.current = false;
              timer.current = window.setTimeout(() => {
                held.current = true;
                setWho((current) => (current === summary.emoji ? null : summary.emoji));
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
            }}
            onClick={() => {
              if (held.current) {
                held.current = false;
                return;
              }
              if (onToggle === null) {
                setWho((current) => (current === summary.emoji ? null : summary.emoji));
              } else {
                toggle(summary.emoji);
              }
            }}
          >
            <span className="reactions__emoji">{summary.emoji}</span>
            <span className="reactions__count">{summary.count}</span>
          </button>
        ))}
        {onToggle !== null && (
          <button
            type="button"
            className="reactions__chip reactions__add"
            aria-label={copy.react}
            aria-expanded={picking}
            onClick={() => {
              setPicking((current) => !current);
            }}
          >
            {picking ? '×' : '🎅+'}
          </button>
        )}
      </div>
      {picking && (
        <div className="reactions__picker" role="group" aria-label={copy.react}>
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="reactions__pick"
              onClick={() => {
                setPicking(false);
                toggle(emoji);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      {shown !== undefined && (
        <p className="reactions__who">
          {shown.emoji} {names(shown).join(', ')}
        </p>
      )}
    </div>
  );
}
