import { ConflictError } from '@b-calendar/contracts';
import type { ActivityMeetupWriter, DoorId } from '@b-calendar/contracts';

/** The doors whose meetup push went out, in a set. */
export class InMemoryActivityMeetupRepository implements ActivityMeetupWriter {
  private readonly doors = new Set<DoorId>();

  public create(doorId: DoorId): Promise<void> {
    if (this.doors.has(doorId)) {
      return Promise.reject(new ConflictError(`The meetup of ${doorId} was announced.`));
    }
    this.doors.add(doorId);
    return Promise.resolve();
  }
}
