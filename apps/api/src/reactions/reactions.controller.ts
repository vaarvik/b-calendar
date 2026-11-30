import {
  CalendarAccessSchema,
  DoorIdSchema,
  DoorReactionsResponseDtoSchema,
  ToggleReactionRequestDtoSchema,
  UnauthenticatedError,
} from '@b-calendar/contracts';
import type {
  ActivityAnswerId,
  CalendarAccess,
  CalendarOwnershipChecker,
  CommentId,
  InputValidator,
} from '@b-calendar/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ReactionUseCases } from './reactions.model.js';
import type { AdminRequestAuthenticator, HttpController } from '../shared/shared.ports.js';

const DoorParamsSchema = z.object({ slug: z.string(), number: z.coerce.number().int().min(1) });
const AdminDoorParamsSchema = z.object({ doorId: DoorIdSchema });

/**
 * Reactions behind a door: members toggle theirs and everyone with a link sees them (the key in
 * `x-access-key`); the giver does the same on their own calendars.
 */
export class ReactionsController implements HttpController {
  public constructor(
    private readonly useCases: ReactionUseCases,
    private readonly admin: AdminRequestAuthenticator,
    private readonly ownership: CalendarOwnershipChecker,
    private readonly validator: InputValidator,
  ) {}

  public register(app: FastifyInstance): void {
    const { listDoorReactions, toggleReaction, listGiverDoorReactions, toggleGiverReaction } =
      this.useCases;

    app.get('/v1/calendars/:slug/doors/:number/reactions', async (request, reply) => {
      const reactions = await listDoorReactions.execute(this.door(request));
      return reply
        .header('cache-control', 'no-store')
        .send(DoorReactionsResponseDtoSchema.parse(reactions));
    });

    app.post('/v1/calendars/:slug/doors/:number/reactions', async (request) => {
      const { commentId, answerId, emoji } = this.validator.validate(
        ToggleReactionRequestDtoSchema,
        request.body,
      );
      const reactions = await toggleReaction.execute({
        ...this.door(request),
        commentId: commentId as CommentId | null,
        answerId: (answerId ?? null) as ActivityAnswerId | null,
        emoji,
      });
      return DoorReactionsResponseDtoSchema.parse(reactions);
    });

    app.get('/v1/admin/doors/:doorId/reactions', async (request) => {
      const owner = this.admin.requireAdmin(request);
      const { doorId } = this.validator.validate(AdminDoorParamsSchema, request.params);
      await this.ownership.door(owner, doorId);
      return DoorReactionsResponseDtoSchema.parse(await listGiverDoorReactions.execute({ doorId }));
    });

    app.post('/v1/admin/doors/:doorId/reactions', async (request) => {
      const owner = this.admin.requireAdmin(request);
      const { doorId } = this.validator.validate(AdminDoorParamsSchema, request.params);
      await this.ownership.door(owner, doorId);
      const { commentId, answerId, emoji } = this.validator.validate(
        ToggleReactionRequestDtoSchema,
        request.body,
      );
      return DoorReactionsResponseDtoSchema.parse(
        await toggleGiverReaction.execute({
          doorId,
          commentId: commentId as CommentId | null,
          answerId: (answerId ?? null) as ActivityAnswerId | null,
          emoji,
        }),
      );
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
