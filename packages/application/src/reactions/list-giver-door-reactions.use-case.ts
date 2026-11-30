import type {
  ActivityAnswerReader,
  DoorCommentReader,
  DoorId,
  DoorReactions,
  DoorReader,
  ListGiverDoorReactions,
  MemberReader,
  ReactionReader,
  ReactionSummarizer,
} from '@b-calendar/contracts';

export class ListGiverDoorReactionsUseCase implements ListGiverDoorReactions {
  public constructor(
    private readonly doors: DoorReader,
    private readonly reactions: ReactionReader,
    private readonly members: MemberReader,
    private readonly comments: DoorCommentReader,
    private readonly answers: ActivityAnswerReader,
    private readonly summarizer: ReactionSummarizer,
  ) {}

  public async execute(input: { readonly doorId: DoorId }): Promise<DoorReactions> {
    const door = await this.doors.getById(input.doorId);
    const [reactions, members, comments, answers] = await Promise.all([
      this.reactions.listByDoor(door.id),
      this.members.listByCalendar(door.calendarId),
      this.comments.listByDoor(door.id),
      this.answers.listByDoor(door.id),
    ]);
    return this.summarizer.summarize(reactions, { kind: 'giver' }, members, comments, answers);
  }
}
