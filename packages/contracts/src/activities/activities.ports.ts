import type { Door } from '../doors/doors.model.js';
import type { Member } from '../members/members.model.js';
import type { DoorId, MemberId } from '../shared/shared.model.js';
import type {
  ActivityAnswer,
  ActivityScore,
  ActivityView,
  ActivityViewer,
  DoorActivitySettings,
  TelephoneView,
} from './activities.model.js';

/** Reads activity answers. */
export interface ActivityAnswerReader {
  /** A door's answers, oldest first. */
  listByDoor(doorId: DoorId): Promise<ActivityAnswer[]>;
}

/** Stores activity answers. */
export interface ActivityAnswerWriter {
  /** Creates the member's answer to the door, or replaces it (keeping its id and createdAt). */
  upsert(answer: ActivityAnswer): Promise<void>;
}

/** Remembers which doors' reveals were announced. */
export interface ActivityRevealWriter {
  /** @throws ConflictError when this door's reveal was marked already. */
  create(doorId: DoorId): Promise<void>;
}

/** Remembers which meetups' pushes went out. */
export interface ActivityMeetupWriter {
  /** @throws ConflictError when this door's meetup was marked already. */
  create(doorId: DoorId): Promise<void>;
}

/** When a meetup door's meetup is: the time most voted for. Pure. */
export interface MeetupResolver {
  /**
   * The most picked time (a tie goes to the earliest) on the day the door opens, or the day
   * after when that is before the answers come out.
   * @returns null for a door without a meetup, or when nobody has voted.
   */
  resolve(
    door: Door & { readonly activity: DoorActivitySettings },
    answers: readonly ActivityAnswer[],
    timeZone: string,
  ): Date | null;
}

/** Finds when a meetup door's meetup is, with its calendar's time zone. */
export interface MeetupLoader {
  /** @returns null for a door without a meetup, or when nobody has voted. */
  load(
    door: Door & { readonly activity: DoorActivitySettings },
    answers: readonly ActivityAnswer[],
  ): Promise<Date | null>;
}

/** Pairs members up for a pair door: everyone writes to one and hears from one. Pure. */
export interface PairMatcher {
  /**
   * The same door and members always give the same pairs, and nobody gets themselves (with at
   * least two members).
   * @returns for each member, whom they write to.
   */
  match(doorId: DoorId, members: readonly Member[]): ReadonlyMap<MemberId, MemberId>;
}

/** Scores a door's answers. Pure. */
export interface ActivityScorer {
  score(
    settings: DoorActivitySettings,
    members: readonly Member[],
    answers: readonly ActivityAnswer[],
  ): ActivityScore;
}

/** A telephone door's place in its chain: the chain's doors, first first, with their answers. */
export interface TelephoneChainDoors {
  readonly doors: readonly (Door & { readonly activity: DoorActivitySettings })[];
  readonly answers: ReadonlyMap<DoorId, readonly ActivityAnswer[]>;
}

/** Finds a telephone door's chain: the doors before and after it, with their answers. */
export interface TelephoneChainLoader {
  /** @returns null for a door that is not a telephone door. */
  load(
    door: Door & { readonly activity: DoorActivitySettings },
  ): Promise<TelephoneChainDoors | null>;
}

/** Works out a telephone door for one viewer: their step, word or input, and the chains. Pure. */
export interface TelephoneResolver {
  resolve(
    current: DoorId,
    chain: TelephoneChainDoors,
    members: readonly Member[],
    viewer: MemberId | null,
  ): TelephoneView;
}

/** A door's activity as one viewer sees it, answers hidden until the reveal. Pure. */
export interface ActivityPresenter {
  present(
    door: Door & { readonly activity: DoorActivitySettings },
    viewer: ActivityViewer,
    members: readonly Member[],
    answers: readonly ActivityAnswer[],
    now: Date,
    /** A telephone door's chain; null for other doors. */
    chain?: TelephoneChainDoors | null,
    /** A meetup door's time (`MeetupLoader`); shown from the reveal, and to the giver. */
    meetupAt?: Date | null,
  ): ActivityView;
}
