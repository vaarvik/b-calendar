import { z } from 'zod';
import { REACTION_EMOJIS } from './reactions.model.js';
import type { DoorReactions, ReactionSummary } from './reactions.model.js';

const ReactionSummaryDtoSchema: z.ZodType<ReactionSummary> = z.object({
  emoji: z.enum(REACTION_EMOJIS),
  count: z.number().int().min(0),
  names: z.array(z.string()),
  giver: z.boolean(),
  mine: z.boolean(),
});

/** The reactions behind a door; the domain type is already plain JSON. */
export type DoorReactionsResponseDto = DoorReactions;

export const DoorReactionsResponseDtoSchema: z.ZodType<DoorReactionsResponseDto> = z.object({
  door: z.array(ReactionSummaryDtoSchema),
  comments: z.record(z.string(), z.array(ReactionSummaryDtoSchema)),
  answers: z.record(z.string(), z.array(ReactionSummaryDtoSchema)).default({}),
});

/** Toggles one emoji on the door (both null), one of its comments, or one of its photos. */
export interface ToggleReactionRequestDto {
  readonly commentId: string | null;
  readonly answerId?: string | null;
  readonly emoji: string;
}

export const ToggleReactionRequestDtoSchema: z.ZodType<ToggleReactionRequestDto> = z.object({
  commentId: z.uuid().nullable(),
  answerId: z.uuid().nullable().exactOptional(),
  emoji: z.string().max(20),
});
