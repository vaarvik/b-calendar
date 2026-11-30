import type { ActivityAnswer } from '../activities/activities.model.js';
import type { DoorComment } from '../comments/comments.model.js';
import type { Door } from '../doors/doors.model.js';
import type { Member } from '../members/members.model.js';
import type { Reaction } from '../reactions/reactions.model.js';
import type { DoorId } from '../shared/shared.model.js';
import type { Scoreboard } from './scores.model.js';

/** Everything a calendar's lists are counted from. */
export interface ScoreboardInput {
  readonly doors: readonly Door[];
  readonly members: readonly Member[];
  readonly answers: ReadonlyMap<DoorId, readonly ActivityAnswer[]>;
  readonly comments: ReadonlyMap<DoorId, readonly DoorComment[]>;
  readonly reactions: ReadonlyMap<DoorId, readonly Reaction[]>;
  readonly now: Date;
}

/** Counts the lists. Pure. */
export interface ScoreboardRanker {
  /**
   * Only activities whose answers are out count, so the lists never give an answer away. Members
   * with nothing are left out; ties keep the members' order.
   */
  rank(input: ScoreboardInput): Scoreboard;
}
