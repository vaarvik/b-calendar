import {
  KeyCalendarAccessAuthenticator,
  ViewGiverScoreboardUseCase,
  ViewScoreboardUseCase,
} from '@b-calendar/application';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import {
  ConstantTimeSecretMatcher,
  TallyActivityScorer,
  TallyScoreboardRanker,
} from '@b-calendar/domain';
import {
  InMemoryActivityAnswerRepository,
  InMemoryCalendarRepository,
  InMemoryDoorCommentRepository,
  InMemoryDoorRepository,
  InMemoryMemberRepository,
  InMemoryReactionRepository,
} from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';
import { ManualClock } from '../shared/fakes.js';

describe('ViewScoreboard and ViewGiverScoreboard', () => {
  it('counts what everyone may see, and the giver also the doors to come', async () => {
    const data = new TestData();
    const calendars = new InMemoryCalendarRepository();
    const doors = new InMemoryDoorRepository();
    const members = new InMemoryMemberRepository();
    const answers = new InMemoryActivityAnswerRepository();
    const comments = new InMemoryDoorCommentRepository();
    const reactions = new InMemoryReactionRepository();
    const clock = new ManualClock();
    const ranker = new TallyScoreboardRanker(new TallyActivityScorer());
    const calendar = data.calendar();
    await calendars.create(calendar);
    const ida = data.member(calendar.id, { name: 'Ida' });
    const ola = data.member(calendar.id, { name: 'Ola' });
    await members.create(ida);
    await members.create(ola);
    const open = data.door(calendar.id, { number: 1, opensAt: hoursAfter(T0, -1) });
    const later = data.door(calendar.id, { number: 2, opensAt: hoursAfter(T0, 1) });
    await doors.create(open);
    await doors.create(later);
    const comment = data.comment(open.id, { role: 'member', memberId: ida.id });
    const secret = data.comment(later.id, { role: 'member', memberId: ola.id });
    await comments.create(comment);
    await comments.create(secret);
    await reactions.create(
      data.reaction(calendar.id, open.id, { commentId: comment.id, memberId: ola.id }),
    );
    await reactions.create(
      data.reaction(calendar.id, later.id, { commentId: secret.id, memberId: ida.id }),
    );
    const view = new ViewScoreboardUseCase(
      new KeyCalendarAccessAuthenticator(calendars, members, new ConstantTimeSecretMatcher()),
      doors,
      members,
      answers,
      comments,
      reactions,
      ranker,
      clock,
    );
    const giver = new ViewGiverScoreboardUseCase(
      doors,
      members,
      answers,
      comments,
      reactions,
      ranker,
      clock,
    );

    await expect(view.execute({ slug: calendar.slug, accessKey: ida.key })).resolves.toEqual({
      points: [],
      loved: [{ name: 'Ida', score: 1 }],
    });
    await expect(giver.execute({ calendarId: calendar.id })).resolves.toEqual({
      points: [],
      loved: [
        { name: 'Ida', score: 1 },
        { name: 'Ola', score: 1 },
      ],
    });
  });
});
