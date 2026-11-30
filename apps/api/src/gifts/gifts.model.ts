import type { ListMadeDoors, WriteDoorGift } from '@b-calendar/contracts';

/** Friend doors over HTTP. */
export interface GiftUseCases {
  readonly listMadeDoors: ListMadeDoors;
  readonly writeDoorGift: WriteDoorGift;
}
