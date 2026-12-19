import type {
  Door,
  DoorLinkClassifier,
  OpenDoorContent,
  RecipientDoor,
  RecipientDoorPresenter,
} from '@b-calendar/contracts';

/**
 * Locked until `opensAt`, ready after it, opened for good once this viewer has looked. A hidden door is
 * left out entirely until it opens.
 */
export class OpensAtRecipientDoorPresenter implements RecipientDoorPresenter {
  public constructor(private readonly links: DoorLinkClassifier) {}

  public present(door: Door, now: Date, openedAt: Date | null): RecipientDoor | null {
    const { number, opensAt, featured } = door;
    if (opensAt.getTime() > now.getTime()) {
      return door.hidden ? null : { state: 'locked', number, opensAt, featured };
    }
    if (openedAt === null) {
      return { state: 'ready', number, opensAt, featured };
    }
    return { state: 'opened', number, opensAt, featured, content: this.content(door) };
  }

  public content(door: Pick<Door, 'content' | 'activity'>): OpenDoorContent {
    const { linkUrl, ...rest } = door.content;
    return {
      ...rest,
      link: linkUrl === null ? null : this.links.classify(linkUrl),
      activity: door.activity?.activity.kind ?? null,
      maker: null,
      giverPost: null,
    };
  }
}
