import { CommentBodySchema, WatchOnlyError } from '@b-calendar/contracts';
import type {
  AddDoorComment,
  AddDoorCommentInput,
  Clock,
  CommentNotifier,
  DoorComment,
  DoorCommentWriter,
  IdGenerator,
  InputValidator,
  OpenedDoorLocator,
} from '@b-calendar/contracts';

export class AddDoorCommentUseCase implements AddDoorComment {
  public constructor(
    private readonly doors: OpenedDoorLocator,
    private readonly comments: DoorCommentWriter,
    private readonly notifier: CommentNotifier,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly validator: InputValidator,
  ) {}

  public async execute(input: AddDoorCommentInput): Promise<DoorComment> {
    const { text, gifUrl } = this.validator.validate(CommentBodySchema, {
      text: input.text,
      gifUrl: input.gifUrl ?? null,
    });
    const { viewer, door } = await this.doors.locate(input);
    if (viewer.kind !== 'member') {
      throw new WatchOnlyError();
    }
    const comment: DoorComment = {
      id: this.ids.commentId(),
      doorId: door.id,
      author: viewer.member.name,
      role: 'member',
      memberId: viewer.member.id,
      text,
      gifUrl,
      createdAt: this.clock.now(),
      editedAt: null,
    };
    await this.comments.create(comment);
    // The door has opened (the locator saw to that), so telling the others gives nothing away.
    await this.notifier.notify(viewer.calendar, door, comment, input.endpoint ?? null);
    return comment;
  }
}
