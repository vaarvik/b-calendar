import type { DoorId, Member, MemberId, PairMatcher } from '@b-calendar/contracts';
import { TestData } from '@b-calendar/contracts/test-kit';
import { RingTelephoneResolver } from '@b-calendar/domain';
import { describe, expect, it } from 'vitest';

/** A ring set by hand: each member to the next given, the last to `last`. */
class FixedRing implements PairMatcher {
  public constructor(private readonly last: MemberId) {}
  public match(_doorId: DoorId, members: readonly Member[]): ReadonlyMap<MemberId, MemberId> {
    return new Map(
      members.map((member, index) => [member.id, members[index + 1]?.id ?? this.last]),
    );
  }
}

describe('RingTelephoneResolver', () => {
  const data = new TestData();
  const calendarId = data.calendarId();
  const ida = data.member(calendarId, { name: 'Ida' });
  const ola = data.member(calendarId, { name: 'Ola' });
  const door = (words: string[]) => ({
    ...data.door(calendarId),
    activity: {
      activity: { kind: 'telephone' as const, prompt: 'p', words, previousDoorId: null },
      revealAfterMinutes: 60,
      image: null,
      sound: null,
    },
  });

  it('follows a ring past someone who has left, and finds nothing for a door without answers', () => {
    const resolver = new RingTelephoneResolver(new FixedRing(data.memberId()));
    const first = door(['Sol']);
    const second = door([]);
    const third = door([]);
    const answers = new Map([
      [first.id, [data.answer(first.id, ida.id, { mediaUrl: '/media/i.jpg' })]],
    ]);

    const view = resolver.resolve(
      second.id,
      { doors: [first, second, third], answers },
      [ida, ola],
      ola.id,
    );

    expect(view).toMatchObject({ step: 1, expects: 'text', word: null, final: false });
    expect(view.previous).toEqual({ text: null, mediaUrl: '/media/i.jpg' });
    expect(view.chains?.[1]).toEqual({
      word: 'Sol',
      steps: [
        { name: 'Ola', text: null, mediaUrl: null },
        { name: '', text: null, mediaUrl: null },
        { name: '', text: null, mediaUrl: null },
      ],
    });
  });

  it('copes with a chain without doors, without words, or starting on another kind of door', () => {
    const resolver = new RingTelephoneResolver(new FixedRing(ida.id));
    const poll = {
      ...door([]),
      activity: { ...door([]).activity, activity: data.activity().activity },
    };

    expect(
      resolver.resolve(data.doorId(), { doors: [], answers: new Map() }, [ida], ida.id),
    ).toMatchObject({
      step: 0,
      word: null,
      chains: [],
    });
    expect(
      resolver.resolve(poll.id, { doors: [poll], answers: new Map() }, [ida, ola], null).chains?.[0]
        ?.word,
    ).toBe('');
    const wordless = door([]);
    expect(
      resolver.resolve(wordless.id, { doors: [wordless], answers: new Map() }, [ida, ola], ida.id)
        .word,
    ).toBe('');
  });
});
