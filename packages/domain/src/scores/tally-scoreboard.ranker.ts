import type {
  ActivityScorer,
  MemberId,
  Scoreboard,
  ScoreboardInput,
  ScoreboardRanker,
  ScoreLine,
} from '@b-calendar/contracts';

/** Adds up the points of every revealed activity, and the reactions each member received. */
export class TallyScoreboardRanker implements ScoreboardRanker {
  public constructor(private readonly scorer: ActivityScorer) {}

  public rank(input: ScoreboardInput): Scoreboard {
    const points = new Map<MemberId, number>();
    const loved = new Map<MemberId, number>();
    const add = (to: Map<MemberId, number>, memberId: MemberId) => {
      to.set(memberId, (to.get(memberId) ?? 0) + 1);
    };
    for (const door of input.doors) {
      const answers = input.answers.get(door.id) ?? [];
      const { activity } = door;
      const revealAt =
        activity === null
          ? Number.POSITIVE_INFINITY
          : door.opensAt.getTime() + activity.revealAfterMinutes * 60_000;
      if (activity !== null && input.now.getTime() >= revealAt) {
        for (const [memberId, right] of this.scorer.score(activity, input.members, answers).right) {
          if (right === true) {
            add(points, memberId);
          }
        }
      }
      const writers = new Map<string, MemberId | null>([
        ...(input.comments.get(door.id) ?? []).map(
          (comment) => [comment.id, comment.memberId] as const,
        ),
        ...answers.map((answer) => [answer.id, answer.memberId] as const),
      ]);
      for (const reaction of input.reactions.get(door.id) ?? []) {
        const writer = writers.get(reaction.commentId ?? reaction.answerId ?? '');
        if (writer != null && writer !== reaction.memberId) {
          add(loved, writer);
        }
      }
    }
    return { points: this.lines(points, input), loved: this.lines(loved, input) };
  }

  private lines(scores: ReadonlyMap<MemberId, number>, input: ScoreboardInput): ScoreLine[] {
    return input.members
      .flatMap((member) => {
        const score = scores.get(member.id) ?? 0;
        return score === 0 ? [] : [{ name: member.name, score }];
      })
      .sort((a, b) => b.score - a.score);
  }
}
