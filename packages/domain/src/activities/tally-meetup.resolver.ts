import type {
  ActivityAnswer,
  DoorActivitySettings,
  Door,
  DoorScheduleCalculator,
  MeetupResolver,
} from '@b-calendar/contracts';

const DAY = 86_400_000;

/**
 * Counts the votes for each time; the most picked wins, a tie goes to the earliest. The meetup is
 * on the day the door opens, or the day after when that time comes before the answers are out.
 */
export class TallyMeetupResolver implements MeetupResolver {
  public constructor(private readonly schedule: DoorScheduleCalculator) {}

  public resolve(
    door: Door & { readonly activity: DoorActivitySettings },
    answers: readonly ActivityAnswer[],
    timeZone: string,
  ): Date | null {
    const { activity, revealAfterMinutes } = door.activity;
    if (activity.kind !== 'choice' || activity.meetup === null) {
      return null;
    }
    const counts = activity.options.map((option) => ({
      option,
      count: answers.filter((answer) => answer.choice === option).length,
    }));
    const [winner] = counts
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count || a.option.localeCompare(b.option));
    if (winner === undefined) {
      return null;
    }
    const sameDay = this.schedule.opensAt(door.opensOn, winner.option, timeZone);
    const revealAt = door.opensAt.getTime() + revealAfterMinutes * 60_000;
    if (sameDay.getTime() >= revealAt) {
      return sameDay;
    }
    const nextDay = new Date(Date.parse(`${door.opensOn}T12:00:00Z`) + DAY)
      .toISOString()
      .slice(0, 10);
    return this.schedule.opensAt(nextDay, winner.option, timeZone);
  }
}
