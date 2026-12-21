import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_MEDIA_BYTES } from '@b-calendar/contracts';
import type {
  CalendarTheme,
  DoorActivitySettings,
  DoorPreviewDto,
  UploadMediaResponseDto,
} from '@b-calendar/contracts';
import { useServices } from '../app/services';
import { DOOR_EXAMPLES, DOOR_KIND_INFO } from '../admin/admin.model';
import type { DoorKind } from '../admin/admin.model';
import type { DoorDraftDto } from '../admin/admin.ports';
import { ApiError } from '../shared/shared.model';
import type { RecipientCopy } from '../shared/shared.model';
import { ActivityExtras, ActivityStage } from './activity-editor';
import { GifPicker } from './gif-picker';
import { activityFor, exampleOf, KindPicker, kindOf } from './kind-picker';
import { ADMIN_CAMERA_COPY, PhotoPicker } from './photo-picker';
import { SongGift } from './song-gift';

/** `2026-11-15T08:00` in the browser's time zone, for datetime-local inputs. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

const MB = 1024 * 1024;

function megabytes(bytes: number): string {
  return `${String(Math.max(1, Math.round(bytes / MB)))} MB`;
}

/** Why an upload failed, in words she can act on. */
function uploadProblem(caught: unknown): string {
  if (caught instanceof ApiError) {
    if (caught.status === 413) {
      return 'Filen er for stor (over 100 MB). Klipp den kortere eller film i 1080p.';
    }
    if (caught.status === 0) {
      return 'Ingen forbindelse. Prøv igjen.';
    }
    if (caught.code === 'validation_failed') {
      return `Ikke godtatt: ${caught.message}`;
    }
    if (caught.status === 401) {
      return 'Du er logget ut. Logg inn igjen.';
    }
  }
  return 'Opplastingen feilet. Prøv igjen.';
}

