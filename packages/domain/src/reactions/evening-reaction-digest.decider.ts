import type {
  Calendar,
  Reaction,
  ReactionDigest,
  ReactionDigestDecider,
} from '@b-calendar/contracts';

export interface EveningReactionDigestDeciderConfig {
  /** The hour of the day, in the calendar's time zone, from which the day's note goes out. */
  readonly hour: number;
}

/**
 * From the evening hour until midnight, in the calendar's time zone: the door or comment with the
 * most reactions that day. A tie goes to the one that got there first.
 */
export class EveningReactionDigestDecider implements ReactionDigestDecider {
  private readonly formats = new Map<string, Intl.DateTimeFormat>();

  public constructor(private readonly config: EveningReactionDigestDeciderConfig) {}

  public decide(
    calendar: Calendar,
    reactions: readonly Reaction[],
    now: Date,
  ): ReactionDigest | null {
    const today = this.wallClock(now, calendar.timeZone);
    if (today.hour < this.config.hour) {
      return null;
    }
    const counts = new Map<string, { reaction: Reaction; count: number; reachedAt: number }>();
    for (const reaction of reactions) {
      if (
        reaction.calendarId !== calendar.id ||
        this.wallClock(reaction.createdAt, calendar.timeZone).day !== today.day
      ) {
        continue;
      }
      const key = `${reaction.doorId}/${reaction.commentId ?? ''}`;
      const known = counts.get(key);
      counts.set(key, {
        reaction: known?.reaction ?? reaction,
        count: (known?.count ?? 0) + 1,
        reachedAt: reaction.createdAt.getTime(),
      });
    }
    let top: { reaction: Reaction; count: number; reachedAt: number } | null = null;
    for (const candidate of counts.values()) {
      if (
        top === null ||
        candidate.count > top.count ||
        (candidate.count === top.count && candidate.reachedAt < top.reachedAt)
      ) {
        top = candidate;
      }
    }
    return top === null
      ? null
      : {
          day: today.day,
          doorId: top.reaction.doorId,
          commentId: top.reaction.commentId,
          count: top.count,
        };
  }

  /** `en-CA` writes `2026-12-01, 20`. */
  private wallClock(instant: Date, timeZone: string): { day: string; hour: number } {
    const text = this.format(timeZone).format(instant);
    return { day: text.slice(0, 10), hour: Number(text.slice(12, 14)) };
  }

  private format(timeZone: string): Intl.DateTimeFormat {
    const cached = this.formats.get(timeZone);
    if (cached !== undefined) {
      return cached;
    }
    const format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    this.formats.set(timeZone, format);
    return format;
  }
}
