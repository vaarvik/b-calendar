import { sql } from 'kysely';
import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/** Reactions on the photos of a photo door: an answer to react to, part of "once". */
export class M0015PhotoReactionsMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .alterTable('reactions')
      .addColumn('answer_id', 'uuid', (column) =>
        column.references('activity_answers.id').onDelete('cascade'),
      )
      .execute();
    await sql`DROP INDEX reactions_once_idx`.execute(db);
    await sql`CREATE UNIQUE INDEX reactions_once_idx ON reactions (door_id, comment_id, answer_id, member_id, emoji) NULLS NOT DISTINCT`.execute(
      db,
    );
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await sql`DELETE FROM reactions WHERE answer_id IS NOT NULL`.execute(db);
    await sql`DROP INDEX reactions_once_idx`.execute(db);
    await db.schema.alterTable('reactions').dropColumn('answer_id').execute();
    await sql`CREATE UNIQUE INDEX reactions_once_idx ON reactions (door_id, comment_id, member_id, emoji) NULLS NOT DISTINCT`.execute(
      db,
    );
  }
}
