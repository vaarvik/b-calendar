import type { Door, DoorGift, GiftDoorMapper, Member } from '@b-calendar/contracts';

/**
 * A friend's gift becomes the door's content: their title, words and photo, with nothing of the
 * placeholder the giver left (confetti aside), and who made it.
 */
export class SecretMakerGiftDoorMapper implements GiftDoorMapper {
  public map(
    door: Door,
    gift: DoorGift | undefined,
    members: readonly Member[],
  ): { readonly door: Door; readonly maker: { readonly name: string | null } | null } {
    if (door.maker === null) {
      return { door, maker: null };
    }
    const makerId = door.maker;
    const name = members.find((member) => member.id === makerId)?.name ?? null;
    return {
      door:
        gift === undefined
          ? door
          : {
              ...door,
              content: {
                ...door.content,
                title: gift.content.title,
                message: gift.content.message,
                imageUrl: gift.content.imageUrl,
                secondImageUrl: null,
                videoUrl: null,
                audioUrl: null,
                linkUrl: null,
                countdown: null,
              },
            },
      maker: { name },
    };
  }
}
