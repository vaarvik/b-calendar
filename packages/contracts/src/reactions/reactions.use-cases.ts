import type { CalendarAccess } from '../calendars/calendars.model.js';
import type { ActivityAnswerId, CommentId, DoorId } from '../shared/shared.model.js';
import type { DoorReactions } from './reactions.model.js';

export interface DoorReactionsInput extends CalendarAccess {
  readonly number: number;
}

/** The reactions behind a door, under the same rule as its comments: only once it has opened. */
export interface ListDoorReactions {
  /**
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws NotFoundError when there is no such door, or it is secret and has not opened.
   * @throws DoorLockedError when the door has not opened yet.
   */
  execute(input: DoorReactionsInput): Promise<DoorReactions>;
}

export interface ToggleReactionInput extends DoorReactionsInput {
  /** The comment to react to; null for the door itself. */
  readonly commentId: CommentId | null;
  /** The photo to react to, once revealed; null for none. */
  readonly answerId: ActivityAnswerId | null;
  readonly emoji: string;
}

/** A member reacts with an emoji, or takes it back when they had. */
export interface ToggleReaction {
  /**
   * @returns the door's reactions after the change.
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws WatchOnlyError on the follower link.
   * @throws NotFoundError when there is no such door or comment behind it, or the door is secret.
   * @throws DoorLockedError when the door has not opened yet.
   * @throws ValidationError for an emoji outside `REACTION_EMOJIS`.
   */
  execute(input: ToggleReactionInput): Promise<DoorReactions>;
}

/** The giver's view of a published door's reactions. */
export interface ListGiverDoorReactions {
  /** @throws NotFoundError when no published door has this id. */
  execute(input: { readonly doorId: DoorId }): Promise<DoorReactions>;
}

export interface ToggleGiverReactionInput {
  readonly doorId: DoorId;
  readonly commentId: CommentId | null;
  readonly answerId: ActivityAnswerId | null;
  readonly emoji: string;
}

/** The giver reacts, or takes it back, once the door has opened. */
export interface ToggleGiverReaction {
  /**
   * @throws NotFoundError when no published door has this id, or the comment is not behind it.
   * @throws DoorLockedError when the door has not opened yet.
   * @throws ValidationError for an emoji outside `REACTION_EMOJIS`.
   */
  execute(input: ToggleGiverReactionInput): Promise<DoorReactions>;
}

export interface NotifyReactionDigestsOutput {
  readonly sent: number;
}

/**
 * Every evening, each calendar whose doors or comments got reactions that day hears which one was
 * loved most. Run by a scheduler; a day is marked before it is sent, so it goes out at most once.
 */
export interface NotifyReactionDigests {
  execute(): Promise<NotifyReactionDigestsOutput>;
}
