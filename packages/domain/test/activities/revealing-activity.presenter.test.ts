import type {
  ActivityAnswer,
  DoorActivitySettings,
  DoorId,
  Member,
  MemberId,
} from '@b-calendar/contracts';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import {
  RevealingActivityPresenter,
  RingTelephoneResolver,
  ShuffledPairMatcher,
  TallyActivityScorer,
} from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('RevealingActivityPresenter', () => {
  const matcher = new ShuffledPairMatcher();
  const presenter = new RevealingActivityPresenter(
    matcher,
    new TallyActivityScorer(),
    new RingTelephoneResolver(matcher),
  );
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

  describe('a friend door', () => {
    const made = (activity: DoorActivitySettings) => ({ ...door(activity), maker: ida.id });
    const asIda = { kind: 'member', memberId: ida.id } as const;

    it('keeps the friend who made a quiz or a guess out of it: they know the answer', () => {
      const quiz = made(data.activity({ scoring: 'correct', correct: '🔥' }));
      const guess = made({
        ...data.activity(),
        activity: { kind: 'guess', prompt: 'Hvem?', answer: 'Ola', alsoAccepted: [] },
      });

      for (const shown of [quiz, guess]) {
        expect(presenter.present(shown, asIda, members, [], before)).toMatchObject({
          canAnswer: false,
          expected: 2,
        });
      }
    });

    it('lets them vote in their own poll', () => {
      const poll = made(data.activity({ scoring: 'none' }));

      expect(presenter.present(poll, asIda, members, [], before)).toMatchObject({
        canAnswer: true,
        expected: 3,
      });
    });
  });

  describe('a meetup', () => {
    const meetup = door({
      ...data.activity({
        scoring: 'none',
        options: ['19:00', '20:30'],
        meetup: { what: 'FaceTime', link: 'https://facetime.apple.com/join' },
      }),
      sound: { url: '/media/clip.m4a' },
    });
    const at = hoursAfter(T0, 10);

    it('says when only from the reveal, and to the giver all along', () => {
      const member = { kind: 'member', memberId: ida.id } as const;

      expect(presenter.present(meetup, member, members, [], before, null, at)).toMatchObject({
        sound: { url: '/media/clip.m4a' },
        meetup: { what: 'FaceTime', link: 'https://facetime.apple.com/join', at: null },
      });
      expect(presenter.present(meetup, member, members, [], after, null, at).meetup?.at).toBe(at);
      expect(
        presenter.present(meetup, { kind: 'giver' }, members, [], before, null, at).meetup?.at,
      ).toBe(at);
    });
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
        sound: null,
        meetup: null,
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
        telephone: null,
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
        sound: null,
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
        sound: null,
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

    it('still takes a photo from whoever has none once they are out, but no new one from the rest', () => {
      const photos = door({
        activity: { kind: 'photo', prompt: 'Vis frokosten din', onTimeMinutes: 10 },
        revealAfterMinutes: 120,
        image: null,
        sound: null,
      });
      const answers = [data.answer(photos.id, ida.id, { mediaUrl: '/media/a.jpg' })];
      const as = (memberId: MemberId) =>
        presenter.present(photos, { kind: 'member', memberId }, members, answers, after);

      expect(as(kari.id)).toMatchObject({ revealed: true, canAnswer: true });
      expect(as(ida.id)).toMatchObject({ revealed: true, canAnswer: false });
    });
  });

  describe('a telephone chain', () => {
    const step = (number: number, previousDoorId: DoorId | null) =>
      door({
        activity: {
          kind: 'telephone',
          prompt: 'Bildetelefon',
          words: ['Sol', 'Snø', 'Hund'],
          previousDoorId,
        },
        revealAfterMinutes: 120,
        image: null,
        sound: null,
      });
    const first = step(1, null);
    const second = { ...step(2, first.id), opensAt: hoursAfter(T0, 24) };
    const third = { ...step(3, second.id), opensAt: hoursAfter(T0, 48) };
    const ring = matcher.match(first.id, members);
    const previousOf = (id: MemberId) => [...ring].find(([, to]) => to === id)?.[0];
    const photos = members.map((member) =>
      data.answer(first.id, member.id, { mediaUrl: `/media/${member.name}.jpg` }),
    );
    const guesses = members.map((member) =>
      data.answer(second.id, member.id, { text: `Gjett fra ${member.name}` }),
    );
    const chain = {
      doors: [first, second, third],
      answers: new Map<DoorId, readonly ActivityAnswer[]>([
        [first.id, photos],
        [second.id, guesses],
        [third.id, []],
      ]),
    };

    it('gives each member their word first, then what the one before them made', () => {
      const atFirst = presenter.present(
        first,
        { kind: 'member', memberId: ida.id },
        members,
        [],
        before,
        chain,
      );
      const atSecond = presenter.present(
        second,
        { kind: 'member', memberId: ida.id },
        members,
        guesses,
        hoursAfter(T0, 25),
        chain,
      );

      expect(atFirst.telephone).toEqual({
        step: 0,
        expects: 'photo',
        word: 'Sol',
        previous: null,
        final: false,
        chains: null,
      });
      expect(atFirst).toMatchObject({
        canAnswer: true,
        expected: 3,
        results: null,
        pairedWith: null,
      });
      const before_ = members.find((member) => member.id === previousOf(ida.id));
      expect(atSecond.telephone).toMatchObject({
        step: 1,
        expects: 'text',
        word: null,
        previous: { text: null, mediaUrl: `/media/${String(before_?.name)}.jpg` },
      });
    });

    it('shows every chain on the last door once revealed, and to the giver all along', () => {
      const early = presenter.present(
        third,
        { kind: 'follower' },
        members,
        [],
        hoursAfter(T0, 49),
        chain,
      );
      const late = presenter.present(
        third,
        { kind: 'follower' },
        members,
        [],
        hoursAfter(T0, 51),
        chain,
      );
      const giver = presenter.present(first, { kind: 'giver' }, members, photos, before, chain);

      expect(early.telephone?.chains).toBeNull();
      expect(late.telephone).toMatchObject({ final: true, expects: 'photo' });
      expect(late.telephone?.chains).toHaveLength(3);
      const idas = late.telephone?.chains?.find((one) => one.word === 'Sol');
      expect(idas?.steps[0]).toEqual({ name: 'Ida', text: null, mediaUrl: '/media/Ida.jpg' });
      expect(idas?.steps[1]?.name).toBe(
        members.find((member) => member.id === ring.get(ida.id))?.name,
      );
      expect(idas?.steps[2]).toMatchObject({ text: null, mediaUrl: null });
      expect(giver.telephone?.chains).toHaveLength(3);
      expect(
        presenter.present(first, { kind: 'giver' }, members, photos, before).telephone,
      ).toBeNull();
    });
  });
});
