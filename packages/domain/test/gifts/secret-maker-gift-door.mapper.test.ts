import { T0, TestData } from '@b-calendar/contracts/test-kit';
import { SecretMakerGiftDoorMapper } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

describe('SecretMakerGiftDoorMapper', () => {
  const mapper = new SecretMakerGiftDoorMapper();
  const data = new TestData();
  const calendarId = data.calendarId();
  const ida = data.member(calendarId, { name: 'Ida' });
  const door = data.door(calendarId, {
    opensAt: T0,
    maker: ida.id,
    content: data.content({ linkUrl: 'https://x.example', confetti: true }),
  });
  const gift = {
    doorId: door.id,
    memberId: ida.id,
    content: { title: 'Fra meg', message: 'Hei', imageUrl: '/media/a.jpg', activity: null },
    updatedAt: T0,
  };

  it('puts the gift behind the door, keeping only the confetti of the placeholder', () => {
    const { door: shown, maker } = mapper.map(door, gift, [ida]);

    expect(shown.content).toMatchObject({
      title: 'Fra meg',
      message: 'Hei',
      imageUrl: '/media/a.jpg',
      linkUrl: null,
      confetti: true,
    });
    expect(maker).toEqual({ name: 'Ida' });
  });

  it('names the maker right away, and leaves the giver’s doors alone', () => {
    expect(mapper.map(door, undefined, [ida])).toEqual({
      door,
      maker: { name: 'Ida' },
    });
    expect(mapper.map(door, undefined, []).maker).toEqual({ name: null });
    const givers = data.door(calendarId);
    expect(mapper.map(givers, undefined, [ida])).toEqual({ door: givers, maker: null });
  });
});
