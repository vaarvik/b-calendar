import { z } from 'zod';
import { DoorActivitySettingsSchema } from '../activities/activities.model.js';
import type { DoorActivitySettings } from '../activities/activities.model.js';
import { GifUrlSchema } from '../gifs/gifs.model.js';
import type { DoorId, MemberId } from '../shared/shared.model.js';

/** What a friend puts behind the door they make. */
export interface GiftContent {
  readonly title: string;
  readonly message: string;
  /** An uploaded photo, or a GIF from Giphy; null for none. */
  readonly imageUrl: string | null;
  /**
   * A challenge the friend sets behind their door: a poll, follow the herd, a quiz, a guess or a
   * photo (`GIFT_ACTIVITIES`); null for words and a photo only.
   */
  readonly activity: DoorActivitySettings | null;
}

/**
 * What a friend can set up behind their door: what needs groups, pairs or a chain of doors, or a
 * sound or a meetup, stays with the giver.
 */
export const GiftActivitySchema = DoorActivitySettingsSchema.refine(
  ({ activity, sound }) =>
    sound === null &&
    (activity.kind === 'guess' ||
      activity.kind === 'photo' ||
      (activity.kind === 'choice' &&
        activity.meetup === null &&
        activity.answerGroup === null &&
        activity.guessGroup === null)),
  { message: 'A friend can set a poll, a quiz, a guess or a photo.', path: ['activity'] },
);

export const GiftContentSchema: z.ZodType<GiftContent> = z.object({
  title: z.string().trim().min(1).max(120),
  message: z.string().max(5000),
  imageUrl: z
    .union([
      z
        .string()
        .max(500)
        .regex(/^\/media\/[A-Za-z0-9._-]+$/),
      GifUrlSchema,
    ])
    .nullable(),
  activity: GiftActivitySchema.nullable().default(null),
});

/** A friend door's content, as its maker wrote it. Replaces the door's own content when it opens. */
export interface DoorGift {
  readonly doorId: DoorId;
  readonly memberId: MemberId;
  readonly content: GiftContent;
  readonly updatedAt: Date;
}

/** A door a member makes, as they see it. */
export interface MadeDoor {
  readonly doorId: DoorId;
  readonly number: number;
  readonly opensAt: Date;
  /** Opened: the content can no longer change. */
  readonly opened: boolean;
  readonly content: GiftContent | null;
}

/** A friend door's maker stays a secret this long after it opens. */
export const MAKER_SECRET_HOURS = 12;
