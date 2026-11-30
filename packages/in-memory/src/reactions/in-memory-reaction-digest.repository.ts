import { ConflictError } from '@b-calendar/contracts';
import type { CalendarId, ReactionDigestWriter } from '@b-calendar/contracts';

/** The days whose evening notification went out, in a set. */
export class InMemoryReactionDigestRepository implements ReactionDigestWriter {
  private readonly days = new Set<string>();

  public create(calendarId: CalendarId, day: string): Promise<void> {
    const key = `${calendarId}/${day}`;
    if (this.days.has(key)) {
      return Promise.reject(new ConflictError(`The digest of ${day} was sent.`));
    }
    this.days.add(key);
    return Promise.resolve();
  }
}
