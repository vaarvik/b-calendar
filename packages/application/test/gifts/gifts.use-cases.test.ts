import {
  KeyCalendarAccessAuthenticator,
  ListMadeDoorsUseCase,
  NotifyMakerRemindersUseCase,
  PushMemberNotifier,
  WriteDoorGiftUseCase,
  ZodInputValidator,
} from '@b-calendar/application';
import { ActivityClosedError, NotFoundError, ValidationError } from '@b-calendar/contracts';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import { ConstantTimeSecretMatcher, PathPushMessageFactory } from '@b-calendar/domain';
import {
  InMemoryCalendarRepository,
  InMemoryDoorGiftRepository,
  InMemoryDoorRepository,
  InMemoryMakerReminderRepository,
  InMemoryMemberRepository,
  InMemorySubscriptionRepository,
} from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';
import { ManualClock, RecordingPushSender, SilentLogger } from '../shared/fakes.js';

async function setup() {
  const data = new TestData();
  const calendars = new InMemoryCalendarRepository();
  const doors = new InMemoryDoorRepository();
  const members = new InMemoryMemberRepository();
  const gifts = new InMemoryDoorGiftRepository(doors);
  const subscriptions = new InMemorySubscriptionRepository();
  const clock = new ManualClock();
  const push = new RecordingPushSender();
  const calendar = data.calendar();
  await calendars.create(calendar);
  const ida = data.member(calendar.id, { name: 'Ida' });
  const ola = data.member(calendar.id, { name: 'Ola' });
  await members.create(ida);
  await members.create(ola);
  const soon = data.door(calendar.id, { number: 1, opensAt: hoursAfter(T0, 10), maker: ida.id });
  const later = data.door(calendar.id, { number: 2, opensAt: hoursAfter(T0, 48), maker: ida.id });
  const opened = data.door(calendar.id, { number: 3, opensAt: hoursAfter(T0, -1), maker: ida.id });
  const olas = data.door(calendar.id, { number: 4, opensAt: hoursAfter(T0, 5), maker: ola.id });
  for (const door of [soon, later, opened, olas, data.door(calendar.id, { number: 5 })]) {
    await doors.create(door);
  }
  const access = new KeyCalendarAccessAuthenticator(
    calendars,
    members,
    new ConstantTimeSecretMatcher(),
  );
  return {
    data,
    calendar,
    soon,
    later,
    opened,
    olas,
    ida,
    ola,
    subscriptions,
    clock,
    push,
    idas: { slug: calendar.slug, accessKey: ida.key },
    followers: { slug: calendar.slug, accessKey: calendar.followerKey },
    list: new ListMadeDoorsUseCase(access, doors, gifts, clock),
    write: new WriteDoorGiftUseCase(access, doors, gifts, gifts, clock, new ZodInputValidator()),
    remind: new NotifyMakerRemindersUseCase(
      doors,
      gifts,
      new InMemoryMakerReminderRepository(),
      calendars,
      new PushMemberNotifier(subscriptions, subscriptions, push, new SilentLogger()),
      new PathPushMessageFactory(),
      clock,
    ),
  };
}

const content = { title: 'Fra meg 🎁', message: 'Hei!', imageUrl: null, activity: null };

describe('ListMadeDoors and WriteDoorGift', () => {
  it('lets a member make a door that opened empty, once', async () => {
    const { list, write, idas, opened } = await setup();

    await expect(write.execute({ ...idas, doorId: opened.id, content })).resolves.toMatchObject({
      opened: true,
      content,
    });

    await expect(list.execute(idas)).resolves.toContainEqual(
      expect.objectContaining({ number: 3, opened: true, content }),
    );
    await expect(write.execute({ ...idas, doorId: opened.id, content })).rejects.toBeInstanceOf(
      ActivityClosedError,
    );
  });

  it('shows a member the doors they make, and lets them write one until it opens', async () => {
    const { list, write, idas, followers, soon, opened } = await setup();

    await write.execute({ ...idas, doorId: soon.id, content });

    await expect(list.execute(idas)).resolves.toEqual([
      { doorId: soon.id, number: 1, opensAt: soon.opensAt, opened: false, content },
      expect.objectContaining({ number: 2, content: null }) as unknown,
      expect.objectContaining({ number: 3, opened: true }) as unknown,
    ]);
    await expect(list.execute(followers)).resolves.toEqual([]);
    await write.execute({ ...idas, doorId: opened.id, content });
    await expect(write.execute({ ...idas, doorId: opened.id, content })).rejects.toBeInstanceOf(
      ActivityClosedError,
    );
  });

  it('refuses someone else’s door, the follower link and empty content', async () => {
    const { write, idas, followers, olas, soon } = await setup();

    await expect(write.execute({ ...idas, doorId: olas.id, content })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(write.execute({ ...followers, doorId: soon.id, content })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      write.execute({ ...idas, doorId: soon.id, content: { ...content, title: ' ' } }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('takes a poll, a quiz, a guess or a photo from a friend, and leaves the rest to the giver', async () => {
    const { write, idas, soon, data } = await setup();
    const poll = data.activity({ scoring: 'none' });
    const team = data.activity({ answerGroup: 'Jenter' });
    const pair = {
      ...poll,
      activity: { kind: 'pair', prompt: 'Skriv til', anonymous: true, public: false },
    };

    await expect(
      write.execute({ ...idas, doorId: soon.id, content: { ...content, activity: poll } }),
    ).resolves.toMatchObject({ content: { activity: poll } });
    for (const refused of [team, pair, { ...poll, sound: { url: '/media/a.m4a' } }]) {
      await expect(
        write.execute({ ...idas, doorId: soon.id, content: { ...content, activity: refused } }),
      ).rejects.toBeInstanceOf(ValidationError);
    }
  });
});

describe('NotifyMakerReminders', () => {
  it('reminds a maker once, the day before, of an empty door only', async () => {
    const { remind, ola, ida, subscriptions, data, calendar, push } = await setup();
    for (const member of [ida, ola]) {
      await subscriptions.upsert(
        data.subscription(calendar.id, {
          endpoint: `https://push.example.com/${member.name}`,
          memberId: member.id,
        }),
      );
    }
    await expect(remind.execute()).resolves.toEqual({ sent: 2 });
    await expect(remind.execute()).resolves.toEqual({ sent: 0 });

    expect(push.sent.map((sent) => [sent.endpoint, sent.message.title])).toEqual([
      ['https://push.example.com/Ida', '🎁 Luke 1 åpner i morgen'],
      ['https://push.example.com/Ola', '🎁 Luke 4 åpner i morgen'],
    ]);
  });

  it('does not remind a maker who filled the door in', async () => {
    const { remind, write, idas, soon } = await setup();
    await write.execute({ ...idas, doorId: soon.id, content });

    await expect(remind.execute()).resolves.toEqual({ sent: 1 });
  });
});
