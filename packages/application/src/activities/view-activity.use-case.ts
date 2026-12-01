import { NotFoundError } from '@b-calendar/contracts';
import type {
  TelephoneChainLoader,
  MeetupLoader,
  ActivityAnswerReader,
  ActivityPresenter,
  ActivityView,
  Clock,
  DoorActivityInput,
  MemberReader,
  OpenedDoorLocator,
  ViewActivity,
} from '@b-calendar/contracts';

export class ViewActivityUseCase implements ViewActivity {
  public constructor(
    private readonly doors: OpenedDoorLocator,
    private readonly members: MemberReader,
    private readonly answers: ActivityAnswerReader,
    private readonly presenter: ActivityPresenter,
    private readonly chains: TelephoneChainLoader,
    private readonly meetups: MeetupLoader,
    private readonly clock: Clock,
  ) {}

  public async execute(input: DoorActivityInput): Promise<ActivityView> {
    const { viewer, door } = await this.doors.locate(input);
    const { activity } = door;
    if (activity === null) {
      throw new NotFoundError('Activity', String(input.number));
    }
    const [members, answers, chain] = await Promise.all([
      this.members.listByCalendar(door.calendarId),
      this.answers.listByDoor(door.id),
      this.chains.load({ ...door, activity }),
    ]);
    return this.presenter.present(
      { ...door, activity },
      viewer.kind === 'member'
        ? { kind: 'member', memberId: viewer.member.id }
        : { kind: 'follower' },
      members,
      answers,
      this.clock.now(),
      chain,
      await this.meetups.load({ ...door, activity }, answers),
    );
  }
}
