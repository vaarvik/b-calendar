import {
  KeyCalendarAccessAuthenticator,
  UploadMediaUseCase,
  UploadMemberPhotoUseCase,
} from '@b-calendar/application';
import { UnauthenticatedError, ValidationError, WatchOnlyError } from '@b-calendar/contracts';
import { TestData } from '@b-calendar/contracts/test-kit';
import { ConstantTimeSecretMatcher } from '@b-calendar/domain';
import {
  InMemoryCalendarRepository,
  InMemoryMediaFileRepository,
  InMemoryMediaStorage,
  InMemoryMemberRepository,
} from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';
import { ManualClock, RandomIds } from '../shared/fakes.js';

async function* bytes(count: number): AsyncIterable<Uint8Array> {
  await Promise.resolve();
  yield new Uint8Array(count);
}

async function setup() {
  const data = new TestData();
  const calendars = new InMemoryCalendarRepository();
  const members = new InMemoryMemberRepository();
  const files = new InMemoryMediaFileRepository();
  const owner = data.accountId();
  const owned = data.calendar({ ownerId: owner });
  const unowned = data.calendar();
  await calendars.create(owned);
  await calendars.create(unowned);
  const ida = data.member(owned.id);
  const lost = data.member(unowned.id);
  await members.create(ida);
  await members.create(lost);
  const upload = new UploadMemberPhotoUseCase(
    new KeyCalendarAccessAuthenticator(calendars, members, new ConstantTimeSecretMatcher()),
    new UploadMediaUseCase(
      new InMemoryMediaStorage(),
      files,
      files,
      new RandomIds(),
      new ManualClock(),
      {
        calendars: 5,
        mediaBytes: 1024,
        membersPerCalendar: 30,
      },
    ),
  );
  return { upload, owner, owned, unowned, ida, lost, files };
}

describe('UploadMemberPhoto', () => {
  it('keeps a member’s photo, counted against the calendar owner', async () => {
    const { upload, owner, owned, ida, files } = await setup();

    const output = await upload.execute({
      slug: owned.slug,
      accessKey: ida.key,
      contentType: 'image/jpeg',
      chunks: bytes(10),
    });

    expect(output.kind).toBe('image');
    await expect(files.listByOwner(owner)).resolves.toHaveLength(1);
  });

  it('refuses the follower link, anything but a photo, a calendar without an owner and a wrong key', async () => {
    const { upload, owned, unowned, ida, lost } = await setup();
    const send = (slug: string, accessKey: string, contentType = 'image/jpeg') =>
      upload.execute({ slug, accessKey, contentType, chunks: bytes(10) });

    await expect(send(owned.slug, owned.followerKey)).rejects.toBeInstanceOf(WatchOnlyError);
    await expect(send(owned.slug, ida.key, 'video/mp4')).rejects.toBeInstanceOf(ValidationError);
    await expect(send(unowned.slug, lost.key)).rejects.toBeInstanceOf(ValidationError);
    await expect(send(owned.slug, 'wrong')).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});
