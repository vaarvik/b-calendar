import { z } from 'zod';
import type { GiftContent } from './gifts.model.js';

/** A door a member makes, on the wire. */
export interface MadeDoorDto {
  readonly doorId: string;
  readonly number: number;
  readonly opensAt: string;
  readonly opened: boolean;
  readonly content: GiftContent | null;
}

const GiftContentDtoSchema = z.object({
  title: z.string(),
  message: z.string(),
  imageUrl: z.string().nullable(),
});

export const MadeDoorDtoSchema: z.ZodType<MadeDoorDto> = z.object({
  doorId: z.string(),
  number: z.int(),
  opensAt: z.string(),
  opened: z.boolean(),
  content: GiftContentDtoSchema.nullable(),
});

export interface MadeDoorsResponseDto {
  readonly doors: readonly MadeDoorDto[];
}

export const MadeDoorsResponseDtoSchema: z.ZodType<MadeDoorsResponseDto> = z.object({
  doors: z.array(MadeDoorDtoSchema),
});
