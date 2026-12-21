import type { AccountId, DoorReactionsResponseDto, Calendar, Member } from '@b-calendar/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TEST_OWNER, TestApi } from '../shared/test-api.js';

const HOUR = 3_600_000;

function at(instant: Date): { opensOn: string; openTime: string } {
  const iso = instant.toISOString();
  return { opensOn: iso.slice(0, 10), openTime: iso.slice(11, 16) };
}

describe('reactions behind a door over HTTP', () => {
  let api: TestApi;
  let calendar: Calendar;
  let member: Member;

  beforeEach(async () => {
    api = await TestApi.start();
    calendar = await api.root.createCalendar.execute({
      owner: TEST_OWNER,
      settings: {
        slug: 'ida-30',
        title: 'Bursdagsuka',
        theme: 'birthday',
        locale: 'nb',
        timeZone: 'UTC',
        defaultOpenTime: '08:00',
      },
    });
    member = await api.root.addMember.execute({ calendarId: calendar.id, name: 'Karoline' });
    const content = {
      title: 'Luke',
      message: '',
      imageUrl: null,
      secondImageUrl: null,
      videoUrl: null,
      audioUrl: null,
      audioTitle: null,
      linkUrl: null,
      countdown: null,
      confetti: false,
    };
    const notification = { title: 'Ny luke', body: '' };
    for (const when of [new Date(Date.now() - HOUR), new Date(Date.now() + HOUR)]) {
      await api.root.addDoor.execute({
        calendarId: calendar.id,
        draft: {
          ...at(when),
          featured: false,
          hidden: false,
          content,
          notification,
          activity: null,
          maker: null,
        },
      });
    }
    await api.root.publishCalendar.execute({ calendarId: calendar.id });
  });

  afterEach(() => api.close());

  const toggle = (key: string, number: number, payload: object) =>
    api.app.inject({
      method: 'POST',
      url: `/v1/calendars/ida-30/doors/${String(number)}/reactions`,
      headers: { 'x-access-key': key },
      payload,
    });

  async function doorIds(auth: Record<string, string>): Promise<string[]> {
    return (await api.app.inject({ url: `/v1/admin/calendars/${calendar.id}`, headers: auth }))
      .json<{ doors: { id: string }[] }>()
      .doors.map((door) => door.id);
  }

  it('lets a member react to a door and a comment, and everyone with a link see it', async () => {
    const comment = await api.app.inject({
      method: 'POST',
      url: '/v1/calendars/ida-30/doors/1/comments',
      headers: { 'x-access-key': member.key },
      payload: { text: 'Hei' },
    });
    const commentId = comment.json<{ id: string }>().id;

    const onDoor = await toggle(member.key, 1, { commentId: null, emoji: '❤️' });
    await toggle(member.key, 1, { commentId, emoji: '😂' });
    const seen = await api.app.inject({
      url: '/v1/calendars/ida-30/doors/1/reactions',
      headers: { 'x-access-key': calendar.followerKey },
    });

    expect(onDoor.statusCode).toBe(200);
    expect(onDoor.json<DoorReactionsResponseDto>().door).toEqual([
      { emoji: '❤️', count: 1, names: ['Karoline'], giver: false, mine: true },
    ]);
    expect(seen.json<DoorReactionsResponseDto>()).toEqual({
      door: [{ emoji: '❤️', count: 1, names: ['Karoline'], giver: false, mine: false }],
      comments: {
        [commentId]: [{ emoji: '😂', count: 1, names: ['Karoline'], giver: false, mine: false }],
      },
      answers: {},
    });
  });

  it('refuses the follower link, a locked door, a strange emoji and a wrong key', async () => {
    const follower = await toggle(calendar.followerKey, 1, { commentId: null, emoji: '❤️' });
    const locked = await toggle(member.key, 2, { commentId: null, emoji: '❤️' });
    const strange = await toggle(member.key, 1, { commentId: null, emoji: '💩' });
    const wrong = await toggle('nope', 1, { commentId: null, emoji: '❤️' });
    const noKey = await api.app.inject({ url: '/v1/calendars/ida-30/doors/1/reactions' });

    expect(follower.statusCode).toBe(403);
    expect(follower.json()).toMatchObject({ error: { code: 'watch_only' } });
    expect(locked.statusCode).toBe(403);
    expect(strange.statusCode).toBe(400);
    expect(wrong.statusCode).toBe(401);
    expect(noKey.statusCode).toBe(401);
  });

  it('lets the giver react on their own opened doors only', async () => {
    const auth = api.adminHeaders();
    const [open, locked] = await doorIds(auth);
    const react = (doorId: string | undefined, headers: Record<string, string>) =>
      api.app.inject({
        method: 'POST',
        url: `/v1/admin/doors/${String(doorId)}/reactions`,
        headers,
        payload: { commentId: null, emoji: '🔥' },
      });

    const mine = await react(open, auth);
    const early = await react(locked, auth);
    const someoneElses = await react(
      open,
      api.adminHeaders('0e000000-0000-4000-8000-000000000002' as AccountId),
    );
    const listed = await api.app.inject({
      url: `/v1/admin/doors/${String(open)}/reactions`,
      headers: auth,
    });
    const hers = await api.app.inject({
      url: '/v1/calendars/ida-30/doors/1/reactions',
      headers: { 'x-access-key': member.key },
    });

    expect(mine.statusCode).toBe(200);
    expect(early.statusCode).toBe(403);
    expect(someoneElses.statusCode).toBe(404);
    expect(listed.json<DoorReactionsResponseDto>().door).toEqual([
      { emoji: '🔥', count: 1, names: [], giver: true, mine: true },
    ]);
    expect(hers.json<DoorReactionsResponseDto>().door).toMatchObject([
      { emoji: '🔥', giver: true, mine: false },
    ]);
  });
});
