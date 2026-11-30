import type {
  ActivityAnswerReader,
  CalendarId,
  Clock,
  DoorCommentReader,
  DoorReader,
  MemberReader,
  ReactionReader,
  Scoreboard,
  ScoreboardRanker,
  ViewGiverScoreboard,
} from '@b-calendar/contracts';

export class ViewGiverScoreboardUseCase implements ViewGiverScoreboard {
  public constructor(
    private readonly doors: DoorReader,
    private readonly members: MemberReader,
    private readonly answers: ActivityAnswerReader,
    private readonly comments: DoorCommentReader,
    private readonly reactions: ReactionReader,
    private readonly ranker: ScoreboardRanker,
    private readonly clock: Clock,
  ) {}

  public async execute(input: { readonly calendarId: CalendarId }): Promise<Scoreboard> {
    const doors = await this.doors.listByCalendar(input.calendarId);
    const [members, answers, comments, reactions] = await Promise.all([
      this.members.listByCalendar(input.calendarId),
      Promise.all(
        doors.map(async (door) => [door.id, await this.answers.listByDoor(door.id)] as const),
      ),
      Promise.all(
        doors.map(async (door) => [door.id, await this.comments.listByDoor(door.id)] as const),
      ),
      Promise.all(
        doors.map(async (door) => [door.id, await this.reactions.listByDoor(door.id)] as const),
      ),
    ]);
    return this.ranker.rank({
      doors,
      members,
      answers: new Map(answers),
      comments: new Map(comments),
      reactions: new Map(reactions),
      now: this.clock.now(),
    });
  }
}
