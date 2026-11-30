import { NotFoundError, WatchOnlyError } from '@b-calendar/contracts';
import type {
  DoorCommentReader,
  DoorCommentWriter,
  OpenedDoorLocator,
  OwnDoorCommentInput,
  RemoveOwnDoorComment,
} from '@b-calendar/contracts';

export class RemoveOwnDoorCommentUseCase implements RemoveOwnDoorComment {
  public constructor(
    private readonly doors: OpenedDoorLocator,
    private readonly reader: DoorCommentReader,
    private readonly writer: DoorCommentWriter,
  ) {}

  public async execute(input: OwnDoorCommentInput): Promise<void> {
    const { viewer, door } = await this.doors.locate(input);
    if (viewer.kind !== 'member') {
      throw new WatchOnlyError();
    }
    const mine = (await this.reader.listByDoor(door.id)).some(
      (comment) => comment.id === input.commentId && comment.memberId === viewer.member.id,
    );
    if (!mine) {
      throw new NotFoundError('DoorComment', input.commentId);
    }
    await this.writer.remove(input.commentId);
  }
}
