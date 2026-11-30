import {
  CalendarAccessSchema,
  GifConfigResponseDtoSchema,
  GifsResponseDtoSchema,
  UnauthenticatedError,
} from '@b-calendar/contracts';
import type { InputValidator } from '@b-calendar/contracts';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { GifUseCases } from './gifs.model.js';
import type { AdminRequestAuthenticator, HttpController } from '../shared/shared.ports.js';

export interface GifsControllerConfig {
  /** Whether a GIF service is set up; the app hides its GIF buttons otherwise. */
  readonly enabled: boolean;
}

const QuerySchema = z.object({ q: z.string().max(100).default('') });
const SlugSchema = z.object({ slug: z.string() });

/** GIF search for members (with their key) and the giver; whether it is there at all. */
export class GifsController implements HttpController {
  public constructor(
    private readonly useCases: GifUseCases,
    private readonly admin: AdminRequestAuthenticator,
    private readonly validator: InputValidator,
    private readonly config: GifsControllerConfig,
  ) {}

  public register(app: FastifyInstance): void {
    const { searchGifs, searchGiverGifs } = this.useCases;

    app.get('/v1/gifs/config', () =>
      GifConfigResponseDtoSchema.parse({ enabled: this.config.enabled }),
    );

    app.get('/v1/calendars/:slug/gifs', async (request, reply) => {
      const { slug } = this.validator.validate(SlugSchema, request.params);
      const { q } = this.validator.validate(QuerySchema, request.query);
      const parsed = CalendarAccessSchema.safeParse({
        slug,
        accessKey: request.headers['x-access-key'],
      });
      if (!parsed.success) {
        throw new UnauthenticatedError('This link does not open a calendar.');
      }
      const gifs = await searchGifs.execute({ ...parsed.data, query: q });
      return reply.header('cache-control', 'no-store').send(GifsResponseDtoSchema.parse({ gifs }));
    });

    app.get('/v1/admin/gifs', async (request) => {
      this.admin.requireAdmin(request);
      const { q } = this.validator.validate(QuerySchema, request.query);
      return GifsResponseDtoSchema.parse({ gifs: await searchGiverGifs.execute({ query: q }) });
    });
  }
}
