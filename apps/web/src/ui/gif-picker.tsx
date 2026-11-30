import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Gif } from '@b-calendar/contracts';
import { useServices } from '../app/services';

export interface GifPickerCopy {
  readonly searchGifs: string;
  readonly noGifs: string;
  readonly close: string;
}

interface GifPickerProps {
  readonly search: (query: string) => Promise<readonly Gif[]>;
  readonly onPick: (gif: Gif) => void;
  readonly onClose: () => void;
  readonly copy: GifPickerCopy;
}

/** Waits this long after typing stops before searching. */
const TYPING_MS = 350;

/** A sheet to search Giphy and tap a GIF, what is popular before anything is typed. */
export function GifPicker({ search, onPick, onClose, copy }: GifPickerProps) {
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState<readonly Gif[] | null>(null);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      search(query).then(
        (found) => {
          if (current) {
            setGifs(found);
          }
        },
        () => {
          if (current) {
            setGifs([]);
          }
        },
      );
    }, TYPING_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [query, search]);

  // On the page itself: a door sheet's transform would otherwise hold it inside the sheet.
  return createPortal(
    <div className="gif-picker" role="dialog" aria-label={copy.searchGifs}>
      <button
        type="button"
        className="gif-picker__backdrop"
        aria-label={copy.close}
        onClick={onClose}
      />
      <div className="gif-picker__sheet">
        <div className="gif-picker__top">
          <input
            className="gif-picker__search"
            value={query}
            autoFocus
            placeholder={copy.searchGifs}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
          <button type="button" className="button button--ghost button--small" onClick={onClose}>
            {copy.close}
          </button>
        </div>
        <div className="gif-picker__grid">
          {gifs?.map((gif) => (
            <button
              key={gif.id}
              type="button"
              className="gif-picker__gif"
              onClick={() => {
                onPick(gif);
              }}
            >
              <img src={gif.previewUrl} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        {gifs !== null && gifs.length === 0 && <p className="admin__muted">{copy.noGifs}</p>}
        <p className="gif-picker__credit">Powered by GIPHY</p>
      </div>
    </div>,
    document.body,
  );
}

/** Whether the server can search GIFs, asked once where GIFs can be picked. */
export function useGifsEnabled(): boolean {
  const { calendars } = useServices();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    calendars.gifsEnabled().then(setEnabled, () => undefined);
  }, [calendars]);
  return enabled;
}
