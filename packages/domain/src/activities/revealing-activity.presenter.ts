import type {
  ActivityAnswer,
  DoorId,
  TelephoneChainDoors,
  TelephoneResolver,
  TelephoneView,
  ActivityPresenter,
  ActivityResults,
  ActivityScorer,
  ActivityView,
  ActivityViewer,
  Door,
  DoorActivitySettings,
  Member,
  MemberId,
  PairMatcher,
  PairMessage,
} from '@b-calendar/contracts';

type ActivityDoor = Door & { readonly activity: DoorActivitySettings };

/**
 * Until the reveal a member sees their own answer and how many have answered, nothing of the
 * others'; a pair door's receiver sees what was written to them right away (from "someone" while
 * it is anonymous). From the reveal everyone sees the results. The giver sees them all along.
 */
export class RevealingActivityPresenter implements ActivityPresenter {
  public constructor(
    private readonly matcher: PairMatcher,
    private readonly scorer: ActivityScorer,
    private readonly telephones: TelephoneResolver,
  ) {}

  public present(
    door: ActivityDoor,
    viewer: ActivityViewer,
    members: readonly Member[],
    answers: readonly ActivityAnswer[],
    now: Date,
    chain: TelephoneChainDoors | null = null,
    meetupAt: Date | null = null,
  ): ActivityView {
    const { activity, revealAfterMinutes } = door.activity;
    const revealAt = new Date(door.opensAt.getTime() + revealAfterMinutes * 60_000);
    const revealed = now.getTime() >= revealAt.getTime();
    const names = new Map(members.map((member) => [member.id as string, member.name]));
    const known = answers.filter((answer) => names.has(answer.memberId));
    // A telephone's ring is drawn from its chain's first door, the same on every step.
    const ringDoor = activity.kind === 'telephone' ? chain?.doors[0]?.id : door.id;
    const pairs: ReadonlyMap<MemberId, MemberId> =
      (activity.kind === 'pair' || activity.kind === 'telephone') && ringDoor !== undefined
        ? this.matcher.match(ringDoor, members)
        : new Map();
    // A friend who made a quiz or a guess knows the answer: they watch the others try.
    const knowsAnswer =
      activity.kind === 'guess' || (activity.kind === 'choice' && activity.scoring === 'correct');
    const role = (member: Member): 'answer' | 'guess' | 'all' | null => {
      if (knowsAnswer && door.maker === member.id) {
        return null;
      }
      if (activity.kind === 'pair' || activity.kind === 'telephone') {
        return pairs.has(member.id) ? 'all' : null;
      }
      if (activity.kind !== 'choice' || activity.answerGroup === null) {
        return 'all';
      }
      if (this.same(member.group, activity.answerGroup)) {
        return 'answer';
      }
      return activity.guessGroup === null || this.same(member.group, activity.guessGroup)
        ? 'guess'
        : null;
    };
    const eligible = members.filter((member) => role(member) !== null);
    const eligibleIds = new Set<string>(eligible.map((member) => member.id));
    const me =
      viewer.kind === 'member'
        ? members.find((member) => member.id === viewer.memberId)
        : undefined;
    const myRole = me === undefined ? null : role(me);
    const mine = me === undefined ? undefined : known.find((answer) => answer.memberId === me.id);
    const message = (answer: ActivityAnswer, open: boolean): PairMessage => ({
      from:
        open || activity.kind !== 'pair' || !activity.anonymous
          ? this.name(names, answer.memberId)
          : null,
      to: this.name(names, pairs.get(answer.memberId)),
      text: answer.text,
      mediaUrl: answer.mediaUrl,
    });
    return {
      kind: activity.kind,
      prompt: activity.prompt,
      opensAt: door.opensAt,
      revealAt,
      image: door.activity.image,
      sound: door.activity.sound,
      meetup:
        activity.kind !== 'choice' || activity.meetup === null
          ? null
          : {
              ...activity.meetup,
              at: revealed || viewer.kind === 'giver' ? meetupAt : null,
            },
      revealed,
      // A photo that comes late is still welcome, marked late; one already in stays as it is.
      canAnswer:
        myRole !== null && (!revealed || (activity.kind === 'photo' && mine === undefined)),
      role: myRole === 'answer' || myRole === 'guess' ? myRole : null,
      answerGroup: activity.kind === 'choice' ? activity.answerGroup : null,
      options:
        activity.kind !== 'choice'
          ? []
          : activity.optionsFromMembers
            ? members.map((member) => member.name)
            : activity.options,
      mine:
        mine === undefined
          ? null
          : { choice: mine.choice, text: mine.text, mediaUrl: mine.mediaUrl },
      answered: known.filter((answer) => eligibleIds.has(answer.memberId)).length,
      expected: eligible.length,
      pairedWith:
        activity.kind !== 'pair' || me === undefined || !pairs.has(me.id)
          ? null
          : this.name(names, pairs.get(me.id)),
      received:
        activity.kind !== 'pair' || me === undefined
          ? []
          : known
              .filter((answer) => pairs.get(answer.memberId) === me.id)
              .map((answer) => message(answer, revealed)),
      telephone:
        activity.kind !== 'telephone' || chain === null
          ? null
          : this.telephone(door.id, chain, members, me?.id ?? null, revealed, viewer),
      results:
        activity.kind !== 'telephone' && (revealed || viewer.kind === 'giver')
          ? this.results(door.activity, door.opensAt, members, known, names, (answer) =>
              message(answer, true),
            )
          : null,
    };
  }

