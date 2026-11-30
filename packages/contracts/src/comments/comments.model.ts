import { z } from 'zod';
import { GifUrlSchema } from '../gifs/gifs.model.js';
import type { CommentId, DoorId, MemberId } from '../shared/shared.model.js';

/** Who wrote a comment: a member, a follower, or the giver (the admin). */
export const COMMENT_ROLES = ['member', 'follower', 'giver'] as const;
export type CommentRole = (typeof COMMENT_ROLES)[number];

/** A comment someone left behind a door. */
export interface DoorComment {
  readonly id: CommentId;
  readonly doorId: DoorId;
  /** The member's name when they wrote it, or the name a follower or the giver gave. */
  readonly author: string;
  readonly role: CommentRole;
  /** The member who wrote it; null for a follower or the giver. */
  readonly memberId: MemberId | null;
  /** May be empty when the comment is a GIF. */
  readonly text: string;
  /** A GIF from Giphy; null for none. */
  readonly gifUrl: string | null;
  readonly createdAt: Date;
  /** When its writer last changed it; null when never. */
  readonly editedAt: Date | null;
}

/** What a follower's name and a comment's text may be. */
export const CommentAuthorSchema = z.string().trim().min(1).max(40);
export const CommentTextSchema = z.string().trim().min(1).max(1000);

/** What a comment says: words, a GIF, or both. */
export interface CommentBody {
  readonly text: string;
  readonly gifUrl: string | null;
}

export const CommentBodySchema: z.ZodType<CommentBody> = z
  .object({
    text: z.string().trim().max(1000),
    gifUrl: GifUrlSchema.nullable(),
  })
  .refine((body) => body.text !== '' || body.gifUrl !== null, {
    message: 'Write something, or pick a GIF.',
    path: ['text'],
  });
