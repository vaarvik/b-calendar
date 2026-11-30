import { z } from 'zod';

export interface MemberDto {
  readonly id: string;
  readonly name: string;
  readonly key: string;
  readonly group: string | null;
  readonly addedAt: string;
}

export const MemberDtoSchema: z.ZodType<MemberDto> = z.object({
  id: z.string(),
  name: z.string(),
  key: z.string(),
  group: z.string().nullable(),
  addedAt: z.string(),
});

/** A new member, or a new name for one. */
export interface MemberNameRequestDto {
  readonly name: string;
}

export const MemberNameRequestDtoSchema: z.ZodType<MemberNameRequestDto> = z.object({
  name: z.string().max(100),
});

/** A member's group in team votes; null takes them out of every group. */
export interface MemberGroupRequestDto {
  readonly group: string | null;
}

export const MemberGroupRequestDtoSchema: z.ZodType<MemberGroupRequestDto> = z.object({
  group: z.string().max(60).nullable(),
});
