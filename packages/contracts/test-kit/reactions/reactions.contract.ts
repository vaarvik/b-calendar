import { describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../../src/index.js';
import type {
  CalendarWriter,
  DoorCommentWriter,
  DoorWriter,
  MemberWriter,
  ReactionDigestWriter,
  ReactionReader,
  ReactionWriter,
} from '../../src/index.js';
import { FixtureHolder } from '../fixture.js';
import type { FixtureFactory } from '../fixture.js';
import { T0, TestData, hoursAfter } from '../test-data.js';

export interface ReactionRepositoryFixture {
  readonly writer: ReactionWriter;
  readonly reader: ReactionReader;
  readonly digests: ReactionDigestWriter;
  /** Reactions belong to a published door of a calendar, maybe a comment and a member. */
  readonly calendars: CalendarWriter;
  readonly doors: DoorWriter;
  readonly comments: DoorCommentWriter;
  readonly members: MemberWriter;
}

/** Behaviour every ReactionReader, ReactionWriter and ReactionDigestWriter must have. */
export function describeReactionRepositoryContract(
  name: string,
  factory: FixtureFactory<ReactionRepositoryFixture>,
): void {
  describe(`${name} satisfies ReactionReader, ReactionWriter and ReactionDigestWriter`, () => {
    const fixture = new FixtureHolder(factory);

    async function world(data: TestData) {
      const calendar = data.calendar();
      await fixture.current.calendars.create(calendar);
      const door = data.door(calendar.id);
      await fixture.current.doors.create(door);
      const member = data.member(calendar.id);
      await fixture.current.members.create(member);
      const comment = data.comment(door.id);
      await fixture.current.comments.create(comment);
      return { calendar, door, member, comment };
    }

    it('lists a door’s reactions oldest first, on it and its comments, with every field', async () => {
      const data = new TestData();
      const { calendar, door, member, comment } = await world(data);
      const later = data.reaction(calendar.id, door.id, {
        commentId: comment.id,
        memberId: member.id,
        emoji: '😂',
        createdAt: hoursAfter(T0, 1),
      });
      const first = data.reaction(calendar.id, door.id);
      await fixture.current.writer.create(later);
      await fixture.current.writer.create(first);
      const other = await world(data);
      await fixture.current.writer.create(data.reaction(other.calendar.id, other.door.id));

      await expect(fixture.current.reader.listByDoor(door.id)).resolves.toEqual([first, later]);
      await expect(fixture.current.reader.listByDoor(data.doorId())).resolves.toEqual([]);
    });

    it('lists every calendar’s reactions since a moment', async () => {
      const data = new TestData();
      const { calendar, door } = await world(data);
      const early = data.reaction(calendar.id, door.id, { createdAt: T0 });
      const late = data.reaction(calendar.id, door.id, {
        emoji: '🔥',
        createdAt: hoursAfter(T0, 2),
      });
      await fixture.current.writer.create(early);
      await fixture.current.writer.create(late);

      const other = await world(data);
      const elsewhere = data.reaction(other.calendar.id, other.door.id, {
        createdAt: hoursAfter(T0, 3),
      });
      await fixture.current.writer.create(elsewhere);

      await expect(fixture.current.reader.listSince(hoursAfter(T0, 1))).resolves.toEqual([
        late,
        elsewhere,
      ]);
      await expect(fixture.current.reader.listSince(T0)).resolves.toEqual([early, late, elsewhere]);
    });

    it('keeps one reaction per door or comment, person and emoji', async () => {
      const data = new TestData();
      const { calendar, door, member, comment } = await world(data);
      const giver = data.reaction(calendar.id, door.id);
      const mine = data.reaction(calendar.id, door.id, { memberId: member.id });
      const onComment = data.reaction(calendar.id, door.id, {
        memberId: member.id,
        commentId: comment.id,
      });
      for (const reaction of [giver, mine, onComment]) {
        await fixture.current.writer.create(reaction);
      }

      for (const again of [giver, mine, onComment]) {
        await expect(
          fixture.current.writer.create({ ...again, id: data.reactionId() }),
        ).rejects.toBeInstanceOf(ConflictError);
      }
      await expect(fixture.current.writer.create(giver)).rejects.toBeInstanceOf(ConflictError);
    });

    it('removes a reaction, and throws NotFoundError when it is already gone', async () => {
      const data = new TestData();
      const { calendar, door } = await world(data);
      const reaction = data.reaction(calendar.id, door.id);
      await fixture.current.writer.create(reaction);

      await fixture.current.writer.remove(reaction.id);

      await expect(fixture.current.reader.listByDoor(door.id)).resolves.toEqual([]);
      await expect(fixture.current.writer.remove(reaction.id)).rejects.toBeInstanceOf(
        NotFoundError,
      );
      await fixture.current.writer.create({ ...reaction, id: data.reactionId() });
    });

    it('marks a calendar’s day once', async () => {
      const data = new TestData();
      const { calendar } = await world(data);

      await fixture.current.digests.create(calendar.id, '2026-12-01');
      await fixture.current.digests.create(calendar.id, '2026-12-02');

      await expect(
        fixture.current.digests.create(calendar.id, '2026-12-01'),
      ).rejects.toBeInstanceOf(ConflictError);
    });
  });
}
