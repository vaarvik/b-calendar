import { NotFoundError, ReactionEmojiSchema } from '@b-calendar/contracts';
import type {
  ActivityAnswerId,
  CalendarId,
  CommentId,
  DoorId,
  MemberId,
  Reaction,
  ReactionId,
  ReactionReader,
  ReactionWriter,
} from '@b-calendar/contracts';
import type { Kysely, Selectable } from 'kysely';
import type { Database, ReactionsTable } from '../shared/shared.model.js';
import type { DatabaseErrorTranslator } from '../shared/shared.ports.js';

export class PgReactionRepository implements ReactionReader, ReactionWriter {
  public constructor(
    private readonly db: Kysely<Database>,
    private readonly errors: DatabaseErrorTranslator,
  ) {}

  public async listByDoor(doorId: DoorId): Promise<Reaction[]> {
    const rows = await this.db
      .selectFrom('reactions')
      .selectAll()
      .where('door_id', '=', doorId)
      .orderBy('created_at')
      .orderBy('id')
      .execute();
    return rows.map((row) => this.toReaction(row));
  }

  public async listSince(since: Date): Promise<Reaction[]> {
    const rows = await this.db
      .selectFrom('reactions')
      .selectAll()
      .where('created_at', '>=', since)
      .orderBy('created_at')
      .orderBy('id')
      .execute();
    return rows.map((row) => this.toReaction(row));
  }

  public async create(reaction: Reaction): Promise<void> {
    try {
      await this.db
        .insertInto('reactions')
        .values({
          id: reaction.id,
          calendar_id: reaction.calendarId,
          door_id: reaction.doorId,
          comment_id: reaction.commentId,
          answer_id: reaction.answerId,
          member_id: reaction.memberId,
          emoji: reaction.emoji,
          created_at: reaction.createdAt,
        })
        .execute();
    } catch (error) {
      throw this.errors.translate(error);
    }
  }

  public async remove(id: ReactionId): Promise<void> {
    const result = await this.db.deleteFrom('reactions').where('id', '=', id).executeTakeFirst();
    if (result.numDeletedRows === 0n) {
      throw new NotFoundError('Reaction', id);
    }
  }

  private toReaction(row: Selectable<ReactionsTable>): Reaction {
    return {
      id: row.id as ReactionId,
      calendarId: row.calendar_id as CalendarId,
      doorId: row.door_id as DoorId,
      commentId: row.comment_id as CommentId | null,
      answerId: row.answer_id as ActivityAnswerId | null,
      memberId: row.member_id as MemberId | null,
      emoji: ReactionEmojiSchema.parse(row.emoji),
      createdAt: row.created_at,
    };
  }
}
