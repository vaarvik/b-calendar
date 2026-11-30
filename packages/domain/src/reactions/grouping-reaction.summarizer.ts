import { REACTION_EMOJIS } from '@b-calendar/contracts';
import type {
  ActivityAnswer,
  DoorComment,
  DoorReactions,
  Member,
  Reaction,
  ReactionSummarizer,
  ReactionSummary,
  ReactionViewer,
} from '@b-calendar/contracts';

/** A reaction with the name of whoever left it; null for the giver. */
type Named = Reaction & { readonly name: string | null };

/** Groups a door's reactions by what they are on, then by emoji. */
export class GroupingReactionSummarizer implements ReactionSummarizer {
  public summarize(
    reactions: readonly Reaction[],
    viewer: ReactionViewer,
    members: readonly Member[],
    comments: readonly DoorComment[],
    answers: readonly ActivityAnswer[],
  ): DoorReactions {
    const names = new Map(members.map((member) => [member.id as string, member.name]));
    const commentIds = new Set<string>(comments.map((comment) => comment.id));
    const answerIds = new Set<string>(answers.map((answer) => answer.id));
    const kept = reactions.flatMap((reaction): Named[] => {
      if (reaction.commentId !== null && !commentIds.has(reaction.commentId)) {
        return [];
      }
      if (reaction.answerId !== null && !answerIds.has(reaction.answerId)) {
        return [];
      }
      if (reaction.memberId === null) {
        return [{ ...reaction, name: null }];
      }
      const name = names.get(reaction.memberId);
      return name === undefined ? [] : [{ ...reaction, name }];
    });
    const byComment = new Map<string, Named[]>();
    const byAnswer = new Map<string, Named[]>();
    for (const reaction of kept) {
      if (reaction.commentId !== null) {
        byComment.set(reaction.commentId, [...(byComment.get(reaction.commentId) ?? []), reaction]);
      }
      if (reaction.answerId !== null) {
        byAnswer.set(reaction.answerId, [...(byAnswer.get(reaction.answerId) ?? []), reaction]);
      }
    }
    return {
      door: this.summaries(
        kept.filter((reaction) => reaction.commentId === null && reaction.answerId === null),
        viewer,
      ),
      comments: Object.fromEntries(
        [...byComment].map(([commentId, onIt]) => [commentId, this.summaries(onIt, viewer)]),
      ),
      answers: Object.fromEntries(
        [...byAnswer].map(([answerId, onIt]) => [answerId, this.summaries(onIt, viewer)]),
      ),
    };
  }

  private summaries(reactions: readonly Named[], viewer: ReactionViewer): ReactionSummary[] {
    return REACTION_EMOJIS.flatMap((emoji) => {
      const these = reactions.filter((reaction) => reaction.emoji === emoji);
      if (these.length === 0) {
        return [];
      }
      return [
        {
          emoji,
          count: these.length,
          names: these.flatMap((reaction) => (reaction.name === null ? [] : [reaction.name])),
          giver: these.some((reaction) => reaction.memberId === null),
          mine: these.some((reaction) => this.isViewers(reaction, viewer)),
        },
      ];
    });
  }

  private isViewers(reaction: Reaction, viewer: ReactionViewer): boolean {
    switch (viewer.kind) {
      case 'member':
        return reaction.memberId === viewer.memberId;
      case 'giver':
        return reaction.memberId === null;
      case 'follower':
        return false;
    }
  }
}
