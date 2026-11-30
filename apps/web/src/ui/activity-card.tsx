import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ActivityViewDto,
  AnswerActivityRequestDto,
  CalendarAccess,
  CalendarViewerKind,
} from '@b-calendar/contracts';
import { useServices } from '../app/services';
import type { ActivityCopy } from '../shared/shared.model';

const ICONS: Readonly<Record<string, string>> = { choice: '🗳️', pair: '💌' };
const KNOWN = new Set(Object.keys(ICONS));

interface ActivityCardProps {
  readonly load: () => Promise<ActivityViewDto>;
  /** null for the follower link and the giver, who only watch. */
  readonly answer: ((answer: AnswerActivityRequestDto) => Promise<ActivityViewDto>) | null;
  readonly copy: ActivityCopy;
}

function when(iso: string): string {
  const date = new Date(iso);
  const sameDay = new Date().toDateString() === date.toDateString();
  return new Intl.DateTimeFormat(undefined, {
    ...(sameDay ? {} : { weekday: 'long' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * A door's activity: the question and the options, or whom to write to; how many have answered;
 * and, from the reveal, the results with bars that grow in.
 */
export function ActivityCard({ load, answer, copy }: ActivityCardProps) {
  const [view, setView] = useState<ActivityViewDto | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load().then(
      (loaded) => {
        setView(loaded);
        setText(loaded.mine?.text ?? '');
      },
      () => undefined,
    );
  }, [load]);

  // Reload at the reveal, so it happens in front of whoever is looking.
  useEffect(() => {
    if (view === null || view.revealed) {
      return;
    }
    const wait = Date.parse(view.revealAt) - Date.now() + 1500;
    if (wait > 2 ** 31 - 1) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        load().then(setView, () => undefined);
      },
      Math.max(0, wait),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [view, load]);

  if (view === null) {
    return null;
  }
  if (!KNOWN.has(view.kind)) {
    return <section className="activity">{copy.updateApp}</section>;
  }

  const send = (body: AnswerActivityRequestDto) => {
    if (answer === null) {
      return;
    }
    setBusy(true);
    setError(null);
    answer(body)
      .then(setView, () => {
        setError(copy.failed);
      })
      .finally(() => {
        setBusy(false);
      });
  };
  const canAnswer = view.canAnswer && answer !== null;
  const results = view.results;
  const top = Math.max(1, ...(results?.tally.map((entry) => entry.count) ?? [0]));

  return (
    <section
      className={`activity activity--${view.kind}${view.revealed ? ' activity--revealed' : ''}`}
    >
      <h3 className="activity__prompt">
        <span aria-hidden="true">{ICONS[view.kind]} </span>
        {view.prompt}
        {view.kind === 'pair' && view.pairedWith !== null && (
          <strong className="activity__to"> {view.pairedWith}</strong>
        )}
      </h3>
      <p className="activity__status">
        {view.revealed ? copy.revealed : copy.revealsAt(when(view.revealAt))}
        {' · '}
        {copy.answered(view.answered, view.expected)}
      </p>

      {view.role === 'answer' && view.answerGroup !== null && !view.revealed && (
        <p className="activity__role">{copy.answerFor(view.answerGroup)}</p>
      )}
      {view.role === 'guess' && view.answerGroup !== null && !view.revealed && (
        <p className="activity__role">{copy.guessFor(view.answerGroup)}</p>
      )}
      {answer !== null && !view.canAnswer && !view.revealed && view.mine === null && (
        <p className="activity__role">{copy.notAsked}</p>
      )}

      {view.kind === 'choice' && results === null && (
        <div className="activity__options">
          {view.options.map((option) => (
            <button
              key={option}
              type="button"
              className={`activity__option${view.mine?.choice === option ? ' activity__option--mine' : ''}`}
              disabled={!canAnswer || busy}
              aria-pressed={view.mine?.choice === option}
              onClick={() => {
                send({ choice: option });
              }}
            >
              {option}
            </button>
          ))}
        </div>
      )}
      {view.kind === 'choice' && results === null && view.mine !== null && canAnswer && (
        <p className="activity__hint">{copy.changeUntil}</p>
      )}

      {view.kind === 'choice' && results !== null && (
        <ul className="activity__tally">
          {results.tally.map((entry, index) => {
            const right = results.correct.some(
              (correct) => correct.toLowerCase() === entry.option.toLowerCase(),
            );
            return (
              <li
                key={entry.option}
                className={`activity__bar${right ? ' activity__bar--right' : ''}${view.mine?.choice === entry.option ? ' activity__bar--mine' : ''}`}
                style={
                  {
                    '--share': entry.count / top,
                    '--delay': `${String(index * 120)}ms`,
                  } as React.CSSProperties
                }
              >
                <span className="activity__fill" aria-hidden="true" />
                <span className="activity__label">
                  {right ? '✓ ' : ''}
                  {entry.option}
                </span>
                <span className="activity__count">{entry.count}</span>
                {entry.names.length > 0 && (
                  <span className="activity__names">{entry.names.join(', ')}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {results !== null && results.loneWolves.length > 0 && (
        <p className="activity__note">{copy.loneWolves(results.loneWolves.join(', '))}</p>
      )}
      {results !== null && results.points.length > 0 && (
        <p className="activity__note">
          {copy.points(results.points.map((entry) => entry.name).join(', '))}
        </p>
      )}
      {results !== null &&
        view.kind === 'choice' &&
        results.tally.every((entry) => entry.count === 0) && (
          <p className="activity__note">{copy.nobody}</p>
        )}

      {view.kind === 'pair' && canAnswer && (
        <form
          className="activity__write"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim() !== '') {
              send({ text: text.trim() });
            }
          }}
        >
          <textarea
            className="comments__input"
            value={text}
            maxLength={1000}
            rows={3}
            placeholder={copy.writeHere}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <button className="button" type="submit" disabled={busy || text.trim() === ''}>
            {copy.send}
          </button>
        </form>
      )}
      {view.kind === 'pair' && view.mine !== null && canAnswer && (
        <p className="activity__hint">{copy.sent}</p>
      )}
      {view.received.map((message, index) => (
        <blockquote className="activity__letter" key={index}>
          <span className="activity__from">{copy.from(message.from)}</span>
          {message.text}
        </blockquote>
      ))}
      {results?.pairs.map((message, index) => (
        <blockquote className="activity__letter activity__letter--public" key={index}>
          <span className="activity__from">{copy.to(message.from ?? '🤫', message.to)}</span>
          {message.text}
        </blockquote>
      ))}
      {error !== null && <p className="error">{error}</p>}
    </section>
  );
}

/** The activity on a member's calendar or the follower link: by door number, with the key. */
export function RecipientActivity({
  access,
  number,
  viewer,
  copy,
}: {
  readonly access: CalendarAccess;
  readonly number: number;
  readonly viewer: CalendarViewerKind;
  readonly copy: ActivityCopy;
}) {
  const { calendars } = useServices();
  const load = useCallback(() => calendars.activity(access, number), [calendars, access, number]);
  const answer = useCallback(
    (body: AnswerActivityRequestDto) => calendars.answer(access, number, body),
    [calendars, access, number],
  );
  return <ActivityCard load={load} answer={viewer === 'member' ? answer : null} copy={copy} />;
}

/** The activity in the giver's preview: every answer, also before the reveal. */
export function GiverActivity({
  doorId,
  copy,
}: {
  readonly doorId: string;
  readonly copy: ActivityCopy;
}) {
  const { admin } = useServices();
  const load = useCallback(() => admin.doorActivity(doorId), [admin, doorId]);
  const answer = useMemo(() => null, []);
  return <ActivityCard load={load} answer={answer} copy={copy} />;
}
