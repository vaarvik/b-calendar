import { useCallback, useEffect, useState } from 'react';
import type { CalendarAccess, ScoreboardResponseDto, ScoreLine } from '@b-calendar/contracts';
import { useServices } from '../app/services';

const MEDALS = ['🥇', '🥈', '🥉'];

/** The calendar's two lists, side by side when there is room; nothing until there is a score. */
export function ScoreboardSection({
  load,
  copy,
}: {
  readonly load: () => Promise<ScoreboardResponseDto>;
  readonly copy: { readonly scoreboard: string; readonly mostLoved: string };
}) {
  const [board, setBoard] = useState<ScoreboardResponseDto | null>(null);
  useEffect(() => {
    load().then(setBoard, () => undefined);
  }, [load]);
  if (board === null || (board.points.length === 0 && board.loved.length === 0)) {
    return null;
  }
  return (
    <section className="scores" aria-label={copy.scoreboard}>
      {board.points.length > 0 && <ScoreList title={copy.scoreboard} lines={board.points} />}
      {board.loved.length > 0 && <ScoreList title={copy.mostLoved} lines={board.loved} />}
    </section>
  );
}

function ScoreList({
  title,
  lines,
}: {
  readonly title: string;
  readonly lines: readonly ScoreLine[];
}) {
  return (
    <div className="scores__list">
      <h3 className="scores__title">{title}</h3>
      <ol>
        {lines.slice(0, 10).map((line, index) => (
          <li
            key={line.name}
            className={index === 0 ? 'scores__line scores__line--top' : 'scores__line'}
          >
            <span className="scores__place">{MEDALS[index] ?? `${String(index + 1)}.`}</span>
            <span className="scores__name">{line.name}</span>
            <span className="scores__score">{line.score}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

interface ScoreCopy {
  readonly scoreboard: string;
  readonly mostLoved: string;
}

/** The lists on a member's calendar or the follower link. */
export function RecipientScoreboard({
  access,
  copy,
}: {
  readonly access: CalendarAccess;
  readonly copy: ScoreCopy;
}) {
  const { calendars } = useServices();
  const load = useCallback(() => calendars.scoreboard(access), [calendars, access]);
  return <ScoreboardSection load={load} copy={copy} />;
}

/** The lists in the giver's preview, the doors to come counted too. */
export function GiverScoreboard({
  calendarId,
  copy,
}: {
  readonly calendarId: string;
  readonly copy: ScoreCopy;
}) {
  const { admin } = useServices();
  const load = useCallback(() => admin.scoreboard(calendarId), [admin, calendarId]);
  return <ScoreboardSection load={load} copy={copy} />;
}
