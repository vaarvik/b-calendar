import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type {
  AuthConfigResponseDto,
  MeResponseDto,
  CalendarDetailsResponseDto,
  CalendarDto,
  CalendarSettings,
  DoorActivitySettings,
  DoorPreviewDto,
  OpenDoorContentDto,
} from '@b-calendar/contracts';
import type { DoorDraftDto } from '../admin/admin.ports';
import { ApiError } from '../shared/shared.model';
import { RECIPIENT_COPY } from '../shared/shared.model';
import { DoorStudio } from '../ui/door-studio';
import { SandboxActivity, SandboxDoorComments } from '../ui/sandbox-door';
import { activityFor, exampleOf, KindPicker, kindOf, pickRandom } from '../ui/kind-picker';
import { DOOR_KIND_INFO } from '../admin/admin.model';
import type { DoorKind } from '../admin/admin.model';
import { DoorSheet } from '../ui/door-sheet';
import { MembersSection } from '../ui/members-section';
import { CalendarPreviewScreen } from './calendar-preview-screen';
import { useServices } from './services';

const DAY = 86_400_000;

/** A time of day nobody can guess, between 10:00 and 20:00, like BeReal. */
function randomOpenTime(): string {
  const minute = 600 + Math.floor(Math.random() * 600);
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

function navigate(path: string): void {
  history.pushState(null, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
}

function usePath(): string {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const onPop = () => {
      setPath(location.pathname);
    };
    addEventListener('popstate', onPop);
    return () => {
      removeEventListener('popstate', onPop);
    };
  }, []);
  return path;
}

const LIMITS: Readonly<Record<string, string>> = {
  calendars: 'kalendere',
  mediaBytes: 'MB opplastinger',
  membersPerCalendar: 'personer i en kalender',
};

function message(error: unknown): string {
  if (error instanceof ApiError && error.code === 'limit_exceeded') {
    const [, limit = '', max = ''] = /The (\w+) limit of (\d+)/.exec(error.message) ?? [];
    const amount = limit === 'mediaBytes' ? String(Math.round(Number(max) / 1024 / 1024)) : max;
    return `Du har nådd grensen på ${amount} ${LIMITS[limit] ?? ''} for kontoen din.`;
  }
  return error instanceof Error ? error.message : 'Noe gikk galt.';
}

export function AdminScreen() {
  const { admin } = useServices();
  // undefined while asking; null when nobody is signed in.
  const [me, setMe] = useState<MeResponseDto | null | undefined>(undefined);
  const path = usePath();
  const calendarId = /^\/admin\/([0-9a-f-]{36})$/.exec(path)?.[1];
  const previewId = /^\/admin\/([0-9a-f-]{36})\/preview$/.exec(path)?.[1];
  const loadCalendar = useCallback((id: string) => admin.calendar(id), [admin]);

  useEffect(() => {
    admin.me().then(setMe, () => {
      setMe(null);
    });
  }, [admin]);

  useEffect(() => {
    document.title = 'Kalender · admin';
    if (previewId === undefined) {
      delete document.documentElement.dataset.theme;
    }
  }, [previewId]);

  const onUnauthenticated = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      setMe(null);
      return true;
    }
    return false;
  }, []);

  if (me === undefined) {
    return <p className="admin__muted admin">Laster …</p>;
  }
  if (me === null) {
    return <LogIn />;
  }
  if (previewId !== undefined) {
    return (
      <CalendarPreviewScreen
        calendarId={previewId}
        load={loadCalendar}
        onError={onUnauthenticated}
        onBack={() => {
          navigate(`/admin/${previewId}`);
        }}
      />
    );
  }
  return (
    <main className="admin">
      <div className="admin__bar">
        <h1>
          <a
            className="admin__link"
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              navigate('/admin');
            }}
          >
            Kalendere
          </a>
        </h1>
        <span className="admin__who">
          <span className="admin__muted">{me.account.name}</span>
          <button
            className="button button--ghost"
            onClick={() => {
              void admin.logOut().finally(() => {
                setMe(null);
              });
            }}
          >
            Logg ut
          </button>
        </span>
      </div>
      {calendarId === undefined ? (
        <CalendarList onUnauthenticated={onUnauthenticated} />
      ) : (
        <CalendarEditor calendarId={calendarId} onUnauthenticated={onUnauthenticated} />
      )}
    </main>
  );
}

