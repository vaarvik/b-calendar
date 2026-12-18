import {
  AnswerActivityUseCase,
  KeyCalendarAccessAuthenticator,
  NotifyActivityRevealsUseCase,
  NotifyMeetupsUseCase,
  PushMemberNotifier,
  ReaderMeetupLoader,
  ReaderTelephoneChainLoader,
  ViewActivityUseCase,
  ViewGiverActivityUseCase,
  VisibleOpenedDoorLocator,
  ZodInputValidator,
} from '@b-calendar/application';
import {
  ActivityClosedError,
  NotFoundError,
  ValidationError,
  WatchOnlyError,
} from '@b-calendar/contracts';
import type {
  ActivityMeetupWriter,
  ActivityRevealWriter,
  DoorActivitySettings,
  DoorId,
} from '@b-calendar/contracts';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import {
  ConstantTimeSecretMatcher,
  OpensAtRecipientDoorPresenter,
  PathPushMessageFactory,
  RevealingActivityPresenter,
  RingTelephoneResolver,
  ShuffledPairMatcher,
  TallyActivityScorer,
  TallyMeetupResolver,
  UrlDoorLinkClassifier,
  ZonedDoorScheduleCalculator,
} from '@b-calendar/domain';
import {
  InMemoryActivityAnswerRepository,
  InMemoryActivityMeetupRepository,
  InMemoryActivityRevealRepository,
  InMemoryCalendarRepository,
  InMemoryDoorRepository,
  InMemoryMemberRepository,
  InMemorySubscriptionRepository,
} from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';
import { ManualClock, RandomIds, RecordingPushSender, SilentLogger } from '../shared/fakes.js';

const PAIR: DoorActivitySettings = {
  activity: { kind: 'pair', prompt: 'Skriv noe fint', anonymous: true, public: false },
  revealAfterMinutes: 120,
  image: null,
  sound: null,
};

async function setup(
  outcomes: Record<string, 'sent' | 'gone' | 'failed'> = {},
  reveals: ActivityRevealWriter = new InMemoryActivityRevealRepository(),
  meetups: ActivityMeetupWriter = new InMemoryActivityMeetupRepository(),
) {
  const data = new TestData();
  const calendars = new InMemoryCalendarRepository();
  const doors = new InMemoryDoorRepository();
  const members = new InMemoryMemberRepository();
  const answers = new InMemoryActivityAnswerRepository();
  const subscriptions = new InMemorySubscriptionRepository();
  const clock = new ManualClock();
  const push = new RecordingPushSender(outcomes);
  const messages = new PathPushMessageFactory();
  const matcher = new ShuffledPairMatcher();
  const presenter = new RevealingActivityPresenter(
    matcher,
    new TallyActivityScorer(),
    new RingTelephoneResolver(matcher),
  );
  const chains = new ReaderTelephoneChainLoader(doors, answers);
  const resolver = new TallyMeetupResolver(new ZonedDoorScheduleCalculator());
  const meetupLoader = new ReaderMeetupLoader(calendars, resolver);
  const calendar = data.calendar();
  await calendars.create(calendar);
  const ida = data.member(calendar.id, { name: 'Ida' });
  const ola = data.member(calendar.id, { name: 'Ola' });
  await members.create(ida);
  await members.create(ola);
  const opened = hoursAfter(T0, -1);
  const vote = data.door(calendar.id, { number: 1, opensAt: opened, activity: data.activity() });
  const pair = data.door(calendar.id, { number: 2, opensAt: opened, activity: PAIR });
  const plain = data.door(calendar.id, { number: 3, opensAt: opened });
  for (const door of [vote, pair, plain]) {
    await doors.create(door);
  }
  const locator = new VisibleOpenedDoorLocator(
    new KeyCalendarAccessAuthenticator(calendars, members, new ConstantTimeSecretMatcher()),
    doors,
    new OpensAtRecipientDoorPresenter(new UrlDoorLinkClassifier()),
    clock,
  );
  const logger = new SilentLogger();
  return {
    data,
    calendar,
    vote,
    pair,
    plain,
    doors,
    ida,
    ola,
    answers,
    subscriptions,
    clock,
    push,
    matcher,
    idas: { slug: calendar.slug, accessKey: ida.key },
    olas: { slug: calendar.slug, accessKey: ola.key },
    followers: { slug: calendar.slug, accessKey: calendar.followerKey },
    view: new ViewActivityUseCase(
      locator,
      members,
      answers,
      presenter,
      chains,
      meetupLoader,
      clock,
    ),
    giver: new ViewGiverActivityUseCase(
      doors,
      members,
      answers,
      presenter,
      chains,
      meetupLoader,
      clock,
    ),
    answer: new AnswerActivityUseCase(
      locator,
      members,
      answers,
      answers,
      presenter,
      chains,
      meetupLoader,
      matcher,
      new PushMemberNotifier(subscriptions, subscriptions, push, logger),
      messages,
      new RandomIds(),
      clock,
      new ZodInputValidator(),
    ),
    reveal: new NotifyActivityRevealsUseCase(
      doors,
      reveals,
      calendars,
      subscriptions,
      subscriptions,
      push,
      messages,
      clock,
      logger,
      { graceMinutes: 60 },
    ),
    meetup: new NotifyMeetupsUseCase(
      doors,
      answers,
      meetups,
      resolver,
      calendars,
      subscriptions,
      subscriptions,
      push,
      messages,
      clock,
      logger,
      { graceMinutes: 60 },
    ),
  };
}

