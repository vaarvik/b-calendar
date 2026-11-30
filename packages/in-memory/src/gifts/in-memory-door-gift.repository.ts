import type {
  CalendarId,
  DoorGift,
  DoorGiftReader,
  DoorGiftWriter,
  DoorId,
  DoorReader,
} from '@b-calendar/contracts';

/** Door gifts in a map by door. Finds a calendar's through the doors. */
export class InMemoryDoorGiftRepository implements DoorGiftReader, DoorGiftWriter {
  private readonly rows = new Map<DoorId, DoorGift>();

  public constructor(private readonly doors: DoorReader) {}

  public async listByCalendar(calendarId: CalendarId): Promise<DoorGift[]> {
    const doorIds = new Set((await this.doors.listByCalendar(calendarId)).map((door) => door.id));
    return [...this.rows.values()]
      .filter((gift) => doorIds.has(gift.doorId))
      .map((gift) => structuredClone(gift));
  }

  public upsert(gift: DoorGift): Promise<void> {
    this.rows.set(gift.doorId, structuredClone(gift));
    return Promise.resolve();
  }
}
