import { useCallback, useEffect, useState } from 'react';
import { MAKER_SECRET_HOURS } from '@b-calendar/contracts';
import type { CalendarAccess, MadeDoorDto } from '@b-calendar/contracts';
import { useServices } from '../app/services';
import type { CameraCopy, MadeCopy } from '../shared/shared.model';
import { PhotoPicker } from './photo-picker';
import { GifPicker, useGifsEnabled } from './gif-picker';

const WHEN = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
} as const;

interface GifCopy {
  readonly searchGifs: string;
  readonly noGifs: string;
  readonly close: string;
  readonly camera: CameraCopy;
}

/**
 * The doors a member makes for the others: a banner per door at the top of the calendar, and a
 * popup that says what to do, step by step, with the form. The popup opens by itself once per
 * visit while a door is still empty; "Later" leaves the banner. Nothing when they make no door.
 */
export function MadeDoors({
  access,
  copy,
  gifCopy,
}: {
  readonly access: CalendarAccess;
  readonly copy: MadeCopy;
  readonly gifCopy: GifCopy;
}) {
  const { calendars } = useServices();
  const [doors, setDoors] = useState<readonly MadeDoorDto[]>([]);
  // Which door's popup is open, and whether it starts on the explanation or the form.
  const [open, setOpen] = useState<{ readonly doorId: string; readonly intro: boolean } | null>(
    null,
  );
  useEffect(() => {
    calendars.madeDoors(access).then(
      (loaded) => {
        setDoors(loaded);
        const empty = loaded.find((door) => !door.opened && door.content === null);
        if (empty !== undefined) {
          setOpen({ doorId: empty.doorId, intro: true });
        }
      },
      () => undefined,
    );
  }, [calendars, access]);
  const close = useCallback(() => {
    setOpen(null);
  }, []);
  if (doors.length === 0) {
    return null;
  }
  const when = (door: MadeDoorDto) =>
    new Intl.DateTimeFormat(copy.intlLocale, WHEN).format(Date.parse(door.opensAt));
  const shown = open === null ? undefined : doors.find((door) => door.doorId === open.doorId);
  return (
    <section className="made" aria-label={copy.title}>
      {doors.map((door) =>
        door.opened ? (
          <p key={door.doorId} className="made__done">
            {copy.bannerOpened(door.number)}
          </p>
        ) : (
          <div
            key={door.doorId}
            className={`made__banner${door.content === null ? ' made__banner--empty' : ''}`}
          >
            <div className="made__text">
              <span className="made__task">{copy.task}</span>
              <strong>
                {door.content === null ? copy.banner(door.number) : copy.bannerReady(door.number)}
              </strong>
              <span>
                {door.content === null
                  ? copy.bannerEmpty(when(door))
                  : copy.bannerReadyWhen(when(door))}
              </span>
            </div>
            <button
              type="button"
              className={`button${door.content === null ? '' : ' button--ghost'}`}
              onClick={() => {
                setOpen({ doorId: door.doorId, intro: door.content === null });
              }}
            >
              {door.content === null ? copy.start : copy.change}
            </button>
          </div>
        ),
      )}
      {open !== null && shown !== undefined && (
        <MadeDoorSheet
          key={shown.doorId}
          access={access}
          door={shown}
          when={when(shown)}
          intro={open.intro}
          copy={copy}
          gifCopy={gifCopy}
          onClose={close}
          onSaved={(content) => {
            setDoors((current) =>
              current.map((other) =>
                other.doorId === shown.doorId ? { ...other, content } : other,
              ),
            );
          }}
        />
      )}
    </section>
  );
}

