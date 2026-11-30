import { mkdirSync } from 'node:fs';
import {
  CalendarAccessSchema,
  UnauthenticatedError,
  UploadMediaResponseDtoSchema,
} from '@b-calendar/contracts';
import type { UploadMedia, UploadMemberPhoto } from '@b-calendar/contracts';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';
import type { AdminRequestAuthenticator, HttpController } from '../shared/shared.ports.js';

export interface MediaControllerConfig {
  readonly directory: string;
}

/**
 * Uploads (admin, the raw photo, song or video as the body, streamed to disk) and serving
 * `/media/<file>` (anyone with the URL; byte ranges, so phones can play and seek video).
 */
export class MediaController implements HttpController {
  public constructor(
    private readonly uploadMedia: UploadMedia,
    private readonly uploadMemberPhoto: UploadMemberPhoto,
    private readonly admin: AdminRequestAuthenticator,
    private readonly config: MediaControllerConfig,
  ) {}

  public register(app: FastifyInstance): void {
    mkdirSync(this.config.directory, { recursive: true });
    void app.register(fastifyStatic, {
      root: this.config.directory,
      prefix: '/media/',
      decorateReply: false,
      // File names are random and never reused.
      maxAge: '365d',
      immutable: true,
    });

    void app.register((scope, _options, done) => {
      // The body stays a stream: UploadMedia counts it against the kind's limit as it arrives.
      scope.addContentTypeParser(/^(image|audio|video)\//, (_request, payload, parsed) => {
        parsed(null, payload);
      });
      scope.post('/v1/admin/media', async (request, reply) => {
        const owner = this.admin.requireAdmin(request);
        const output = await this.uploadMedia.execute({
          owner,
          contentType: (request.headers['content-type'] ?? '').split(';')[0]?.trim() ?? '',
          chunks: request.body as AsyncIterable<Uint8Array>,
        });
        return reply.status(201).send(UploadMediaResponseDtoSchema.parse(output));
      });
      // A member's photo for a door's activity, with the key of their link.
      scope.post('/v1/calendars/:slug/photos', async (request, reply) => {
        const parsed = CalendarAccessSchema.safeParse({
          slug: (request.params as { slug?: unknown }).slug,
          accessKey: request.headers['x-access-key'],
        });
        if (!parsed.success) {
          throw new UnauthenticatedError('This link does not open a calendar.');
        }
        const output = await this.uploadMemberPhoto.execute({
          ...parsed.data,
          contentType: (request.headers['content-type'] ?? '').split(';')[0]?.trim() ?? '',
          chunks: request.body as AsyncIterable<Uint8Array>,
        });
        return reply.status(201).send(UploadMediaResponseDtoSchema.parse(output));
      });
      done();
    });
  }
}
