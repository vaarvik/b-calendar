import type {
  ActivityAnswerReader,
  CalendarAccess,
  CalendarAccessAuthenticator,
  Clock,
  DoorCommentReader,
  DoorReader,
  MemberReader,
  ReactionReader,
  Scoreboard,
  ScoreboardRanker,
  ViewScoreboard,
} from '@b-calendar/contracts';

export class ViewScoreboardUseCase implements ViewScoreboard {
  public constructor(
    private readonly access: CalendarAccessAuthenticator,
    private readonly doors: DoorReader,
    private readonly members: MemberReader,
    private readonly answers: ActivityAnswerReader,
    private readonly comments: DoorCommentReader,
    private readonly reactions: ReactionReader,
    private readonly ranker: ScoreboardRanker,
    private readonly clock: Clock,
  ) {}

  public async execute(input: CalendarAccess): Promise<Scoreboard> {
    const { calendar } = await this.access.authenticate(input);
    const now = this.clock.now();
    // Only doors that have opened: a secret door does not exist before.
    const doors = (await this.doors.listByCalendar(calendar.id)).filter(
      (door) => door.opensAt.getTime() <= now.getTime(),
    );
    const [members, answers, comments, reactions] = await Promise.all([
      this.members.listByCalendar(calendar.id),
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
      now,
    });
  }
}
