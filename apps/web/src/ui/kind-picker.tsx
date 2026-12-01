import { useEffect } from 'react';
import type { DoorActivitySettings, DoorId } from '@b-calendar/contracts';
import { DOOR_EXAMPLES, DOOR_KIND_INFO, DOOR_KINDS } from '../admin/admin.model';
import type { DoorExample, DoorKind } from '../admin/admin.model';

/** `HH:MM` to minutes after midnight. */
export function minutesOf(time: string): number {
  const [hours = 0, mins = 0] = time.split(':').map(Number);
  return hours * 60 + mins;
}

/** What kind a door is, from its activity and maker. */
export function kindOf(activity: DoorActivitySettings | null, maker: string | null): DoorKind {
  if (activity === null) {
    return maker === null ? 'message' : 'friend';
  }
  const inner = activity.activity;
  if (inner.kind === 'guess' && activity.sound !== null) {
    return 'sound';
  }
  if (inner.kind === 'choice' && inner.meetup !== null) {
    return 'meetup';
  }
  if (inner.kind === 'pair') {
    return inner.anonymous && inner.public ? 'santa' : 'pair';
  }
  if (inner.kind !== 'choice') {
    return inner.kind;
  }
  if (inner.answerGroup !== null) {
    return 'team';
  }
  return inner.scoring === 'majority' ? 'herd' : inner.scoring === 'correct' ? 'quiz' : 'poll';
}

/** One of the items at random, or null when there are none. */
export function pickRandom<T>(items: readonly T[]): T | null {
  return items[Math.floor(Math.random() * items.length)] ?? null;
}

/** A random example of a kind, other than the one shown now when there are more. */
export function exampleOf(kind: DoorKind, not?: string): DoorExample {
  const all = DOOR_EXAMPLES[kind];
  const others = all.filter((example) => example.title !== not);
  return pickRandom(others.length > 0 ? others : all) ?? { title: '', message: '' };
}

interface ActivityContext {
  /** When the door opens, `HH:MM`: answers come out at 20:00 by default. */
  readonly openTime: string;
  readonly groups: readonly string[];
  /** The last telephone door so far, which a new one continues. */
  readonly lastTelephone: string | null;
}

/** The activity a kind starts with, filled from an example. */
export function activityFor(
  kind: DoorKind,
  example: DoorExample,
  context: ActivityContext,
): DoorActivitySettings | null {
  if (kind === 'message' || kind === 'friend') {
    return null;
  }
  const prompt = example.prompt ?? '';
  const reveal = Math.max(
    0,
    minutesOf(kind === 'photo' ? '21:00' : kind === 'meetup' ? '16:00' : '20:00') -
      minutesOf(context.openTime),
  );
  const activity: DoorActivitySettings['activity'] =
    kind === 'santa'
      ? { kind: 'pair', prompt, anonymous: true, public: true }
      : kind === 'pair'
        ? { kind: 'pair', prompt, anonymous: false, public: false }
        : kind === 'photo'
          ? { kind: 'photo', prompt, onTimeMinutes: 10 }
          : kind === 'guess' || kind === 'sound'
            ? { kind: 'guess', prompt, answer: example.answer ?? '', alsoAccepted: [] }
            : kind === 'telephone'
              ? {
                  kind: 'telephone',
                  prompt,
                  words: context.lastTelephone === null ? [...(example.words ?? [])] : [],
                  previousDoorId: context.lastTelephone as DoorId | null,
                }
              : {
                  kind: 'choice',
                  prompt,
                  options: [...(example.options ?? ['', ''])],
                  optionsFromMembers: example.optionsFromMembers ?? false,
                  scoring:
                    kind === 'herd' || kind === 'team'
                      ? 'majority'
                      : kind === 'quiz'
                        ? 'correct'
                        : 'none',
                  correct: example.correct ?? null,
                  answerGroup: kind === 'team' ? (context.groups[0] ?? 'Jenter') : null,
                  guessGroup: kind === 'team' ? (context.groups[1] ?? 'Gutter') : null,
                  meetup:
                    kind === 'meetup' ? { what: example.what ?? 'Vi ringes', link: null } : null,
                };
  return { revealAfterMinutes: reveal, image: null, sound: null, activity };
}

interface KindPickerProps {
  readonly current?: DoorKind;
  readonly onPick: (kind: DoorKind) => void;
  readonly onClose: () => void;
}

/** Big coloured tiles, like Kahoot's question types: what the door should be. */
export function KindPicker({ current, onPick, onClose }: KindPickerProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  return (
    <div className="kinds" role="dialog" aria-modal="true" aria-label="Velg type luke">
      <button className="kinds__backdrop" aria-label="Lukk" onClick={onClose} />
      <div className="kinds__panel">
        <div className="kinds__head">
          <h2 className="kinds__title">Hva slags luke?</h2>
          <button className="sheet__close" onClick={onClose} aria-label="Lukk">
            ✕
          </button>
        </div>
        <div className="kinds__grid">
          {DOOR_KINDS.map((kind) => (
            <button
              key={kind}
              className={`kinds__tile${kind === current ? ' kinds__tile--on' : ''}`}
              style={{ '--kind': DOOR_KIND_INFO[kind].color } as React.CSSProperties}
              onClick={() => {
                onPick(kind);
              }}
            >
              <span className="kinds__label">{DOOR_KIND_INFO[kind].label}</span>
              <span className="kinds__hint">{DOOR_KIND_INFO[kind].hint}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
