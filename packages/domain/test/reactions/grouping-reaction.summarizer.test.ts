import { TestData, hoursAfter, T0 } from '@b-calendar/contracts/test-kit';
import { GroupingReactionSummarizer } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('GroupingReactionSummarizer', () => {
  const summarizer = new GroupingReactionSummarizer();
  const data = new TestData();
  const calendar = data.calendar();
  const door = data.door(calendar.id);
  const ida = data.member(calendar.id, { name: 'Ida' });
  const ola = data.member(calendar.id, { name: 'Ola' });
  const comment = data.comment(door.id);
  const react = (overrides: Parameters<TestData['reaction']>[2]) =>
    data.reaction(calendar.id, door.id, overrides);

  const reactions = [
    react({ memberId: ola.id, emoji: '😂', createdAt: T0 }),
    react({ memberId: ida.id, emoji: '❤️', createdAt: hoursAfter(T0, 1) }),
    react({ memberId: null, emoji: '❤️', createdAt: hoursAfter(T0, 2) }),
    react({ memberId: ola.id, emoji: '❤️', createdAt: hoursAfter(T0, 3) }),
    react({ memberId: ida.id, commentId: comment.id, emoji: '🔥' }),
    // Gone: a removed member's, and one on a removed comment.
    react({ memberId: data.memberId(), emoji: '❤️' }),
    react({ memberId: ida.id, commentId: data.commentId(), emoji: '❤️' }),
  ];

  it('groups by door, comment and photo, then by emoji in the set’s order, with names in order', () => {
    const photo = data.answer(door.id, ola.id, { mediaUrl: '/media/p.jpg' });
    const shown = summarizer.summarize(
      [
        ...reactions,
        react({ memberId: ida.id, answerId: photo.id, emoji: '🔥' }),
        react({ memberId: ida.id, answerId: data.activityAnswerId(), emoji: '🔥' }),
      ],
      { kind: 'member', memberId: ida.id },
      [ida, ola],
      [comment],
      [photo],
    );

    expect(shown).toEqual({
      door: [
        { emoji: '❤️', count: 3, names: ['Ida', 'Ola'], giver: true, mine: true },
        { emoji: '😂', count: 1, names: ['Ola'], giver: false, mine: false },
      ],
      comments: {
        [comment.id]: [{ emoji: '🔥', count: 1, names: ['Ida'], giver: false, mine: true }],
      },
      answers: {
        [photo.id]: [{ emoji: '🔥', count: 1, names: ['Ida'], giver: false, mine: true }],
      },
    });
  });

  it('knows the giver’s own, and that the follower link has none', () => {
    const asGiver = summarizer.summarize(reactions, { kind: 'giver' }, [ida, ola], [comment], []);
    const asFollower = summarizer.summarize(
      reactions,
      { kind: 'follower' },
      [ida, ola],
      [comment],
      [],
    );

    expect(asGiver.door.map((summary) => summary.mine)).toEqual([true, false]);
    expect(asFollower.door.map((summary) => summary.mine)).toEqual([false, false]);
    expect(summarizer.summarize([], { kind: 'giver' }, [], [], [])).toEqual({
      door: [],
      comments: {},
      answers: {},
    });
  });
});
