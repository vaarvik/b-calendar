import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/** Which meetup doors' "it's time" push went out. Riddle sounds and meetups live in the activity's JSON. */
export class M0018MeetupsMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .createTable('activity_meetups')
      .addColumn('door_id', 'uuid', (column) =>
        column.primaryKey().references('doors.id').onDelete('cascade'),
      )
      .execute();
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.dropTable('activity_meetups').execute();
  }
}
