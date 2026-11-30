import { GiftContentSchema } from '@b-calendar/contracts';
import type {
  CalendarId,
  DoorGift,
  DoorGiftReader,
  DoorGiftWriter,
  DoorId,
  MemberId,
} from '@b-calendar/contracts';
import type { Kysely } from 'kysely';
import type { Database } from '../shared/shared.model.js';
import type { DatabaseErrorTranslator } from '../shared/shared.ports.js';

export class PgDoorGiftRepository implements DoorGiftReader, DoorGiftWriter {
  public constructor(
    private readonly db: Kysely<Database>,
    private readonly errors: DatabaseErrorTranslator,
  ) {}

  public async listByCalendar(calendarId: CalendarId): Promise<DoorGift[]> {
    const rows = await this.db
      .selectFrom('door_gifts')
      .innerJoin('doors', 'doors.id', 'door_gifts.door_id')
      .select([
        'door_gifts.door_id',
        'door_gifts.member_id',
        'door_gifts.content',
        'door_gifts.updated_at',
      ])
      .where('doors.calendar_id', '=', calendarId)
      .execute();
    return rows.map((row) => ({
      doorId: row.door_id as DoorId,
      memberId: row.member_id as MemberId,
      content: GiftContentSchema.parse(row.content),
      updatedAt: row.updated_at,
    }));
  }

  public async upsert(gift: DoorGift): Promise<void> {
    const content = JSON.stringify(gift.content);
    try {
      await this.db
        .insertInto('door_gifts')
        .values({
          door_id: gift.doorId,
          member_id: gift.memberId,
          content,
          updated_at: gift.updatedAt,
        })
        .onConflict((conflict) =>
          conflict.column('door_id').doUpdateSet({
            member_id: gift.memberId,
            content,
            updated_at: gift.updatedAt,
          }),
        )
        .execute();
    } catch (error) {
      throw this.errors.translate(error);
    }
  }
}
