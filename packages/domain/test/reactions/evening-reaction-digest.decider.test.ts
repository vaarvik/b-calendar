import { TestData } from '@b-calendar/contracts/test-kit';
import { EveningReactionDigestDecider } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('EveningReactionDigestDecider', () => {
  const decider = new EveningReactionDigestDecider({ hour: 20 });
  const data = new TestData();
  // Oslo is UTC+1 in December: 20:00 there is 19:00Z.
  const calendar = data.calendar({ timeZone: 'Europe/Oslo' });
  const door = data.door(calendar.id);
  const other = data.door(calendar.id);
  const comment = data.comment(door.id);
  const at = (iso: string) => new Date(iso);
  const react = (iso: string, overrides: Parameters<TestData['reaction']>[2] = {}) =>
    data.reaction(calendar.id, door.id, { createdAt: at(iso), ...overrides });

  it('waits for the evening in the calendar’s time zone', () => {
    const reactions = [react('2026-12-01T10:00:00Z')];

    expect(decider.decide(calendar, reactions, at('2026-12-01T18:59:00Z'))).toBeNull();
    expect(decider.decide(calendar, reactions, at('2026-12-01T19:00:00Z'))).toEqual({
      day: '2026-12-01',
      doorId: door.id,
      commentId: null,
      count: 1,
    });
  });

  it('picks the day’s most loved, the first to get there on a tie, and only today’s', () => {
    const reactions = [
      react('2026-11-30T22:30:00Z', { doorId: other.id }), // 23:30 the day before
      react('2026-11-30T22:31:00Z', { doorId: other.id }),
      react('2026-12-01T08:00:00Z', { commentId: comment.id }),
      react('2026-12-01T08:05:00Z', { doorId: other.id }),
      react('2026-12-01T09:00:00Z', { commentId: comment.id }),
      react('2026-12-01T10:00:00Z', { doorId: other.id }),
      react('2026-12-01T11:00:00Z'),
      data.reaction(data.calendarId(), door.id, { createdAt: at('2026-12-01T12:00:00Z') }),
    ];

    expect(decider.decide(calendar, reactions, at('2026-12-01T21:00:00Z'))).toEqual({
      day: '2026-12-01',
      doorId: door.id,
      commentId: comment.id,
      count: 2,
    });
  });

  it('has nothing to say about a day without reactions', () => {
    expect(
      decider.decide(calendar, [react('2026-11-30T12:00:00Z')], at('2026-12-01T20:00:00Z')),
    ).toBeNull();
  });
});
