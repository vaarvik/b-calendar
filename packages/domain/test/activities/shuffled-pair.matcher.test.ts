import { TestData } from '@b-calendar/contracts/test-kit';
import { ShuffledPairMatcher } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('ShuffledPairMatcher', () => {
  const matcher = new ShuffledPairMatcher();
  const data = new TestData();
  const calendarId = data.calendarId();
  const members = Array.from({ length: 7 }, () => data.member(calendarId));

  it('gives everyone someone else, and everyone is written to once', () => {
    const pairs = matcher.match(data.doorId(), members);

    expect(pairs.size).toBe(7);
    for (const [from, to] of pairs) {
      expect(to).not.toBe(from);
    }
    expect(new Set(pairs.values()).size).toBe(7);
  });

  it('gives the same pairs for the same door, whatever the order, and others for another', () => {
    const door = data.doorId();

    const once = matcher.match(door, members);
    const again = matcher.match(door, [...members].reverse());
    const doors = Array.from({ length: 5 }, () => matcher.match(data.doorId(), members));

    expect([...again].sort()).toEqual([...once].sort());
    expect(
      doors.some((other) => JSON.stringify([...other].sort()) !== JSON.stringify([...once].sort())),
    ).toBe(true);
  });

  it('pairs nobody when there are fewer than two', () => {
    expect(matcher.match(data.doorId(), members.slice(0, 1)).size).toBe(0);
    expect(matcher.match(data.doorId(), []).size).toBe(0);
  });
});
