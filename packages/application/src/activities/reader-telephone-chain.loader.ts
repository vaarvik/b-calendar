import type {
  ActivityAnswer,
  ActivityAnswerReader,
  Door,
  DoorActivitySettings,
  DoorId,
  DoorReader,
  TelephoneChainDoors,
  TelephoneChainLoader,
} from '@b-calendar/contracts';

type ActivityDoor = Door & { readonly activity: DoorActivitySettings };

/**
 * Follows `previousDoorId` back to the chain's first door, and forward through the doors that
 * point at the one before, in the calendar's published doors. A loop ends where it closes.
 */
export class ReaderTelephoneChainLoader implements TelephoneChainLoader {
  public constructor(
    private readonly doors: DoorReader,
    private readonly answers: ActivityAnswerReader,
  ) {}

  public async load(door: ActivityDoor): Promise<TelephoneChainDoors | null> {
    if (door.activity.activity.kind !== 'telephone') {
      return null;
    }
    const telephones = (await this.doors.listByCalendar(door.calendarId)).flatMap(
      (candidate): ActivityDoor[] =>
        candidate.activity?.activity.kind === 'telephone'
          ? [{ ...candidate, activity: candidate.activity }]
          : [],
    );
    const previousOf = (of: ActivityDoor): DoorId | null =>
      of.activity.activity.kind === 'telephone' ? of.activity.activity.previousDoorId : null;
    const seen = new Set<DoorId>([door.id]);
    const before: ActivityDoor[] = [];
    let cursor: ActivityDoor | undefined = door;
    for (;;) {
      const previousId = previousOf(cursor);
      cursor = telephones.find((candidate) => candidate.id === previousId);
      if (cursor === undefined || seen.has(cursor.id)) {
        break;
      }
      seen.add(cursor.id);
      before.unshift(cursor);
    }
    const after: ActivityDoor[] = [];
    let last: ActivityDoor = door;
    for (;;) {
      const following = telephones
        .filter((candidate) => previousOf(candidate) === last.id && !seen.has(candidate.id))
        .sort((a, b) => a.opensAt.getTime() - b.opensAt.getTime())[0];
      if (following === undefined) {
        break;
      }
      seen.add(following.id);
      after.push(following);
      last = following;
    }
    const doors = [...before, door, ...after];
    const answers = new Map<DoorId, readonly ActivityAnswer[]>(
      await Promise.all(
        doors.map(
          async (chainDoor) => [chainDoor.id, await this.answers.listByDoor(chainDoor.id)] as const,
        ),
      ),
    );
    return { doors, answers };
  }
}
