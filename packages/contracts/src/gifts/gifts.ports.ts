import type { Door, GiverPost } from '../doors/doors.model.js';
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
   * @returns the door with the gift as its content, and the maker: their name (null if they
   * have left the calendar). Without a gift, or on the giver's door, the door as it is and null. Nothing of
   * a door reaches anyone before it opens, so the name comes with it. With a gift, also the
   * giver's own post, which the door shows first.
   */
  map(
    door: Door,
    gift: DoorGift | undefined,
    members: readonly Member[],
  ): {
    readonly door: Door;
    readonly maker: { readonly name: string | null } | null;
    readonly giverPost: GiverPost | null;
  };
}
