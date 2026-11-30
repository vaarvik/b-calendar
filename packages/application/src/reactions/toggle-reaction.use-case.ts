import {
  ConflictError,
  NotFoundError,
  ReactionEmojiSchema,
  WatchOnlyError,
} from '@b-calendar/contracts';
import type {
  Clock,
  DoorCommentReader,
  DoorReactions,
  IdGenerator,
  InputValidator,
  MemberReader,
  OpenedDoorLocator,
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
    private readonly summarizer: ReactionSummarizer,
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
    const comments = await this.comments.listByDoor(door.id);
    if (input.commentId !== null && !comments.some((comment) => comment.id === input.commentId)) {
      throw new NotFoundError('DoorComment', input.commentId);
    }
    const memberId = viewer.member.id;
    const had = (await this.reactionReader.listByDoor(door.id)).find(
      (reaction) =>
        reaction.commentId === input.commentId &&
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
          memberId,
          emoji,
          createdAt: this.clock.now(),
        });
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
    return this.summarizer.summarize(reactions, { kind: 'member', memberId }, members, comments);
  }
}
