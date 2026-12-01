import {
  ActivityViewDtoSchema,
  CalendarAccessSchema,
  DoorIdSchema,
  UnauthenticatedError,
} from '@b-calendar/contracts';
import type {
  ActivityView,
  ActivityViewDto,
  CalendarAccess,
  CalendarOwnershipChecker,
  InputValidator,
} from '@b-calendar/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ActivityUseCases } from './activities.model.js';
import type { AdminRequestAuthenticator, HttpController } from '../shared/shared.ports.js';

const DoorParamsSchema = z.object({ slug: z.string(), number: z.coerce.number().int().min(1) });
const AdminDoorParamsSchema = z.object({ doorId: DoorIdSchema });

/**
 * A door's activity: members answer and everyone with a link sees it (the key in
 * `x-access-key`); the giver sees every answer on their own calendars.
 */
export class ActivitiesController implements HttpController {
  public constructor(
    private readonly useCases: ActivityUseCases,
    private readonly admin: AdminRequestAuthenticator,
    private readonly ownership: CalendarOwnershipChecker,
    private readonly validator: InputValidator,
  ) {}

  public register(app: FastifyInstance): void {
    const { viewActivity, answerActivity, viewGiverActivity } = this.useCases;

    app.get('/v1/calendars/:slug/doors/:number/activity', async (request, reply) => {
      const view = await viewActivity.execute(this.door(request));
      return reply.header('cache-control', 'no-store').send(this.dto(view));
    });

    app.put('/v1/calendars/:slug/doors/:number/activity/answer', async (request) =>
      this.dto(await answerActivity.execute({ ...this.door(request), answer: request.body })),
    );

    app.get('/v1/admin/doors/:doorId/activity', async (request) => {
      const owner = this.admin.requireAdmin(request);
      const { doorId } = this.validator.validate(AdminDoorParamsSchema, request.params);
      await this.ownership.door(owner, doorId);
      return this.dto(await viewGiverActivity.execute({ doorId }));
    });
  }

  private dto(view: ActivityView): ActivityViewDto {
    return ActivityViewDtoSchema.parse({
      ...view,
      opensAt: view.opensAt.toISOString(),
      revealAt: view.revealAt.toISOString(),
      meetup:
        view.meetup === null ? null : { ...view.meetup, at: view.meetup.at?.toISOString() ?? null },
    });
  }

  private door(request: FastifyRequest): CalendarAccess & { readonly number: number } {
    const { slug, number } = this.validator.validate(DoorParamsSchema, request.params);
    const parsed = CalendarAccessSchema.safeParse({
      slug,
      accessKey: request.headers['x-access-key'],
    });
    if (!parsed.success) {
      throw new UnauthenticatedError('This link does not open a calendar.');
    }
    return { ...parsed.data, number };
  }
}
