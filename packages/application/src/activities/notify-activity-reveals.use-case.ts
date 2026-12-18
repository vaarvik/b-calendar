import { ConflictError } from '@b-calendar/contracts';
import type {
  ActivityRevealWriter,
  CalendarReader,
  Clock,
  DoorReader,
  Logger,
  NotifyActivityReveals,
  NotifyActivityRevealsOutput,
  PushMessageFactory,
  PushSender,
  SubscriptionReader,
  SubscriptionWriter,
} from '@b-calendar/contracts';

export interface NotifyActivityRevealsUseCaseConfig {
  /** A reveal announced later than this is marked, not sent: old news. */
  readonly graceMinutes: number;
}

export class NotifyActivityRevealsUseCase implements NotifyActivityReveals {
  public constructor(
    private readonly doors: DoorReader,
    private readonly reveals: ActivityRevealWriter,
    private readonly calendars: CalendarReader,
    private readonly subscriptionReader: SubscriptionReader,
    private readonly subscriptionWriter: SubscriptionWriter,
    private readonly push: PushSender,
    private readonly messages: PushMessageFactory,
    private readonly clock: Clock,
    private readonly logger: Logger,
    private readonly config: NotifyActivityRevealsUseCaseConfig,
  ) {}

  public async execute(): Promise<NotifyActivityRevealsOutput> {
    const now = this.clock.now().getTime();
    let sent = 0;
    for (const door of await this.doors.listWithActivity()) {
      const { activity } = door;
      const revealAt = door.opensAt.getTime() + activity.revealAfterMinutes * 60_000;
      if (revealAt > now) {
        continue;
      }
      try {
        // Marked first: at most one announcement per door, even if sending crashes.
        await this.reveals.create(door.id);
      } catch (error) {
        if (error instanceof ConflictError) {
          continue;
        }
        throw error;
      }
      if (now - revealAt > this.config.graceMinutes * 60_000) {
        continue;
      }
      const calendar = await this.calendars.getById(door.calendarId);
      const message = this.messages.activityRevealed(calendar, door);
      for (const subscription of await this.subscriptionReader.listByCalendar(calendar.id)) {
        const outcome = await this.push.send(subscription, message);
        if (outcome === 'gone') {
          await this.subscriptionWriter.remove(subscription.id);
        } else if (outcome === 'failed') {
          this.logger.warn('A reveal notification failed', {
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
