import { ConflictError } from '@b-calendar/contracts';
import type { ActivityRevealWriter, DoorId } from '@b-calendar/contracts';

/** The doors whose reveal was announced, in a set. */
export class InMemoryActivityRevealRepository implements ActivityRevealWriter {
  private readonly doors = new Set<DoorId>();

  public create(doorId: DoorId): Promise<void> {
    if (this.doors.has(doorId)) {
      return Promise.reject(new ConflictError(`The reveal of ${doorId} was announced.`));
    }
    this.doors.add(doorId);
    return Promise.resolve();
  }
}
