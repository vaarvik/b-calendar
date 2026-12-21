import type { Calendar, MadeDoorDto, Member } from '@b-calendar/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TEST_OWNER, TestApi } from '../shared/test-api.js';

const HOUR = 3_600_000;

describe('friend doors over HTTP', () => {
  let api: TestApi;
  let calendar: Calendar;
  let ida: Member;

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
    const when = new Date(Date.now() + 5 * HOUR).toISOString();
    await api.root.addDoor.execute({
      calendarId: calendar.id,
      draft: {
        opensOn: when.slice(0, 10),
        openTime: when.slice(11, 16),
        featured: false,
        hidden: false,
        content: {
          title: 'Plassholder',
          message: '',
          imageUrl: null,
          secondImageUrl: null,
          videoUrl: null,
          audioUrl: null,
          audioTitle: null,
          linkUrl: null,
          countdown: null,
          confetti: false,
        },
        notification: { title: 'Ny luke', body: '' },
        activity: null,
        maker: ida.id,
      },
    });
    await api.root.publishCalendar.execute({ calendarId: calendar.id });
  });
  afterEach(() => api.close());

  it('lists the doors a member makes and takes what they write', async () => {
    const headers = { 'x-access-key': ida.key };
    const listed = await api.app.inject({ url: '/v1/calendars/venner/made-doors', headers });
    const door = listed.json<{ doors: MadeDoorDto[] }>().doors[0];
    const written = await api.app.inject({
      method: 'PUT',
      url: `/v1/calendars/venner/made-doors/${String(door?.doorId)}`,
      headers,
      payload: { title: 'Fra Ida', message: 'Hei!', imageUrl: null },
    });
    const noKey = await api.app.inject({ url: '/v1/calendars/venner/made-doors' });

    expect(door).toMatchObject({ number: 1, opened: false, content: null });
    expect(written.json<MadeDoorDto>().content).toEqual({
      title: 'Fra Ida',
      message: 'Hei!',
      imageUrl: null,
      activity: null,
    });
    expect(noKey.statusCode).toBe(401);
  });
});
