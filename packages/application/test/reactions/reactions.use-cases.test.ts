import {
  KeyCalendarAccessAuthenticator,
  PushMemberNotifier,
  ListDoorReactionsUseCase,
  ListGiverDoorReactionsUseCase,
  NotifyReactionDigestsUseCase,
  ToggleGiverReactionUseCase,
  ToggleReactionUseCase,
  VisibleOpenedDoorLocator,
  ZodInputValidator,
} from '@b-calendar/application';
import {
  ActivityClosedError,
  ConflictError,
  DoorLockedError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
  WatchOnlyError,
} from '@b-calendar/contracts';
import type { Reaction, ReactionReader, ReactionWriter } from '@b-calendar/contracts';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import {
  ConstantTimeSecretMatcher,
  EveningReactionDigestDecider,
  GroupingReactionSummarizer,
  OpensAtRecipientDoorPresenter,
  PathPushMessageFactory,
  UrlDoorLinkClassifier,
} from '@b-calendar/domain';
import {
  InMemoryActivityAnswerRepository,
  InMemoryCalendarRepository,
  InMemoryDoorCommentRepository,
  InMemoryDoorRepository,
  InMemoryMemberRepository,
  InMemoryReactionDigestRepository,
  InMemoryReactionRepository,
  InMemorySubscriptionRepository,
} from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';
import { ManualClock, RandomIds, RecordingPushSender, SilentLogger } from '../shared/fakes.js';

/** Reactions that a double tap already wrote or removed, as a race would leave them. */
class RacingReactions implements ReactionReader, ReactionWriter {
  public constructor(
    private readonly inner: InMemoryReactionRepository,
    private readonly failure: Error | null,
  ) {}
  public listByDoor(doorId: Reaction['doorId']): Promise<Reaction[]> {
    return this.inner.listByDoor(doorId);
  }
  public listSince(since: Date): Promise<Reaction[]> {
    return this.inner.listSince(since);
  }
  public create(): Promise<void> {
    return Promise.reject(this.failure ?? new ConflictError('There already.'));
  }
  public remove(): Promise<void> {
    return Promise.reject(this.failure ?? new NotFoundError('Reaction', 'x'));
  }
}

async function setup(outcomes: Record<string, 'sent' | 'gone' | 'failed'> = {}) {
  const data = new TestData();
  const calendars = new InMemoryCalendarRepository();
  const doors = new InMemoryDoorRepository();
  const members = new InMemoryMemberRepository();
  const comments = new InMemoryDoorCommentRepository();
  const reactions = new InMemoryReactionRepository();
  const answers = new InMemoryActivityAnswerRepository();
  const subscriptions = new InMemorySubscriptionRepository();
  const clock = new ManualClock();
  const validator = new ZodInputValidator();
  const summarizer = new GroupingReactionSummarizer();
  const ids = new RandomIds();
  const calendar = data.calendar();
  await calendars.create(calendar);
  const ida = data.member(calendar.id, { name: 'Ida' });
  const ola = data.member(calendar.id, { name: 'Ola' });
  await members.create(ida);
  await members.create(ola);
  const open = data.door(calendar.id, { number: 1, opensAt: hoursAfter(T0, -1) });
  const locked = data.door(calendar.id, { number: 2, opensAt: hoursAfter(T0, 1) });
  for (const door of [open, locked]) {
    await doors.create(door);
  }
  const comment = data.comment(open.id, { author: 'Ola', role: 'member', memberId: ola.id });
  const photoActivity = (revealAfterMinutes: number) => ({
    activity: { kind: 'photo' as const, prompt: 'Frokost!', onTimeMinutes: 10 },
    revealAfterMinutes,
    image: null,
    sound: null,
  });
  const revealed = data.door(calendar.id, {
    number: 3,
    opensAt: hoursAfter(T0, -1),
    activity: photoActivity(60),
  });
  const hiddenPhotos = data.door(calendar.id, {
    number: 4,
    opensAt: hoursAfter(T0, -1),
    activity: photoActivity(120),
  });
  await doors.create(revealed);
  await doors.create(hiddenPhotos);
  const olasPhoto = data.answer(revealed.id, ola.id, { mediaUrl: '/media/o.jpg' });
  const earlyPhoto = data.answer(hiddenPhotos.id, ola.id, { mediaUrl: '/media/e.jpg' });
  await answers.upsert(olasPhoto);
  await answers.upsert(earlyPhoto);
  await comments.create(comment);
  const locator = new VisibleOpenedDoorLocator(
    new KeyCalendarAccessAuthenticator(calendars, members, new ConstantTimeSecretMatcher()),
    doors,
    new OpensAtRecipientDoorPresenter(new UrlDoorLinkClassifier()),
    clock,
  );
  const push = new RecordingPushSender(outcomes);
  const messages = new PathPushMessageFactory();
  const notifier = new PushMemberNotifier(subscriptions, subscriptions, push, new SilentLogger());
  const toggleWith = (store: ReactionReader & ReactionWriter) =>
    new ToggleReactionUseCase(
      locator,
      store,
      store,
      members,
      comments,
      answers,
      summarizer,
      notifier,
      messages,
      ids,
      clock,
      validator,
    );
  const giverWith = (store: ReactionReader & ReactionWriter) =>
    new ToggleGiverReactionUseCase(
      calendars,
      doors,
      store,
      store,
      members,
      comments,
      answers,
      summarizer,
      notifier,
      messages,
      ids,
      clock,
      validator,
    );
  return {
    data,
    revealed,
    hiddenPhotos,
    olasPhoto,
    earlyPhoto,
    calendar,
    open,
    locked,
    comment,
    comments,
    doors,
    ida,
    reactions,
    subscriptions,
    clock,
    push,
    idas: { slug: calendar.slug, accessKey: ida.key },
    olas: { slug: calendar.slug, accessKey: ola.key },
    followers: { slug: calendar.slug, accessKey: calendar.followerKey },
    toggleWith,
    giverWith,
    toggle: toggleWith(reactions),
    giver: giverWith(reactions),
    list: new ListDoorReactionsUseCase(locator, reactions, members, comments, answers, summarizer),
    listGiver: new ListGiverDoorReactionsUseCase(
      doors,
      reactions,
      members,
      comments,
      answers,
      summarizer,
    ),
    digest: new NotifyReactionDigestsUseCase(
      reactions,
      new InMemoryReactionDigestRepository(),
      calendars,
      doors,
      comments,
      subscriptions,
      subscriptions,
      push,
      new EveningReactionDigestDecider({ hour: 20 }),
      new PathPushMessageFactory(),
      clock,
      new SilentLogger(),
    ),
  };
}