/** The popup: first what the task is, then the form; saving keeps it open to say it worked. */
function MadeDoorSheet({
  access,
  door,
  when,
  intro,
  copy,
  gifCopy,
  onClose,
  onSaved,
}: {
  readonly access: CalendarAccess;
  readonly door: MadeDoorDto;
  readonly when: string;
  readonly intro: boolean;
  readonly copy: MadeCopy;
  readonly gifCopy: GifCopy;
  readonly onClose: () => void;
  readonly onSaved: (content: NonNullable<MadeDoorDto['content']>) => void;
}) {
  const { calendars, images } = useServices();
  const [step, setStep] = useState<'intro' | 'form'>(intro ? 'intro' : 'form');
  const [title, setTitle] = useState(door.content?.title ?? '');
  const [message, setMessage] = useState(door.content?.message ?? '');
  const [imageUrl, setImageUrl] = useState<string | null>(door.content?.imageUrl ?? null);
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'failed'>('idle');
  const [pickingGif, setPickingGif] = useState(false);
  const gifsEnabled = useGifsEnabled();
  const searchGifs = useCallback(
    (query: string) => calendars.gifs(access, query),
    [calendars, access],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={copy.banner(door.number)}>
      <button className="sheet__backdrop" aria-label={copy.close} onClick={onClose} />
      <div className="sheet__panel made__sheet">
        <div className="sheet__header">
          <span className="sheet__number">{copy.task}</span>
          <button className="sheet__close" onClick={onClose} aria-label={copy.close}>
            ✕
          </button>
        </div>
        {step === 'intro' ? (
          <div className="made__intro-step">
            <h2 className="made__heading">{copy.popupTitle}</h2>
            <p className="made__lead">{copy.popupLead(door.number, when)}</p>
            <ol className="made__steps">
              {copy.steps.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="made__secret">{copy.secret(MAKER_SECRET_HOURS)}</p>
            <div className="made__actions">
              <button type="button" className="button button--ghost" onClick={onClose}>
                {copy.later}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => {
                  setStep('form');
                }}
              >
                {copy.start}
              </button>
            </div>
          </div>
        ) : (
          <form
            className="made__form"
            onSubmit={(event) => {
              event.preventDefault();
              setState('busy');
              const content = { title: title.trim(), message, imageUrl };
              calendars.writeMadeDoor(access, door.doorId, content).then(
                () => {
                  setState('saved');
                  onSaved(content);
                },
                () => {
                  setState('failed');
                },
              );
            }}
          >
            <h2 className="made__heading">{copy.banner(door.number)}</h2>
            <p className="made__lead">{copy.bannerReadyWhen(when)}</p>
            <label className="field">
              {copy.doorTitle}
              <input
                value={title}
                maxLength={120}
                placeholder={copy.titlePlaceholder}
                onChange={(event) => {
                  setTitle(event.target.value);
                  setState('idle');
                }}
              />
            </label>
            <label className="field">
              {copy.message}
              <textarea
                value={message}
                rows={5}
                maxLength={5000}
                placeholder={copy.messagePlaceholder}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setState('idle');
                }}
              />
            </label>
            {imageUrl !== null && <img className="made__image" src={imageUrl} alt="" />}
            <div className="made__media">
              <PhotoPicker
                copy={gifCopy.camera}
                facing="environment"
                disabled={state === 'busy'}
                onPick={(file) => {
                  setState('busy');
                  images
                    .resize(file, 1600)
                    .then((resized) => calendars.uploadPhoto(access, resized))
                    .then(
                      (url) => {
                        setImageUrl(url);
                        setState('idle');
                      },
                      () => {
                        setState('failed');
                      },
                    );
                }}
              />
              {gifsEnabled && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => {
                    setPickingGif(true);
                  }}
                >
                  GIF
                </button>
              )}
              {imageUrl !== null && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => {
                    setImageUrl(null);
                    setState('idle');
                  }}
                >
                  {copy.removePhoto}
                </button>
              )}
            </div>
            {state === 'saved' && <p className="made__saved">{copy.saved}</p>}
            {state === 'failed' && <p className="error">{copy.failed}</p>}
            <div className="made__actions">
              {state === 'saved' ? (
                <button type="button" className="button" onClick={onClose}>
                  {copy.done}
                </button>
              ) : (
                <button
                  className="button"
                  type="submit"
                  disabled={state === 'busy' || title.trim() === ''}
                >
                  {copy.save}
                </button>
              )}
            </div>
            {pickingGif && (
              <GifPicker
                search={searchGifs}
                copy={gifCopy}
                onClose={() => {
                  setPickingGif(false);
                }}
                onPick={(gif) => {
                  setImageUrl(gif.url);
                  setPickingGif(false);
                  setState('idle');
                }}
              />
            )}
          </form>
        )}
      </div>
    </div>
  );
}
