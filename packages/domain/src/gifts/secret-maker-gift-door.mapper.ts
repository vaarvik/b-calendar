import type { Door, DoorGift, GiftDoorMapper, GiverPost, Member } from '@b-calendar/contracts';

/**
 * A friend's gift becomes the door's content: their title, words and photo, with nothing of the
 * placeholder the giver left (confetti aside), and who made it.
 */
export class SecretMakerGiftDoorMapper implements GiftDoorMapper {
  public map(
    door: Door,
    gift: DoorGift | undefined,
    members: readonly Member[],
  ): {
    readonly door: Door;
    readonly maker: { readonly name: string | null } | null;
    readonly giverPost: GiverPost | null;
  } {
    // Until the friend has made it, the door is the giver's own post, from nobody else.
    if (door.maker === null || gift === undefined) {
      return { door, maker: null, giverPost: null };
    }
    const makerId = door.maker;
    const name = members.find((member) => member.id === makerId)?.name ?? null;
    return {
      door: {
        ...door,
        content: {
          ...door.content,
          title: gift.content.title,
          message: gift.content.message,
          imageUrl: gift.content.imageUrl,
          secondImageUrl: null,
          videoUrl: null,
          audioUrl: null,
          audioTitle: null,
          linkUrl: null,
          countdown: null,
        },
      },
      maker: { name },
      giverPost: {
        title: door.content.title,
        message: door.content.message,
        imageUrl: door.content.imageUrl,
      },
    };
  }
}
