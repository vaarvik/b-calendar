import { describe, expect, it } from 'vitest';
import { ConflictError } from '../../src/index.js';
import type {
  CalendarWriter,
  DoorGiftReader,
  DoorGiftWriter,
  DoorWriter,
  MakerReminderWriter,
  MemberWriter,
} from '../../src/index.js';
import { FixtureHolder } from '../fixture.js';
import type { FixtureFactory } from '../fixture.js';
import { T0, TestData, hoursAfter } from '../test-data.js';

export interface DoorGiftRepositoryFixture {
  readonly writer: DoorGiftWriter;
  readonly reader: DoorGiftReader;
  readonly reminders: MakerReminderWriter;
  readonly calendars: CalendarWriter;
  readonly doors: DoorWriter;
  readonly members: MemberWriter;
}

/** Behaviour every DoorGiftReader, DoorGiftWriter and MakerReminderWriter must have. */
export function describeDoorGiftRepositoryContract(
  name: string,
  factory: FixtureFactory<DoorGiftRepositoryFixture>,
): void {
  describe(`${name} satisfies DoorGiftReader, DoorGiftWriter and MakerReminderWriter`, () => {
    const fixture = new FixtureHolder(factory);

    async function world(data: TestData) {
      const calendar = data.calendar();
      await fixture.current.calendars.create(calendar);
      const ida = data.member(calendar.id);
      await fixture.current.members.create(ida);
      const door = data.door(calendar.id, { maker: ida.id });
      await fixture.current.doors.create(door);
      return { calendar, ida, door };
    }

    it('keeps a door’s gift, replaces it, and lists a calendar’s', async () => {
      const data = new TestData();
      const { calendar, ida, door } = await world(data);
      const other = await world(data);
      const gift = {
        doorId: door.id,
        memberId: ida.id,
        content: {
          title: 'Fra meg',
          message: 'Linje 1\nLinje 2',
          imageUrl: '/media/a.jpg',
          activity: null,
        },
        updatedAt: T0,
      };
      await fixture.current.writer.upsert(gift);
      await fixture.current.writer.upsert({
        doorId: other.door.id,
        memberId: other.ida.id,
        content: { title: 'Annet', message: '', imageUrl: null, activity: null },
        updatedAt: T0,
      });
      const changed = {
        ...gift,
        content: {
          ...gift.content,
          title: 'Fra meg 🎁',
          imageUrl: null,
          activity: data.activity({ scoring: 'none' }),
        },
        updatedAt: hoursAfter(T0, 1),
      };

      await fixture.current.writer.upsert(changed);

      await expect(fixture.current.reader.listByCalendar(calendar.id)).resolves.toEqual([changed]);
      await expect(fixture.current.reader.listByCalendar(data.calendarId())).resolves.toEqual([]);
    });

    it('marks a maker’s reminder once', async () => {
      const { door } = await world(new TestData());

      await fixture.current.reminders.create(door.id);

      await expect(fixture.current.reminders.create(door.id)).rejects.toBeInstanceOf(ConflictError);
    });
  });
}
