import { sql } from 'kysely';
import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/**
 * Reactions on opened doors and their comments, one per door or comment, person (null: the giver)
 * and emoji; they go with the door, comment or member. And the days whose evening note about them
 * went out.
 */
export class M0012ReactionsMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .createTable('reactions')
      .addColumn('id', 'uuid', (column) => column.primaryKey())
      .addColumn('calendar_id', 'uuid', (column) =>
        column.notNull().references('calendars.id').onDelete('cascade'),
      )
      .addColumn('door_id', 'uuid', (column) =>
        column.notNull().references('doors.id').onDelete('cascade'),
      )
      .addColumn('comment_id', 'uuid', (column) =>
        column.references('door_comments.id').onDelete('cascade'),
      )
      .addColumn('member_id', 'uuid', (column) =>
        column.references('members.id').onDelete('cascade'),
      )
      .addColumn('emoji', 'text', (column) => column.notNull())
      .addColumn('created_at', 'timestamptz', (column) => column.notNull())
      .execute();
    // NULLS NOT DISTINCT: the giver (no member) and the door itself (no comment) count once too.
    await sql`CREATE UNIQUE INDEX reactions_once_idx ON reactions (door_id, comment_id, member_id, emoji) NULLS NOT DISTINCT`.execute(
      db,
    );
    await db.schema
      .createIndex('reactions_created_idx')
      .on('reactions')
      .column('created_at')
      .execute();
    await db.schema
      .createTable('reaction_digests')
      .addColumn('calendar_id', 'uuid', (column) =>
        column.notNull().references('calendars.id').onDelete('cascade'),
      )
      .addColumn('day', 'text', (column) => column.notNull())
      .addPrimaryKeyConstraint('reaction_digests_pk', ['calendar_id', 'day'])
      .execute();
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.dropTable('reaction_digests').execute();
    await db.schema.dropTable('reactions').execute();
  }
}
