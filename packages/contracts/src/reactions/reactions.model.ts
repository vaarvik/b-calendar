import { z } from 'zod';
import type {
  ActivityAnswerId,
  CalendarId,
  CommentId,
  DoorId,
  MemberId,
  ReactionId,
} from '../shared/shared.model.js';

/** The emojis one can react with. */
export const REACTION_EMOJIS = ['🎅', '❤️', '😂', '🔥', '😮', '🥹', '👏'] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];
export const ReactionEmojiSchema = z.enum(REACTION_EMOJIS);

/**
 * Someone's emoji on an opened door, or on a comment behind it. One per door or comment, person
 * and emoji; tapping it again takes it back.
 */
export interface Reaction {
  readonly id: ReactionId;
  readonly calendarId: CalendarId;
  readonly doorId: DoorId;
  /** The comment it is on; null when it is on the door itself (or a photo). */
  readonly commentId: CommentId | null;
  /** The activity answer (a photo) it is on; null when it is not. */
  readonly answerId: ActivityAnswerId | null;
  /** The member who reacted; null for the giver. */
  readonly memberId: MemberId | null;
  readonly emoji: ReactionEmoji;
  readonly createdAt: Date;
}

/** Who is looking at reactions: a member, the giver, or the follower link (nobody). */
export type ReactionViewer =
  | { readonly kind: 'member'; readonly memberId: MemberId }
  | { readonly kind: 'giver' }
  | { readonly kind: 'follower' };

/** One emoji on one door or comment, as one viewer sees it. */
export interface ReactionSummary {
  readonly emoji: ReactionEmoji;
  readonly count: number;
  /** The members who reacted, in the order they did. */
  readonly names: readonly string[];
  /** Whether the giver is among them. */
  readonly giver: boolean;
  /** Whether the viewer is among them. */
  readonly mine: boolean;
}

/** The reactions behind one door: on the door, and on each comment and photo that has any. */
export interface DoorReactions {
  readonly door: readonly ReactionSummary[];
  readonly comments: Readonly<Record<string, readonly ReactionSummary[]>>;
  readonly answers: Readonly<Record<string, readonly ReactionSummary[]>>;
}

/** The door or comment that got the most reactions in a day, for the evening notification. */
export interface ReactionDigest {
  /** The calendar's day, `YYYY-MM-DD`, in its time zone. */
  readonly day: string;
  readonly doorId: DoorId;
  readonly commentId: CommentId | null;
  /** Reactions it got that day. */
  readonly count: number;
}
