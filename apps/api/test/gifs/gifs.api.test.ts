import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Calendar, Member } from '@b-calendar/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TEST_OWNER, TestApi } from '../shared/test-api.js';

describe('GIFs over HTTP', () => {
  const giphy = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        data: [
          {
            id: 'a',
            images: {
              fixed_height: { url: 'https://media.giphy.com/a.gif', width: 1, height: 1 },
              fixed_height_small: { url: 'https://media.giphy.com/a-s.gif', width: 1, height: 1 },
            },
          },
        ],
      }),
    );
  });
  let baseUrl = '';
  let api: TestApi;
  let calendar: Calendar;
  let member: Member;

  beforeAll(async () => {
    await new Promise<void>((resolve) => giphy.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${String((giphy.address() as AddressInfo).port)}`;
  });
  afterAll(
    () =>
      new Promise<void>((resolve) =>
        giphy.close(() => {
          resolve();
        }),
      ),
  );

  beforeEach(async () => {
    api = await TestApi.start({ giphy: { apiKey: 'key', baseUrl } });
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

  it('says GIFs are there, and lets members and the giver search them', async () => {
    const config = await api.app.inject({ url: '/v1/gifs/config' });
    const mine = await api.app.inject({
      url: '/v1/calendars/venner/gifs?q=jul',
      headers: { 'x-access-key': member.key },
    });
    const givers = await api.app.inject({
      url: '/v1/admin/gifs?q=jul',
      headers: api.adminHeaders(),
    });
    const follower = await api.app.inject({
      url: '/v1/calendars/venner/gifs?q=jul',
      headers: { 'x-access-key': calendar.followerKey },
    });
    const noKey = await api.app.inject({ url: '/v1/calendars/venner/gifs' });

    expect(config.json()).toEqual({ enabled: true });
    expect(mine.json<{ gifs: { id: string }[] }>().gifs.map((gif) => gif.id)).toEqual(['a']);
    expect(givers.statusCode).toBe(200);
    expect(follower.statusCode).toBe(403);
    expect(noKey.statusCode).toBe(401);
  });

  it('says GIFs are not there without a key', async () => {
    const without = await TestApi.start();
    try {
      const config = await without.app.inject({ url: '/v1/gifs/config' });
      expect(config.json()).toEqual({ enabled: false });
    } finally {
      await without.close();
    }
  });
});
