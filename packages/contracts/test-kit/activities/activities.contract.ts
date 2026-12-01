import { describe, expect, it } from 'vitest';
import { ConflictError } from '../../src/index.js';
import type {
  ActivityAnswerReader,
  ActivityAnswerWriter,
  ActivityMeetupWriter,
  ActivityRevealWriter,
  CalendarWriter,
  DoorWriter,
  MemberWriter,
} from '../../src/index.js';
import { FixtureHolder } from '../fixture.js';
import type { FixtureFactory } from '../fixture.js';
import { T0, TestData, hoursAfter } from '../test-data.js';

export interface ActivityRepositoryFixture {
  readonly writer: ActivityAnswerWriter;
  readonly reader: ActivityAnswerReader;
  readonly reveals: ActivityRevealWriter;
  readonly meetups: ActivityMeetupWriter;
  /** Answers belong to a published door and a member of its calendar. */
  readonly calendars: CalendarWriter;
  readonly doors: DoorWriter;
  readonly members: MemberWriter;
}

/**
 * Behaviour every ActivityAnswerReader, ActivityAnswerWriter, ActivityRevealWriter and
 * ActivityMeetupWriter must have.
 */
export function describeActivityRepositoryContract(
  name: string,
  factory: FixtureFactory<ActivityRepositoryFixture>,
): void {
  describe(`${name} satisfies the activity answer, reveal and meetup ports`, () => {
    const fixture = new FixtureHolder(factory);

    async function world(data: TestData) {
      const calendar = data.calendar();
      await fixture.current.calendars.create(calendar);
      const door = data.door(calendar.id, { activity: data.activity() });
      await fixture.current.doors.create(door);
      const ida = data.member(calendar.id, { name: 'Ida' });
      const ola = data.member(calendar.id, { name: 'Ola' });
      await fixture.current.members.create(ida);
      await fixture.current.members.create(ola);
      return { door, ida, ola };
    }

    it('lists a door’s answers oldest first, with every field', async () => {
      const data = new TestData();
      const { door, ida, ola } = await world(data);
      const later = data.answer(door.id, ida.id, {
        choice: '🔥',
        text: 'Linje 1\nLinje 2',
        mediaUrl: '/media/a.jpg',
        createdAt: hoursAfter(T0, 1),
        updatedAt: hoursAfter(T0, 1),
      });
      const first = data.answer(door.id, ola.id, { choice: '🧊' });
      await fixture.current.writer.upsert(later);
      await fixture.current.writer.upsert(first);
      const other = await world(data);
      await fixture.current.writer.upsert(data.answer(other.door.id, other.ida.id));

      await expect(fixture.current.reader.listByDoor(door.id)).resolves.toEqual([first, later]);
      await expect(fixture.current.reader.listByDoor(data.doorId())).resolves.toEqual([]);
    });

    it('replaces a member’s answer, keeping its id and when it was first given', async () => {
      const data = new TestData();
      const { door, ida } = await world(data);
      const first = data.answer(door.id, ida.id, { choice: '🔥' });
      await fixture.current.writer.upsert(first);

      await fixture.current.writer.upsert({
        ...first,
        id: data.activityAnswerId(),
        choice: '🧊',
        createdAt: hoursAfter(T0, 2),
        updatedAt: hoursAfter(T0, 2),
      });

      await expect(fixture.current.reader.listByDoor(door.id)).resolves.toEqual([
        { ...first, choice: '🧊', updatedAt: hoursAfter(T0, 2) },
      ]);
    });

    it('marks a door’s reveal once', async () => {
      const data = new TestData();
      const { door } = await world(data);

      await fixture.current.reveals.create(door.id);

      await expect(fixture.current.reveals.create(door.id)).rejects.toBeInstanceOf(ConflictError);
    });

    it('marks a door’s meetup once, apart from its reveal', async () => {
      const data = new TestData();
      const { door } = await world(data);
      await fixture.current.reveals.create(door.id);

      await fixture.current.meetups.create(door.id);

      await expect(fixture.current.meetups.create(door.id)).rejects.toBeInstanceOf(ConflictError);
    });
  });
}
