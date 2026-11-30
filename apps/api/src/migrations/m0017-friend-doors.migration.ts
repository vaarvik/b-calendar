import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/**
 * Friend doors: a door's maker (a member; gone with them), what they wrote behind it, and which
 * makers were reminded the day before.
 */
export class M0017FriendDoorsMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .alterTable('doors')
      .addColumn('maker_id', 'uuid', (column) =>
        column.references('members.id').onDelete('set null'),
      )
      .execute();
    await db.schema
      .createTable('door_gifts')
      .addColumn('door_id', 'uuid', (column) =>
        column.primaryKey().references('doors.id').onDelete('cascade'),
      )
      .addColumn('member_id', 'uuid', (column) =>
        column.notNull().references('members.id').onDelete('cascade'),
      )
      .addColumn('content', 'jsonb', (column) => column.notNull())
      .addColumn('updated_at', 'timestamptz', (column) => column.notNull())
      .execute();
    await db.schema
      .createTable('maker_reminders')
      .addColumn('door_id', 'uuid', (column) =>
        column.primaryKey().references('doors.id').onDelete('cascade'),
      )
      .execute();
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.dropTable('maker_reminders').execute();
    await db.schema.dropTable('door_gifts').execute();
    await db.schema.alterTable('doors').dropColumn('maker_id').execute();
  }
}
