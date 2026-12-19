import type {
  RecipientDoor,
  DoorGiftReader,
  GiftDoorMapper,
  MemberReader,
  CalendarAccess,
  CalendarAccessAuthenticator,
  Clock,
  DoorOpeningReader,
  DoorReader,
  RecipientCalendar,
  RecipientDoorPresenter,
  ViewCalendar,
} from '@b-calendar/contracts';

export class ViewCalendarUseCase implements ViewCalendar {
  public constructor(
    private readonly access: CalendarAccessAuthenticator,
    private readonly doors: DoorReader,
    private readonly openings: DoorOpeningReader,
    private readonly presenter: RecipientDoorPresenter,
    private readonly gifts: DoorGiftReader,
    private readonly members: MemberReader,
    private readonly mapper: GiftDoorMapper,
    private readonly clock: Clock,
  ) {}

  public async execute(input: CalendarAccess): Promise<RecipientCalendar> {
    const viewer = await this.access.authenticate(input);
    const { calendar } = viewer;
    const now = this.clock.now();
    const [doors, openings, gifts, members] = await Promise.all([
      this.doors.listByCalendar(calendar.id),
      viewer.kind === 'member' ? this.openings.listByMember(viewer.member.id) : [],
      this.gifts.listByCalendar(calendar.id),
      this.members.listByCalendar(calendar.id),
    ]);
    const openedAt = new Map(openings.map((opening) => [opening.doorId, opening.openedAt]));
    return {
      viewer: viewer.kind,
      name: viewer.kind === 'member' ? viewer.member.name : null,
      memberId: viewer.kind === 'member' ? viewer.member.id : null,
      slug: calendar.slug,
      title: calendar.title,
      theme: calendar.theme,
      locale: calendar.locale,
      now,
      doors: doors.flatMap((door): RecipientDoor[] => {
        // A friend door shows what its maker wrote, once opened.
        const gift = gifts.find((candidate) => candidate.doorId === door.id);
        const { door: shown, maker, giverPost } = this.mapper.map(door, gift, members);
        const presented = this.presenter.present(shown, now, openedAt.get(door.id) ?? null);
        if (presented === null) {
          return [];
        }
        return presented.state === 'opened'
          ? [{ ...presented, content: { ...presented.content, maker, giverPost } }]
          : [presented];
      }),
    };
  }
}
