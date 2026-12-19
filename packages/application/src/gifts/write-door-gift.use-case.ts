import { ActivityClosedError, GiftContentSchema, NotFoundError } from '@b-calendar/contracts';
import type {
  CalendarAccessAuthenticator,
  Clock,
  DoorGiftReader,
  DoorGiftWriter,
  DoorReader,
  InputValidator,
  MadeDoor,
  WriteDoorGift,
  WriteDoorGiftInput,
} from '@b-calendar/contracts';

export class WriteDoorGiftUseCase implements WriteDoorGift {
  public constructor(
    private readonly access: CalendarAccessAuthenticator,
    private readonly doors: DoorReader,
    private readonly gifts: DoorGiftWriter,
    private readonly made: DoorGiftReader,
    private readonly clock: Clock,
    private readonly validator: InputValidator,
  ) {}

  public async execute(input: WriteDoorGiftInput): Promise<MadeDoor> {
    const viewer = await this.access.authenticate(input);
    const door = (await this.doors.listByCalendar(viewer.calendar.id)).find(
      (candidate) => candidate.id === input.doorId,
    );
    // Someone else's door, or one on another calendar, does not exist for this link.
    if (door === undefined || viewer.kind !== 'member' || door.maker !== viewer.member.id) {
      throw new NotFoundError('Door', input.doorId);
    }
    const content = this.validator.validate(GiftContentSchema, input.content);
    const now = this.clock.now();
    // Until it opens they can change it; a door that opened empty they can still make, once.
    if (door.opensAt.getTime() <= now.getTime()) {
      const made = await this.made.listByCalendar(viewer.calendar.id);
      if (made.some((gift) => gift.doorId === door.id)) {
        throw new ActivityClosedError('The door has opened; its content stays as it is.');
      }
    }
    await this.gifts.upsert({
      doorId: door.id,
      memberId: viewer.member.id,
      content,
      updatedAt: now,
    });
    return {
      doorId: door.id,
      number: door.number,
      opensAt: door.opensAt,
      opened: door.opensAt.getTime() <= now.getTime(),
      content,
    };
  }
}
