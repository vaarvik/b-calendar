import type { Migration, MigrationProvider } from 'kysely/migration';
import { M0001CalendarsMigration } from './m0001-calendars.migration.js';
import { M0002FeaturedDoorsMigration } from './m0002-featured-doors.migration.js';
import { M0003DoorTimesOfDayMigration } from './m0003-door-times-of-day.migration.js';
import { M0004DraftsAndVersionsMigration } from './m0004-drafts-and-versions.migration.js';
import { M0005HiddenDoorsMigration } from './m0005-hidden-doors.migration.js';
import { M0006DoorVideoAndAudioMigration } from './m0006-door-video-and-audio.migration.js';
import { M0007FollowerLinksMigration } from './m0007-follower-links.migration.js';
import { M0008SecondPhotosMigration } from './m0008-second-photos.migration.js';
import { M0009DoorCommentsMigration } from './m0009-door-comments.migration.js';
import { M0010MembersMigration } from './m0010-members.migration.js';
import { M0011AccountsMigration } from './m0011-accounts.migration.js';
import { M0012ReactionsMigration } from './m0012-reactions.migration.js';
import { M0013ActivitiesMigration } from './m0013-activities.migration.js';
import { M0014CommentEditsMigration } from './m0014-comment-edits.migration.js';
import { M0015PhotoReactionsMigration } from './m0015-photo-reactions.migration.js';
import { M0016CommentGifsMigration } from './m0016-comment-gifs.migration.js';
import { M0017FriendDoorsMigration } from './m0017-friend-doors.migration.js';
import { M0018MeetupsMigration } from './m0018-meetups.migration.js';
import { M0019DoorAudioTitleMigration } from './m0019-door-audio-title.migration.js';

/**
 * Every migration, keyed so that string order is execution order. Add new ones at the end.
 * Kysely copies migration objects with spread, which drops class methods, so each class is
 * handed over as a plain `{ up, down }` object bound to its instance.
 */
export class AllMigrationsProvider implements MigrationProvider {
  public getMigrations(): Promise<Record<string, Migration>> {
    const migrations: Record<string, Required<Migration>> = {
      '0001_calendars': new M0001CalendarsMigration(),
      '0002_featured_doors': new M0002FeaturedDoorsMigration(),
      '0003_door_times_of_day': new M0003DoorTimesOfDayMigration(),
      '0004_drafts_and_versions': new M0004DraftsAndVersionsMigration(),
      '0005_hidden_doors': new M0005HiddenDoorsMigration(),
      '0006_door_video_and_audio': new M0006DoorVideoAndAudioMigration(),
      '0007_follower_links': new M0007FollowerLinksMigration(),
      '0008_second_photos': new M0008SecondPhotosMigration(),
      '0009_door_comments': new M0009DoorCommentsMigration(),
      '0010_members': new M0010MembersMigration(),
      '0011_accounts': new M0011AccountsMigration(),
      '0012_reactions': new M0012ReactionsMigration(),
      '0013_activities': new M0013ActivitiesMigration(),
      '0014_comment_edits': new M0014CommentEditsMigration(),
      '0015_photo_reactions': new M0015PhotoReactionsMigration(),
      '0016_comment_gifs': new M0016CommentGifsMigration(),
      '0017_friend_doors': new M0017FriendDoorsMigration(),
      '0018_meetups': new M0018MeetupsMigration(),
      '0019_door_audio_title': new M0019DoorAudioTitleMigration(),
    };
    return Promise.resolve(
      Object.fromEntries(
        Object.entries(migrations).map(([name, migration]) => [
          name,
          { up: (db) => migration.up(db), down: (db) => migration.down(db) } satisfies Migration,
        ]),
      ),
    );
  }
}
