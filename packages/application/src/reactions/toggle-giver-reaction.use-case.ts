import {
  ConflictError,
  DoorLockedError,
  NotFoundError,
  ReactionEmojiSchema,
} from '@b-calendar/contracts';
import type {
  CalendarReader,
  Clock,
  DoorCommentReader,
  DoorReactions,
  DoorReader,
  IdGenerator,
  InputValidator,
  MemberNotifier,
  MemberReader,
  ReactionReader,
  PushMessageFactory,
  ReactionSummarizer,
  ReactionWriter,
  ToggleGiverReaction,
  ToggleGiverReactionInput,
} from '@b-calendar/contracts';

export class ToggleGiverReactionUseCase implements ToggleGiverReaction {
  public constructor(
    private readonly calendars: CalendarReader,
    private readonly doors: DoorReader,
    private readonly reactionReader: ReactionReader,
    private readonly reactionWriter: ReactionWriter,
    private readonly members: MemberReader,
    private readonly comments: DoorCommentReader,
    private readonly summarizer: ReactionSummarizer,
    private readonly notifier: MemberNotifier,
    private readonly messages: PushMessageFactory,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly validator: InputValidator,
  ) {}

  public async execute(input: ToggleGiverReactionInput): Promise<DoorReactions> {
    const emoji = this.validator.validate(ReactionEmojiSchema, input.emoji);
    const door = await this.doors.getById(input.doorId);
    const now = this.clock.now();
    // Reactions on a door that has not opened would give it away in the evening note.
    if (door.opensAt.getTime() > now.getTime()) {
      throw new DoorLockedError(door.number, door.opensAt);
    }
    const comments = await this.comments.listByDoor(door.id);
    if (input.commentId !== null && !comments.some((comment) => comment.id === input.commentId)) {
      throw new NotFoundError('DoorComment', input.commentId);
    }
    const had = (await this.reactionReader.listByDoor(door.id)).find(
      (reaction) =>
        reaction.commentId === input.commentId &&
        reaction.memberId === null &&
        reaction.emoji === emoji,
    );
    if (had === undefined) {
      try {
        await this.reactionWriter.create({
          id: this.ids.reactionId(),
          calendarId: door.calendarId,
          doorId: door.id,
          commentId: input.commentId,
          memberId: null,
          emoji,
          createdAt: now,
        });
        const writer = comments.find((comment) => comment.id === input.commentId)?.memberId;
        if (writer !== undefined && writer !== null) {
          const calendar = await this.calendars.getById(door.calendarId);
          await this.notifier.notify(
            calendar,
            writer,
            this.messages.reactionToComment(calendar, door, null, emoji),
          );
        }
      } catch (error) {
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
    return this.summarizer.summarize(reactions, { kind: 'giver' }, members, comments);
  }
}
