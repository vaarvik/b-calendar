import {
  CalendarAccessSchema,
  CalendarIdSchema,
  ScoreboardResponseDtoSchema,
  UnauthenticatedError,
} from '@b-calendar/contracts';
import type { CalendarOwnershipChecker, InputValidator } from '@b-calendar/contracts';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ScoreUseCases } from './scores.model.js';
import type { AdminRequestAuthenticator, HttpController } from '../shared/shared.ports.js';

const SlugSchema = z.object({ slug: z.string() });
const CalendarParamsSchema = z.object({ calendarId: CalendarIdSchema });

/** The points and the most loved: for everyone with a link, and for the giver. */
export class ScoresController implements HttpController {
  public constructor(
    private readonly useCases: ScoreUseCases,
    private readonly admin: AdminRequestAuthenticator,
    private readonly ownership: CalendarOwnershipChecker,
    private readonly validator: InputValidator,
  ) {}

  public register(app: FastifyInstance): void {
    const { viewScoreboard, viewGiverScoreboard } = this.useCases;

    app.get('/v1/calendars/:slug/scoreboard', async (request, reply) => {
      const { slug } = this.validator.validate(SlugSchema, request.params);
      const parsed = CalendarAccessSchema.safeParse({
        slug,
        accessKey: request.headers['x-access-key'],
      });
      if (!parsed.success) {
        throw new UnauthenticatedError('This link does not open a calendar.');
      }
      return reply
        .header('cache-control', 'no-store')
        .send(ScoreboardResponseDtoSchema.parse(await viewScoreboard.execute(parsed.data)));
    });

    app.get('/v1/admin/calendars/:calendarId/scoreboard', async (request) => {
      const owner = this.admin.requireAdmin(request);
      const { calendarId } = this.validator.validate(CalendarParamsSchema, request.params);
      await this.ownership.calendar(owner, calendarId);
      return ScoreboardResponseDtoSchema.parse(await viewGiverScoreboard.execute({ calendarId }));
    });
  }
}
