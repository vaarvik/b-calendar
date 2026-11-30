import type {
  CalendarAccess,
  CalendarAccessAuthenticator,
  Clock,
  DoorGiftReader,
  DoorReader,
  ListMadeDoors,
  MadeDoor,
} from '@b-calendar/contracts';

export class ListMadeDoorsUseCase implements ListMadeDoors {
  public constructor(
    private readonly access: CalendarAccessAuthenticator,
    private readonly doors: DoorReader,
    private readonly gifts: DoorGiftReader,
    private readonly clock: Clock,
  ) {}

  public async execute(input: CalendarAccess): Promise<MadeDoor[]> {
    const viewer = await this.access.authenticate(input);
    if (viewer.kind !== 'member') {
      return [];
    }
    const now = this.clock.now().getTime();
    const [doors, gifts] = await Promise.all([
      this.doors.listByCalendar(viewer.calendar.id),
      this.gifts.listByCalendar(viewer.calendar.id),
    ]);
    return doors
      .filter((door) => door.maker === viewer.member.id)
      .map((door) => ({
        doorId: door.id,
        number: door.number,
        opensAt: door.opensAt,
        opened: door.opensAt.getTime() <= now,
        content: gifts.find((gift) => gift.doorId === door.id)?.content ?? null,
      }));
  }
}
