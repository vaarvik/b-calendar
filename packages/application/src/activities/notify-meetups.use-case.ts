import { ConflictError } from '@b-calendar/contracts';
import type {
  ActivityAnswerReader,
  ActivityMeetupWriter,
  CalendarReader,
  Clock,
  DoorReader,
  Logger,
  MeetupResolver,
  NotifyMeetups,
  NotifyMeetupsOutput,
  PushMessageFactory,
  PushSender,
  SubscriptionReader,
  SubscriptionWriter,
} from '@b-calendar/contracts';

export interface NotifyMeetupsUseCaseConfig {
  /** A meetup announced later than this is marked, not sent: it is over. */
  readonly graceMinutes: number;
}

export class NotifyMeetupsUseCase implements NotifyMeetups {
  public constructor(
    private readonly doors: DoorReader,
    private readonly answers: ActivityAnswerReader,
    private readonly meetups: ActivityMeetupWriter,
    private readonly resolver: MeetupResolver,
    private readonly calendars: CalendarReader,
    private readonly subscriptionReader: SubscriptionReader,
    private readonly subscriptionWriter: SubscriptionWriter,
    private readonly push: PushSender,
    private readonly messages: PushMessageFactory,
    private readonly clock: Clock,
    private readonly logger: Logger,
    private readonly config: NotifyMeetupsUseCaseConfig,
  ) {}

  public async execute(): Promise<NotifyMeetupsOutput> {
    const now = this.clock.now().getTime();
    let sent = 0;
    for (const door of await this.doors.listWithActivity()) {
      const { activity, revealAfterMinutes } = door.activity;
      const revealAt = door.opensAt.getTime() + revealAfterMinutes * 60_000;
      if (activity.kind !== 'choice' || activity.meetup === null || revealAt > now) {
        continue;
      }
      const calendar = await this.calendars.getById(door.calendarId);
      const at = this.resolver.resolve(
        door,
        await this.answers.listByDoor(door.id),
        calendar.timeZone,
      );
      if (at === null || at.getTime() > now) {
        continue;
      }
      try {
        // Marked first: at most one push per meetup, even if sending crashes.
        await this.meetups.create(door.id);
      } catch (error) {
        if (error instanceof ConflictError) {
          continue;
        }
        throw error;
      }
      if (now - at.getTime() > this.config.graceMinutes * 60_000) {
        continue;
      }
      const message = this.messages.meetupStarting(calendar, door, activity.meetup.what);
      for (const subscription of await this.subscriptionReader.listByCalendar(calendar.id)) {
        const outcome = await this.push.send(subscription, message);
        if (outcome === 'gone') {
          await this.subscriptionWriter.remove(subscription.id);
        } else if (outcome === 'failed') {
          this.logger.warn('A meetup notification failed', {
            doorId: door.id,
            subscriptionId: subscription.id,
          });
        }
      }
      sent += 1;
    }
    return { sent };
  }
}
