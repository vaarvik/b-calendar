import {
  CalendarAccessSchema,
  DoorIdSchema,
  MadeDoorDtoSchema,
  MadeDoorsResponseDtoSchema,
  UnauthenticatedError,
} from '@b-calendar/contracts';
import type { CalendarAccess, InputValidator, MadeDoor, MadeDoorDto } from '@b-calendar/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { GiftUseCases } from './gifts.model.js';
import type { HttpController } from '../shared/shared.ports.js';

const SlugSchema = z.object({ slug: z.string() });
const DoorParamsSchema = z.object({ slug: z.string(), doorId: DoorIdSchema });

/** The doors a member makes, and writing one, with the key of their link. */
export class GiftsController implements HttpController {
  public constructor(
    private readonly useCases: GiftUseCases,
    private readonly validator: InputValidator,
  ) {}

  public register(app: FastifyInstance): void {
    const { listMadeDoors, writeDoorGift } = this.useCases;

    app.get('/v1/calendars/:slug/made-doors', async (request, reply) => {
      const { slug } = this.validator.validate(SlugSchema, request.params);
      const doors = await listMadeDoors.execute(this.access(request, slug));
      return reply
        .header('cache-control', 'no-store')
        .send(MadeDoorsResponseDtoSchema.parse({ doors: doors.map((door) => this.dto(door)) }));
    });

    app.put('/v1/calendars/:slug/made-doors/:doorId', async (request) => {
      const { slug, doorId } = this.validator.validate(DoorParamsSchema, request.params);
      const door = await writeDoorGift.execute({
        ...this.access(request, slug),
        doorId,
        content: request.body,
      });
      return MadeDoorDtoSchema.parse(this.dto(door));
    });
  }

  private dto(door: MadeDoor): MadeDoorDto {
    return { ...door, opensAt: door.opensAt.toISOString() };
  }

  private access(request: FastifyRequest, slug: string): CalendarAccess {
    const parsed = CalendarAccessSchema.safeParse({
      slug,
      accessKey: request.headers['x-access-key'],
    });
    if (!parsed.success) {
      throw new UnauthenticatedError('This link does not open a calendar.');
    }
    return parsed.data;
  }
}
