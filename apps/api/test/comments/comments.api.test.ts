import type { Calendar, Member, DoorCommentsResponseDto } from '@b-calendar/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TEST_OWNER, TestApi } from '../shared/test-api.js';

const HOUR = 3_600_000;

function at(instant: Date): { opensOn: string; openTime: string } {
  const iso = instant.toISOString();
  return { opensOn: iso.slice(0, 10), openTime: iso.slice(11, 16) };
}

describe('comments behind a door over HTTP', () => {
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

  const post = (key: string, number: number, payload: object) =>
    api.app.inject({
      method: 'POST',
      url: `/v1/calendars/ida-30/doors/${String(number)}/comments`,
      headers: { 'x-access-key': key },
      payload,
    });

  it('takes comments from a member, and shows them to the follower link, which only watches', async () => {
    const hers = await post(member.key, 1, { text: 'Gleder meg!' });
    const theirs = await post(calendar.followerKey, 1, { author: 'Johann', text: 'Jeg også' });
    const list = await api.app.inject({
      url: '/v1/calendars/ida-30/doors/1/comments',
      headers: { 'x-access-key': calendar.followerKey },
    });

    expect(hers.statusCode).toBe(201);
    expect(theirs.statusCode).toBe(403);
    expect(theirs.json()).toMatchObject({ error: { code: 'watch_only' } });
    expect(list.json<DoorCommentsResponseDto>().comments).toMatchObject([
      { author: 'Karoline', role: 'recipient', memberId: member.id, text: 'Gleder meg!' },
    ]);
  });

  it('refuses a locked door, an empty comment and a wrong key', async () => {
    const locked = await post(member.key, 2, { text: 'Hei' });
    const empty = await post(member.key, 1, { text: ' ' });
    const wrong = await post('nope', 1, { text: 'Hei' });

    expect(locked.statusCode).toBe(403);
    expect(empty.statusCode).toBe(400);
    expect(wrong.statusCode).toBe(401);
  });

  it('lets the giver comment behind a door that has not opened, which she cannot see yet', async () => {
    const auth = api.adminHeaders();
    const doors = (
      await api.app.inject({ url: `/v1/admin/calendars/${calendar.id}`, headers: auth })
    ).json<{ doors: { id: string }[] }>().doors;
    const created = await api.app.inject({
      method: 'POST',
      url: `/v1/admin/doors/${String(doors[1]?.id)}/comments`,
      headers: auth,
      payload: { author: 'Johann', text: 'Kos deg!' },
    });
    const hers = await api.app.inject({
      url: '/v1/calendars/ida-30/doors/2/comments',
      headers: { 'x-access-key': member.key },
    });
    const unknown = await api.app.inject({
      method: 'POST',
      url: '/v1/admin/doors/00000000-0000-4000-8000-000000000000/comments',
      headers: auth,
      payload: { author: 'Johann', text: 'Hei' },
    });

    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ author: 'Johann', role: 'giver' });
    expect(hers.statusCode).toBe(403);
    expect(unknown.statusCode).toBe(404);
  });

  it('lets the admin read and remove comments', async () => {
    const created = await post(member.key, 1, { text: 'Fjern meg' });
    const auth = api.adminHeaders();
    const details = await api.root.publishCalendar.execute({ calendarId: calendar.id });
    expect(details.doorCount).toBe(2);
    const doorId = (
      await api.app.inject({ url: `/v1/admin/calendars/${calendar.id}`, headers: auth })
    ).json<{ doors: { id: string; number: number }[] }>().doors[0]?.id;

    const before = await api.app.inject({
      url: `/v1/admin/doors/${String(doorId)}/comments`,
      headers: auth,
    });
    const removed = await api.app.inject({
      method: 'DELETE',
      url: `/v1/admin/comments/${created.json<{ id: string }>().id}`,
      headers: auth,
    });
    const after = await api.app.inject({
      url: `/v1/admin/doors/${String(doorId)}/comments`,
      headers: auth,
    });
    const anonymous = await api.app.inject({ url: `/v1/admin/doors/${String(doorId)}/comments` });

    expect(before.json<DoorCommentsResponseDto>().comments).toHaveLength(1);
    expect(removed.statusCode).toBe(204);
    expect(after.json<DoorCommentsResponseDto>().comments).toEqual([]);
    expect(anonymous.statusCode).toBe(401);
  });

  it('lets a member change and remove their own comment, and the giver change theirs', async () => {
    const created = (await post(member.key, 1, { text: 'Hei' })).json<{ id: string }>();
    const url = `/v1/calendars/ida-30/doors/1/comments/${created.id}`;
    const auth = api.adminHeaders();
    const doorId = (
      await api.app.inject({ url: `/v1/admin/calendars/${calendar.id}`, headers: auth })
    ).json<{ doors: { id: string }[] }>().doors[0]?.id;
    const givers = await api.app.inject({
      method: 'POST',
      url: `/v1/admin/doors/${String(doorId)}/comments`,
      headers: auth,
      payload: { author: 'Johann', text: 'Kos deg' },
    });

    const edited = await api.app.inject({
      method: 'PUT',
      url,
      headers: { 'x-access-key': member.key },
      payload: { text: 'Hei igjen' },
    });
    const giverEdited = await api.app.inject({
      method: 'PUT',
      url: `/v1/admin/comments/${givers.json<{ id: string }>().id}`,
      headers: auth,
      payload: { text: 'Kos dere' },
    });
    const removed = await api.app.inject({
      method: 'DELETE',
      url,
      headers: { 'x-access-key': member.key },
    });

    expect(edited.json()).toMatchObject({
      text: 'Hei igjen',
      editedAt: expect.any(String) as unknown,
    });
    expect(giverEdited.json()).toMatchObject({ text: 'Kos dere' });
    expect(removed.statusCode).toBe(204);
  });
});
