import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/** A door's audio can have its own heading; without one it says "Hør på dette". */
export class M0019DoorAudioTitleMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('doors').addColumn('audio_title', 'text').execute();
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('doors').dropColumn('audio_title').execute();
  }
}
