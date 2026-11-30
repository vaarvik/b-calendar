import type {
  ActivityAnswerReader,
  DoorCommentReader,
  DoorReactions,
  DoorReactionsInput,
  ListDoorReactions,
  MemberReader,
  OpenedDoorLocator,
  ReactionReader,
  ReactionSummarizer,
} from '@b-calendar/contracts';

export class ListDoorReactionsUseCase implements ListDoorReactions {
  public constructor(
    private readonly doors: OpenedDoorLocator,
    private readonly reactions: ReactionReader,
    private readonly members: MemberReader,
    private readonly comments: DoorCommentReader,
    private readonly answers: ActivityAnswerReader,
    private readonly summarizer: ReactionSummarizer,
  ) {}

  public async execute(input: DoorReactionsInput): Promise<DoorReactions> {
    const { viewer, door } = await this.doors.locate(input);
    const [reactions, members, comments, answers] = await Promise.all([
      this.reactions.listByDoor(door.id),
      this.members.listByCalendar(door.calendarId),
      this.comments.listByDoor(door.id),
      this.answers.listByDoor(door.id),
    ]);
    return this.summarizer.summarize(
      reactions,
      viewer.kind === 'member'
        ? { kind: 'member', memberId: viewer.member.id }
        : { kind: 'follower' },
      members,
      comments,
      answers,
    );
  }
}
