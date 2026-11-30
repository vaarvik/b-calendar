import type { Gif, GifSearch } from '@b-calendar/contracts';

/** No GIF service set up (no GIPHY_API_KEY): searching finds nothing. */
export class NullGifClient implements GifSearch {
  public search(): Promise<Gif[]> {
    return Promise.resolve([]);
  }
}
