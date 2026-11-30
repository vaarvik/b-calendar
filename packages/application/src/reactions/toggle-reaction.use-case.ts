import {
  ActivityClosedError,
  ConflictError,
  NotFoundError,
  ReactionEmojiSchema,
  WatchOnlyError,
} from '@b-calendar/contracts';
import type {
  ActivityAnswerReader,
  Clock,
  DoorCommentReader,
  DoorReactions,
  IdGenerator,
  InputValidator,
  MemberNotifier,
  MemberReader,
  OpenedDoorLocator,
  PushMessageFactory,
  ReactionReader,
  ReactionSummarizer,
  ReactionWriter,
  ToggleReaction,
  ToggleReactionInput,
} from '@b-calendar/contracts';

export class ToggleReactionUseCase implements ToggleReaction {
  public constructor(
    private readonly doors: OpenedDoorLocator,
    private readonly reactionReader: ReactionReader,
    private readonly reactionWriter: ReactionWriter,
    private readonly members: MemberReader,
    private readonly comments: DoorCommentReader,
    private readonly answers: ActivityAnswerReader,
    private readonly summarizer: ReactionSummarizer,
    private readonly notifier: MemberNotifier,
    private readonly messages: PushMessageFactory,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly validator: InputValidator,
  ) {}

  public async execute(input: ToggleReactionInput): Promise<DoorReactions> {
    const { viewer, door } = await this.doors.locate(input);
    if (viewer.kind !== 'member') {
      throw new WatchOnlyError();
    }
    const emoji = this.validator.validate(ReactionEmojiSchema, input.emoji);
    const now = this.clock.now();
    const [comments, answers] = await Promise.all([
      this.comments.listByDoor(door.id),
      this.answers.listByDoor(door.id),
    ]);
    if (input.commentId !== null && !comments.some((comment) => comment.id === input.commentId)) {
      throw new NotFoundError('DoorComment', input.commentId);
    }
    const answer = answers.find((candidate) => candidate.id === input.answerId);
    if (input.answerId !== null) {
      if (answer === undefined) {
        throw new NotFoundError('ActivityAnswer', input.answerId);
      }
      // Photos are reacted to once they are out, never before.
      const revealAt = door.opensAt.getTime() + (door.activity?.revealAfterMinutes ?? 0) * 60_000;
      if (now.getTime() < revealAt) {
        throw new ActivityClosedError('The photos are not out yet.');
      }
    }
    const memberId = viewer.member.id;
    const had = (await this.reactionReader.listByDoor(door.id)).find(
      (reaction) =>
        reaction.commentId === input.commentId &&
        reaction.answerId === input.answerId &&
        reaction.memberId === memberId &&
        reaction.emoji === emoji,
    );
    if (had === undefined) {
      try {
        await this.reactionWriter.create({
          id: this.ids.reactionId(),
          calendarId: door.calendarId,
          doorId: door.id,
          commentId: input.commentId,
          answerId: input.answerId,
          memberId,
          emoji,
          createdAt: now,
        });
        // Tell whoever wrote the comment or took the photo, unless they reacted to their own.
        const writer =
          answer?.memberId ?? comments.find((comment) => comment.id === input.commentId)?.memberId;
        if (writer !== undefined && writer !== null && writer !== memberId) {
          const name = viewer.member.name;
          await this.notifier.notify(
            viewer.calendar,
            writer,
            answer === undefined
              ? this.messages.reactionToComment(viewer.calendar, door, name, emoji)
              : this.messages.reactionToPhoto(viewer.calendar, door, name, emoji),
          );
        }
      } catch (error) {
        // A double tap that raced itself: the reaction is there, as wanted.
        if (!(error instanceof ConflictError)) {
          throw error;
        }
      }
    } else {
      await this.reactionWriter.remove(had.id).catch((error: unknown) => {
        if (!(error instanceof NotFoundError)) {
          throw error;
        }
      });
    }
    const [reactions, members] = await Promise.all([
      this.reactionReader.listByDoor(door.id),
      this.members.listByCalendar(door.calendarId),
    ]);
    return this.summarizer.summarize(
      reactions,
      { kind: 'member', memberId },
      members,
      comments,
      answers,
    );
  }
}
