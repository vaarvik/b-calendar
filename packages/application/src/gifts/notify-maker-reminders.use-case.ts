import { ConflictError } from '@b-calendar/contracts';
import type {
  CalendarReader,
  Clock,
  DoorGiftReader,
  DoorReader,
  MakerReminderWriter,
  MemberNotifier,
  NotifyMakerReminders,
  NotifyMakerRemindersOutput,
  PushMessageFactory,
} from '@b-calendar/contracts';

/** The day before: a friend door that opens within this long and is still empty. */
const AHEAD_MS = 24 * 3_600_000;

export class NotifyMakerRemindersUseCase implements NotifyMakerReminders {
  public constructor(
    private readonly doors: DoorReader,
    private readonly gifts: DoorGiftReader,
    private readonly reminders: MakerReminderWriter,
    private readonly calendars: CalendarReader,
    private readonly notifier: MemberNotifier,
    private readonly messages: PushMessageFactory,
    private readonly clock: Clock,
  ) {}

  public async execute(): Promise<NotifyMakerRemindersOutput> {
    const now = this.clock.now().getTime();
    let sent = 0;
    for (const door of await this.doors.listWithMaker()) {
      const until = door.opensAt.getTime() - now;
      if (door.maker === null || until <= 0 || until > AHEAD_MS) {
        continue;
      }
      const gifts = await this.gifts.listByCalendar(door.calendarId);
      if (gifts.some((gift) => gift.doorId === door.id)) {
        continue;
      }
      try {
        // Marked first: at most one reminder per door, even if sending crashes.
        await this.reminders.create(door.id);
      } catch (error) {
        if (error instanceof ConflictError) {
          continue;
        }
        throw error;
      }
      const calendar = await this.calendars.getById(door.calendarId);
      await this.notifier.notify(calendar, door.maker, this.messages.makerReminder(calendar, door));
      sent += 1;
    }
    return { sent };
  }
}
