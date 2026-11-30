import type { DoorId, MakerReminderWriter } from '@b-calendar/contracts';
import type { Kysely } from 'kysely';
import type { Database } from '../shared/shared.model.js';
import type { DatabaseErrorTranslator } from '../shared/shared.ports.js';

export class PgMakerReminderRepository implements MakerReminderWriter {
  public constructor(
    private readonly db: Kysely<Database>,
    private readonly errors: DatabaseErrorTranslator,
  ) {}

  public async create(doorId: DoorId): Promise<void> {
    try {
      await this.db.insertInto('maker_reminders').values({ door_id: doorId }).execute();
    } catch (error) {
      throw this.errors.translate(error);
    }
  }
}
