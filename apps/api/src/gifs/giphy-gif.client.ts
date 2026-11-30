import { GifUrlSchema } from '@b-calendar/contracts';
import type { Gif, GifSearch, Logger } from '@b-calendar/contracts';
import { z } from 'zod';

export interface GiphyGifClientConfig {
  readonly apiKey: string;
  /** `https://api.giphy.com`; a local stand-in in tests. */
  readonly baseUrl: string;
  readonly timeoutMs: number;
}

const RenditionSchema = z.object({
  url: GifUrlSchema,
  width: z.coerce.number(),
  height: z.coerce.number(),
});

const ResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      images: z.object({ fixed_height: RenditionSchema, fixed_height_small: RenditionSchema }),
    }),
  ),
});

/**
 * Searches Giphy from the server, so the key stays here and the members' phones only ever load
 * GIFs from Giphy's media hosts. Rated PG-13 at most. A failure is logged and gives no GIFs.
 */
export class GiphyGifClient implements GifSearch {
  public constructor(
    private readonly config: GiphyGifClientConfig,
    private readonly logger: Logger,
  ) {}

  public async search(query: string, limit: number): Promise<Gif[]> {
    const url = new URL(
      query === '' ? '/v1/gifs/trending' : '/v1/gifs/search',
      this.config.baseUrl,
    );
    url.searchParams.set('api_key', this.config.apiKey);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('rating', 'pg-13');
    if (query !== '') {
      url.searchParams.set('q', query);
      url.searchParams.set('lang', 'no');
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(this.config.timeoutMs) });
      if (!response.ok) {
        this.logger.warn('Giphy answered with an error', { status: response.status });
        return [];
      }
      const { data } = ResponseSchema.parse(await response.json());
      return data.map((gif) => ({
        id: gif.id,
        url: gif.images.fixed_height.url,
        previewUrl: gif.images.fixed_height_small.url,
        width: gif.images.fixed_height.width,
        height: gif.images.fixed_height.height,
      }));
    } catch (error) {
      this.logger.warn('Giphy could not be searched', { error: String(error) });
      return [];
    }
  }
}