const GOOGLE_MARK = (
  <svg viewBox="0 0 48 48" width="20" height="20">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

const MICROSOFT_MARK = (
  <svg viewBox="0 0 21 21" width="20" height="20">
    <rect x="1" y="1" width="9" height="9" fill="#F25022" />
    <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
    <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
    <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
  </svg>
);

const PROVIDERS: Readonly<Record<string, { readonly label: string; readonly mark: ReactNode }>> = {
  google: { label: 'Logg inn med Google', mark: GOOGLE_MARK },
  microsoft: { label: 'Logg inn med Microsoft', mark: MICROSOFT_MARK },
};

const SIGN_IN_PROBLEMS: Readonly<Record<string, string>> = {
  avbrutt: 'Innloggingen ble avbrutt.',
  feilet: 'Innloggingen gikk ikke. Prøv igjen.',
};

function LogIn() {
  const { admin } = useServices();
  const [config, setConfig] = useState<AuthConfigResponseDto | null>(null);
  const [error, setError] = useState<string | null>(
    () => SIGN_IN_PROBLEMS[new URLSearchParams(location.search).get('innlogging') ?? ''] ?? null,
  );
  useEffect(() => {
    admin.authConfig().then(setConfig, (caught: unknown) => {
      setError(message(caught));
    });
  }, [admin]);
  const returnTo = location.pathname + location.search.replace(/[?&]innlogging=[a-z]+/, '');

  return (
    <main className="admin">
      <section className="card form sign-in">
        <h1>Lag din egen kalender</h1>
        <p className="admin__muted">
          Logg inn for å lage kalendere og dele dem. De du deler med trenger bare lenken sin.
        </p>
        <div className="sign-in__providers">
          {config?.providers.map((provider) => (
            <a
              key={provider}
              className="sign-in__provider"
              href={admin.signInUrl(provider, returnTo === '' ? '/admin' : returnTo)}
            >
              <span className="sign-in__mark" aria-hidden="true">
                {PROVIDERS[provider]?.mark}
              </span>
              {PROVIDERS[provider]?.label ?? provider}
            </a>
          ))}
          {config !== null && config.providers.length === 0 && (
            <p className="admin__muted">Innlogging er ikke satt opp ennå.</p>
          )}
        </div>
        {error !== null && <p className="error">{error}</p>}
      </section>
    </main>
  );
}

interface Guarded {
  readonly onUnauthenticated: (error: unknown) => boolean;
}

/** `Karoline Ø` → `karoline-o`: a link-safe address from a name. */
function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Keeps password managers off fields that are not logins. */
const NOT_A_LOGIN = {
  autoComplete: 'off',
  'data-1p-ignore': true,
  'data-lpignore': 'true',
} as const;

function SettingsForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  readonly initial: CalendarSettings;
  readonly submitLabel: string;
  readonly onSubmit: (settings: CalendarSettings) => Promise<void>;
}) {
  const [settings, setSettings] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  // A new calendar's address follows its title until it is typed in.
  const [slugTyped, setSlugTyped] = useState(initial.slug !== '');
  const set = (patch: Partial<CalendarSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  };
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        onSubmit(settings).catch((caught: unknown) => {
          setError(message(caught));
        });
      }}
    >
      <div className="form__grid">
        <label className="field">
          Tittel
          <input
            {...NOT_A_LOGIN}
            value={settings.title}
            onChange={(e) => {
              const title = e.target.value;
              set(slugTyped ? { title } : { title, slug: slugOf(title) });
            }}
            required
            placeholder="Karolines bursdag"
          />
        </label>
        <label className="field">
          Adresse (/c/…)
          <input
            {...NOT_A_LOGIN}
            value={settings.slug}
            onChange={(e) => {
              setSlugTyped(true);
              set({ slug: e.target.value.toLowerCase() });
            }}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="karoline"
            title="Små bokstaver, tall og bindestrek. Blir en del av lenkene."
          />
        </label>
        <label className="field">
          Tema
          <select
            value={settings.theme}
            onChange={(e) => {
              set({ theme: e.target.value as CalendarSettings['theme'] });
            }}
          >
            <option value="birthday">Bursdag</option>
            <option value="christmas">Jul</option>
          </select>
        </label>
        <label className="field">
          Språk
          <select
            value={settings.locale}
            onChange={(e) => {
              set({ locale: e.target.value as CalendarSettings['locale'] });
            }}
          >
            <option value="nb">Norsk</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="field">
          Standard tidspunkt for luker og varsler
          <input
            type="time"
            value={settings.defaultOpenTime}
            onChange={(e) => {
              set({ defaultOpenTime: e.target.value });
            }}
            required
          />
        </label>
        <label className="field">
          Tidssone
          <input
            {...NOT_A_LOGIN}
            value={settings.timeZone}
            onChange={(e) => {
              set({ timeZone: e.target.value });
            }}
            placeholder="Europe/Oslo"
            required
          />
        </label>
      </div>
      {error !== null && <p className="error">{error}</p>}
      <div>
        <button className="button" type="submit">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function CalendarList({ onUnauthenticated }: Guarded) {
  const { admin } = useServices();
  const [calendars, setCalendars] = useState<readonly CalendarDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    admin.listCalendars().then(setCalendars, (caught: unknown) => {
      if (!onUnauthenticated(caught)) {
        setError(message(caught));
      }
    });
  }, [admin, onUnauthenticated]);

  return (
    <>
      {error !== null && <p className="error">{error}</p>}
      {calendars?.map((calendar) => (
        <a
          key={calendar.id}
          className="card"
          href={`/admin/${calendar.id}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/admin/${calendar.id}`);
          }}
          style={{ color: 'inherit', textDecoration: 'none' }}
        >
          <h2>{calendar.title}</h2>
          <p className="admin__muted">
            /c/{calendar.slug} · {calendar.theme === 'christmas' ? 'Jul' : 'Bursdag'}
          </p>
        </a>
      ))}
      <section className="card">
        <h2>Ny kalender</h2>
        <SettingsForm
          initial={{
            slug: '',
            title: '',
            theme: 'birthday',
            locale: 'nb',
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            defaultOpenTime: '08:00',
          }}
          submitLabel="Opprett"
          onSubmit={async (settings) => {
            const calendar = await admin.createCalendar(settings);
            navigate(`/admin/${calendar.id}`);
          }}
        />
      </section>
    </>
  );
}

