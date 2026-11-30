import { useCallback, useEffect, useState } from 'react';
import type { CalendarAccess, MadeDoorDto } from '@b-calendar/contracts';
import { useServices } from '../app/services';
import type { MadeCopy } from '../shared/shared.model';
import { GifPicker, useGifsEnabled } from './gif-picker';

const WHEN = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

/** The doors a member makes for the others, each with its own little form; nothing when none. */
export function MadeDoors({
  access,
  copy,
  gifCopy,
}: {
  readonly access: CalendarAccess;
  readonly copy: MadeCopy;
  readonly gifCopy: {
    readonly searchGifs: string;
    readonly noGifs: string;
    readonly close: string;
  };
}) {
  const { calendars } = useServices();
  const [doors, setDoors] = useState<readonly MadeDoorDto[]>([]);
  useEffect(() => {
    calendars.madeDoors(access).then(setDoors, () => undefined);
  }, [calendars, access]);
  if (doors.length === 0) {
    return null;
  }
  return (
    <section className="made" aria-label={copy.title}>
      <h2 className="made__title">{copy.title}</h2>
      <p className="made__intro">{copy.intro}</p>
      {doors.map((door) => (
        <MadeDoorForm key={door.doorId} access={access} door={door} copy={copy} gifCopy={gifCopy} />
      ))}
    </section>
  );
}

function MadeDoorForm({
  access,
  door,
  copy,
  gifCopy,
}: {
  readonly access: CalendarAccess;
  readonly door: MadeDoorDto;
  readonly copy: MadeCopy;
  readonly gifCopy: {
    readonly searchGifs: string;
    readonly noGifs: string;
    readonly close: string;
  };
}) {
  const { calendars, images } = useServices();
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
  const heading = copy.door(door.number, WHEN.format(Date.parse(door.opensAt)));

  if (door.opened) {
    return (
      <article className="made__door made__door--opened">
        <h3>{heading}</h3>
        <p className="made__intro">{copy.opened}</p>
      </article>
    );
  }
  return (
    <form
      className="made__door"
      onSubmit={(event) => {
        event.preventDefault();
        setState('busy');
        calendars
          .writeMadeDoor(access, door.doorId, { title: title.trim(), message, imageUrl })
          .then(
            () => {
              setState('saved');
            },
            () => {
              setState('failed');
            },
          );
      }}
    >
      <h3>
        {heading}
        {door.content === null && state !== 'saved' && (
          <span className="made__empty"> · {copy.empty}</span>
        )}
      </h3>
      <label className="field">
        {copy.doorTitle}
        <input
          value={title}
          maxLength={120}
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
          rows={4}
          maxLength={5000}
          onChange={(event) => {
            setMessage(event.target.value);
            setState('idle');
          }}
        />
      </label>
      {imageUrl !== null && <img className="made__image" src={imageUrl} alt="" />}
      <div className="made__actions">
        <label className="button button--ghost button--small">
          {copy.addPhoto}
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file !== undefined) {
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
              }
            }}
          />
        </label>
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
        <button className="button" type="submit" disabled={state === 'busy' || title.trim() === ''}>
          {state === 'saved' ? copy.saved : copy.save}
        </button>
      </div>
      {state === 'failed' && <p className="error">{copy.failed}</p>}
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
  );
}
