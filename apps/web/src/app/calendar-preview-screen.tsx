import { useEffect, useMemo, useState } from 'react';
import type {
  CalendarDetailsResponseDto,
  DoorPreviewDto,
  OpenDoorContentDto,
  RecipientDoorDto,
} from '@b-calendar/contracts';
import { INTL_LOCALE, RECIPIENT_COPY } from '../shared/shared.model';
import { Countdown } from '../ui/countdown';
import { GiverScoreboard } from '../ui/scoreboard-section';
import { DoorSheet } from '../ui/door-sheet';
import { DoorTile } from '../ui/door-tile';
import { SandboxActivity, SandboxDoorComments } from '../ui/sandbox-door';

const SWING_MS = 900;

interface CalendarPreviewScreenProps {
  readonly calendarId: string;
  readonly load: (calendarId: string) => Promise<CalendarDetailsResponseDto>;
  readonly onError: (error: unknown) => void;
  readonly onBack: () => void;
}

function contentOf(door: DoorPreviewDto): OpenDoorContentDto {
  const {
    title,
    message,
    imageUrl,
    secondImageUrl,
    videoUrl,
    audioUrl,
    audioTitle,
    countdown,
    confetti,
  } = door.content;
  return {
    title,
    message,
    imageUrl,
    secondImageUrl,
    videoUrl,
    audioUrl,
    audioTitle,
    countdown,
    confetti,
    link: door.link,
    activity: door.activity?.activity.kind ?? null,
    maker: door.maker === null ? null : { name: null },
    giverPost: null,
  };
}

/** The door as a member who has opened nothing sees it, or opened when revealed here. */
function asRecipient(door: DoorPreviewDto, now: number, revealed: boolean): RecipientDoorDto {
  const { number, opensAt, featured } = door;
  if (revealed) {
    return { state: 'opened', number, opensAt, featured, content: contentOf(door) };
  }
  return { state: Date.parse(opensAt) > now ? 'locked' : 'ready', number, opensAt, featured };
}

/**
 * The calendar as a member sees it, for the admin. Any door can be opened, locked or not.
 * Nothing is recorded: opening here does not count for anyone.
 */
export function CalendarPreviewScreen({
  calendarId,
  load,
  onError,
  onBack,
}: CalendarPreviewScreenProps) {
  const [details, setDetails] = useState<CalendarDetailsResponseDto | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  const [opening, setOpening] = useState<number | null>(null);
  const [shown, setShown] = useState<DoorPreviewDto | null>(null);
  // Try a door's activity before or after its answers come out.
  const [afterReveal, setAfterReveal] = useState(false);

  useEffect(() => {
    load(calendarId).then(setDetails, onError);
  }, [calendarId, load, onError]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const locale = details?.calendar.locale ?? 'nb';
  const copy = RECIPIENT_COPY[locale];
  const format = useMemo(
    () =>
      new Intl.DateTimeFormat(INTL_LOCALE[locale], {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        // The day only: the time of day stays a surprise.
      }),
    [locale],
  );

  useEffect(() => {
    if (details !== null) {
      document.documentElement.dataset.theme = details.calendar.theme;
    }
  }, [details]);

  if (details === null) {
    return (
      <main className="empty-state">
        <p className="empty-state__mark loading">🎁</p>
      </main>
    );
  }

  const { calendar, doors } = details;
  const [first, ...rest] = details.members.map((member) => member.name);
  const me = first ?? 'Ida';
  const others = rest.length > 0 ? rest : ['Ola', 'Kari'];
  // Her countdown skips secret doors, so this one does too.
  const nextLocked = doors.find((door) => !door.hidden && Date.parse(door.opensAt) > now);

  const reveal = (door: DoorPreviewDto) => {
    if (revealed.has(door.number) || asRecipient(door, now, false).state === 'opened') {
      setShown(door);
      return;
    }
    setOpening(door.number);
    setTimeout(() => {
      setRevealed((current) => new Set(current).add(door.number));
      setOpening(null);
      setShown(door);
    }, SWING_MS);
  };

  return (
    <main className="calendar">
      <div className="preview-bar">
        <span>Prøvemodus · du ser kalenderen som {me}, og ingenting du gjør lagres</span>
        <span className="admin__row">
          <button
            className="button button--ghost"
            onClick={() => {
              setRevealed(new Set(doors.map((door) => door.number)));
            }}
          >
            Åpne alle
          </button>
          <button
            className="button button--ghost"
            onClick={() => {
              setRevealed(new Set());
            }}
          >
            Lukk alle
          </button>
          <button className="button button--ghost" onClick={onBack}>
            Tilbake
          </button>
        </span>
      </div>

      <header className="calendar__header">
        <p className="calendar__hello">{copy.hello(me)}</p>
        <h1 className="calendar__title">{calendar.title}</h1>
        {nextLocked === undefined ? (
          <p className="calendar__next">{copy.allOpen}</p>
        ) : (
          <div className="calendar__next">
            <p className="calendar__next-label">{copy.nextDoorIn}</p>
            <Countdown to={Date.parse(nextLocked.opensAt)} now={now} copy={copy} />
          </div>
        )}
      </header>

      <section className="doors" aria-label={calendar.title}>
        {doors.map((door) => (
          <DoorTile
            key={door.id}
            door={asRecipient(door, now, revealed.has(door.number))}
            opening={opening === door.number}
            shaking={false}
            when={format.format(Date.parse(door.opensAt))}
            copy={copy}
            onTap={() => {
              reveal(door);
            }}
            secret={door.hidden && Date.parse(door.opensAt) > now && !revealed.has(door.number)}
          />
        ))}
      </section>

      <GiverScoreboard calendarId={calendarId} copy={copy} />

      {shown !== null && (
        <DoorSheet
          number={shown.number}
          content={contentOf(shown)}
          now={now}
          copy={copy}
          onClose={() => {
            setShown(null);
          }}
        >
          {shown.activity !== null && (
            <>
              <div className="studio-segment preview-reveal" role="radiogroup" aria-label="Når">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!afterReveal}
                  onClick={() => {
                    setAfterReveal(false);
                  }}
                >
                  Før svarene
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={afterReveal}
                  onClick={() => {
                    setAfterReveal(true);
                  }}
                >
                  Etter svarene
                </button>
              </div>
              <SandboxActivity
                key={`activity-${shown.id}`}
                settings={shown.activity}
                opensAt={shown.opensAt}
                me={me}
                others={others}
                revealed={afterReveal}
                copy={copy}
              />
            </>
          )}
          <SandboxDoorComments key={shown.id} me={me} copy={copy} />
        </DoorSheet>
      )}
    </main>
  );
}