/** A step of the wizard: the setup, one door (by id, since numbers follow the dates) or sharing. */
type Step = 'setup' | 'share' | { readonly door: string };

function parseStep(search: string): Step | null {
  const value = new URLSearchParams(search).get('steg');
  if (value === null || value === '') {
    return null;
  }
  return value === 'oppsett' ? 'setup' : value === 'del' ? 'share' : { door: value };
}

function stepParam(step: Step): string {
  return step === 'setup' ? 'oppsett' : step === 'share' ? 'del' : step.door;
}

function sameStep(a: Step, b: Step): boolean {
  return typeof a === 'string' || typeof b === 'string' ? a === b : a.door === b.door;
}

/** Types by extension, for files the browser gives no type (often .heic, .m4a or .mov). */
const TYPES_BY_EXTENSION: Readonly<Record<string, string>> = {
  heic: 'image/heic',
  heif: 'image/heic',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
};

function mediaTypeOf(file: File): string {
  if (file.type !== '') {
    return file.type;
  }
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return TYPES_BY_EXTENSION[extension] ?? 'application/octet-stream';
}

/** A door as the admin saved it, to save again with a change. */
function draftOf(door: DoorPreviewDto): DoorDraftDto {
  return {
    opensOn: door.opensOn,
    openTime: door.openTime,
    featured: door.featured,
    hidden: door.hidden,
    content: door.content,
    notification: door.notification,
    activity: door.activity,
    maker: door.maker,
  };
}

