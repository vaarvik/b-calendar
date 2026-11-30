import { ConflictError } from '@b-calendar/contracts';
import type { DoorId, MakerReminderWriter } from '@b-calendar/contracts';

/** The doors whose maker was reminded, in a set. */
export class InMemoryMakerReminderRepository implements MakerReminderWriter {
  private readonly doors = new Set<DoorId>();

  public create(doorId: DoorId): Promise<void> {
    if (this.doors.has(doorId)) {
      return Promise.reject(new ConflictError(`The maker of ${doorId} was reminded.`));
    }
    this.doors.add(doorId);
    return Promise.resolve();
  }
}
