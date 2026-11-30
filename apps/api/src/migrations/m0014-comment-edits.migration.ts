import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/** Members change their own comments: when one was last changed. */
export class M0014CommentEditsMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('door_comments').addColumn('edited_at', 'timestamptz').execute();
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('door_comments').dropColumn('edited_at').execute();
  }
}
