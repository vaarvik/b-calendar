import { NotFoundError } from '@b-calendar/contracts';
import type {
  TelephoneChainLoader,
  MeetupLoader,
  ActivityAnswerReader,
  ActivityPresenter,
  ActivityView,
  Clock,
  DoorId,
  DoorReader,
  MemberReader,
  ViewGiverActivity,
} from '@b-calendar/contracts';

export class ViewGiverActivityUseCase implements ViewGiverActivity {
  public constructor(
    private readonly doors: DoorReader,
    private readonly members: MemberReader,
    private readonly answers: ActivityAnswerReader,
    private readonly presenter: ActivityPresenter,
    private readonly chains: TelephoneChainLoader,
    private readonly meetups: MeetupLoader,
    private readonly clock: Clock,
  ) {}

  public async execute(input: { readonly doorId: DoorId }): Promise<ActivityView> {
    const door = await this.doors.getById(input.doorId);
    const { activity } = door;
    if (activity === null) {
      throw new NotFoundError('Activity', input.doorId);
    }
    const [members, answers, chain] = await Promise.all([
      this.members.listByCalendar(door.calendarId),
      this.answers.listByDoor(door.id),
      this.chains.load({ ...door, activity }),
    ]);
    return this.presenter.present(
      { ...door, activity },
      { kind: 'giver' },
      members,
      answers,
      this.clock.now(),
      chain,
      await this.meetups.load({ ...door, activity }, answers),
    );
  }
}
