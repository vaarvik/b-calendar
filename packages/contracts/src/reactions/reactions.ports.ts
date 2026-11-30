import type { ActivityAnswer } from '../activities/activities.model.js';
import type { Calendar } from '../calendars/calendars.model.js';
import type { DoorComment } from '../comments/comments.model.js';
import type { Member } from '../members/members.model.js';
import type { CalendarId, DoorId, ReactionId } from '../shared/shared.model.js';
import type { DoorReactions, Reaction, ReactionDigest, ReactionViewer } from './reactions.model.js';

/** Reads reactions. */
export interface ReactionReader {
  /** A door's reactions, on it and on its comments, oldest first. */
  listByDoor(doorId: DoorId): Promise<Reaction[]>;
  /** Every reaction, in every calendar, created at or after `since`, oldest first. */
  listSince(since: Date): Promise<Reaction[]>;
}

/** Stores reactions. */
export interface ReactionWriter {
  /** @throws ConflictError when the id is taken, or that person already reacted so there. */
  create(reaction: Reaction): Promise<void>;
  /** @throws NotFoundError when no reaction has this id. */
  remove(id: ReactionId): Promise<void>;
}

/** Remembers which days' evening notification a calendar has had. */
export interface ReactionDigestWriter {
  /** Marks the day. @throws ConflictError when it was marked already. */
  create(calendarId: CalendarId, day: string): Promise<void>;
}

/** Folds a door's reactions into what one viewer sees. Pure. */
export interface ReactionSummarizer {
  /**
   * Reactions of members who are gone, and on comments and photos that are gone, are left out. Emojis show
   * in the order of `REACTION_EMOJIS`.
   */
  summarize(
    reactions: readonly Reaction[],
    viewer: ReactionViewer,
    members: readonly Member[],
    comments: readonly DoorComment[],
    answers: readonly ActivityAnswer[],
  ): DoorReactions;
}

/**
 * Decides whether a calendar's evening notification about the day's reactions goes out now, and
 * about what. Pure.
 */
export interface ReactionDigestDecider {
  /**
   * @param reactions the calendar's reactions of about the last day; others are ignored.
   * @returns the day's most loved door or comment once the evening has come, or null.
   */
  decide(calendar: Calendar, reactions: readonly Reaction[], now: Date): ReactionDigest | null;
}
