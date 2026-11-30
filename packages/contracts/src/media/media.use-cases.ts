import type { CalendarAccess } from '../calendars/calendars.model.js';
import type { AccountId } from '../shared/shared.model.js';
import type { MediaKind } from './media.model.js';

export interface UploadMediaInput {
  readonly owner: AccountId;
  readonly contentType: string;
  /** The file as it arrives. */
  readonly chunks: AsyncIterable<Uint8Array>;
}

export interface UploadMediaOutput {
  /** `/media/<file>`, for a door's `imageUrl`, `audioUrl` or `videoUrl`. */
  readonly url: string;
  readonly kind: MediaKind;
}

/** An owner uploads a photo, a song or a video for a door. */
export interface UploadMedia {
  /**
   * @throws ValidationError when the type is not supported, or the file is empty or bigger than
   * its kind allows (`MAX_MEDIA_BYTES`); nothing is kept then.
   * @throws LimitExceededError when the owner's uploads would pass their limit; nothing is kept.
   */
  execute(input: UploadMediaInput): Promise<UploadMediaOutput>;
}

export interface UploadMemberPhotoInput extends CalendarAccess {
  readonly contentType: string;
  readonly chunks: AsyncIterable<Uint8Array>;
}

/**
 * A member uploads a photo for a door's activity (a photo door, a pair message). It counts
 * against the calendar owner's uploads.
 */
export interface UploadMemberPhoto {
  /**
   * @throws UnauthenticatedError when the slug or the key is wrong.
   * @throws WatchOnlyError on the follower link.
   * @throws ValidationError when it is not a photo, empty or too big, or the calendar has no owner.
   * @throws LimitExceededError when the owner's uploads would pass their limit.
   */
  execute(input: UploadMemberPhotoInput): Promise<UploadMediaOutput>;
}
