import type { CalendarAccess } from '../calendars/calendars.model.js';
import type { CommentId, DoorId } from '../shared/shared.model.js';
import type { DoorComment } from './comments.model.js';

export interface DoorCommentsInput extends CalendarAccess {
  readonly number: number;
}

export interface AddDoorCommentInput extends DoorCommentsInput {
  /** May be empty with a GIF. */
  readonly text: string;
  readonly gifUrl?: string;
  /** The writer's own push endpoint, left out of the notification. */
  readonly endpoint?: string;
}

/**
 * A member comments behind a door, under their name. Only on a door their link shows that has
 * opened, so a comment never gives a locked or secret door away. Everyone else with notifications
 * on hears of it. The follower link only watches.
 */
export interface AddDoorComment {
  /**
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws NotFoundError when there is no such door, or it is secret and has not opened.
   * @throws WatchOnlyError on the follower link.
   * @throws DoorLockedError when the door has not opened yet.
   * @throws ValidationError when the text is empty (without a GIF) or too long, or the GIF is
   * not from Giphy.
   */
  execute(input: AddDoorCommentInput): Promise<DoorComment>;
}

/** The comments behind a door, oldest first, under the same rule as adding one. */
export interface ListDoorComments {
  /**
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws NotFoundError when there is no such door, or it is secret and has not opened.
   * @throws DoorLockedError when the door has not opened yet.
   */
  execute(input: DoorCommentsInput): Promise<DoorComment[]>;
}

/** The admin's view of a door's comments: any door, oldest first. */
export interface ListAdminDoorComments {
  execute(input: { readonly doorId: DoorId }): Promise<DoorComment[]>;
}

/** The admin removes a comment. */
export interface RemoveDoorComment {
  /** @throws NotFoundError when the comment does not exist. */
  execute(input: { readonly commentId: CommentId }): Promise<void>;
}

export interface AddGiverDoorCommentInput {
  readonly doorId: DoorId;
  /** The giver's name, as they choose to sign. */
  readonly author: string;
  readonly text: string;
  readonly gifUrl?: string;
  /** The giver's own push endpoint, left out of the notification. */
  readonly endpoint?: string;
}

/**
 * The giver comments behind any published door, also one that has not opened: the comment waits
 * there for the members. Notifications go out only for a door that has opened, so nothing gives a door
 * away.
 */
export interface AddGiverDoorComment {
  /**
   * @throws NotFoundError when no published door has this id.
   * @throws ValidationError when the name or the text is empty or too long.
   */
  execute(input: AddGiverDoorCommentInput): Promise<DoorComment>;
}

export interface OwnDoorCommentInput extends DoorCommentsInput {
  readonly commentId: CommentId;
}

/** A member changes their own comment's text. */
export interface EditDoorComment {
  /**
   * @throws NotFoundError when the comment is not theirs behind that door.
   * @throws WatchOnlyError on the follower link.
   * @throws ValidationError when the text is empty or too long.
   * @throws UnauthenticatedError, DoorLockedError as ListDoorComments.
   */
  execute(input: OwnDoorCommentInput & { readonly text: string }): Promise<DoorComment>;
}

/** A member removes their own comment. */
export interface RemoveOwnDoorComment {
  /** @throws as EditDoorComment. */
  execute(input: OwnDoorCommentInput): Promise<void>;
}

/** The giver changes one of their own comments. */
export interface EditGiverDoorComment {
  /**
   * @throws NotFoundError when no giver's comment has this id.
   * @throws ValidationError when the text is empty or too long.
   */
  execute(input: { readonly commentId: CommentId; readonly text: string }): Promise<DoorComment>;
}
