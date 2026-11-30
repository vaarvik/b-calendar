import type { Gif } from './gifs.model.js';

/** Searches a GIF service. */
export interface GifSearch {
  /**
   * @param query words to search for; empty for what is popular now.
   * @returns at most `limit` GIFs, best first; `[]` when the service fails.
   */
  search(query: string, limit: number): Promise<Gif[]>;
}