  private results(
    settings: DoorActivitySettings,
    opensAt: Date,
    members: readonly Member[],
    answers: readonly ActivityAnswer[],
    names: ReadonlyMap<string, string>,
    message: (answer: ActivityAnswer) => PairMessage,
  ): ActivityResults {
    const { activity } = settings;
    const score = this.scorer.score(settings, members, answers);
    const options =
      activity.kind !== 'choice'
        ? []
        : activity.optionsFromMembers
          ? members.map((member) => member.name)
          : activity.options;
    return {
      correct: score.correct,
      tally: options.map((option) => {
        const picked = answers.filter((answer) => this.same(answer.choice, option));
        return {
          option,
          count: picked.length,
          names: picked.map((answer) => this.name(names, answer.memberId)),
        };
      }),
      answers:
        activity.kind === 'pair'
          ? []
          : answers.map((answer) => ({
              id: answer.id,
              name: this.name(names, answer.memberId),
              choice: answer.choice,
              text: answer.text,
              mediaUrl: answer.mediaUrl,
              right: score.right.get(answer.memberId) ?? null,
              late:
                activity.kind === 'photo' &&
                answer.createdAt.getTime() > opensAt.getTime() + activity.onTimeMinutes * 60_000,
            })),
      pairs: activity.kind === 'pair' && activity.public ? answers.map(message) : [],
      loneWolves: score.loneWolves.map((memberId) => this.name(names, memberId)),
      points: answers
        .filter((answer) => score.right.get(answer.memberId) === true)
        .map((answer) => ({ name: this.name(names, answer.memberId), points: 1 })),
    };
  }

  /** The chains only show on the last door, once revealed; the giver sees them all along. */
  private telephone(
    current: DoorId,
    chain: TelephoneChainDoors,
    members: readonly Member[],
    memberId: MemberId | null,
    revealed: boolean,
    viewer: ActivityViewer,
  ): TelephoneView {
    const view = this.telephones.resolve(current, chain, members, memberId);
    return {
      ...view,
      chains: viewer.kind === 'giver' || (view.final && revealed) ? view.chains : null,
    };
  }

  private name(names: ReadonlyMap<string, string>, memberId: MemberId | undefined): string {
    return names.get(memberId ?? '') ?? '';
  }

  private same(a: string | null, b: string): boolean {
    return a !== null && a.trim().toLowerCase() === b.trim().toLowerCase();
  }
}
