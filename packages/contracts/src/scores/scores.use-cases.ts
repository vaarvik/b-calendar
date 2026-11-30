import type { CalendarAccess } from '../calendars/calendars.model.js';
import type { CalendarId } from '../shared/shared.model.js';
import type { Scoreboard } from './scores.model.js';

/** Everyone with a link sees the calendar's lists. */
export interface ViewScoreboard {
  /** @throws UnauthenticatedError when the slug or the key is wrong. */
  execute(input: CalendarAccess): Promise<Scoreboard>;
}

/** The giver sees the lists of one of their calendars. */
export interface ViewGiverScoreboard {
  /** @throws NotFoundError when the calendar does not exist. */
  execute(input: { readonly calendarId: CalendarId }): Promise<Scoreboard>;
}
