import type { Door } from '../doors/doors.model.js';
import type { Member } from '../members/members.model.js';
import type { CalendarId, DoorId } from '../shared/shared.model.js';
import type { DoorGift } from './gifts.model.js';

/** Reads what friends wrote behind their doors. */
export interface DoorGiftReader {
  /** The calendar's door gifts; `[]` when there are none. */
  listByCalendar(calendarId: CalendarId): Promise<DoorGift[]>;
}

/** Stores what friends write behind their doors. */
export interface DoorGiftWriter {
  /** Creates the door's gift, or replaces it. */
  upsert(gift: DoorGift): Promise<void>;
}

/** Remembers which friend doors' makers were reminded. */
export interface MakerReminderWriter {
  /** @throws ConflictError when this door's maker was reminded already. */
  create(doorId: DoorId): Promise<void>;
}

/** Puts a friend's content behind a door for those with a link, and says who made it. Pure. */
export interface GiftDoorMapper {
  /**
   * @returns the door with the gift as its content (unchanged without a gift), and the maker:
   * null for the giver's door, else their name (null if they have left the calendar). Nothing of
   * a door reaches anyone before it opens, so the name comes with it.
   */
  map(
    door: Door,
    gift: DoorGift | undefined,
    members: readonly Member[],
  ): { readonly door: Door; readonly maker: { readonly name: string | null } | null };
}
