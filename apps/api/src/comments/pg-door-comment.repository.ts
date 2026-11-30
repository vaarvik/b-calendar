import { COMMENT_ROLES, NotFoundError } from '@b-calendar/contracts';
import type {
  CommentId,
  DoorComment,
  DoorCommentReader,
  DoorCommentWriter,
  DoorId,
  MemberId,
} from '@b-calendar/contracts';
import type { Kysely, Selectable } from 'kysely';
import { z } from 'zod';
import type { Database, DoorCommentsTable } from '../shared/shared.model.js';
import type { DatabaseErrorTranslator } from '../shared/shared.ports.js';

const RowSchema = z.object({ role: z.enum(COMMENT_ROLES) });

export class PgDoorCommentRepository implements DoorCommentReader, DoorCommentWriter {
  public constructor(
    private readonly db: Kysely<Database>,
    private readonly errors: DatabaseErrorTranslator,
  ) {}

  public async getById(id: CommentId): Promise<DoorComment> {
    const row = await this.db
      .selectFrom('door_comments')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    if (row === undefined) {
      throw new NotFoundError('DoorComment', id);
    }
    return this.toComment(row);
  }

  public async listByDoor(doorId: DoorId): Promise<DoorComment[]> {
    const rows = await this.db
      .selectFrom('door_comments')
      .selectAll()
      .where('door_id', '=', doorId)
      .orderBy('created_at')
      .execute();
    return rows.map((row) => this.toComment(row));
  }

  private toComment(row: Selectable<DoorCommentsTable>): DoorComment {
    return {
      id: row.id as CommentId,
      doorId: row.door_id as DoorId,
      author: row.author,
      role: RowSchema.parse(row).role,
      memberId: row.member_id as MemberId | null,
      text: row.text,
      gifUrl: row.gif_url,
      createdAt: row.created_at,
      editedAt: row.edited_at,
    };
  }

  public async create(comment: DoorComment): Promise<void> {
    try {
      await this.db
        .insertInto('door_comments')
        .values({
          id: comment.id,
          door_id: comment.doorId,
          author: comment.author,
          role: comment.role,
          member_id: comment.memberId,
          text: comment.text,
          gif_url: comment.gifUrl,
          created_at: comment.createdAt,
          edited_at: comment.editedAt,
        })
        .execute();
    } catch (error) {
      throw this.errors.translate(error);
    }
  }

  public async save(comment: DoorComment): Promise<void> {
    const result = await this.db
      .updateTable('door_comments')
      .set({ text: comment.text, edited_at: comment.editedAt })
      .where('id', '=', comment.id)
      .executeTakeFirst();
    if (result.numUpdatedRows === 0n) {
      throw new NotFoundError('DoorComment', comment.id);
    }
  }

  public async remove(id: CommentId): Promise<void> {
    const result = await this.db
      .deleteFrom('door_comments')
      .where('id', '=', id)
      .executeTakeFirst();
    if (result.numDeletedRows === 0n) {
      throw new NotFoundError('DoorComment', id);
    }
  }
}
