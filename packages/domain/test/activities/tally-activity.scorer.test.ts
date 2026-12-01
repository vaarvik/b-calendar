import type { ActivityAnswer } from '@b-calendar/contracts';
import { TestData } from '@b-calendar/contracts/test-kit';
import { TallyActivityScorer } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('TallyActivityScorer', () => {
  const scorer = new TallyActivityScorer();
  const data = new TestData();
  const calendarId = data.calendarId();
  const doorId = data.doorId();
  const [ida, ola, kari, per] = [
    data.member(calendarId, { name: 'Ida', group: 'Jenter' }),
    data.member(calendarId, { name: 'Ola', group: 'Gutter' }),
    data.member(calendarId, { name: 'Kari', group: 'jenter' }),
    data.member(calendarId, { name: 'Per', group: null }),
  ];
  const members = [ida, ola, kari, per];
  const pick = (member: { id: ActivityAnswer['memberId'] }, choice: string | null) =>
    data.answer(doorId, member.id, { choice });

  it('scores nothing in a plain poll or a pair door', () => {
    const answers = [pick(ida, 'A')];

    expect(scorer.score(data.activity({ scoring: 'none' }), members, answers)).toEqual({
      correct: [],
      right: new Map([[ida.id, null]]),
      loneWolves: [],
    });
    expect(
      scorer.score(
        {
          activity: { kind: 'pair', prompt: 'p', anonymous: false, public: false },
          revealAfterMinutes: 0,
          image: null,
          sound: null,
        },
        members,
        [],
      ).correct,
    ).toEqual([]);
  });

  it('scores the right option without case, and nothing without one', () => {
    const answers = [pick(ida, ' ola '), pick(ola, 'Ida'), pick(kari, null)];

    expect(
      scorer.score(data.activity({ scoring: 'correct', correct: 'Ola' }), members, answers),
    ).toEqual({
      correct: ['Ola'],
      right: new Map([
        [ida.id, true],
        [ola.id, false],
      ]),
      loneWolves: [],
    });
    expect(
      scorer.score(data.activity({ scoring: 'correct', correct: null }), members, answers).right,
    ).toEqual(
      new Map([
        [ida.id, null],
        [ola.id, null],
      ]),
    );
  });

  it('follows the herd: the most picked scores, ties included, and the lone wolf stands out', () => {
    const settings = data.activity({ scoring: 'majority' });
    const herd = [pick(ida, '🔥'), pick(ola, '🔥'), pick(kari, '🧊'), pick(per, '🌶')];

    expect(scorer.score(settings, members, herd)).toEqual({
      correct: ['🔥'],
      right: new Map([
        [ida.id, true],
        [ola.id, true],
        [kari.id, false],
        [per.id, false],
      ]),
      loneWolves: [kari.id, per.id],
    });
    expect(scorer.score(settings, members, [pick(ida, 'A'), pick(ola, 'B')])).toMatchObject({
      correct: ['A', 'B'],
      loneWolves: [],
    });
    expect(scorer.score(settings, members, []).correct).toEqual([]);
  });

  it('in a team vote, one group’s majority is the truth and only the guessers score', () => {
    const answers = [
      pick(ida, 'Øl'),
      pick(kari, 'øl'),
      pick(ola, 'Øl'),
      pick(per, 'Vin'),
      data.answer(doorId, data.memberId(), { choice: 'Vin' }),
    ];

    expect(
      scorer.score(
        data.activity({ scoring: 'majority', answerGroup: 'Jenter', guessGroup: 'Gutter' }),
        members,
        answers,
      ).right,
    ).toEqual(
      new Map([
        [ida.id, null],
        [kari.id, null],
        [ola.id, true],
        [per.id, null],
        [answers[4]?.memberId, null],
      ]),
    );
    expect(
      scorer.score(
        data.activity({ scoring: 'majority', answerGroup: 'Jenter', guessGroup: null }),
        members,
        answers,
      ),
    ).toMatchObject({ correct: ['Øl'], loneWolves: [] });
  });

  it('scores a guess that matches the answer or another spelling, case, accents and punctuation aside', () => {
    const settings = {
      activity: {
        kind: 'guess' as const,
        prompt: '🚢🧊💔',
        answer: 'Titanic',
        alsoAccepted: ['Titanik'],
      },
      revealAfterMinutes: 60,
      image: null,
      sound: null,
    };
    const guess = (member: { id: ActivityAnswer['memberId'] }, text: string | null) =>
      data.answer(doorId, member.id, { text });

    expect(
      scorer.score(settings, members, [
        guess(ida, ' titanic! '),
        guess(ola, 'TITANIK'),
        guess(kari, 'Tîtanic'),
        guess(per, 'Avatar'),
        guess(data.member(calendarId), null),
      ]),
    ).toMatchObject({
      correct: ['Titanic'],
      right: new Map([
        [ida.id, true],
        [ola.id, true],
        [kari.id, true],
        [per.id, false],
        [expect.any(String) as unknown as ActivityAnswer['memberId'], false],
      ]),
    });
  });
});
