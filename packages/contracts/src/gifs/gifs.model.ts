import { z } from 'zod';

/** One GIF from the GIF service, as links to its files there. */
export interface Gif {
  readonly id: string;
  /** The GIF to show in a comment or a door. */
  readonly url: string;
  /** A small, still-loading-fast version for the picker. */
  readonly previewUrl: string;
  readonly width: number;
  readonly height: number;
}

/** A GIF link this site shows: only Giphy's own media hosts, over https. */
export const GifUrlSchema = z
  .url({ protocol: /^https$/, hostname: /^(media\d*|i)\.giphy\.com$/ })
  .max(500);
