import type { DoorActivitySettings, Member } from '@b-calendar/contracts';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import {
  RevealingActivityPresenter,
  ShuffledPairMatcher,
  TallyActivityScorer,
} from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('RevealingActivityPresenter', () => {
  const matcher = new ShuffledPairMatcher();
  const presenter = new RevealingActivityPresenter(matcher, new TallyActivityScorer());
  const data = new TestData();
  const calendarId = data.calendarId();
  const ida = data.member(calendarId, { name: 'Ida', group: 'Jenter' });
  const ola = data.member(calendarId, { name: 'Ola', group: 'Gutter' });
  const kari = data.member(calendarId, { name: 'Kari', group: null });
  const members: Member[] = [ida, ola, kari];
  const before = hoursAfter(T0, 1);
  const after = hoursAfter(T0, 3);
  const door = (activity: DoorActivitySettings) => ({
    ...data.door(calendarId, { opensAt: T0 }),
    activity,
  });

  describe('a vote', () => {
    const vote = door(data.activity({ scoring: 'majority' }));
    const answers = [
      data.answer(vote.id, ida.id, { choice: '🔥' }),
      data.answer(vote.id, ola.id, { choice: '🔥' }),
      data.answer(vote.id, kari.id, { choice: '🧊' }),
      data.answer(vote.id, data.memberId(), { choice: '🧊' }),
    ];

    it('shows a member their own answer and the count, nothing more, until the reveal', () => {
      const view = presenter.present(
        vote,
        { kind: 'member', memberId: ida.id },
        members,
        answers,
        before,
      );

      expect(view).toEqual({
        kind: 'choice',
        prompt: 'Ananas på pizza?',
        opensAt: T0,
        revealAt: hoursAfter(T0, 2),
        image: null,
        revealed: false,
        canAnswer: true,
        role: null,
        answerGroup: null,
        options: ['🔥', '🧊'],
        mine: { choice: '🔥', text: null, mediaUrl: null },
        answered: 3,
        expected: 3,
        pairedWith: null,
        received: [],
        results: null,
      });
    });

    it('shows everyone the results from the reveal, and takes no more answers', () => {
      const view = presenter.present(vote, { kind: 'follower' }, members, answers, after);

      expect(view).toMatchObject({ revealed: true, canAnswer: false, mine: null });
      expect(view.results).toEqual({
        correct: ['🔥'],
        tally: [
          { option: '🔥', count: 2, names: ['Ida', 'Ola'] },
          { option: '🧊', count: 1, names: ['Kari'] },
        ],
        answers: [
          {
            id: answers[0]?.id,
            name: 'Ida',
            choice: '🔥',
            text: null,
            mediaUrl: null,
            right: true,
            late: false,
          },
          {
            id: answers[1]?.id,
            name: 'Ola',
            choice: '🔥',
            text: null,
            mediaUrl: null,
            right: true,
            late: false,
          },
          {
            id: answers[2]?.id,
            name: 'Kari',
            choice: '🧊',
            text: null,
            mediaUrl: null,
            right: false,
            late: false,
          },
        ],
        pairs: [],
        loneWolves: ['Kari'],
        points: [
          { name: 'Ida', points: 1 },
          { name: 'Ola', points: 1 },
        ],
      });
    });

    it('shows the giver the results before the reveal', () => {
      const view = presenter.present(vote, { kind: 'giver' }, members, answers, before);

      expect(view.revealed).toBe(false);
      expect(view.results?.tally).toHaveLength(2);
    });

    it('takes the members’ names as options when asked, and a member without an answer has none', () => {
      const whose = door(
        data.activity({
          scoring: 'correct',
          optionsFromMembers: true,
          correct: 'Ola',
          options: [],
        }),
      );
      const view = presenter.present(
        whose,
        { kind: 'member', memberId: kari.id },
        members,
        [],
        before,
      );

      expect(view).toMatchObject({ options: ['Ida', 'Ola', 'Kari'], mine: null, answered: 0 });
      expect(
        presenter
          .present(whose, { kind: 'giver' }, members, [], after)
          .results?.tally.map((entry) => entry.option),
      ).toEqual(['Ida', 'Ola', 'Kari']);
      expect(
        presenter.present(whose, { kind: 'giver' }, members, [data.answer(whose.id, ida.id)], after)
          .results?.answers[0]?.right,
      ).toBeNull();
    });
  });

  describe('a team vote', () => {
    const team = door(
      data.activity({ scoring: 'majority', answerGroup: 'jenter', guessGroup: 'Gutter' }),
    );

    it('lets one group answer and the other guess, and leaves the rest out', () => {
      const asIda = presenter.present(
        team,
        { kind: 'member', memberId: ida.id },
        members,
        [],
        before,
      );
      const asOla = presenter.present(
        team,
        { kind: 'member', memberId: ola.id },
        members,
        [],
        before,
      );
      const asKari = presenter.present(
        team,
        { kind: 'member', memberId: kari.id },
        members,
        [],
        before,
      );

      expect(asIda).toMatchObject({
        role: 'answer',
        canAnswer: true,
        expected: 2,
        answerGroup: 'jenter',
      });
      expect(asOla).toMatchObject({ role: 'guess', canAnswer: true });
      expect(asKari).toMatchObject({ role: null, canAnswer: false });
    });

    it('lets everyone outside the answering group guess when no guess group is set', () => {
      const open = door(data.activity({ scoring: 'majority', answerGroup: 'Jenter' }));

      expect(
        presenter.present(open, { kind: 'member', memberId: kari.id }, members, [], before).role,
      ).toBe('guess');
    });
  });

  describe('a pair door', () => {
    const pairDoor = (anonymous: boolean, isPublic: boolean) =>
      door({
        activity: { kind: 'pair', prompt: 'Skriv noe fint', anonymous, public: isPublic },
        revealAfterMinutes: 120,
        image: null,
      });

    function messages(target: ReturnType<typeof pairDoor>) {
      const pairs = matcher.match(target.id, members);
      return members
        .map((member) =>
          data.answer(target.id, member.id, { text: `Fra ${member.name}`, mediaUrl: null }),
        )
        .map((answer) => ({ answer, to: pairs.get(answer.memberId) }));
    }

    it('tells a member whom they write to, and shows what they got, from someone until the reveal', () => {
      const secret = pairDoor(true, false);
      const sent = messages(secret);
      const toIda = sent.find(({ to }) => to === ida.id);
      const answers = sent.map(({ answer }) => answer);

      const early = presenter.present(
        secret,
        { kind: 'member', memberId: ida.id },
        members,
        answers,
        before,
      );
      const late = presenter.present(
        secret,
        { kind: 'member', memberId: ida.id },
        members,
        answers,
        after,
      );

      expect(early.pairedWith).not.toBeNull();
      expect(early.pairedWith).not.toBe('Ida');
      expect(early.received).toEqual([
        { from: null, to: 'Ida', text: toIda?.answer.text, mediaUrl: null },
      ]);
      expect(late.received[0]?.from).not.toBeNull();
      expect(late.results).toMatchObject({ pairs: [], answers: [], tally: [] });
    });

    it('shows every pair’s message to everyone at the reveal when it is public, with names', () => {
      const open = pairDoor(false, true);
      const answers = messages(open).map(({ answer }) => answer);

      const early = presenter.present(
        open,
        { kind: 'member', memberId: ola.id },
        members,
        answers,
        before,
      );
      const view = presenter.present(open, { kind: 'follower' }, members, answers, after);

      expect(early.received[0]?.from).not.toBeNull();
      expect(view.received).toEqual([]);
      expect(view.pairedWith).toBeNull();
      expect(view.results?.pairs).toHaveLength(3);
      expect(view.results?.pairs.every((pair) => pair.from !== null && pair.to !== '')).toBe(true);
    });

    it('asks nothing of a member alone in the calendar', () => {
      const view = presenter.present(
        pairDoor(false, false),
        { kind: 'member', memberId: ida.id },
        [ida],
        [],
        before,
      );

      expect(view).toMatchObject({ canAnswer: false, pairedWith: null, expected: 0 });
      const lonely = pairDoor(false, true);
      expect(
        presenter.present(
          lonely,
          { kind: 'giver' },
          [ida],
          [data.answer(lonely.id, ida.id, { text: 'Hei' })],
          after,
        ).results?.pairs,
      ).toEqual([{ from: 'Ida', to: '', text: 'Hei', mediaUrl: null }]);
    });
  });

  describe('a photo door', () => {
    it('asks everyone, and marks the photos that came after the on-time minutes', () => {
      const photos = door({
        activity: { kind: 'photo', prompt: 'Vis frokosten din', onTimeMinutes: 10 },
        revealAfterMinutes: 120,
        image: null,
      });
      const answers = [
        data.answer(photos.id, ida.id, {
          mediaUrl: '/media/a.jpg',
          createdAt: hoursAfter(T0, 0.1),
        }),
        data.answer(photos.id, ola.id, { mediaUrl: '/media/b.jpg', createdAt: hoursAfter(T0, 1) }),
      ];

      const early = presenter.present(
        photos,
        { kind: 'member', memberId: kari.id },
        members,
        answers,
        before,
      );
      const view = presenter.present(photos, { kind: 'follower' }, members, answers, after);

      expect(early).toMatchObject({ canAnswer: true, expected: 3, answered: 2, results: null });
      expect(
        view.results?.answers.map((answer) => [answer.name, answer.mediaUrl, answer.late]),
      ).toEqual([
        ['Ida', '/media/a.jpg', false],
        ['Ola', '/media/b.jpg', true],
      ]);
    });
  });
});
