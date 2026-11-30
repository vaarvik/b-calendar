import { NotFoundError } from '@b-calendar/contracts';
import type {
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
    private readonly clock: Clock,
  ) {}

  public async execute(input: DoorActivityInput): Promise<ActivityView> {
    const { viewer, door } = await this.doors.locate(input);
    const { activity } = door;
    if (activity === null) {
      throw new NotFoundError('Activity', String(input.number));
    }
    const [members, answers] = await Promise.all([
      this.members.listByCalendar(door.calendarId),
      this.answers.listByDoor(door.id),
    ]);
    return this.presenter.present(
      { ...door, activity },
      viewer.kind === 'member'
        ? { kind: 'member', memberId: viewer.member.id }
        : { kind: 'follower' },
      members,
      answers,
      this.clock.now(),
    );
  }
}
