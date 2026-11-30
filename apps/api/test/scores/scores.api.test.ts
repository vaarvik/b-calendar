import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Calendar, Member } from '@b-calendar/contracts';
import { TEST_OWNER, TestApi } from '../shared/test-api.js';

describe('the scoreboard over HTTP', () => {
  let api: TestApi;
  let calendar: Calendar;
  let member: Member;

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
    member = await api.root.addMember.execute({ calendarId: calendar.id, name: 'Ida' });
  });
  afterEach(() => api.close());

  it('shows the lists to a link and to the giver, and nothing without a key', async () => {
    const mine = await api.app.inject({
      url: '/v1/calendars/venner/scoreboard',
      headers: { 'x-access-key': member.key },
    });
    const givers = await api.app.inject({
      url: `/v1/admin/calendars/${calendar.id}/scoreboard`,
      headers: api.adminHeaders(),
    });
    const noKey = await api.app.inject({ url: '/v1/calendars/venner/scoreboard' });

    expect(mine.json()).toEqual({ points: [], loved: [] });
    expect(givers.json()).toEqual({ points: [], loved: [] });
    expect(noKey.statusCode).toBe(401);
  });
});
