import {
  describeAccountRepositoryContract,
  describeActivityRepositoryContract,
  describeCalendarRepositoryContract,
  describeCalendarVersionRepositoryContract,
  describeDoorCommentRepositoryContract,
  describeDoorGiftRepositoryContract,
  describeDoorOpeningRepositoryContract,
  describeDoorRepositoryContract,
  describeDraftDoorRepositoryContract,
  describeMediaFileRepositoryContract,
  describeMemberRepositoryContract,
  describeReactionRepositoryContract,
  describeSubscriptionRepositoryContract,
} from '@b-calendar/contracts/test-kit';
import { NO_MIGRATIONS } from 'kysely/migration';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PgAccountRepository } from '../../src/accounts/pg-account.repository.js';
import { PgActivityAnswerRepository } from '../../src/activities/pg-activity-answer.repository.js';
import { PgActivityMeetupRepository } from '../../src/activities/pg-activity-meetup.repository.js';
import { PgActivityRevealRepository } from '../../src/activities/pg-activity-reveal.repository.js';
import { PgCalendarVersionRepository } from '../../src/calendars/pg-calendar-version.repository.js';
import { PgCalendarRepository } from '../../src/calendars/pg-calendar.repository.js';
import { PgDoorCommentRepository } from '../../src/comments/pg-door-comment.repository.js';
import { PgDoorOpeningRepository } from '../../src/doors/pg-door-opening.repository.js';
import { PgDoorRepository } from '../../src/doors/pg-door.repository.js';
import { PgDraftDoorRepository } from '../../src/doors/pg-draft-door.repository.js';
import { PgMediaFileRepository } from '../../src/media/pg-media-file.repository.js';
import { PgDoorGiftRepository } from '../../src/gifts/pg-door-gift.repository.js';
import { PgMakerReminderRepository } from '../../src/gifts/pg-maker-reminder.repository.js';
import { PgMemberRepository } from '../../src/members/pg-member.repository.js';
import { PgReactionDigestRepository } from '../../src/reactions/pg-reaction-digest.repository.js';
import { PgReactionRepository } from '../../src/reactions/pg-reaction.repository.js';
import { PgDatabaseErrorTranslator } from '../../src/shared/pg-database-error.translator.js';
import { PgSubscriptionRepository } from '../../src/subscriptions/pg-subscription.repository.js';
import { PostgresTestDatabase } from './postgres-test.database.js';

const database = new PostgresTestDatabase();
const errors = new PgDatabaseErrorTranslator();

beforeAll(() => database.start(), 300_000);
afterAll(() => database.stop());

async function fresh() {
  await database.reset();
  return new PgCalendarRepository(database.db, errors);
}

describeCalendarRepositoryContract('PgCalendarRepository', async () => {
  const calendars = await fresh();
  return {
    writer: calendars,
    reader: calendars,
    accounts: new PgAccountRepository(database.db, errors),
  };
});

describeAccountRepositoryContract('PgAccountRepository', async () => {
  await fresh();
  const accounts = new PgAccountRepository(database.db, errors);
  return { writer: accounts, reader: accounts };
});

describeMediaFileRepositoryContract('PgMediaFileRepository', async () => {
  await fresh();
  const files = new PgMediaFileRepository(database.db, errors);
  return { writer: files, reader: files, accounts: new PgAccountRepository(database.db, errors) };
});

describeDoorRepositoryContract('PgDoorRepository', async () => {
  const calendars = await fresh();
  const doors = new PgDoorRepository(database.db, errors);
  return {
    writer: doors,
    reader: doors,
    calendars,
    members: new PgMemberRepository(database.db, errors),
  };
});

describeDraftDoorRepositoryContract('PgDraftDoorRepository', async () => {
  const calendars = await fresh();
  const drafts = new PgDraftDoorRepository(database.db, errors);
  return { writer: drafts, reader: drafts, calendars };
});

describeCalendarVersionRepositoryContract('PgCalendarVersionRepository', async () => {
  const calendars = await fresh();
  const versions = new PgCalendarVersionRepository(database.db, errors);
  return { writer: versions, reader: versions, calendars };
});

describeDoorCommentRepositoryContract('PgDoorCommentRepository', async () => {
  const calendars = await fresh();
  const comments = new PgDoorCommentRepository(database.db, errors);
  return {
    writer: comments,
    reader: comments,
    calendars,
    doors: new PgDoorRepository(database.db, errors),
    members: new PgMemberRepository(database.db, errors),
  };
});

describeActivityRepositoryContract('PgActivityAnswerRepository', async () => {
  const calendars = await fresh();
  const answers = new PgActivityAnswerRepository(database.db, errors);
  return {
    writer: answers,
    reader: answers,
    reveals: new PgActivityRevealRepository(database.db, errors),
    meetups: new PgActivityMeetupRepository(database.db, errors),
    calendars,
    doors: new PgDoorRepository(database.db, errors),
    members: new PgMemberRepository(database.db, errors),
  };
});

describeDoorGiftRepositoryContract('PgDoorGiftRepository', async () => {
  const calendars = await fresh();
  const gifts = new PgDoorGiftRepository(database.db, errors);
  return {
    writer: gifts,
    reader: gifts,
    reminders: new PgMakerReminderRepository(database.db, errors),
    calendars,
    doors: new PgDoorRepository(database.db, errors),
    members: new PgMemberRepository(database.db, errors),
  };
});

describeReactionRepositoryContract('PgReactionRepository', async () => {
  const calendars = await fresh();
  const reactions = new PgReactionRepository(database.db, errors);
  return {
    writer: reactions,
    reader: reactions,
    digests: new PgReactionDigestRepository(database.db, errors),
    calendars,
    doors: new PgDoorRepository(database.db, errors),
    comments: new PgDoorCommentRepository(database.db, errors),
    members: new PgMemberRepository(database.db, errors),
  };
});

describeMemberRepositoryContract('PgMemberRepository', async () => {
  const calendars = await fresh();
  const members = new PgMemberRepository(database.db, errors);
  return { writer: members, reader: members, calendars };
});

describeDoorOpeningRepositoryContract('PgDoorOpeningRepository', async () => {
  const calendars = await fresh();
  const openings = new PgDoorOpeningRepository(database.db, errors);
  return {
    writer: openings,
    reader: openings,
    calendars,
    doors: new PgDoorRepository(database.db, errors),
    members: new PgMemberRepository(database.db, errors),
  };
});

describeSubscriptionRepositoryContract('PgSubscriptionRepository', async () => {
  const calendars = await fresh();
  const subscriptions = new PgSubscriptionRepository(database.db);
  return {
    writer: subscriptions,
    reader: subscriptions,
    calendars,
    members: new PgMemberRepository(database.db, errors),
  };
});

describe('migrations', () => {
  it('go all the way down and up again', async () => {
    const down = await database.migrator().migrateTo(NO_MIGRATIONS);
    expect(down.error).toBeUndefined();
    const up = await database.migrator().migrateToLatest();
    expect(up.error).toBeUndefined();
  });
});