const PUBLISHED_AT = new Intl.DateTimeFormat('nb-NO', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function CalendarEditor({
  calendarId,
  onUnauthenticated,
}: Guarded & { readonly calendarId: string }) {
  const { admin, images } = useServices();
  const [details, setDetails] = useState<CalendarDetailsResponseDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    readonly number: number;
    readonly content: OpenDoorContentDto;
    readonly activity: DoorActivitySettings | null;
    readonly opensAt: string;
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [chosen, setChosen] = useState<Step | null>(() => parseStep(location.search));
  const [publishing, setPublishing] = useState(false);
  const [choosingKind, setChoosingKind] = useState(false);
  const [dragOver, setDragOver] = useState<string | null>(null);
  // The kind of the door just added, for its studio.
  const [added, setAdded] = useState<{ readonly doorId: string; readonly kind: DoorKind } | null>(
    null,
  );
  // Where a finger went down on the door, to swipe to the next or the previous one.
  const swipe = useRef<{ readonly x: number; readonly y: number } | null>(null);

  const load = useCallback(() => {
    admin.calendar(calendarId).then(setDetails, (caught: unknown) => {
      if (!onUnauthenticated(caught)) {
        setError(message(caught));
      }
    });
  }, [admin, calendarId, onUnauthenticated]);

  useEffect(load, [load]);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  if (details === null) {
    return error === null ? (
      <p className="admin__muted">Laster …</p>
    ) : (
      <p className="error">{error}</p>
    );
  }
  const { calendar, doors } = details;
  const names = new Map(details.members.map((member) => [member.id, member.name]));
  const steps: Step[] = ['setup', ...doors.map((door) => ({ door: door.id })), 'share'];
  const fallback: Step = doors[0] === undefined ? 'setup' : { door: doors[0].id };
  const step: Step =
    chosen !== null && steps.some((candidate) => sameStep(candidate, chosen)) ? chosen : fallback;
  const index = steps.findIndex((candidate) => sameStep(candidate, step));
  const go = (next: Step) => {
    history.replaceState(null, '', `/admin/${calendar.id}?steg=${stepParam(next)}`);
    setChosen(next);
    setNotice(null);
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  const previous = steps[index - 1];
  const following = steps[index + 1];

  const followerLink = `${location.origin}/c/${calendar.slug}?k=${encodeURIComponent(calendar.followerKey)}`;
  const last = doors.at(-1);
  const lastTelephone = doors
    .filter((other) => other.activity?.activity.kind === 'telephone')
    .at(-1);
  const draftFor = (kind: DoorKind): DoorDraftDto => {
    const example = exampleOf(kind);
    const openTime = kind === 'photo' ? randomOpenTime() : null;
    // A friend door goes to whoever makes the fewest so far.
    const makes = details.members.map((member) => ({
      id: member.id,
      count: doors.filter((other) => other.maker === member.id).length,
    }));
    const fewest = Math.min(...makes.map((member) => member.count));
    const pool = makes.filter((member) => member.count === fewest);
    const maker = kind === 'friend' ? (pickRandom(pool)?.id ?? null) : null;
    return {
      ...nextDraft,
      openTime,
      content: { ...nextDraft.content, title: example.title, message: example.message },
      maker,
      activity: activityFor(kind, example, {
        openTime: openTime ?? calendar.defaultOpenTime,
        groups: [...new Set(details.members.flatMap((member) => member.group ?? []))],
        lastTelephone: lastTelephone?.id ?? null,
      }),
    };
  };
  const nextDraft: DoorDraftDto = {
    opensOn: new Date(
      last === undefined ? now + DAY : Date.parse(`${last.opensOn}T12:00:00Z`) + DAY,
    )
      .toISOString()
      .slice(0, 10),
    openTime: null,
    featured: false,
    hidden: false,
    content: {
      title: 'Ny luke',
      message: '',
      imageUrl: null,
      secondImageUrl: null,
      videoUrl: null,
      audioUrl: null,
      audioTitle: null,
      linkUrl: null,
      countdown: null,
      confetti: false,
    },
    notification: {
      title: 'En ny luke er åpen',
      body: 'Noe nytt venter på deg.',
    },
    activity: null,
    maker: null,
  };
  const addDoor = (kind: DoorKind) => {
    setChoosingKind(false);
    admin.addDoor(calendar.id, draftFor(kind)).then(
      (door) => {
        setAdded({ doorId: door.id, kind });
        load();
        go({ door: door.id });
      },
      (caught: unknown) => {
        setError(message(caught));
      },
    );
  };
  const publish = () => {
    setPublishing(true);
    admin
      .publish(calendar.id)
      .then(
        (version) => {
          setNotice(`Publisert som versjon ${String(version.version)} ✓`);
          load();
        },
        (caught: unknown) => {
          setError(message(caught));
        },
      )
      .finally(() => {
        setPublishing(false);
      });
  };
  const live = details.versions[0];
  const upload = async (file: File) => {
    const type = mediaTypeOf(file);
    // Photos are shrunk (and HEIC turned into JPEG); songs and videos go up as they are.
    return admin.uploadMedia(
      type.startsWith('image/') ? await images.resize(file, 2000) : file.slice(0, file.size, type),
    );
  };
  const showPreview = (number: number, draft: DoorDraftDto, opensAt: string) => {
    setPreview({
      number,
      activity: draft.activity,
      opensAt,
      content: {
        ...draft.content,
        activity: draft.activity?.activity.kind ?? null,
        maker: draft.maker === null ? null : { name: null },
        giverPost: null,
        link:
          draft.content.linkUrl === null
            ? null
            : { url: draft.content.linkUrl, kind: 'web', embedUrl: null },
      },
    });
  };
  const door =
    typeof step === 'string' ? undefined : doors.find((candidate) => candidate.id === step.door);

  /** Swaps two doors' days: dragging one onto another in the rail. */
  const swapDays = (from: string, to: string) => {
    const a = doors.find((candidate) => candidate.id === from);
    const b = doors.find((candidate) => candidate.id === to);
    if (a === undefined || b === undefined || a.id === b.id) {
      return;
    }
    Promise.all([
      admin.editDoor(a.id, { ...draftOf(a), opensOn: b.opensOn }),
      admin.editDoor(b.id, { ...draftOf(b), opensOn: a.opensOn }),
    ]).then(load, (caught: unknown) => {
      setError(message(caught));
      load();
    });
  };

  const tiles = (
    <>
      {steps.map((candidate) => {
        const active = sameStep(candidate, step);
        const railDoor =
          typeof candidate === 'string'
            ? undefined
            : doors.find((item) => item.id === candidate.door);
        if (railDoor === undefined) {
          return (
            <button
              key={stepParam(candidate)}
              className={`rail__tile${active ? ' rail__tile--active' : ''}${candidate === 'share' && details.subscriberCount > 0 ? ' rail__tile--done' : ''}`}
              onClick={() => {
                go(candidate);
              }}
              aria-current={active ? 'step' : undefined}
            >
              <span className="rail__label">{candidate === 'setup' ? 'Oppsett' : 'Del'}</span>
            </button>
          );
        }
        const kind = kindOf(railDoor.activity, railDoor.maker);
        const photo = railDoor.content.imageUrl ?? railDoor.activity?.image?.url ?? null;
        return (
          <button
            key={railDoor.id}
            className={`rail__tile rail__tile--door${active ? ' rail__tile--active' : ''}${photo !== null ? ' rail__tile--photo' : ''}${dragOver === railDoor.id ? ' rail__tile--over' : ''}`}
            style={{ '--kind': DOOR_KIND_INFO[kind].color } as React.CSSProperties}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData('text/x-door', railDoor.id);
              event.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('text/x-door')) {
                event.preventDefault();
                setDragOver(railDoor.id);
              }
            }}
            onDragLeave={() => {
              setDragOver(null);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(null);
              swapDays(event.dataTransfer.getData('text/x-door'), railDoor.id);
            }}
            onClick={() => {
              go(candidate);
            }}
            aria-current={active ? 'step' : undefined}
            aria-label={`Luke ${String(railDoor.number)}: ${railDoor.content.title}`}
            title="Dra for å bytte dag med en annen luke"
            ref={(element) => {
              // Keep the door being edited in view in the phone's dock.
              if (active && element?.closest('.rail--dock') != null) {
                element.scrollIntoView({ inline: 'center', block: 'nearest' });
              }
            }}
          >
            {photo !== null && <img className="rail__photo" src={photo} alt="" />}
            <span className="rail__kind">{DOOR_KIND_INFO[kind].label}</span>
            <span className="rail__label">
              <strong className="rail__number">{railDoor.number}</strong>
              <span className="rail__title">{railDoor.content.title}</span>
            </span>
            {(railDoor.featured || railDoor.hidden) && (
              <span
                className="rail__bow"
                aria-label={railDoor.hidden ? 'Hemmelig luke' : 'Spesiell luke'}
              >
                {railDoor.hidden ? 'Hemmelig' : 'Gave'}
              </span>
            )}
          </button>
        );
      })}
      <button
        className="rail__tile rail__tile--add"
        onClick={() => {
          setChoosingKind(true);
        }}
      >
        <span className="rail__label">+ Ny luke</span>
      </button>
    </>
  );
  return (
    <div className="wizard">
      <header className="wizard__top">
        <h2 className="wizard__name">{calendar.title}</h2>
        <button
          className="button button--ghost"
          onClick={() => {
            navigate(`/admin/${calendar.id}/preview`);
          }}
        >
          Forhåndsvis
        </button>
      </header>

      <div className={`publish${details.unpublishedChanges ? ' publish--pending' : ''}`}>
        <span className="publish__state">
          {live === undefined
            ? 'Ikke publisert – ingen ser noen luker ennå.'
            : `Versjon ${String(live.version)} · publisert ${PUBLISHED_AT.format(Date.parse(live.publishedAt))}`}
          {details.unpublishedChanges && live !== undefined && ' · upubliserte endringer'}
        </span>
        <button
          className="button"
          disabled={publishing || !details.unpublishedChanges}
          onClick={publish}
        >
          {publishing ? 'Publiserer …' : 'Publiser'}
        </button>
      </div>
      {error !== null && <p className="error">{error}</p>}

      <nav className="rail rail--top" aria-label="Steg">
        {tiles}
      </nav>

      <section
        className="wizard__stage"
        key={stepParam(step)}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          const target = event.target as HTMLElement;
          swipe.current =
            touch === undefined || target.closest('input, textarea, select, .rail') !== null
              ? null
              : { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = swipe.current;
          const touch = event.changedTouches[0];
          swipe.current = null;
          if (start === null || touch === undefined) {
            return;
          }
          const dx = touch.clientX - start.x;
          if (Math.abs(dx) < 80 || Math.abs(touch.clientY - start.y) > 50) {
            return;
          }
          const target = dx < 0 ? following : previous;
          if (target !== undefined) {
            go(target);
          }
        }}
      >
        {step === 'setup' && (
          <div className="door-form">
            <h2 className="door-form__title">Oppsett</h2>
            <SettingsForm
              initial={calendar}
              submitLabel="Lagre oppsett"
              onSubmit={async (settings) => {
                await admin.updateCalendar(calendar.id, settings);
                load();
                setNotice('Lagret ✓');
              }}
            />
            {notice !== null && <p className="door-form__saved">{notice}</p>}
          </div>
        )}

        {door !== undefined && (
          <>
            <DoorStudio
              key={`${door.id}-${door.opensOn}`}
              door={door}
              theme={calendar.theme}
              startKind={added?.doorId === door.id ? added.kind : null}
              copy={RECIPIENT_COPY[calendar.locale]}
              names={names}
              defaultOpenTime={calendar.defaultOpenTime}
              members={details.members.map((member) => ({
                id: member.id,
                name: member.name,
                makes: doors.filter((other) => other.maker === member.id).length,
              }))}
              telephoneDoors={doors
                .filter(
                  (other) => other.id !== door.id && other.activity?.activity.kind === 'telephone',
                )
                .map((other) => ({ id: other.id, number: other.number }))}
              groups={[...new Set(details.members.flatMap((member) => member.group ?? []))]}
              onSave={async (draft) => {
                await admin.editDoor(door.id, draft);
                load();
              }}
              onRemove={async () => {
                if (confirm(`Slette luke ${String(door.number)}?`)) {
                  await admin.removeDoor(door.id);
                  load();
                  go(previous ?? 'setup');
                }
              }}
              onUpload={upload}
              onPreview={(draft) => {
                showPreview(door.number, draft, door.opensAt);
              }}
              {...(following === undefined
                ? {}
                : {
                    onNext: () => {
                      go(following);
                    },
                  })}
            />
          </>
        )}

        {step === 'share' && (
          <div className="door-form">
            <h2 className="door-form__title">Del</h2>
            <MembersSection details={details} now={now} onChanged={load} onNotice={setNotice} />
            <fieldset className="door-form__section">
              <legend>Følgerlenke (for deg og andre som bare vil se på)</legend>
              <p className="admin__muted">
                Viser lukene etter hvert som de åpner, med de samme varslene. Åpner du en luke her,
                teller det ikke for noen.
              </p>
              <a className="admin__link" href={followerLink} target="_blank" rel="noreferrer">
                {followerLink}
              </a>
              <div className="door-form__actions">
                <button
                  className="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(followerLink).then(() => {
                      setNotice('Følgerlenke kopiert ✓');
                    });
                  }}
                >
                  Kopier følgerlenke
                </button>
                <button
                  className="button button--danger"
                  onClick={() => {
                    if (
                      confirm(
                        'Ny følgerlenke? Den gamle slutter å virke. Personenes lenker virker fortsatt.',
                      )
                    ) {
                      admin.rotateFollowerKey(calendar.id).then(load, (caught: unknown) => {
                        setNotice(message(caught));
                      });
                    }
                  }}
                >
                  Ny følgerlenke
                </button>
              </div>
            </fieldset>
            <fieldset className="door-form__section">
              <legend>Versjoner</legend>
              {details.versions.length === 0 ? (
                <p className="admin__muted">Ingenting publisert ennå.</p>
              ) : (
                <ul className="versions">
                  {details.versions.map((version) => (
                    <li key={version.version}>
                      Versjon {version.version} ·{' '}
                      {PUBLISHED_AT.format(Date.parse(version.publishedAt))} · {version.doorCount}{' '}
                      luker
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>
            <fieldset className="door-form__section">
              <legend>Varsler</legend>
              <p className="wizard__big">
                {details.subscriberCount === 0
                  ? 'Ingen har slått på varsler ennå.'
                  : `${String(details.subscriberCount)} enhet(er) får varsler`}
              </p>
              <p className="admin__muted">
                iPhone: åpne lenken i Safari → Del → «Legg til på Hjem-skjerm» → åpne fra
                Hjem-skjermen → «Slå på varsler».
              </p>
              <div className="door-form__actions">
                <button
                  className="button"
                  onClick={() => {
                    admin.sendTestNotification(calendar.id).then(
                      ({ sent, failed }) => {
                        setNotice(`Testvarsel: ${String(sent)} sendt, ${String(failed)} feilet`);
                      },
                      (caught: unknown) => {
                        setNotice(message(caught));
                      },
                    );
                  }}
                >
                  Send testvarsel
                </button>
              </div>
            </fieldset>
            {notice !== null && <p className="door-form__saved">{notice}</p>}
          </div>
        )}
      </section>

      <footer className="wizard__nav">
        <nav className="rail rail--dock" aria-label="Luker">
          {tiles}
        </nav>
        {details.unpublishedChanges && (
          <div className="unpublished" role="status">
            <span>Upubliserte endringer – ingen ser dem før du publiserer.</span>
            <button className="button" disabled={publishing} onClick={publish}>
              {publishing ? 'Publiserer …' : 'Publiser'}
            </button>
          </div>
        )}
        <button
          className="button button--ghost"
          disabled={previous === undefined}
          onClick={() => {
            if (previous !== undefined) {
              go(previous);
            }
          }}
        >
          Forrige
        </button>
        <span className="wizard__count">
          {index + 1} / {steps.length}
        </span>
        <button
          className="button"
          disabled={following === undefined}
          onClick={() => {
            if (following !== undefined) {
              go(following);
            }
          }}
        >
          Neste
        </button>
      </footer>

      {choosingKind && (
        <KindPicker
          onPick={addDoor}
          onClose={() => {
            setChoosingKind(false);
          }}
        />
      )}
      {preview !== null && (
        <DoorSheet
          number={preview.number}
          content={preview.content}
          now={now}
          copy={RECIPIENT_COPY[calendar.locale]}
          onClose={() => {
            setPreview(null);
          }}
        >
          {preview.activity !== null && (
            <SandboxActivity
              settings={preview.activity}
              opensAt={preview.opensAt}
              me={details.members[0]?.name ?? 'Ida'}
              others={details.members.slice(1).map((member) => member.name)}
              revealed={false}
              copy={RECIPIENT_COPY[calendar.locale]}
            />
          )}
          <SandboxDoorComments
            me={details.members[0]?.name ?? 'Ida'}
            copy={RECIPIENT_COPY[calendar.locale]}
          />
        </DoorSheet>
      )}
    </div>
  );
}
