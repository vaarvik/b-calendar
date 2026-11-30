import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/**
 * Activities behind doors (polls, pair messages …): the door's settings as JSON, members' groups
 * for team votes, the members' answers (one each per door) and which doors' reveals went out.
 */
export class M0013ActivitiesMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('doors').addColumn('activity', 'jsonb').execute();
    await db.schema.alterTable('members').addColumn('group_name', 'text').execute();
    await db.schema
      .createTable('activity_answers')
      .addColumn('id', 'uuid', (column) => column.primaryKey())
      .addColumn('door_id', 'uuid', (column) =>
        column.notNull().references('doors.id').onDelete('cascade'),
      )
      .addColumn('member_id', 'uuid', (column) =>
        column.notNull().references('members.id').onDelete('cascade'),
      )
      .addColumn('choice', 'text')
      .addColumn('text', 'text')
      .addColumn('media_url', 'text')
      .addColumn('created_at', 'timestamptz', (column) => column.notNull())
      .addColumn('updated_at', 'timestamptz', (column) => column.notNull())
      .addUniqueConstraint('activity_answers_once', ['door_id', 'member_id'])
      .execute();
    await db.schema
      .createTable('activity_reveals')
      .addColumn('door_id', 'uuid', (column) =>
        column.primaryKey().references('doors.id').onDelete('cascade'),
      )
      .execute();
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.dropTable('activity_reveals').execute();
    await db.schema.dropTable('activity_answers').execute();
    await db.schema.alterTable('members').dropColumn('group_name').execute();
    await db.schema.alterTable('doors').dropColumn('activity').execute();
  }
}
