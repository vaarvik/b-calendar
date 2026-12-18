import type {
  CalendarId,
  Clock,
  Door,
  DoorActivitySettings,
  DoorGift,
  DoorGiftReader,
  DoorId,
  DoorReader,
} from '@b-calendar/contracts';

type ActivityDoor = Door & { readonly activity: DoorActivitySettings };

/**
 * Published doors, with a friend door carrying the challenge its maker set once it has opened:
 * answers, reveals, pushes and points then work on it like on any door. Before it opens nothing
 * changes, so not even the giver sees what the friend made.
 */
export class GiftActivityDoorReader implements DoorReader {
  public constructor(
    private readonly doors: DoorReader,
    private readonly gifts: DoorGiftReader,
    private readonly clock: Clock,
  ) {}

  public async getById(id: DoorId): Promise<Door> {
    const door = await this.doors.getById(id);
    return door.maker === null ? door : this.withGift(door, await this.giftsOf(door.calendarId));
  }

  public async listByCalendar(calendarId: CalendarId): Promise<Door[]> {
    const doors = await this.doors.listByCalendar(calendarId);
    if (doors.every((door) => door.maker === null)) {
      return doors;
    }
    const gifts = await this.giftsOf(calendarId);
    return doors.map((door) => this.withGift(door, gifts));
  }

  public async listWithActivity(): Promise<ActivityDoor[]> {
    const [withActivity, withMaker] = await Promise.all([
      this.doors.listWithActivity(),
      this.doors.listWithMaker(),
    ]);
    const gifts = new Map<CalendarId, ReadonlyMap<DoorId, DoorGift>>();
    for (const calendarId of new Set(withMaker.map((door) => door.calendarId))) {
      gifts.set(calendarId, await this.giftsOf(calendarId));
    }
    const made = withMaker.map((door) => this.withGift(door, gifts.get(door.calendarId)));
    const changed = new Map(made.map((door) => [door.id, door]));
    const all = [
      ...withActivity.map((door) => changed.get(door.id) ?? door),
      ...made.filter((door) => !withActivity.some((other) => other.id === door.id)),
    ];
    return all.filter((door): door is ActivityDoor => door.activity !== null);
  }

  public listWithMaker(): Promise<Door[]> {
    return this.doors.listWithMaker();
  }

  public listUnnotified(at: Date): Promise<Door[]> {
    return this.doors.listUnnotified(at);
  }

  private async giftsOf(calendarId: CalendarId): Promise<ReadonlyMap<DoorId, DoorGift>> {
    const gifts = await this.gifts.listByCalendar(calendarId);
    return new Map(gifts.map((gift) => [gift.doorId, gift]));
  }

  private withGift(door: Door, gifts: ReadonlyMap<DoorId, DoorGift> | undefined): Door {
    const activity = gifts?.get(door.id)?.content.activity ?? null;
    if (door.maker === null || activity === null) {
      return door;
    }
    return this.clock.now().getTime() < door.opensAt.getTime() ? door : { ...door, activity };
  }
}
