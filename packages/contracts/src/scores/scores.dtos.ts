import { z } from 'zod';
import type { Scoreboard } from './scores.model.js';

export type ScoreboardResponseDto = Scoreboard;

const LineSchema = z.object({ name: z.string(), score: z.number() });

export const ScoreboardResponseDtoSchema: z.ZodType<ScoreboardResponseDto> = z.object({
  points: z.array(LineSchema),
  loved: z.array(LineSchema),
});
