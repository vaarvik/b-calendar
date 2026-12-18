import { GiftActivityDoorReader } from '@b-calendar/application';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import { InMemoryDoorGiftRepository, InMemoryDoorRepository } from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';
import { ManualClock } from '../shared/fakes.js';

async function setup() {
  const data = new TestData();
  const store = new InMemoryDoorRepository();
  const gifts = new InMemoryDoorGiftRepository(store);
  const clock = new ManualClock();
  clock.set(T0);
  const calendar = data.calendar();
  const ida = data.member(calendar.id, { name: 'Ida' });
  const poll = data.activity({ scoring: 'none' });
  const quiz = data.activity({ scoring: 'correct', correct: '🔥' });
  const plain = data.door(calendar.id, { number: 1, opensAt: hoursAfter(T0, -2) });
  const giver = data.door(calendar.id, { number: 2, opensAt: hoursAfter(T0, -2), activity: quiz });
  const made = data.door(calendar.id, { number: 3, opensAt: hoursAfter(T0, -1), maker: ida.id });
  const soon = data.door(calendar.id, { number: 4, opensAt: hoursAfter(T0, 3), maker: ida.id });
  const words = data.door(calendar.id, { number: 5, opensAt: hoursAfter(T0, -1), maker: ida.id });
  const empty = data.door(calendar.id, { number: 6, opensAt: hoursAfter(T0, -1), maker: ida.id });
  for (const door of [plain, giver, made, soon, words, empty]) {
    await store.create(door);
  }
  const gift = (doorId: typeof made.id, activity: typeof poll | null) =>
    gifts.upsert({
      doorId,
      memberId: ida.id,
      content: { title: 'Fra Ida', message: '', imageUrl: null, activity },
      updatedAt: T0,
    });
  await gift(made.id, poll);
  await gift(soon.id, poll);
  await gift(words.id, null);
  return {
    reader: new GiftActivityDoorReader(store, gifts, clock),
    calendar,
    poll,
    quiz,
    plain,
    giver,
    made,
    soon,
  };
}

describe('GiftActivityDoorReader', () => {
  it('gives an opened friend door the challenge its maker set, and nothing before it opens', async () => {
    const { reader, calendar, poll, plain, made, soon } = await setup();

    const doors = await reader.listByCalendar(calendar.id);

    expect(doors.map((door) => door.activity)).toEqual([
      null,
      expect.anything(),
      poll,
      null,
      null,
      null,
    ]);
    await expect(reader.getById(made.id)).resolves.toMatchObject({ activity: poll });
    await expect(reader.getById(soon.id)).resolves.toMatchObject({ activity: null });
    await expect(reader.getById(plain.id)).resolves.toEqual(plain);
  });

  it('lists a friend’s challenge with the giver’s activities, for reveals and meetups', async () => {
    const { reader, giver, made, poll, quiz } = await setup();

    const listed = await reader.listWithActivity();

    expect(listed.map((door) => [door.id, door.activity])).toEqual([
      [giver.id, quiz],
      [made.id, poll],
    ]);
    await expect(reader.listWithMaker()).resolves.toHaveLength(4);
    await expect(reader.listUnnotified(T0)).resolves.toHaveLength(5);
  });

  it('reads a calendar without friend doors as it is', async () => {
    const data = new TestData();
    const store = new InMemoryDoorRepository();
    const clock = new ManualClock();
    const calendar = data.calendar();
    const door = data.door(calendar.id, { number: 1 });
    await store.create(door);
    const reader = new GiftActivityDoorReader(store, new InMemoryDoorGiftRepository(store), clock);

    await expect(reader.listByCalendar(calendar.id)).resolves.toEqual([door]);
  });
});
