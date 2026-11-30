import type {
  DoorId,
  Member,
  MemberId,
  PairMatcher,
  TelephoneChain,
  TelephoneChainDoors,
  TelephoneResolver,
  TelephoneView,
} from '@b-calendar/contracts';

/**
 * The members stand in one ring, drawn from the chain's first door (the same `PairMatcher` as pair
 * doors). Each starts a chain with a word, handed out in turn; on every next door each member
 * continues the chain of the one before them in the ring, so everyone does one step per door and
 * nobody waits for anyone.
 */
export class RingTelephoneResolver implements TelephoneResolver {
  public constructor(private readonly matcher: PairMatcher) {}

  public resolve(
    current: DoorId,
    chain: TelephoneChainDoors,
    members: readonly Member[],
    viewer: MemberId | null,
  ): TelephoneView {
    const { doors, answers } = chain;
    const step = Math.max(
      0,
      doors.findIndex((door) => door.id === current),
    );
    const root = doors[0];
    const next =
      root === undefined ? new Map<MemberId, MemberId>() : this.matcher.match(root.id, members);
    const previousOf = new Map([...next].map(([from, to]) => [to, from]));
    const activity = root?.activity.activity;
    const words = activity?.kind === 'telephone' ? activity.words : [];
    const wordOf = (memberId: MemberId) => {
      const index = members.findIndex((member) => member.id === memberId);
      // In range: index is a member's, and there are words.
      return words.length === 0 ? '' : String(words[index % words.length]);
    };
    const answerOn = (doorId: DoorId, memberId: MemberId | undefined) =>
      answers.get(doorId)?.find((answer) => answer.memberId === memberId);
    const names = new Map(members.map((member) => [member.id as string, member.name]));
    const inRing = viewer !== null && next.has(viewer);
    const previousDoor = step > 0 ? doors[step - 1] : undefined;
    const previous =
      inRing && previousDoor !== undefined
        ? answerOn(previousDoor.id, previousOf.get(viewer))
        : undefined;
    const chains: TelephoneChain[] = members
      .filter((member) => next.has(member.id))
      .map((starter) => {
        let memberId: MemberId | undefined = starter.id;
        const steps = doors.map((door) => {
          const answer = answerOn(door.id, memberId);
          const name = names.get(memberId ?? '') ?? '';
          memberId = memberId === undefined ? undefined : next.get(memberId);
          return { name, text: answer?.text ?? null, mediaUrl: answer?.mediaUrl ?? null };
        });
        return { word: wordOf(starter.id), steps };
      });
    return {
      step,
      expects: step % 2 === 0 ? 'photo' : 'text',
      word: inRing && step === 0 ? wordOf(viewer) : null,
      previous:
        previous === undefined ? null : { text: previous.text, mediaUrl: previous.mediaUrl },
      final: step === doors.length - 1,
      chains,
    };
  }
}
