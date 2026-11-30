import type { CalendarAccess } from '../calendars/calendars.model.js';
import type { Gif } from './gifs.model.js';

/** A member looks for a GIF to post. */
export interface SearchGifs {
  /**
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws WatchOnlyError on the follower link.
   */
  execute(input: CalendarAccess & { readonly query: string }): Promise<Gif[]>;
}

/** The giver looks for a GIF for a door or a comment. */
export interface SearchGiverGifs {
  execute(input: { readonly query: string }): Promise<Gif[]>;
}