describe('ToggleReaction and ListDoorReactions', () => {
  it('adds a member’s reaction, and takes it back on the second tap', async () => {
    const { toggle, list, idas, olas, followers, comment } = await setup();

    await toggle.execute({ ...idas, number: 1, commentId: null, answerId: null, emoji: '❤️' });
    await toggle.execute({ ...olas, number: 1, commentId: null, answerId: null, emoji: '❤️' });
    const after = await toggle.execute({
      ...idas,
      number: 1,
      commentId: comment.id,
      answerId: null,
      emoji: '😂',
    });

    expect(after).toEqual({
      door: [{ emoji: '❤️', count: 2, names: ['Ida', 'Ola'], giver: false, mine: true }],
      comments: {
        [comment.id]: [{ emoji: '😂', count: 1, names: ['Ida'], giver: false, mine: true }],
      },
      answers: {},
    });
    await toggle.execute({ ...idas, number: 1, commentId: null, answerId: null, emoji: '❤️' });
    await expect(list.execute({ ...followers, number: 1 })).resolves.toMatchObject({
      door: [{ emoji: '❤️', names: ['Ola'], mine: false }],
    });
  });

  it('lets the follower link watch, not react', async () => {
    const { toggle, followers } = await setup();

    await expect(
      toggle.execute({ ...followers, number: 1, commentId: null, answerId: null, emoji: '❤️' }),
    ).rejects.toBeInstanceOf(WatchOnlyError);
  });

  it('refuses a locked door, a comment from elsewhere, a strange emoji and a wrong key', async () => {
    const { toggle, list, idas, data } = await setup();

    await expect(
      toggle.execute({ ...idas, number: 2, commentId: null, answerId: null, emoji: '❤️' }),
    ).rejects.toBeInstanceOf(DoorLockedError);
    await expect(list.execute({ ...idas, number: 2 })).rejects.toBeInstanceOf(DoorLockedError);
    await expect(
      toggle.execute({
        ...idas,
        number: 1,
        commentId: data.commentId(),
        answerId: null,
        emoji: '❤️',
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      toggle.execute({ ...idas, number: 1, commentId: null, answerId: null, emoji: '💩' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      toggle.execute({
        ...idas,
        accessKey: 'wrong',
        number: 1,
        commentId: null,
        answerId: null,
        emoji: '❤️',
      }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('takes a double tap that raced itself as done, and lets other failures through', async () => {
    const { toggleWith, reactions, idas, data, calendar, open, ida } = await setup();
    await reactions.create(data.reaction(calendar.id, open.id, { memberId: ida.id, emoji: '🔥' }));
    const raced = toggleWith(new RacingReactions(reactions, null));
    const broken = toggleWith(new RacingReactions(reactions, new Error('down')));

    await expect(
      raced.execute({ ...idas, number: 1, commentId: null, answerId: null, emoji: '❤️' }),
    ).resolves.toBeDefined();
    await expect(
      raced.execute({ ...idas, number: 1, commentId: null, answerId: null, emoji: '🔥' }),
    ).resolves.toBeDefined();
    await expect(
      broken.execute({ ...idas, number: 1, commentId: null, answerId: null, emoji: '❤️' }),
    ).rejects.toThrow('down');
    await expect(
      broken.execute({ ...idas, number: 1, commentId: null, answerId: null, emoji: '🔥' }),
    ).rejects.toThrow('down');
  });
});

describe('a reaction to a comment', () => {
  it('tells the comment’s writer, on their own phones only, but not about their own', async () => {
    const { toggle, giver, idas, olas, open, comment, subscriptions, data, calendar, ida, push } =
      await setup();
    const olasPhone = data.subscription(calendar.id, {
      endpoint: 'https://push.example.com/ola',
      memberId: comment.memberId,
    });
    await subscriptions.upsert(olasPhone);
    await subscriptions.upsert(
      data.subscription(calendar.id, {
        endpoint: 'https://push.example.com/ida',
        memberId: ida.id,
      }),
    );

    await toggle.execute({
      ...idas,
      number: 1,
      commentId: comment.id,
      answerId: null,
      emoji: '🔥',
    });
    await toggle.execute({
      ...idas,
      number: 1,
      commentId: comment.id,
      answerId: null,
      emoji: '🔥',
    });
    await toggle.execute({
      ...olas,
      number: 1,
      commentId: comment.id,
      answerId: null,
      emoji: '❤️',
    });
    await giver.execute({ doorId: open.id, commentId: comment.id, answerId: null, emoji: '👏' });

    expect(push.sent.map((sent) => [sent.endpoint, sent.message.title])).toEqual([
      ['https://push.example.com/ola', '🔥 Ida reagerte på kommentaren din'],
      ['https://push.example.com/ola', '👏 Giveren reagerte på kommentaren din'],
    ]);
  });
});

describe('a reaction to a photo', () => {
  it('waits for the reveal, then tells the one who took it', async () => {
    const t = await setup();
    await t.subscriptions.upsert(
      t.data.subscription(t.calendar.id, {
        endpoint: 'https://push.example.com/ola',
        memberId: t.olasPhoto.memberId,
      }),
    );

    const after = await t.toggle.execute({
      ...t.idas,
      number: 3,
      commentId: null,
      answerId: t.olasPhoto.id,
      emoji: '🔥',
    });
    await t.giver.execute({
      doorId: t.revealed.id,
      commentId: null,
      answerId: t.olasPhoto.id,
      emoji: '👏',
    });

    expect(after.answers[t.olasPhoto.id]).toEqual([
      { emoji: '🔥', count: 1, names: ['Ida'], giver: false, mine: true },
    ]);
    expect(t.push.sent.map((sent) => sent.message.title)).toEqual([
      '🔥 Ida reagerte på bildet ditt',
      '👏 Giveren reagerte på bildet ditt',
    ]);
    await expect(
      t.toggle.execute({
        ...t.idas,
        number: 4,
        commentId: null,
        answerId: t.earlyPhoto.id,
        emoji: '🔥',
      }),
    ).rejects.toBeInstanceOf(ActivityClosedError);
    await expect(
      t.giver.execute({
        doorId: t.hiddenPhotos.id,
        commentId: null,
        answerId: t.earlyPhoto.id,
        emoji: '🔥',
      }),
    ).rejects.toBeInstanceOf(ActivityClosedError);
    await expect(
      t.toggle.execute({
        ...t.idas,
        number: 3,
        commentId: null,
        answerId: t.earlyPhoto.id,
        emoji: '🔥',
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      t.giver.execute({
        doorId: t.revealed.id,
        commentId: null,
        answerId: t.earlyPhoto.id,
        emoji: '🔥',
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('ToggleGiverReaction and ListGiverDoorReactions', () => {
  it('lets the giver react on an opened door and its comments, and take it back', async () => {
    const { giver, listGiver, open, comment } = await setup();

    await giver.execute({ doorId: open.id, commentId: comment.id, answerId: null, emoji: '🥹' });
    await giver.execute({ doorId: open.id, commentId: null, answerId: null, emoji: '👏' });
    await giver.execute({ doorId: open.id, commentId: null, answerId: null, emoji: '👏' });

    await expect(listGiver.execute({ doorId: open.id })).resolves.toEqual({
      door: [],
      comments: {
        [comment.id]: [{ emoji: '🥹', count: 1, names: [], giver: true, mine: true }],
      },
      answers: {},
    });
  });

  it('refuses a door that has not opened, a comment from elsewhere and a strange emoji', async () => {
    const { giver, open, locked, data } = await setup();

    await expect(
      giver.execute({ doorId: locked.id, commentId: null, answerId: null, emoji: '❤️' }),
    ).rejects.toBeInstanceOf(DoorLockedError);
    await expect(
      giver.execute({ doorId: open.id, commentId: data.commentId(), answerId: null, emoji: '❤️' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      giver.execute({ doorId: open.id, commentId: null, answerId: null, emoji: 'x' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('takes a raced double tap as done, and lets other failures through', async () => {
    const { giverWith, reactions, data, calendar, open } = await setup();
    await reactions.create(data.reaction(calendar.id, open.id, { emoji: '🔥' }));
    const raced = giverWith(new RacingReactions(reactions, null));
    const broken = giverWith(new RacingReactions(reactions, new Error('down')));

    await expect(
      raced.execute({ doorId: open.id, commentId: null, answerId: null, emoji: '❤️' }),
    ).resolves.toBeDefined();
    await expect(
      raced.execute({ doorId: open.id, commentId: null, answerId: null, emoji: '🔥' }),
    ).resolves.toBeDefined();
    await expect(
      broken.execute({ doorId: open.id, commentId: null, answerId: null, emoji: '❤️' }),
    ).rejects.toThrow('down');
    await expect(
      broken.execute({ doorId: open.id, commentId: null, answerId: null, emoji: '🔥' }),
    ).rejects.toThrow('down');
  });
});

describe('NotifyReactionDigests', () => {
  // T0 is 08:00 in Oslo; 20:00 there is T0 + 12 h.
  const evening = hoursAfter(T0, 12);

  it('tells every phone about the day’s most loved, once a day, in the evening', async () => {
    const { digest, toggle, idas, olas, comment, subscriptions, data, calendar, clock, push } =
      await setup();
    await subscriptions.upsert(data.subscription(calendar.id));
    await toggle.execute({
      ...idas,
      number: 1,
      commentId: comment.id,
      answerId: null,
      emoji: '❤️',
    });
    await toggle.execute({
      ...olas,
      number: 1,
      commentId: comment.id,
      answerId: null,
      emoji: '😂',
    });

    await expect(digest.execute()).resolves.toEqual({ sent: 0 });
    clock.set(evening);
    await expect(digest.execute()).resolves.toEqual({ sent: 1 });
    await expect(digest.execute()).resolves.toEqual({ sent: 0 });

    expect(push.sent.map((sent) => sent.message.body)).toEqual([
      'Kommentaren fra Ola på luke 1 fikk 2 reaksjoner i dag.',
    ]);
  });

  it('forgets gone subscriptions and survives failures', async () => {
    const { digest, giver, open, subscriptions, data, calendar, clock, push } = await setup({
      'https://push.example.com/gone': 'gone',
      'https://push.example.com/broken': 'failed',
    });
    await subscriptions.upsert(
      data.subscription(calendar.id, { endpoint: 'https://push.example.com/gone' }),
    );
    await subscriptions.upsert(
      data.subscription(calendar.id, { endpoint: 'https://push.example.com/broken' }),
    );
    await giver.execute({ doorId: open.id, commentId: null, answerId: null, emoji: '❤️' });
    clock.set(evening);

    await expect(digest.execute()).resolves.toEqual({ sent: 1 });
    expect(push.sent).toHaveLength(2);
    await expect(subscriptions.listByCalendar(calendar.id)).resolves.toHaveLength(1);
  });

  it('stays quiet about a comment removed since', async () => {
    const { digest, giver, open, comment, comments, clock, push } = await setup();
    await giver.execute({ doorId: open.id, commentId: comment.id, answerId: null, emoji: '❤️' });
    await comments.remove(comment.id);
    clock.set(evening);

    await expect(digest.execute()).resolves.toEqual({ sent: 0 });
    expect(push.sent).toEqual([]);
  });
});
