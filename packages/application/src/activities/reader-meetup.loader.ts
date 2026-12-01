import type {
  ActivityAnswer,
  CalendarReader,
  Door,
  DoorActivitySettings,
  MeetupLoader,
  MeetupResolver,
} from '@b-calendar/contracts';

/** Looks up the door's calendar for its time zone, then asks the resolver. */
export class ReaderMeetupLoader implements MeetupLoader {
  public constructor(
    private readonly calendars: CalendarReader,
    private readonly resolver: MeetupResolver,
  ) {}

  public async load(
    door: Door & { readonly activity: DoorActivitySettings },
    answers: readonly ActivityAnswer[],
  ): Promise<Date | null> {
    const { activity } = door.activity;
    if (activity.kind !== 'choice' || activity.meetup === null) {
      return null;
    }
    const calendar = await this.calendars.getById(door.calendarId);
    return this.resolver.resolve(door, answers, calendar.timeZone);
  }
}
