import { ConflictError, NotFoundError } from '@b-calendar/contracts';
import type {
  CalendarId,
  CalendarReader,
  Clock,
  DoorCommentReader,
  DoorReader,
  Logger,
  NotifyReactionDigests,
  NotifyReactionDigestsOutput,
  PushMessageFactory,
  PushSender,
  Reaction,
  ReactionDigestDecider,
  ReactionDigestWriter,
  ReactionReader,
  SubscriptionReader,
  SubscriptionWriter,
} from '@b-calendar/contracts';

/** A calendar's day, in any time zone, fits in the last 26 hours. */
const LOOK_BACK_MS = 26 * 3_600_000;

export class NotifyReactionDigestsUseCase implements NotifyReactionDigests {
  public constructor(
    private readonly reactions: ReactionReader,
    private readonly digests: ReactionDigestWriter,
    private readonly calendars: CalendarReader,
    private readonly doors: DoorReader,
    private readonly comments: DoorCommentReader,
    private readonly subscriptionReader: SubscriptionReader,
    private readonly subscriptionWriter: SubscriptionWriter,
    private readonly push: PushSender,
    private readonly decider: ReactionDigestDecider,
    private readonly messages: PushMessageFactory,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  public async execute(): Promise<NotifyReactionDigestsOutput> {
    const now = this.clock.now();
    const byCalendar = new Map<CalendarId, Reaction[]>();
    for (const reaction of await this.reactions.listSince(new Date(now.getTime() - LOOK_BACK_MS))) {
      byCalendar.set(reaction.calendarId, [
        ...(byCalendar.get(reaction.calendarId) ?? []),
        reaction,
      ]);
    }
    let sent = 0;
    for (const [calendarId, reactions] of byCalendar) {
      const calendar = await this.calendars.getById(calendarId);
      const digest = this.decider.decide(calendar, reactions, now);
      if (digest === null) {
        continue;
      }
      try {
        // Marked first: at most one note per calendar and day, even if sending crashes.
        await this.digests.create(calendar.id, digest.day);
      } catch (error) {
        if (error instanceof ConflictError) {
          continue;
        }
        throw error;
      }
      let door, comment;
      try {
        door = await this.doors.getById(digest.doorId);
        comment = digest.commentId === null ? null : await this.comments.getById(digest.commentId);
      } catch (error) {
        // Removed since: nothing left to point at, so no note today.
        if (error instanceof NotFoundError) {
          continue;
        }
        throw error;
      }
      const message = this.messages.reactionDigest(calendar, door, comment, digest.count);
      for (const subscription of await this.subscriptionReader.listByCalendar(calendar.id)) {
        const outcome = await this.push.send(subscription, message);
        if (outcome === 'gone') {
          await this.subscriptionWriter.remove(subscription.id);
        } else if (outcome === 'failed') {
          this.logger.warn('A reaction digest failed', {
            calendarId: calendar.id,
            subscriptionId: subscription.id,
          });
        }
      }
      sent += 1;
    }
    return { sent };
  }
}
