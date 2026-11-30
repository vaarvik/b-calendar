import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GiphyGifClient } from '../../src/gifs/giphy-gif.client.js';
import { PinoLogger } from '../../src/shared/pino.logger.js';
import pino from 'pino';

const gif = (id: string, host = 'media1.giphy.com') => ({
  id,
  images: {
    fixed_height: { url: `https://${host}/media/${id}/200.gif?cid=x`, width: '356', height: '200' },
    fixed_height_small: { url: `https://${host}/media/${id}/100.gif`, width: '178', height: '100' },
  },
});

describe('GiphyGifClient', () => {
  const asked: URL[] = [];
  let status = 200;
  let body: unknown = { data: [gif('a'), gif('b')] };
  const server = createServer((request, response) => {
    asked.push(new URL(request.url ?? '/', 'http://localhost'));
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(typeof body === 'string' ? body : JSON.stringify(body));
  });
  let client: GiphyGifClient;

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    client = new GiphyGifClient(
      { apiKey: 'key', baseUrl: `http://127.0.0.1:${String(port)}`, timeoutMs: 2000 },
      new PinoLogger(pino({ level: 'silent' })),
    );
  });
  afterAll(
    () =>
      new Promise<void>((resolve) =>
        server.close(() => {
          resolve();
        }),
      ),
  );

  it('searches with the key, rated PG-13, and gives the GIFs and their previews', async () => {
    const gifs = await client.search('jul', 2);

    expect(gifs).toEqual([
      {
        id: 'a',
        url: 'https://media1.giphy.com/media/a/200.gif?cid=x',
        previewUrl: 'https://media1.giphy.com/media/a/100.gif',
        width: 356,
        height: 200,
      },
      expect.objectContaining({ id: 'b' }) as unknown,
    ]);
    const url = asked.at(-1);
    expect(url?.pathname).toBe('/v1/gifs/search');
    expect(Object.fromEntries(url?.searchParams ?? [])).toMatchObject({
      api_key: 'key',
      q: 'jul',
      limit: '2',
      rating: 'pg-13',
    });
  });

  it('shows what is popular for an empty search', async () => {
    await client.search('', 5);

    expect(asked.at(-1)?.pathname).toBe('/v1/gifs/trending');
    expect(asked.at(-1)?.searchParams.has('q')).toBe(false);
  });

  it('finds nothing when Giphy fails, answers oddly, or points elsewhere', async () => {
    status = 500;
    await expect(client.search('jul', 2)).resolves.toEqual([]);
    status = 200;
    body = 'not json';
    await expect(client.search('jul', 2)).resolves.toEqual([]);
    body = { data: [gif('c', 'evil.example.com')] };
    await expect(client.search('jul', 2)).resolves.toEqual([]);
  });
});