/** A time of day nobody can guess, between 10:00 and 20:00, like BeReal. */
function randomTime(): string {
  const minute = 600 + Math.floor(Math.random() * 600);
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

/** Titles the studio wrote itself: a door still showing one may be refilled from an example. */
const EXAMPLE_TITLES = new Set([
  'Ny luke',
  '',
  ...Object.values(DOOR_EXAMPLES).flatMap((examples) => examples.map((example) => example.title)),
]);

/** How long typing must pause before the draft saves itself. */
const AUTOSAVE_MS = 700;

/** Sizes a textarea to its text, as the message shows on the door. */
function grow(element: HTMLTextAreaElement | null): void {
  if (element !== null) {
    element.style.height = 'auto';
    element.style.height = `${String(element.scrollHeight)}px`;
  }
}

interface DoorStudioProps {
  readonly door: DoorPreviewDto;
  readonly theme: CalendarTheme;
  readonly copy: RecipientCopy;
  /** Names of the people sharing the calendar, by id: who opened the door. */
  readonly names: ReadonlyMap<string, string>;
  /** The calendar's default time of day, `HH:MM`. */
  readonly defaultOpenTime: string;
  /** The groups the members are in, for team votes. */
  readonly groups: readonly string[];
  /** The members, and how many doors each already makes: who can make this one. */
  readonly members: readonly {
    readonly id: string;
    readonly name: string;
    readonly makes: number;
  }[];
  /** The calendar's other telephone doors, for "continues from". */
  readonly telephoneDoors: readonly { readonly id: string; readonly number: number }[];
  /** Saves the draft door; called by itself while she types. */
  readonly onSave: (draft: DoorDraftDto) => Promise<void>;
  readonly onRemove: () => Promise<void>;
  readonly onUpload: (file: File) => Promise<UploadMediaResponseDto>;
  readonly onPreview: (draft: DoorDraftDto) => void;
  /** The kind picked for a door just added, whose parts may still be missing. */
  readonly startKind?: DoorKind | null;
  /** Saves what is pending, then goes to the next door. */
  readonly onNext?: () => void;
}

/**
 * One door, edited where it shows: the door as everyone will see it, written in place, and a few
 * settings beside it. Saves itself as she types.
 */
export function DoorStudio({
  door,
  theme,
  copy,
  names,
  defaultOpenTime,
  groups,
  members,
  telephoneDoors,
  onSave,
  onRemove,
  onUpload,
  onPreview,
  onNext,
  startKind = null,
}: DoorStudioProps) {
  const initial = door;
  const openers = door.openings.flatMap((opening) => names.get(opening.memberId) ?? []);
  const [opensOn, setOpensOn] = useState(initial.opensOn);
  const [ownTime, setOwnTime] = useState(initial.openTime !== null);
  const [openTime, setOpenTime] = useState(initial.openTime ?? defaultOpenTime);
  const [featured, setFeatured] = useState(initial.featured);
  const [hidden, setHidden] = useState(initial.hidden);
  const [title, setTitle] = useState(initial.content.title);
  const [message, setMessage] = useState(initial.content.message);
  const [imageUrl, setImageUrl] = useState(initial.content.imageUrl ?? '');
  const [secondImageUrl, setSecondImageUrl] = useState(initial.content.secondImageUrl ?? '');
  const [videoUrl, setVideoUrl] = useState(initial.content.videoUrl ?? '');
  const [audioUrl, setAudioUrl] = useState(initial.content.audioUrl ?? '');
  const [audioTitle, setAudioTitle] = useState(initial.content.audioTitle ?? '');
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // No field for it any more; a link a door already has is kept.
  const linkUrl = initial.content.linkUrl ?? '';
  const [countdownTo, setCountdownTo] = useState(
    initial.content.countdown === null ? '' : toLocalInput(initial.content.countdown.to),
  );
  const [countdownLabel, setCountdownLabel] = useState(initial.content.countdown?.label ?? '');
  const [confetti, setConfetti] = useState(initial.content.confetti);
  const [notificationTitle, setNotificationTitle] = useState(initial.notification.title);
  const [notificationBody, setNotificationBody] = useState(initial.notification.body);
  const [activity, setActivity] = useState<DoorActivitySettings | null>(initial.activity);
  const [maker, setMaker] = useState<string | null>(initial.maker);
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const { admin, calendars } = useServices();
  const [gifsEnabled, setGifsEnabled] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  useEffect(() => {
    calendars.gifsEnabled().then(setGifsEnabled, () => undefined);
  }, [calendars]);
  const searchGifs = useCallback((query: string) => admin.gifs(query), [admin]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A friend door with nobody picked yet is still a friend door.
  // A kind picked whose part is still missing (a friend door with nobody yet, a sound door
  // without its clip) is still that kind.
  const [chosenKind, setChosenKind] = useState<DoorKind | null>(startKind);
  const stored = kindOf(activity, maker);
  const kind =
    (chosenKind === 'friend' && stored === 'message') ||
    (chosenKind === 'sound' && stored === 'guess')
      ? chosenKind
      : stored;
  /** Whoever makes the fewest doors, at random among them. */
  const drawFriend = (): string | null => {
    const fewest = Math.min(...members.map((member) => member.makes));
    const pool = members.filter((member) => member.makes === fewest);
    return pool[Math.floor(Math.random() * pool.length)]?.id ?? null;
  };
  const time = ownTime ? openTime : defaultOpenTime;

  const draft = (): DoorDraftDto => ({
    opensOn,
    openTime: ownTime ? openTime : null,
    featured,
    hidden,
    content: {
      title: title.trim(),
      message,
      imageUrl: imageUrl === '' ? null : imageUrl,
      secondImageUrl: secondImageUrl === '' ? null : secondImageUrl,
      videoUrl: videoUrl === '' ? null : videoUrl,
      audioUrl: audioUrl === '' ? null : audioUrl,
      audioTitle: audioUrl === '' || audioTitle.trim() === '' ? null : audioTitle.trim(),
      linkUrl: linkUrl.trim() === '' ? null : linkUrl.trim(),
      countdown:
        countdownTo === ''
          ? null
          : { to: new Date(countdownTo).toISOString(), label: countdownLabel.trim() },
      confetti,
    },
    notification: { title: notificationTitle.trim(), body: notificationBody.trim() },
    maker,
    activity:
      activity === null
        ? null
        : {
            ...activity,
            activity:
              activity.activity.kind === 'choice'
                ? {
                    ...activity.activity,
                    options: activity.activity.options
                      .map((option) => option.trim())
                      .filter((option) => option !== ''),
                  }
                : activity.activity.kind === 'telephone'
                  ? {
                      ...activity.activity,
                      words: activity.activity.words
                        .map((word) => word.trim())
                        .filter((word) => word !== ''),
                    }
                  : activity.activity.kind === 'guess'
                    ? {
                        ...activity.activity,
                        alsoAccepted: activity.activity.alsoAccepted
                          .map((text) => text.trim())
                          .filter((text) => text !== ''),
                      }
                    : activity.activity,
          },
  });

  /** Turns the door into another kind; a door still showing an example gets the new kind's. */
  const changeKind = (next: DoorKind) => {
    setPicking(false);
    if (next === kind) {
      return;
    }
    const example = exampleOf(next);
    // A BeReal door opens at a time nobody can guess.
    const opensAt = next === 'photo' && !ownTime ? randomTime() : time;
    if (opensAt !== time) {
      setOwnTime(true);
      setOpenTime(opensAt);
    }
    if (EXAMPLE_TITLES.has(title.trim())) {
      setTitle(example.title);
      setMessage(example.message);
    }
    setActivity(
      activityFor(next, example, {
        openTime: opensAt,
        groups,
        lastTelephone: telephoneDoors.at(-1)?.id ?? null,
      }),
    );
    setChosenKind(next);
    setMaker(next === 'friend' ? (maker ?? drawFriend()) : null);
  };

  /** The dice: another idea of the same kind, in place of what is there. */
  const reroll = () => {
    const example = exampleOf(kind, title);
    setTitle(example.title);
    setMessage(example.message);
    const fresh = activityFor(kind, example, {
      openTime: time,
      groups,
      lastTelephone: telephoneDoors.at(-1)?.id ?? null,
    });
    setActivity(
      fresh === null || activity === null
        ? fresh
        : {
            ...fresh,
            revealAfterMinutes: activity.revealAfterMinutes,
            activity:
              fresh.activity.kind === 'telephone' && activity.activity.kind === 'telephone'
                ? { ...fresh.activity, previousDoorId: activity.activity.previousDoorId }
                : fresh.activity,
          },
    );
  };

  // A file dropped beside the door must not open in the tab and leave the editor.
  useEffect(() => {
    const keep = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files') === true) {
        event.preventDefault();
      }
    };
    window.addEventListener('dragover', keep);
    window.addEventListener('drop', keep);
    return () => {
      window.removeEventListener('dragover', keep);
      window.removeEventListener('drop', keep);
    };
  }, []);

  /** Puts an upload where its kind goes: the first free photo, the video or the song. */
  const upload = (file: File) => {
    setUploadError(null);
    const photo = file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name);
    if (!photo) {
      const video = file.type.startsWith('video/') || /\.(mov|mp4)$/i.test(file.name);
      const max = video ? MAX_MEDIA_BYTES.video : MAX_MEDIA_BYTES.audio;
      if (file.size > max) {
        setUploadError(
          `${video ? 'Videoen' : 'Sangen'} er ${megabytes(file.size)}, maks ${megabytes(max)}.`,
        );
        return;
      }
    }
    setUploading(`${file.name} (${megabytes(file.size)})`);
    onUpload(file).then(
      ({ url, kind: media }) => {
        if (media === 'image') {
          (imageUrl === '' ? setImageUrl : setSecondImageUrl)(url);
        } else if (media === 'video') {
          setVideoUrl(url);
        } else {
          setAudioUrl(url);
        }
        setUploading(null);
      },
      (caught: unknown) => {
        setUploadError(uploadProblem(caught));
        setUploading(null);
      },
    );
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Noe gikk galt.');
    } finally {
      setBusy(false);
    }
  };

  // Autosave: what the studio holds, against what was last saved.
  const serialized = JSON.stringify(draft());
  const [savedAs, setSavedAs] = useState(serialized);
  // A save that failed is not retried until something changes again.
  const [failedAs, setFailedAs] = useState<string | null>(null);
  // A team vote needs two real groups: a name nobody is in leaves everyone without a turn.
  const answers = activity?.activity.kind === 'choice' ? activity.activity.answerGroup : null;
  const guesses = activity?.activity.kind === 'choice' ? (activity.activity.guessGroup ?? '') : '';
  const grouped = (name: string) =>
    groups.some((group) => group.trim().toLowerCase() === name.trim().toLowerCase());
  const teamProblem =
    answers === null
      ? null
      : answers.trim() === ''
        ? 'Velg hvem som svarer.'
        : guesses.trim() === ''
          ? 'Velg hvem som gjetter.'
          : answers.trim().toLowerCase() === guesses.trim().toLowerCase()
            ? 'De som svarer og de som gjetter må være to ulike grupper.'
            : !grouped(answers)
              ? `Ingen er i gruppen ${answers}.`
              : !grouped(guesses)
                ? `Ingen er i gruppen ${guesses}.`
                : null;
  const problem =
    title.trim() === ''
      ? 'Skriv en tittel, så lagres luken.'
      : notificationTitle.trim() === ''
        ? 'Varselet trenger en tittel.'
        : opensOn === ''
          ? 'Velg en dag.'
          : kind === 'friend' && maker === null
            ? 'Velg hvem som lager luken.'
            : activity !== null && activity.activity.prompt.trim() === ''
              ? 'Skriv spørsmålet.'
              : activity?.activity.kind === 'guess' && activity.activity.answer.trim() === ''
                ? 'Skriv det riktige svaret.'
                : kind === 'sound' && activity?.sound === null
                  ? 'Legg til lydklippet.'
                  : activity?.activity.kind === 'choice' &&
                      activity.activity.meetup !== null &&
                      (activity.activity.meetup.what.trim() === '' ||
                        !/^https:\/\/\S+$/.test(activity.activity.meetup.link ?? 'https://x'))
                    ? 'Skriv hva som skjer, og en lenke som starter med https://.'
                    : activity?.activity.kind === 'choice' &&
                        !activity.activity.optionsFromMembers &&
                        activity.activity.options.filter((option) => option.trim() !== '').length <
                          2
                      ? 'Skriv minst to svar.'
                      : teamProblem;
  const dirty = serialized !== savedAs;
  const save = useRef(onSave);
  useEffect(() => {
    save.current = onSave;
  });
  const flush = async () => {
    if (dirty && problem === null) {
      setSaving(true);
      try {
        await save.current(JSON.parse(serialized) as DoorDraftDto);
        setSavedAs(serialized);
        setFailedAs(null);
      } finally {
        setSaving(false);
      }
    }
  };
  useEffect(() => {
    if (!dirty || problem !== null || saving || serialized === failedAs) {
      return;
    }
    const timer = setTimeout(() => {
      setSaving(true);
      setError(null);
      save.current(JSON.parse(serialized) as DoorDraftDto).then(
        () => {
          setSavedAs(serialized);
          setFailedAs(null);
          setSaving(false);
        },
        (caught: unknown) => {
          setError(caught instanceof Error ? caught.message : 'Kunne ikke lagre.');
          setFailedAs(serialized);
          setSaving(false);
        },
      );
    }, AUTOSAVE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [serialized, dirty, problem, saving, failedAs]);
  const status =
    problem ??
    (saving
      ? 'Lagrer …'
      : failedAs === serialized
        ? 'Ikke lagret'
        : dirty
          ? 'Ikke lagret ennå'
          : 'Lagret');

  const opens = new Date(door.opensAt).toLocaleString('nb-NO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const photos = [
    {
      url: imageUrl,
      clear: () => {
        setImageUrl('');
      },
    },
    {
      url: secondImageUrl,
      clear: () => {
        setSecondImageUrl('');
      },
    },
  ].filter((photo) => photo.url !== '');
  const cards = photos.length + (videoUrl === '' ? 0 : 1);
  const info = DOOR_KIND_INFO[kind];

  return (
    <div className="studio">
      <header className="studio__head">
        <span className="studio__number">Luke {door.number}</span>
        <span className="studio__when">
          {opens} kl. {time}
        </span>
        <span
          className={`studio__status${problem === null && !dirty ? ' studio__status--saved' : ''}${problem !== null ? ' studio__status--problem' : ''}`}
          aria-live="polite"
        >
          {status}
        </span>
        {door.notifiedAt !== null && <span className="chip chip--good">Varslet</span>}
        {openers.length > 0 && (
          <span className="chip chip--good">Åpnet av {openers.join(', ')}</span>
        )}
      </header>

      <div className="studio__body">
        <article
          className={`studio__stage${dragging ? ' studio__stage--drop' : ''}${featured ? ' studio__stage--featured' : ''}`}
          data-theme={theme}
          style={{ '--kind': info.color } as React.CSSProperties}
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes('Files')) {
              event.preventDefault();
              setDragging(true);
            }
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setDragging(false);
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file !== undefined && uploading === null) {
              upload(file);
            }
          }}
        >
          <div className="studio__kindbar">
            <button
              type="button"
              className="studio__kind"
              onClick={() => {
                setPicking(true);
              }}
            >
              {info.label}
              <span aria-hidden="true"> ▾</span>
            </button>
            <button
              type="button"
              className="studio__dice"
              title="Et annet forslag"
              onClick={reroll}
            >
              Nytt forslag
            </button>
          </div>

          <div className="door-content">
            {maker !== null && (
              <p className="door-content__maker">
                <span className="door-content__maker-label">{copy.friendDoor}</span>
                <strong className="door-content__maker-name">
                  {(() => {
                    const name = members.find((member) => member.id === maker)?.name;
                    return name === undefined ? copy.fromSomeone : copy.madeBy(name);
                  })()}
                </strong>
              </p>
            )}
            <input
              className="door-content__title studio__inline studio__title"
              value={title}
              maxLength={120}
              placeholder="Skriv en tittel"
              aria-label="Tittel"
              onChange={(e) => {
                setTitle(e.target.value);
              }}
            />
            <textarea
              className="door-content__message studio__inline studio__message"
              value={message}
              maxLength={5000}
              rows={1}
              placeholder="Skriv en melding (valgfritt)"
              aria-label="Melding"
              ref={grow}
              onChange={(e) => {
                setMessage(e.target.value);
                grow(e.target);
              }}
            />
            {audioUrl !== '' && (
              <div className="studio__removable">
                <SongGift src={audioUrl} title={audioTitle} onTitle={setAudioTitle} copy={copy} />
                <button
                  type="button"
                  className="studio__remove"
                  aria-label="Fjern sangen"
                  onClick={() => {
                    setAudioUrl('');
                  }}
                >
                  ✕
                </button>
              </div>
            )}
            {cards > 0 && (
              <div className={`photo-pair photo-pair--${String(cards)}`}>
                {photos.map((photo) => (
                  <figure key={photo.url} className="photo-frame studio__removable">
                    <img className="photo-frame__image" src={photo.url} alt="" />
                    <button
                      type="button"
                      className="studio__remove"
                      aria-label="Fjern bildet"
                      onClick={photo.clear}
                    >
                      ✕
                    </button>
                  </figure>
                ))}
                {videoUrl !== '' && (
                  <figure className="photo-frame photo-frame--video studio__removable">
                    <video
                      className="photo-frame__image"
                      src={videoUrl}
                      controls
                      playsInline
                      preload="metadata"
                    />
                    <button
                      type="button"
                      className="studio__remove"
                      aria-label="Fjern videoen"
                      onClick={() => {
                        setVideoUrl('');
                      }}
                    >
                      ✕
                    </button>
                  </figure>
                )}
              </div>
            )}
            <div className="studio__add">
              <PhotoPicker
                copy={ADMIN_CAMERA_COPY}
                buttonClass="studio__add-button"
                facing="environment"
                cameraLabel="+ Kamera"
                uploadLabel={
                  uploading !== null
                    ? `Laster opp ${uploading} …`
                    : cards + (audioUrl === '' ? 0 : 1) === 0
                      ? '+ Bilde, video eller sang'
                      : '+ Mer'
                }
                accept="image/*,video/*,audio/*,.heic,.heif,.mov,.mp4,.m4a,.mp3,.aac"
                disabled={uploading !== null}
                onPick={upload}
              />
              {gifsEnabled && (
                <button
                  type="button"
                  className="studio__add-button"
                  onClick={() => {
                    setGifOpen(true);
                  }}
                >
                  + GIF
                </button>
              )}
              <span className="studio__drop-hint">eller dra filen inn på luken</span>
            </div>
            {uploadError !== null && <p className="error">{uploadError}</p>}
            {countdownTo !== '' && (
              <div className="door-content__countdown studio__countdown">
                <strong>
                  Nedtelling til{' '}
                  {new Date(countdownTo).toLocaleString('nb-NO', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </strong>
                <input
                  className="studio__inline door-content__countdown-label"
                  value={countdownLabel}
                  placeholder="til vi drar!"
                  onChange={(e) => {
                    setCountdownLabel(e.target.value);
                  }}
                />
              </div>
            )}
          </div>

          {kind === 'friend' && (
            <div className="activity studio-friend">
              <p className="activity__prompt">Hvem lager luken?</p>
              <div className="studio-friend__people">
                {members.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`chip${maker === member.id ? ' chip--on' : ''}`}
                    onClick={() => {
                      setMaker(member.id);
                    }}
                  >
                    {member.name}
                  </button>
                ))}
                <button
                  type="button"
                  className="chip"
                  disabled={members.length === 0}
                  onClick={() => {
                    setMaker(drawFriend());
                  }}
                >
                  Trekk tilfeldig
                </button>
              </div>
              <p className="studio-activity__hint">
                {members.length === 0
                  ? 'Legg til personer under Del først.'
                  : 'Vennen fyller inn luken fra lenken sin. Ingen ser den før den åpner, heller ikke du. Det du skriver her vises bare hvis vennen ikke fyller inn noe.'}
              </p>
            </div>
          )}

          {activity !== null && (
            <ActivityStage
              value={activity}
              onChange={setActivity}
              onUpload={async (file) => (await onUpload(file)).url}
              memberNames={members.map((member) => member.name)}
              wantsSound={kind === 'sound'}
            />
          )}
        </article>

        <aside className="studio__panel">
          <div className="studio__group">
            <label className="studio-setting">
              <span>Dag</span>
              <input
                type="date"
                value={opensOn}
                onChange={(e) => {
                  setOpensOn(e.target.value);
                }}
                required
              />
            </label>
            <div className="studio-setting">
              <span>Åpner</span>
              <div className="studio-segment" role="radiogroup" aria-label="Tidspunkt">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!ownTime}
                  onClick={() => {
                    setOwnTime(false);
                  }}
                >
                  {defaultOpenTime}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={ownTime}
                  onClick={() => {
                    setOwnTime(true);
                  }}
                >
                  Egen tid
                </button>
                <button
                  type="button"
                  aria-label="Tilfeldig tid mellom 10 og 20"
                  title="Tilfeldig tid mellom 10 og 20"
                  onClick={() => {
                    setOwnTime(true);
                    setOpenTime(randomTime());
                  }}
                >
                  Tilfeldig
                </button>
              </div>
              {ownTime && (
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => {
                    setOpenTime(e.target.value);
                  }}
                  required
                />
              )}
            </div>
          </div>

          <div className="studio__group studio__pills">
            {(
              [
                ['Konfetti', confetti, setConfetti],
                ['Gaveinnpakket', featured, setFeatured],
                ['Hemmelig', hidden, setHidden],
              ] as const
            ).map(([label, on, toggle]) => (
              <button
                key={label}
                type="button"
                className={`chip${on ? ' chip--on' : ''}`}
                aria-pressed={on}
                onClick={() => {
                  toggle(!on);
                }}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className={`chip${countdownTo === '' ? '' : ' chip--on'}`}
              aria-pressed={countdownTo !== ''}
              onClick={() => {
                setCountdownTo(
                  countdownTo === ''
                    ? toLocalInput(new Date(Date.now() + 7 * 24 * 3600_000).toISOString())
                    : '',
                );
              }}
            >
              Nedtelling
            </button>
          </div>
          {hidden && (
            <p className="studio-activity__hint">Ingen ser at luken finnes før den åpner.</p>
          )}
          {countdownTo !== '' && (
            <label className="studio-setting">
              <span>Teller ned til</span>
              <input
                type="datetime-local"
                value={countdownTo}
                onChange={(e) => {
                  setCountdownTo(e.target.value);
                }}
              />
            </label>
          )}

          {activity !== null && (
            <div className="studio__group">
              <ActivityExtras
                value={activity}
                onChange={setActivity}
                openTime={time}
                groups={groups}
                telephoneDoors={telephoneDoors}
              />
            </div>
          )}

          <details className="studio__more">
            <summary>Varsel</summary>
            <label className="studio-setting">
              <span>Tittel</span>
              <input
                value={notificationTitle}
                onChange={(e) => {
                  setNotificationTitle(e.target.value);
                }}
                required
                maxLength={80}
              />
            </label>
            <label className="studio-setting">
              <span>Tekst</span>
              <input
                value={notificationBody}
                onChange={(e) => {
                  setNotificationBody(e.target.value);
                }}
                maxLength={200}
              />
            </label>
          </details>

          {error !== null && <p className="error">{error}</p>}
          <div className="studio__actions">
            <button
              className="button button--ghost button--small"
              type="button"
              onClick={() => {
                onPreview(draft());
              }}
            >
              Forhåndsvis
            </button>
            <button
              className="button button--ghost button--small studio__delete"
              type="button"
              disabled={busy}
              onClick={() => {
                void run(onRemove);
              }}
            >
              Slett luke
            </button>
            {onNext !== undefined && (
              <button
                className="button button--small"
                type="button"
                disabled={busy || problem !== null}
                onClick={() => {
                  void run(async () => {
                    await flush();
                    onNext();
                  });
                }}
              >
                Neste luke
              </button>
            )}
          </div>
        </aside>
      </div>

      {picking && (
        <KindPicker
          current={kind}
          onPick={changeKind}
          onClose={() => {
            setPicking(false);
          }}
        />
      )}
      {gifOpen && (
        <GifPicker
          search={searchGifs}
          copy={{ searchGifs: 'Søk etter GIF …', noGifs: 'Ingen GIF-er funnet.', close: 'Lukk' }}
          onClose={() => {
            setGifOpen(false);
          }}
          onPick={(gif) => {
            (imageUrl === '' ? setImageUrl : setSecondImageUrl)(gif.url);
            setGifOpen(false);
          }}
        />
      )}
    </div>
  );
}
