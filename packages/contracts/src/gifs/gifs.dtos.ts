import { z } from 'zod';
import type { Gif } from './gifs.model.js';

export interface GifsResponseDto {
  readonly gifs: readonly Gif[];
}

export const GifsResponseDtoSchema: z.ZodType<GifsResponseDto> = z.object({
  gifs: z.array(
    z.object({
      id: z.string(),
      url: z.string(),
      previewUrl: z.string(),
      width: z.number(),
      height: z.number(),
    }),
  ),
});

/** Whether this server can search GIFs (a Giphy key is set). */
export interface GifConfigResponseDto {
  readonly enabled: boolean;
}

export const GifConfigResponseDtoSchema: z.ZodType<GifConfigResponseDto> = z.object({
  enabled: z.boolean(),
});
