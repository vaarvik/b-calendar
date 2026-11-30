import {
  KeyCalendarAccessAuthenticator,
  SearchGifsUseCase,
  SearchGiverGifsUseCase,
} from '@b-calendar/application';
import { WatchOnlyError } from '@b-calendar/contracts';
import type { Gif, GifSearch } from '@b-calendar/contracts';
import { TestData } from '@b-calendar/contracts/test-kit';
import { ConstantTimeSecretMatcher } from '@b-calendar/domain';
import { InMemoryCalendarRepository, InMemoryMemberRepository } from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';

class RecordingGifs implements GifSearch {
  public readonly asked: { query: string; limit: number }[] = [];
  public search(query: string, limit: number): Promise<Gif[]> {
    this.asked.push({ query, limit });
    return Promise.resolve([]);
  }
}

describe('SearchGifs and SearchGiverGifs', () => {
  it('lets members and the giver search, trimmed and shortened, and the follower link not', async () => {
    const data = new TestData();
    const calendars = new InMemoryCalendarRepository();
    const members = new InMemoryMemberRepository();
    const calendar = data.calendar();
    await calendars.create(calendar);
    const ida = data.member(calendar.id);
    await members.create(ida);
    const gifs = new RecordingGifs();
    const search = new SearchGifsUseCase(
      new KeyCalendarAccessAuthenticator(calendars, members, new ConstantTimeSecretMatcher()),
      gifs,
    );

    await search.execute({ slug: calendar.slug, accessKey: ida.key, query: '  god jul  ' });
    await new SearchGiverGifsUseCase(gifs).execute({ query: 'x'.repeat(80) });

    expect(gifs.asked).toEqual([
      { query: 'god jul', limit: 24 },
      { query: 'x'.repeat(50), limit: 24 },
    ]);
    await expect(
      search.execute({ slug: calendar.slug, accessKey: calendar.followerKey, query: 'jul' }),
    ).rejects.toBeInstanceOf(WatchOnlyError);
  });
});
