import { CommentTextSchema, NotFoundError, WatchOnlyError } from '@b-calendar/contracts';
import type {
  Clock,
  DoorComment,
  DoorCommentReader,
  DoorCommentWriter,
  EditDoorComment,
  InputValidator,
  OpenedDoorLocator,
  OwnDoorCommentInput,
} from '@b-calendar/contracts';

export class EditDoorCommentUseCase implements EditDoorComment {
  public constructor(
    private readonly doors: OpenedDoorLocator,
    private readonly reader: DoorCommentReader,
    private readonly writer: DoorCommentWriter,
    private readonly clock: Clock,
    private readonly validator: InputValidator,
  ) {}

  public async execute(
    input: OwnDoorCommentInput & { readonly text: string },
  ): Promise<DoorComment> {
    const text = this.validator.validate(CommentTextSchema, input.text);
    const { viewer, door } = await this.doors.locate(input);
    if (viewer.kind !== 'member') {
      throw new WatchOnlyError();
    }
    const comment = (await this.reader.listByDoor(door.id)).find(
      (candidate) => candidate.id === input.commentId && candidate.memberId === viewer.member.id,
    );
    if (comment === undefined) {
      throw new NotFoundError('DoorComment', input.commentId);
    }
    const edited = { ...comment, text, editedAt: this.clock.now() };
    await this.writer.save(edited);
    return edited;
  }
}
