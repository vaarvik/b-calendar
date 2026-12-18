import { PathPushMessageFactory } from '@b-calendar/domain';
import type { DoorActivitySettings } from '@b-calendar/contracts';
import { TestData } from '@b-calendar/contracts/test-kit';
import { describe, expect, it } from 'vitest';

describe('PathPushMessageFactory', () => {
  const factory = new PathPushMessageFactory();
  const data = new TestData();
  const calendar = data.calendar({ slug: 'ida-30', followerKey: 'k/ey+1' });

  it('opens the door from its notification, without a key, so each phone uses its own link', () => {
    const door = data.door(calendar.id, {
      number: 3,
      notification: { title: 'Dag 3', body: 'Nytt hint!' },
    });

    expect(factory.door(calendar, door)).toEqual({
      title: 'Dag 3',
      body: 'Nytt hint!',
      url: '/c/ida-30?door=3',
      tag: `door-${door.id}`,
    });
  });

  it('writes the test notification in the calendar’s language', () => {
    expect(factory.test(calendar)).toEqual({
      title: 'Varsler virker 🎉',
      body: 'Du får beskjed når neste luke åpner.',
      url: '/c/ida-30',
      tag: 'test',
    });
    expect(factory.test({ ...calendar, locale: 'en' }).title).toBe('Notifications work 🎉');
  });

  it('tells who commented on which door, shortening a long comment', () => {
    const door = data.door(calendar.id, { number: 2 });
    const comment = data.comment(door.id, { author: 'Johann', text: 'x'.repeat(150) });

    expect(factory.comment(calendar, door, comment)).toEqual({
      title: '💬 Johann kommenterte luke 2',
      body: `${'x'.repeat(119)}…`,
      url: '/c/ida-30?door=2',
      tag: `comment-${comment.id}`,
    });
    expect(
      factory.comment({ ...calendar, locale: 'en' }, door, { ...comment, text: 'Hi' }),
    ).toMatchObject({ title: '💬 Johann commented on door 2', body: 'Hi' });
  });

  it('names the day’s most loved door or comment in the calendar’s language', () => {
    const door = data.door(calendar.id, { number: 3 });
    const comment = data.comment(door.id, { author: 'Mamma' });

    expect(factory.reactionDigest(calendar, door, comment, 7)).toEqual({
      title: '🔥 Dagens mest elskede',
      body: 'Kommentaren fra Mamma på luke 3 fikk 7 reaksjoner i dag.',
      url: '/c/ida-30?door=3',
      tag: `loved-${calendar.id}`,
    });
    expect(factory.reactionDigest(calendar, door, null, 1).body).toBe(
      'Luke 3 fikk 1 reaksjon i dag.',
    );
    const english = { ...calendar, locale: 'en' as const };
    expect(factory.reactionDigest(english, door, comment, 2).body).toBe(
      'Mamma’s comment on door 3 got 2 reactions today.',
    );
    expect(factory.reactionDigest(english, door, null, 1)).toMatchObject({
      title: '🔥 Today’s most loved',
      body: 'Door 3 got 1 reaction today.',
    });
  });

  it('tells a writer about a reaction to their comment, a receiver about a pair message, and everyone about a reveal', () => {
    const door = data.door(calendar.id, { number: 4 });
    const english = { ...calendar, locale: 'en' as const };

    expect(factory.reactionToComment(calendar, door, 'Ola', '🔥')).toEqual({
      title: '🔥 Ola reagerte på kommentaren din',
      body: 'Luke 4',
      url: '/c/ida-30?door=4',
      tag: `reacted-${door.id}`,
    });
    expect(factory.reactionToComment(calendar, door, null, '❤️').title).toBe(
      '❤️ Giveren reagerte på kommentaren din',
    );
    expect(factory.reactionToComment(english, door, 'Ola', '😂')).toMatchObject({
      title: '😂 Ola reacted to your comment',
      body: 'Door 4',
    });
    expect(factory.reactionToComment(english, door, null, '😂').title).toBe(
      '😂 The giver reacted to your comment',
    );
    expect(factory.reactionToPhoto(calendar, door, 'Ola', '🔥')).toEqual({
      title: '🔥 Ola reagerte på bildet ditt',
      body: 'Luke 4',
      url: '/c/ida-30?door=4',
      tag: `reacted-${door.id}`,
    });
    expect(factory.reactionToPhoto(calendar, door, null, '🔥').title).toBe(
      '🔥 Giveren reagerte på bildet ditt',
    );
    expect(factory.reactionToPhoto(english, door, 'Ola', '🔥').title).toBe(
      '🔥 Ola reacted to your photo',
    );
    expect(factory.reactionToPhoto(english, door, null, '🔥').title).toBe(
      '🔥 The giver reacted to your photo',
    );
    expect(factory.pairMessage(calendar, door, 'Ida')).toEqual({
      title: '💌 Du har fått noe fra Ida',
      body: 'Luke 4',
      url: '/c/ida-30?door=4',
      tag: `paired-${door.id}`,
    });
    expect(factory.pairMessage(calendar, door, null).title).toBe('💌 Du har fått noe fra noen 🤫');
    expect(factory.pairMessage(english, door, 'Ida')).toMatchObject({
      title: '💌 You got something from Ida',
      body: 'Door 4',
    });
    expect(factory.pairMessage(english, door, null).title).toBe(
      '💌 You got something from someone 🤫',
    );
  });

  it('calls everyone together when a meetup’s time comes', () => {
    const door = data.door(calendar.id, { number: 5 });

    expect(factory.meetupStarting(calendar, door, 'FaceTime med alle')).toEqual({
      title: '⏰ Nå: FaceTime med alle',
      body: 'Dere avtalte det i luke 5',
      url: '/c/ida-30?door=5',
      tag: `meetup-${door.id}`,
    });
    expect(factory.meetupStarting({ ...calendar, locale: 'en' }, door, 'FaceTime').title).toBe(
      '⏰ Now: FaceTime',
    );
  });

  it('says a comment without words is a GIF', () => {
    const door = data.door(calendar.id, { number: 2 });
    const comment = data.comment(door.id, { text: '', gifUrl: 'https://media.giphy.com/a.gif' });

    expect(factory.comment(calendar, door, comment).body).toBe('GIF 🎞️');
  });

  it('reminds a friend door’s maker the day before', () => {
    const door = data.door(calendar.id, { number: 7 });

    expect(factory.makerReminder(calendar, door)).toEqual({
      title: '🎁 Luke 7 åpner i morgen',
      body: 'Du lager den, og den er tom ennå. Fyll den inn nå!',
      url: '/c/ida-30',
      tag: `maker-${door.id}`,
    });
    expect(factory.makerReminder({ ...calendar, locale: 'en' }, door).title).toBe(
      '🎁 Door 7 opens tomorrow',
    );
  });

  it('teases a reveal by what the door was, without giving the result away', () => {
    const english = data.calendar({ slug: 'ida-30', locale: 'en' });
    const choice = data.activity();
    const revealed = (activity: DoorActivitySettings['activity'] | null, on = calendar) =>
      factory.activityRevealed(
        on,
        data.door(calendar.id, {
          number: 4,
          activity: activity === null ? null : { ...choice, activity },
        }),
      );
    const base = choice.activity;
    if (base.kind !== 'choice') {
      throw new Error('a choice');
    }
    const door = data.door(calendar.id, { number: 4, activity: choice });

    expect(factory.activityRevealed(calendar, door)).toEqual({
      title: '📣 Fulgte du flokken?',
      body: 'Se hva de fleste valgte i luke 4.',
      url: '/c/ida-30?door=4',
      tag: `revealed-${door.id}`,
    });
    expect(revealed({ ...base, scoring: 'none' }).title).toBe('📣 Hvem vant?');
    expect(revealed({ ...base, scoring: 'correct' }).title).toBe('📣 Fasiten er klar');
    expect(revealed({ ...base, answerGroup: 'Jenter' }).title).toBe('📣 Kjenner dere hverandre?');
    expect(revealed({ ...base, meetup: { what: 'FaceTime', link: null } }).body).toBe(
      'FaceTime: se når i luke 4.',
    );
    expect(revealed({ kind: 'guess', prompt: '?', answer: 'Ja', alsoAccepted: [] }).body).toBe(
      'Se hvem som gjettet riktig i luke 4.',
    );
    expect(revealed({ kind: 'photo', prompt: '?', onTimeMinutes: 2 }).title).toBe(
      '📣 Bildene er ute',
    );
    const pair = { kind: 'pair', prompt: '?', anonymous: true, public: false } as const;
    expect(revealed(pair).title).toBe('📣 Hvem var nissen din?');
    expect(revealed({ ...pair, anonymous: false, public: true }).title).toBe(
      '📣 Se hva alle skrev',
    );
    expect(revealed({ ...pair, anonymous: false }).title).toBe('📣 Svarene er ute');
    expect(
      revealed({ kind: 'telephone', prompt: '?', words: ['Snø'], previousDoorId: null }).title,
    ).toBe('📣 Bildetelefonen er videre');
    expect(revealed(null)).toMatchObject({
      title: '📣 Svarene er ute',
      body: 'Se hva alle svarte i luke 4.',
    });
    const every: (DoorActivitySettings['activity'] | null)[] = [
      base,
      { ...base, scoring: 'none' },
      { ...base, scoring: 'correct' },
      { ...base, answerGroup: 'Jenter' },
      { ...base, meetup: { what: 'FaceTime', link: null } },
      { kind: 'guess', prompt: '?', answer: 'Ja', alsoAccepted: [] },
      { kind: 'photo', prompt: '?', onTimeMinutes: 2 },
      pair,
      { ...pair, anonymous: false, public: true },
      { kind: 'telephone', prompt: '?', words: ['Snø'], previousDoorId: null },
      null,
    ];
    const titles = every.map((activity) => revealed(activity, english).title);
    expect(new Set(titles).size).toBe(10);
    expect(every.every((activity) => revealed(activity, english).body.includes('door 4'))).toBe(
      true,
    );
    expect(revealed(pair, english)).toMatchObject({
      title: '📣 Who was your Secret Santa?',
      body: 'See who wrote to you in door 4.',
    });
  });
});
