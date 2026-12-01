import { TestData } from '@b-calendar/contracts/test-kit';
import { TallyMeetupResolver, ZonedDoorScheduleCalculator } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('TallyMeetupResolver', () => {
  const resolver = new TallyMeetupResolver(new ZonedDoorScheduleCalculator());
  const data = new TestData();
  const calendarId = data.calendarId();
  // Opens 08:00 in Oslo (UTC+1 in December), answers out at 18:00.
  const door = (options: string[], meetup = true) => ({
    ...data.door(calendarId, {
      opensOn: '2026-12-05',
      opensAt: new Date('2026-12-05T07:00:00Z'),
    }),
    activity: {
      ...data.activity({
        scoring: 'none',
        options,
        meetup: meetup ? { what: 'FaceTime', link: null } : null,
      }),
      revealAfterMinutes: 600,
    },
  });
  const votes = (doorId: ReturnType<typeof door>['id'], ...choices: string[]) =>
    choices.map((choice) => data.answer(doorId, data.memberId(), { choice }));

  it('picks the time most voted for, on the day the door opens', () => {
    const meetup = door(['19:00', '20:30', '21:00']);

    expect(
      resolver.resolve(meetup, votes(meetup.id, '20:30', '19:00', '20:30'), 'Europe/Oslo'),
    ).toEqual(new Date('2026-12-05T19:30:00Z'));
  });

  it('breaks a tie with the earliest time, and moves a time before the reveal to the next day', () => {
    const meetup = door(['21:00', '07:30']);

    expect(resolver.resolve(meetup, votes(meetup.id, '21:00', '07:30'), 'Europe/Oslo')).toEqual(
      new Date('2026-12-06T06:30:00Z'),
    );
  });

  it('has nothing without votes for its times, or without a meetup', () => {
    const meetup = door(['19:00']);
    const poll = door(['19:00'], false);
    const pair = {
      ...meetup,
      activity: {
        ...meetup.activity,
        activity: { kind: 'pair' as const, prompt: 'p', anonymous: false, public: false },
      },
    };

    expect(resolver.resolve(meetup, votes(meetup.id, '23:00'), 'Europe/Oslo')).toBeNull();
    expect(
      resolver.resolve(meetup, [data.answer(meetup.id, data.memberId())], 'Europe/Oslo'),
    ).toBeNull();
    expect(resolver.resolve(poll, votes(poll.id, '19:00'), 'Europe/Oslo')).toBeNull();
    expect(resolver.resolve(pair, [], 'Europe/Oslo')).toBeNull();
  });
});
