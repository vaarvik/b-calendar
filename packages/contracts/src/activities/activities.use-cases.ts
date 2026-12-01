import type { CalendarAccess } from '../calendars/calendars.model.js';
import type { DoorId } from '../shared/shared.model.js';
import type { ActivityView } from './activities.model.js';

export interface DoorActivityInput extends CalendarAccess {
  readonly number: number;
}

/** A door's activity, under the same rule as its comments: only once the door has opened. */
export interface ViewActivity {
  /**
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws NotFoundError when there is no such door, it is secret, or it has no activity.
   * @throws DoorLockedError when the door has not opened yet.
   */
  execute(input: DoorActivityInput): Promise<ActivityView>;
}

export interface AnswerActivityInput extends DoorActivityInput {
  readonly answer: unknown;
}

/** A member answers, or changes their answer, until the reveal. */
export interface AnswerActivity {
  /**
   * @throws WatchOnlyError on the follower link.
   * @throws ActivityClosedError after the reveal, or for a member the activity does not ask.
   * @throws ValidationError when the answer does not fit the activity.
   * @throws UnauthenticatedError, NotFoundError, DoorLockedError as ViewActivity.
   */
  execute(input: AnswerActivityInput): Promise<ActivityView>;
}

/** The giver's view of a published door's activity: every answer, also before the reveal. */
export interface ViewGiverActivity {
  /** @throws NotFoundError when no published door has this id, or it has no activity. */
  execute(input: { readonly doorId: DoorId }): Promise<ActivityView>;
}

export interface NotifyActivityRevealsOutput {
  readonly sent: number;
}

/**
 * Tells every phone when a door's answers are out. Run by a scheduler; a door is marked before
 * its push goes out, so it goes out at most once.
 */
export interface NotifyActivityReveals {
  execute(): Promise<NotifyActivityRevealsOutput>;
}

export interface NotifyMeetupsOutput {
  readonly sent: number;
}

/**
 * Tells every phone when a meetup's time has come. Run by a scheduler; a door is marked before
 * its push goes out, so it goes out at most once.
 */
export interface NotifyMeetups {
  execute(): Promise<NotifyMeetupsOutput>;
}
