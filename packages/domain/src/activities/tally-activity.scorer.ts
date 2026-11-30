import type {
  ActivityAnswer,
  ActivityScore,
  ActivityScorer,
  ChoiceActivity,
  DoorActivitySettings,
  Member,
  MemberId,
} from '@b-calendar/contracts';

/** Follow the herd needs this many answers before anyone is alone. */
const HERD = 3;

interface Choice {
  readonly memberId: MemberId;
  readonly choice: string;
}

/**
 * A guess scores when it matches the answer or another accepted spelling, case, accents and
 * punctuation aside. A choice scores when it is the right option, or one of the options most picked (by the answer
 * group in a team vote, where only the guess group scores). Options and groups compare without
 * case.
 */
export class TallyActivityScorer implements ActivityScorer {
  public score(
    settings: DoorActivitySettings,
    members: readonly Member[],
    answers: readonly ActivityAnswer[],
  ): ActivityScore {
    const { activity } = settings;
    const chosen: Choice[] = answers.flatMap((answer) =>
      answer.choice === null ? [] : [{ memberId: answer.memberId, choice: answer.choice }],
    );
    if (activity.kind === 'guess') {
      const accepted = [activity.answer, ...activity.alsoAccepted].map((text) => this.plain(text));
      return {
        correct: [activity.answer],
        right: new Map(
          answers.map((answer) => [
            answer.memberId,
            answer.text !== null && accepted.includes(this.plain(answer.text)),
          ]),
        ),
        loneWolves: [],
      };
    }
    if (activity.kind !== 'choice' || activity.scoring === 'none') {
      return {
        correct: [],
        right: new Map(answers.map((answer) => [answer.memberId, null])),
        loneWolves: [],
      };
    }
    if (activity.scoring === 'correct') {
      const correct = activity.correct;
      return {
        correct: correct === null ? [] : [correct],
        right: new Map(
          chosen.map(({ memberId, choice }) => [
            memberId,
            correct === null ? null : this.same(choice, correct),
          ]),
        ),
        loneWolves: [],
      };
    }
    return this.majority(activity, members, chosen);
  }

  private majority(
    activity: ChoiceActivity,
    members: readonly Member[],
    chosen: readonly Choice[],
  ): ActivityScore {
    const groups = new Map(members.map((member) => [member.id as string, member.group ?? '']));
    const { answerGroup } = activity;
    const team = answerGroup !== null;
    const role = (memberId: MemberId): 'answer' | 'guess' | null => {
      const group = groups.get(memberId) ?? '';
      if (answerGroup === null) {
        return 'guess';
      }
      if (this.same(group, answerGroup)) {
        return 'answer';
      }
      return activity.guessGroup === null || this.same(group, activity.guessGroup) ? 'guess' : null;
    };
    const voters = team ? chosen.filter(({ memberId }) => role(memberId) === 'answer') : chosen;
    const counts = new Map<string, { option: string; count: number }>();
    for (const { choice } of voters) {
      const key = choice.toLowerCase();
      const known = counts.get(key);
      counts.set(key, { option: known?.option ?? choice, count: (known?.count ?? 0) + 1 });
    }
    const top = Math.max(0, ...[...counts.values()].map((entry) => entry.count));
    const majority = [...counts.values()].filter((entry) => entry.count === top);
    const lonely = new Set(
      [...counts].filter(([, entry]) => entry.count === 1).map(([key]) => key),
    );
    return {
      correct: majority.map((entry) => entry.option),
      right: new Map(
        chosen.map(({ memberId, choice }) => [
          memberId,
          role(memberId) === 'guess'
            ? majority.some((entry) => this.same(entry.option, choice))
            : null,
        ]),
      ),
      loneWolves:
        team || voters.length < HERD
          ? []
          : voters
              .filter(({ choice }) => lonely.has(choice.toLowerCase()))
              .map(({ memberId }) => memberId),
    };
  }

  /** Without case, accents, punctuation and extra spaces: "Ålesund!" is "alesund". */
  private plain(text: string): string {
    return text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/\p{P}/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  private same(a: string, b: string): boolean {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }
}
