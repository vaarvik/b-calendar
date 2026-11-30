import { PathPushMessageFactory } from '@b-calendar/domain';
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
});
