import type {
  ActivityAnswer,
  ActivityAnswerId,
  ActivityAnswerReader,
  ActivityAnswerWriter,
  DoorId,
  MemberId,
} from '@b-calendar/contracts';
import type { Kysely, Selectable } from 'kysely';
import type { ActivityAnswersTable, Database } from '../shared/shared.model.js';
import type { DatabaseErrorTranslator } from '../shared/shared.ports.js';

export class PgActivityAnswerRepository implements ActivityAnswerReader, ActivityAnswerWriter {
  public constructor(
    private readonly db: Kysely<Database>,
    private readonly errors: DatabaseErrorTranslator,
  ) {}

  public async listByDoor(doorId: DoorId): Promise<ActivityAnswer[]> {
    const rows = await this.db
      .selectFrom('activity_answers')
      .selectAll()
      .where('door_id', '=', doorId)
      .orderBy('created_at')
      .orderBy('id')
      .execute();
    return rows.map((row) => this.toAnswer(row));
  }

  public async upsert(answer: ActivityAnswer): Promise<void> {
    try {
      await this.db
        .insertInto('activity_answers')
        .values({
          id: answer.id,
          door_id: answer.doorId,
          member_id: answer.memberId,
          choice: answer.choice,
          text: answer.text,
          media_url: answer.mediaUrl,
          created_at: answer.createdAt,
          updated_at: answer.updatedAt,
        })
        .onConflict((conflict) =>
          conflict.columns(['door_id', 'member_id']).doUpdateSet({
            choice: answer.choice,
            text: answer.text,
            media_url: answer.mediaUrl,
            updated_at: answer.updatedAt,
          }),
        )
        .execute();
    } catch (error) {
      throw this.errors.translate(error);
    }
  }

  private toAnswer(row: Selectable<ActivityAnswersTable>): ActivityAnswer {
    return {
      id: row.id as ActivityAnswerId,
      doorId: row.door_id as DoorId,
      memberId: row.member_id as MemberId,
      choice: row.choice,
      text: row.text,
      mediaUrl: row.media_url,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