/** The setup with a meetup door, number 4: answers out an hour after T0, times 19:00 and 23:00 in Oslo. */
async function withMeetup(
  outcomes: Record<string, 'sent' | 'gone' | 'failed'> = {},
  meetups?: ActivityMeetupWriter,
) {
  const world = await setup(outcomes, undefined, meetups);
  const door = world.data.door(world.calendar.id, {
    number: 4,
    opensAt: hoursAfter(T0, -1),
    activity: {
      ...world.data.activity({
        scoring: 'none',
        options: ['19:00', '23:00'],
        meetup: { what: 'FaceTime', link: null },
      }),
      revealAfterMinutes: 120,
    },
  });
  await world.doors.create(door);
  return { ...world, door };
}

describe('AnswerActivity and ViewActivity', () => {
  it('takes a member’s vote, lets them change it, and shows it back', async () => {
    const { answer, view, idas, followers } = await setup();

    await answer.execute({ ...idas, number: 1, answer: { choice: '🧊' } });
    const changed = await answer.execute({ ...idas, number: 1, answer: { choice: '🔥' } });

    expect(changed).toMatchObject({ mine: { choice: '🔥' }, answered: 1, expected: 2 });
    await expect(view.execute({ ...followers, number: 1 })).resolves.toMatchObject({
      mine: null,
      answered: 1,
      results: null,
    });
  });

  it('refuses the follower link, an option that is not there, and a door without an activity', async () => {
    const { answer, view, idas, followers } = await setup();

    await expect(
      answer.execute({ ...followers, number: 1, answer: { choice: '🔥' } }),
    ).rejects.toBeInstanceOf(WatchOnlyError);
    await expect(
      answer.execute({ ...idas, number: 1, answer: { choice: '🌶' } }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      answer.execute({ ...idas, number: 1, answer: { choice: 7 } }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(view.execute({ ...idas, number: 3 })).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      answer.execute({ ...idas, number: 3, answer: { choice: '🔥' } }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('closes at the reveal', async () => {
    const { answer, idas, clock } = await setup();
    clock.set(hoursAfter(T0, 2));

    await expect(
      answer.execute({ ...idas, number: 1, answer: { choice: '🔥' } }),
    ).rejects.toBeInstanceOf(ActivityClosedError);
  });

  it('turns away a member the activity does not ask', async () => {
    const { answer, idas, data, calendar, doors } = await setup();
    await doors.create(
      data.door(calendar.id, {
        number: 4,
        opensAt: hoursAfter(T0, -1),
        activity: data.activity({ answerGroup: 'Jenter', guessGroup: 'Gutter' }),
      }),
    );

    await expect(
      answer.execute({ ...idas, number: 4, answer: { choice: '🔥' } }),
    ).rejects.toBeInstanceOf(ActivityClosedError);
  });
});

describe('a pair door', () => {
  it('delivers a member’s message, and tells the receiver once, anonymously', async () => {
    const { answer, view, idas, olas, ida, ola, subscriptions, data, calendar, push } =
      await setup();
    await subscriptions.upsert(
      data.subscription(calendar.id, {
        endpoint: 'https://push.example.com/ola',
        memberId: ola.id,
      }),
    );
    await subscriptions.upsert(
      data.subscription(calendar.id, {
        endpoint: 'https://push.example.com/ida',
        memberId: ida.id,
      }),
    );

    await answer.execute({ ...idas, number: 2, answer: { text: 'Du er best' } });
    await answer.execute({ ...idas, number: 2, answer: { text: 'Du er aller best' } });

    expect(push.sent.map((sent) => [sent.endpoint, sent.message.title])).toEqual([
      ['https://push.example.com/ola', '💌 Du har fått noe fra noen 🤫'],
    ]);
    await expect(view.execute({ ...olas, number: 2 })).resolves.toMatchObject({
      pairedWith: 'Ida',
      received: [{ from: null, to: 'Ola', text: 'Du er aller best' }],
    });
  });

  it('takes a GIF from Giphy with the message, and no image from elsewhere', async () => {
    const { answer, idas } = await setup();

    await expect(
      answer.execute({
        ...idas,
        number: 2,
        answer: { text: 'God jul!', mediaUrl: 'https://media.giphy.com/media/a/200.gif' },
      }),
    ).resolves.toMatchObject({ mine: { mediaUrl: 'https://media.giphy.com/media/a/200.gif' } });
    await expect(
      answer.execute({
        ...idas,
        number: 2,
        answer: { mediaUrl: 'https://evil.example.com/a.gif' },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('wants words or a photo, and a vote wants a choice', async () => {
    const { answer, idas } = await setup();

    await expect(answer.execute({ ...idas, number: 2, answer: {} })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(answer.execute({ ...idas, number: 1, answer: {} })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('names the sender when it is not secret, takes a photo alone, and forgets gone phones', async () => {
    const { answer, idas, ola, subscriptions, data, calendar, doors, push } = await setup({
      'https://push.example.com/gone': 'gone',
      'https://push.example.com/broken': 'failed',
    });
    await doors.create(
      data.door(calendar.id, {
        number: 4,
        opensAt: hoursAfter(T0, -1),
        activity: {
          ...PAIR,
          activity: { kind: 'pair', prompt: 'Skriv noe fint', anonymous: false, public: false },
        },
      }),
    );
    for (const endpoint of ['https://push.example.com/gone', 'https://push.example.com/broken']) {
      await subscriptions.upsert(data.subscription(calendar.id, { endpoint, memberId: ola.id }));
    }

    const view = await answer.execute({ ...idas, number: 4, answer: { mediaUrl: '/media/a.jpg' } });

    expect(view.mine).toEqual({ choice: null, text: null, mediaUrl: '/media/a.jpg' });
    expect(push.sent.map((sent) => sent.message.title)).toEqual([
      '💌 Du har fått noe fra Ida',
      '💌 Du har fått noe fra Ida',
    ]);
    await expect(subscriptions.listByCalendar(calendar.id)).resolves.toHaveLength(1);
  });
});

describe('a photo door', () => {
  it('takes a photo, and nothing without one', async () => {
    const { answer, idas, data, calendar, doors } = await setup();
    await doors.create(
      data.door(calendar.id, {
        number: 5,
        opensAt: hoursAfter(T0, -1),
        activity: {
          activity: { kind: 'photo', prompt: 'Frokost!', onTimeMinutes: 10 },
          revealAfterMinutes: 120,
          image: null,
          sound: null,
        },
      }),
    );

    await expect(
      answer.execute({ ...idas, number: 5, answer: { text: 'Glemte' } }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      answer.execute({ ...idas, number: 5, answer: { mediaUrl: '/media/f.jpg' } }),
    ).resolves.toMatchObject({ mine: { mediaUrl: '/media/f.jpg' } });
  });
});

describe('a guess door', () => {
  it('takes a written guess, and the giver sees who got it right, with the riddle photo', async () => {
    const { answer, giver, idas, olas, data, calendar, doors } = await setup();
    const riddle = data.door(calendar.id, {
      number: 6,
      opensAt: hoursAfter(T0, -1),
      activity: {
        activity: { kind: 'guess', prompt: '🚢🧊💔', answer: 'Titanic', alsoAccepted: [] },
        revealAfterMinutes: 120,
        image: { url: '/media/r.jpg', effect: 'blur' },
        sound: null,
      },
    });
    await doors.create(riddle);

    await expect(
      answer.execute({ ...idas, number: 6, answer: { mediaUrl: '/media/x.jpg' } }),
    ).rejects.toBeInstanceOf(ValidationError);
    await answer.execute({ ...idas, number: 6, answer: { text: 'titanic' } });
    await answer.execute({ ...olas, number: 6, answer: { text: 'Avatar' } });

    await expect(giver.execute({ doorId: riddle.id })).resolves.toMatchObject({
      image: { url: '/media/r.jpg', effect: 'blur' },
      results: {
        correct: ['Titanic'],
        answers: [
          { name: 'Ida', text: 'titanic', right: true },
          { name: 'Ola', text: 'Avatar', right: false },
        ],
        points: [{ name: 'Ida', points: 1 }],
      },
    });
  });
});

describe('a telephone chain', () => {
  it('wants a photo on the first door and a guess on the next, of what the one before made', async () => {
    const { answer, view, idas, olas, data, calendar, doors } = await setup();
    const telephone = (previousDoorId: DoorId | null) => ({
      activity: {
        kind: 'telephone' as const,
        prompt: 'Bildetelefon',
        words: ['Sol'],
        previousDoorId,
      },
      revealAfterMinutes: 600,
      image: null,
      sound: null,
    });
    const first = data.door(calendar.id, {
      number: 7,
      opensAt: hoursAfter(T0, -2),
      activity: telephone(null),
    });
    const second = data.door(calendar.id, {
      number: 8,
      opensAt: hoursAfter(T0, -1),
      activity: telephone(first.id),
    });
    await doors.create(first);
    await doors.create(second);

    await expect(
      answer.execute({ ...idas, number: 7, answer: { text: 'sol' } }),
    ).rejects.toBeInstanceOf(ValidationError);
    await answer.execute({ ...olas, number: 7, answer: { mediaUrl: '/media/ola.jpg' } });
    await answer.execute({ ...idas, number: 7, answer: { mediaUrl: '/media/ida.jpg' } });
    await expect(
      answer.execute({ ...idas, number: 8, answer: { mediaUrl: '/media/x.jpg' } }),
    ).rejects.toBeInstanceOf(ValidationError);
    const step = await answer.execute({ ...idas, number: 8, answer: { text: 'Sola' } });

    expect(step.telephone).toMatchObject({
      step: 1,
      expects: 'text',
      final: true,
      previous: { mediaUrl: '/media/ola.jpg' },
    });
    await expect(view.execute({ ...idas, number: 7 })).resolves.toMatchObject({
      telephone: { step: 0, word: 'Sol', final: false },
    });
  });

  it('stops at a loop of doors that point at each other', async () => {
    const { view, idas, data, calendar, doors } = await setup();
    const aId = data.doorId();
    const bId = data.doorId();
    const make = (id: DoorId, number: number, previousDoorId: DoorId) =>
      data.door(calendar.id, {
        id,
        number,
        opensAt: hoursAfter(T0, -1),
        activity: {
          activity: { kind: 'telephone', prompt: 'Ring', words: [], previousDoorId },
          revealAfterMinutes: 60,
          image: null,
          sound: null,
        },
      });
    await doors.create(make(aId, 9, bId));
    await doors.create(make(bId, 10, aId));

    await expect(view.execute({ ...idas, number: 9 })).resolves.toMatchObject({
      telephone: { step: 1, word: null },
    });
  });
});

describe('ViewGiverActivity', () => {
  it('shows the giver every answer before the reveal, and nothing for a door without an activity', async () => {
    const { answer, giver, idas, vote, plain } = await setup();
    await answer.execute({ ...idas, number: 1, answer: { choice: '🔥' } });

    await expect(giver.execute({ doorId: vote.id })).resolves.toMatchObject({
      revealed: false,
      results: {
        tally: [
          { option: '🔥', count: 1, names: ['Ida'] },
          { option: '🧊', count: 0 },
        ],
      },
    });
    await expect(giver.execute({ doorId: plain.id })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('Meetups', () => {
  // 19:00 in Oslo on the day the door opens.
  const seven = new Date('2026-11-15T18:00:00.000Z');

  it('tells everyone when the time most voted for comes, once', async () => {
    const {
      answer,
      view,
      giver,
      meetup,
      idas,
      olas,
      followers,
      door,
      subscriptions,
      data,
      calendar,
      clock,
      push,
    } = await withMeetup({
      'https://push.example.com/gone': 'gone',
      'https://push.example.com/broken': 'failed',
    });
    await subscriptions.upsert(data.subscription(calendar.id));
    await subscriptions.upsert(
      data.subscription(calendar.id, { endpoint: 'https://push.example.com/gone' }),
    );
    await subscriptions.upsert(
      data.subscription(calendar.id, { endpoint: 'https://push.example.com/broken' }),
    );
    const voted = await answer.execute({ ...idas, number: 4, answer: { choice: '19:00' } });
    await answer.execute({ ...olas, number: 4, answer: { choice: '19:00' } });

    expect(voted.meetup).toEqual({ what: 'FaceTime', link: null, at: null });
    await expect(giver.execute({ doorId: door.id })).resolves.toMatchObject({
      meetup: { at: seven },
    });
    await expect(meetup.execute()).resolves.toEqual({ sent: 0 });
    clock.set(hoursAfter(T0, 1));
    await expect(view.execute({ ...followers, number: 4 })).resolves.toMatchObject({
      meetup: { at: seven },
    });
    await expect(meetup.execute()).resolves.toEqual({ sent: 0 });
    clock.set(new Date(seven.getTime() + 60_000));
    await expect(meetup.execute()).resolves.toEqual({ sent: 1 });
    await expect(meetup.execute()).resolves.toEqual({ sent: 0 });

    expect(push.sent.map((sent) => sent.message.title)).toContain('⏰ Nå: FaceTime');
    await expect(subscriptions.listByCalendar(calendar.id)).resolves.toHaveLength(2);
  });

  it('skips a meetup nobody voted for, and marks an old one without telling', async () => {
    const { answer, meetup, idas, clock, push } = await withMeetup();
    clock.set(hoursAfter(T0, 20));
    await expect(meetup.execute()).resolves.toEqual({ sent: 0 });

    clock.set(T0);
    await answer.execute({ ...idas, number: 4, answer: { choice: '19:00' } });
    clock.set(hoursAfter(T0, 20));
    await expect(meetup.execute()).resolves.toEqual({ sent: 0 });
    expect(push.sent).toEqual([]);
  });

  it('lets a failure to mark through', async () => {
    const broken: ActivityMeetupWriter = { create: () => Promise.reject(new Error('down')) };
    const { answer, meetup, idas, clock } = await withMeetup({}, broken);
    await answer.execute({ ...idas, number: 4, answer: { choice: '19:00' } });
    clock.set(hoursAfter(T0, 12));

    await expect(meetup.execute()).rejects.toThrow('down');
  });
});

describe('NotifyActivityReveals', () => {
  it('announces each reveal once, teasing without the result, and forgets gone phones', async () => {
    const { answer, reveal, idas, olas, subscriptions, data, calendar, clock, push } = await setup({
      'https://push.example.com/gone': 'gone',
      'https://push.example.com/broken': 'failed',
    });
    await subscriptions.upsert(data.subscription(calendar.id));
    await subscriptions.upsert(
      data.subscription(calendar.id, { endpoint: 'https://push.example.com/gone' }),
    );
    await subscriptions.upsert(
      data.subscription(calendar.id, { endpoint: 'https://push.example.com/broken' }),
    );
    await answer.execute({ ...idas, number: 1, answer: { choice: '🔥' } });
    await answer.execute({ ...olas, number: 1, answer: { choice: '🧊' } });

    await expect(reveal.execute()).resolves.toEqual({ sent: 0 });
    clock.set(hoursAfter(T0, 1));
    await expect(reveal.execute()).resolves.toEqual({ sent: 2 });
    await expect(reveal.execute()).resolves.toEqual({ sent: 0 });

    expect(new Set(push.sent.map((sent) => sent.message.title))).toEqual(
      new Set(['📣 Fulgte du flokken?', '📣 Hvem var nissen din?']),
    );
    expect(push.sent.map((sent) => sent.message.body).join(' ')).not.toContain('🔥');
    await expect(subscriptions.listByCalendar(calendar.id)).resolves.toHaveLength(2);
  });

  it('marks an old reveal without announcing it', async () => {
    const { reveal, clock, push } = await setup();
    clock.set(hoursAfter(T0, 10));

    await expect(reveal.execute()).resolves.toEqual({ sent: 0 });
    expect(push.sent).toEqual([]);
  });

  it('lets a failure to mark through', async () => {
    const broken: ActivityRevealWriter = {
      create: () => Promise.reject(new Error('down')),
    };
    const { reveal, clock } = await setup({}, broken);
    clock.set(hoursAfter(T0, 1));

    await expect(reveal.execute()).rejects.toThrow('down');
  });
});
