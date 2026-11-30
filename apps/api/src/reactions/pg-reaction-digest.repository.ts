import type { CalendarId, ReactionDigestWriter } from '@b-calendar/contracts';
import type { Kysely } from 'kysely';
import type { Database } from '../shared/shared.model.js';
import type { DatabaseErrorTranslator } from '../shared/shared.ports.js';

export class PgReactionDigestRepository implements ReactionDigestWriter {
  public constructor(
    private readonly db: Kysely<Database>,
    private readonly errors: DatabaseErrorTranslator,
  ) {}

  public async create(calendarId: CalendarId, day: string): Promise<void> {
    try {
      await this.db
        .insertInto('reaction_digests')
        .values({ calendar_id: calendarId, day })
        .execute();
    } catch (error) {
      throw this.errors.translate(error);
    }
  }
}
