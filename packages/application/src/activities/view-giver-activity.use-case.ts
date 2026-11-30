import { NotFoundError } from '@b-calendar/contracts';
import type {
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
    private readonly clock: Clock,
  ) {}

  public async execute(input: { readonly doorId: DoorId }): Promise<ActivityView> {
    const door = await this.doors.getById(input.doorId);
    const { activity } = door;
    if (activity === null) {
      throw new NotFoundError('Activity', input.doorId);
    }
    const [members, answers] = await Promise.all([
      this.members.listByCalendar(door.calendarId),
      this.answers.listByDoor(door.id),
    ]);
    return this.presenter.present(
      { ...door, activity },
      { kind: 'giver' },
      members,
      answers,
      this.clock.now(),
    );
  }
}
