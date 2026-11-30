import type { SearchGifs, SearchGiverGifs } from '@b-calendar/contracts';

/** Everything about GIFs over HTTP. */
export interface GifUseCases {
  readonly searchGifs: SearchGifs;
  readonly searchGiverGifs: SearchGiverGifs;
}
