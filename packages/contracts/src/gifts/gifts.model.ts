import { z } from 'zod';
import { GifUrlSchema } from '../gifs/gifs.model.js';
import type { DoorId, MemberId } from '../shared/shared.model.js';

/** What a friend puts behind the door they make. */
export interface GiftContent {
  readonly title: string;
  readonly message: string;
  /** An uploaded photo, or a GIF from Giphy; null for none. */
  readonly imageUrl: string | null;
}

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
