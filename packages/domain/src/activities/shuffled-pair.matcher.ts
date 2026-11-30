import type { DoorId, Member, MemberId, PairMatcher } from '@b-calendar/contracts';

/**
 * Shuffles the members with a seed from the door's id, then everyone writes to the next one in
 * the shuffled ring: one circle through everyone, nobody writes to themselves, and the same door
 * always gives the same pairs.
 */
export class ShuffledPairMatcher implements PairMatcher {
  public match(doorId: DoorId, members: readonly Member[]): ReadonlyMap<MemberId, MemberId> {
    if (members.length < 2) {
      return new Map();
    }
    const random = this.random(doorId);
    const ring = [...members]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((member) => ({ member, key: random() }))
      .sort((a, b) => a.key - b.key)
      .map(({ member }) => member);
    const pairs = new Map<MemberId, MemberId>();
    let from: Member | undefined;
    for (const member of [...ring, ...ring.slice(0, 1)]) {
      if (from !== undefined) {
        pairs.set(from.id, member.id);
      }
      from = member;
    }
    return pairs;
  }

  /** mulberry32, seeded with the FNV-1a hash of the seed. */
  private random(seed: string): () => number {
    let state = 2166136261;
    for (const char of seed) {
      state = Math.imul(state ^ char.charCodeAt(0), 16777619);
    }
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
}
