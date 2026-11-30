import type { CalendarAccess } from '../calendars/calendars.model.js';
import type { DoorId } from '../shared/shared.model.js';
import type { MadeDoor } from './gifts.model.js';

/** The doors a member makes, with what they wrote so far. */
export interface ListMadeDoors {
  /** @throws UnauthenticatedError when the slug or the key is wrong. */
  execute(input: CalendarAccess): Promise<MadeDoor[]>;
}

export interface WriteDoorGiftInput extends CalendarAccess {
  readonly doorId: DoorId;
  readonly content: unknown;
}

/** A member writes, or rewrites, a door they make, until it opens. */
export interface WriteDoorGift {
  /**
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws NotFoundError when the door is not one this member makes.
   * @throws ActivityClosedError once the door has opened.
   * @throws ValidationError when the content does not fit.
   */
  execute(input: WriteDoorGiftInput): Promise<MadeDoor>;
}

export interface NotifyMakerRemindersOutput {
  readonly sent: number;
}

/**
 * The day before a friend door opens, its maker hears if it is still empty. Run by a scheduler;
 * marked before it is sent, so at most once per door.
 */
export interface NotifyMakerReminders {
  execute(): Promise<NotifyMakerRemindersOutput>;
}
