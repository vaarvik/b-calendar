import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import { TallyActivityScorer, TallyScoreboardRanker } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('TallyScoreboardRanker', () => {
  const ranker = new TallyScoreboardRanker(new TallyActivityScorer());
  const data = new TestData();
  const calendarId = data.calendarId();
  const ida = data.member(calendarId, { name: 'Ida' });
  const ola = data.member(calendarId, { name: 'Ola' });
  const kari = data.member(calendarId, { name: 'Kari' });
  const members = [ida, ola, kari];
  const quiz = (correct: string) => ({
    ...data.activity({ scoring: 'correct', correct }),
    revealAfterMinutes: 60,
  });

  it('counts the points of revealed activities only, and the reactions others gave', () => {
    const out = data.door(calendarId, { opensAt: T0, activity: quiz('A') });
    const notYet = data.door(calendarId, { opensAt: hoursAfter(T0, 5), activity: quiz('A') });
    const plain = data.door(calendarId, { opensAt: T0 });
    const unseen = data.door(calendarId, { opensAt: T0, activity: quiz('B') });
    const idasComment = data.comment(plain.id, { role: 'member', memberId: ida.id });
    const giversComment = data.comment(plain.id, { role: 'giver', memberId: null });
    const olasPhoto = data.answer(out.id, ola.id, { choice: 'B' });
    const react = (overrides: Parameters<TestData['reaction']>[2], doorId = plain.id) =>
      data.reaction(calendarId, doorId, overrides);

    const board = ranker.rank({
      doors: [out, notYet, plain, unseen],
      members,
      answers: new Map([
        [out.id, [data.answer(out.id, ida.id, { choice: 'A' }), olasPhoto]],
        [notYet.id, [data.answer(notYet.id, kari.id, { choice: 'A' })]],
      ]),
      comments: new Map([[plain.id, [idasComment, giversComment]]]),
      reactions: new Map([
        [
          plain.id,
          [
            react({ commentId: idasComment.id, memberId: ola.id }),
            react({ commentId: idasComment.id, memberId: null, emoji: '🎅' }),
            react({ commentId: idasComment.id, memberId: ida.id, emoji: '🔥' }),
            react({ commentId: giversComment.id, memberId: ola.id }),
            react({ memberId: kari.id }),
          ],
        ],
        [out.id, [react({ answerId: olasPhoto.id, memberId: kari.id }, out.id)]],
      ]),
      now: hoursAfter(T0, 2),
    });

    expect(board).toEqual({
      points: [{ name: 'Ida', score: 1 }],
      loved: [
        { name: 'Ida', score: 2 },
        { name: 'Ola', score: 1 },
      ],
    });
  });

  it('is empty when nothing has happened', () => {
    expect(
      ranker.rank({
        doors: [],
        members,
        answers: new Map(),
        comments: new Map(),
        reactions: new Map(),
        now: T0,
      }),
    ).toEqual({ points: [], loved: [] });
  });
});
