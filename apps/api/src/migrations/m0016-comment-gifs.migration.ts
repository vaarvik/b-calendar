import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/** A comment can be a GIF from Giphy, with or without words. */
export class M0016CommentGifsMigration implements Migration {
  public async up(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('door_comments').addColumn('gif_url', 'text').execute();
  }

  public async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('door_comments').dropColumn('gif_url').execute();
  }
}
