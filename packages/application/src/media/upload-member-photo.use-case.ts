import { ValidationError, WatchOnlyError } from '@b-calendar/contracts';
import type {
  CalendarAccessAuthenticator,
  UploadMedia,
  UploadMediaOutput,
  UploadMemberPhoto,
  UploadMemberPhotoInput,
} from '@b-calendar/contracts';

export class UploadMemberPhotoUseCase implements UploadMemberPhoto {
  public constructor(
    private readonly access: CalendarAccessAuthenticator,
    private readonly upload: UploadMedia,
  ) {}

  public async execute(input: UploadMemberPhotoInput): Promise<UploadMediaOutput> {
    const viewer = await this.access.authenticate(input);
    if (viewer.kind !== 'member') {
      throw new WatchOnlyError();
    }
    if (!input.contentType.startsWith('image/')) {
      throw new ValidationError('Only photos.', [
        { path: ['contentType'], message: 'Only photos.' },
      ]);
    }
    const owner = viewer.calendar.ownerId;
    if (owner === null) {
      throw new ValidationError('This calendar takes no uploads.');
    }
    return this.upload.execute({ owner, contentType: input.contentType, chunks: input.chunks });
  }
}
