import type { ActivityViewDto, Calendar, Member, MemberDto } from '@b-calendar/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TEST_OWNER, TestApi } from '../shared/test-api.js';

const HOUR = 3_600_000;

function at(instant: Date): { opensOn: string; openTime: string } {
  const iso = instant.toISOString();
  return { opensOn: iso.slice(0, 10), openTime: iso.slice(11, 16) };
}

const CONTENT = {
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

describe('activities behind a door over HTTP', () => {
  let api: TestApi;
  let calendar: Calendar;
  let ida: Member;
  let ola: Member;

  beforeEach(async () => {
    api = await TestApi.start();
    calendar = await api.root.createCalendar.execute({
      owner: TEST_OWNER,
      settings: {
        slug: 'venner',
        title: 'Venner',
        theme: 'christmas',
        locale: 'nb',
        timeZone: 'UTC',
        defaultOpenTime: '08:00',
      },
    });
    ida = await api.root.addMember.execute({ calendarId: calendar.id, name: 'Ida' });
    ola = await api.root.addMember.execute({ calendarId: calendar.id, name: 'Ola' });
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
    await api.root.addDoor.execute({
      calendarId: calendar.id,
      draft: {
        ...at(new Date(Date.now() - HOUR)),
        featured: false,
        hidden: false,
        content,
        notification: { title: 'Ny luke', body: '' },
        maker: null,
        activity: {
          activity: {
            kind: 'choice',
            prompt: 'Ananas på pizza?',
            options: ['🔥', '🧊'],
            optionsFromMembers: false,
            scoring: 'majority',
            correct: null,
            answerGroup: null,
            guessGroup: null,
            meetup: null,
          },
          revealAfterMinutes: 120,
          image: null,
          sound: null,
        },
      },
    });
    await api.root.publishCalendar.execute({ calendarId: calendar.id });
  });

  afterEach(() => api.close());

  const answer = (key: string, payload: object) =>
    api.app.inject({
      method: 'PUT',
      url: '/v1/calendars/venner/doors/1/activity/answer',
      headers: { 'x-access-key': key },
      payload,
    });

  it('takes members’ votes, hides them until the reveal, and lets the follower link only watch', async () => {
    const mine = await answer(ida.key, { choice: '🔥' });
    await answer(ola.key, { choice: '🧊' });
    const follower = await answer(calendar.followerKey, { choice: '🔥' });
    const watched = await api.app.inject({
      url: '/v1/calendars/venner/doors/1/activity',
      headers: { 'x-access-key': calendar.followerKey },
    });
    const wrong = await answer(ida.key, { choice: '🌶' });

    expect(mine.statusCode).toBe(200);
    expect(mine.json<ActivityViewDto>()).toMatchObject({
      kind: 'choice',
      mine: { choice: '🔥' },
      canAnswer: true,
      results: null,
    });
    expect(follower.statusCode).toBe(403);
    expect(watched.json<ActivityViewDto>()).toMatchObject({ answered: 2, results: null });
    expect(wrong.statusCode).toBe(400);
  });

  it('shows the giver every answer, and the door says it has an activity', async () => {
    await answer(ida.key, { choice: '🔥' });
    const auth = api.adminHeaders();
    const doorId = (
      await api.app.inject({ url: `/v1/admin/calendars/${calendar.id}`, headers: auth })
    ).json<{ doors: { id: string; activity: unknown }[] }>().doors[0];

    const giver = await api.app.inject({
      url: `/v1/admin/doors/${String(doorId?.id)}/activity`,
      headers: auth,
    });
    const opened = await api.app.inject({
      method: 'POST',
      url: '/v1/calendars/venner/doors/1/open',
      headers: { 'x-access-key': ida.key },
    });

    expect(doorId?.activity).toMatchObject({ revealAfterMinutes: 120, image: null, sound: null });
    expect(giver.json<ActivityViewDto>().results?.tally).toEqual([
      { option: '🔥', count: 1, names: ['Ida'] },
      { option: '🧊', count: 0, names: [] },
    ]);
    expect(opened.json()).toMatchObject({ content: { activity: 'choice' } });
  });

  it('says when a meetup is: to the giver once there are votes, to members from the reveal', async () => {
    await api.root.addDoor.execute({
      calendarId: calendar.id,
      draft: {
        ...at(new Date(Date.now() - HOUR / 2)),
        featured: false,
        hidden: false,
        content: { ...CONTENT, title: 'Avtale' },
        notification: { title: 'Avtale', body: '' },
        maker: null,
        activity: {
          activity: {
            kind: 'choice',
            prompt: 'Når?',
            options: ['20:30', '21:00'],
            optionsFromMembers: false,
            scoring: 'none',
            correct: null,
            answerGroup: null,
            guessGroup: null,
            meetup: { what: 'FaceTime', link: 'https://facetime.apple.com/join' },
          },
          revealAfterMinutes: 60,
          image: null,
          sound: { url: '/media/clip.m4a' },
        },
      },
    });
    await api.root.publishCalendar.execute({ calendarId: calendar.id });
    const auth = api.adminHeaders();
    const meetupDoor = (
      await api.app.inject({ url: `/v1/admin/calendars/${calendar.id}`, headers: auth })
    ).json<{ doors: { id: string }[] }>().doors[1];

    const voted = await api.app.inject({
      method: 'PUT',
      url: '/v1/calendars/venner/doors/2/activity/answer',
      headers: { 'x-access-key': ida.key },
      payload: { choice: '21:00' },
    });
    const giver = await api.app.inject({
      url: `/v1/admin/doors/${String(meetupDoor?.id)}/activity`,
      headers: auth,
    });

    expect(voted.json<ActivityViewDto>()).toMatchObject({
      sound: { url: '/media/clip.m4a' },
      meetup: { what: 'FaceTime', link: 'https://facetime.apple.com/join', at: null },
    });
    expect(giver.json<ActivityViewDto>().meetup?.at).toMatch(/T21:00:00\.000Z$/);
  });

  it('puts members in groups for team votes', async () => {
    const auth = api.adminHeaders();
    const put = (group: string | null) =>
      api.app.inject({
        method: 'PUT',
        url: `/v1/admin/members/${ida.id}/group`,
        headers: auth,
        payload: { group },
      });

    const set = await put('Jenter');
    const cleared = await put('  ');

    expect(set.json<MemberDto>().group).toBe('Jenter');
    expect(cleared.json<MemberDto>().group).toBeNull();
  });

  it('takes a member’s photo with the key of their link, and not from the follower link', async () => {
    const upload = (key: string) =>
      api.app.inject({
        method: 'POST',
        url: '/v1/calendars/venner/photos',
        headers: { 'x-access-key': key, 'content-type': 'image/jpeg' },
        payload: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      });

    const mine = await upload(ida.key);
    const follower = await upload(calendar.followerKey);
    const noKey = await api.app.inject({
      method: 'POST',
      url: '/v1/calendars/venner/photos',
      headers: { 'content-type': 'image/jpeg' },
      payload: Buffer.from([1]),
    });

    expect(mine.statusCode).toBe(201);
    expect(mine.json<{ url: string }>().url).toMatch(/^\/media\/.+\.jpg$/);
    expect(follower.statusCode).toBe(403);
    expect(noKey.statusCode).toBe(401);
  });
});
