import type {
  ActivityAnswer,
  ActivityAnswerReader,
  ActivityAnswerWriter,
  DoorId,
} from '@b-calendar/contracts';

/** Answers in a map by door and member. Copies on the way in and out, like a database would. */
export class InMemoryActivityAnswerRepository
  implements ActivityAnswerReader, ActivityAnswerWriter
{
  private readonly rows = new Map<string, ActivityAnswer>();

  public listByDoor(doorId: DoorId): Promise<ActivityAnswer[]> {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((answer) => answer.doorId === doorId)
        .map((answer) => structuredClone(answer))
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    );
  }

  public upsert(answer: ActivityAnswer): Promise<void> {
    const key = `${answer.doorId}/${answer.memberId}`;
    const known = this.rows.get(key);
    this.rows.set(
      key,
      structuredClone(
        known === undefined ? answer : { ...answer, id: known.id, createdAt: known.createdAt },
      ),
    );
    return Promise.resolve();
  }
}
