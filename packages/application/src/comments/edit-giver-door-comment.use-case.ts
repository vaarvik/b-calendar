import { CommentTextSchema, NotFoundError } from '@b-calendar/contracts';
import type {
  Clock,
  CommentId,
  DoorComment,
  DoorCommentReader,
  DoorCommentWriter,
  EditGiverDoorComment,
  InputValidator,
} from '@b-calendar/contracts';

export class EditGiverDoorCommentUseCase implements EditGiverDoorComment {
  public constructor(
    private readonly reader: DoorCommentReader,
    private readonly writer: DoorCommentWriter,
    private readonly clock: Clock,
    private readonly validator: InputValidator,
  ) {}

  public async execute(input: {
    readonly commentId: CommentId;
    readonly text: string;
  }): Promise<DoorComment> {
    const text = this.validator.validate(CommentTextSchema, input.text);
    const comment = await this.reader.getById(input.commentId);
    if (comment.role !== 'giver') {
      throw new NotFoundError('DoorComment', input.commentId);
    }
    const edited = { ...comment, text, editedAt: this.clock.now() };
    await this.writer.save(edited);
    return edited;
  }
}
