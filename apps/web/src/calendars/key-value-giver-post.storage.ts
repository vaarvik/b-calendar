import type { KeyValueStorage } from '../shared/shared.ports';
import type { GiverPostStorage } from './calendars.ports';

/** The door numbers whose giver's post was seen, per calendar, under `giver-post:<slug>`. */
export class KeyValueGiverPostStorage implements GiverPostStorage {
  public constructor(private readonly storage: KeyValueStorage) {}

  public listSeen(slug: string): number[] {
    const saved = this.storage.get(`giver-post:${slug}`);
    if (saved === null) {
      return [];
    }
    try {
      const parsed: unknown = JSON.parse(saved);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is number => typeof item === 'number')
        : [];
    } catch {
      return [];
    }
  }

  public saveSeen(slug: string, number: number): void {
    const seen = this.listSeen(slug);
    if (!seen.includes(number)) {
      this.storage.set(`giver-post:${slug}`, JSON.stringify([...seen, number]));
    }
  }
}
