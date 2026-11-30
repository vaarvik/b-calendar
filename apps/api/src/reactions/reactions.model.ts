import type {
  ListDoorReactions,
  ListGiverDoorReactions,
  ToggleGiverReaction,
  ToggleReaction,
} from '@b-calendar/contracts';

/** Everything about reactions over HTTP. */
export interface ReactionUseCases {
  readonly listDoorReactions: ListDoorReactions;
  readonly toggleReaction: ToggleReaction;
  readonly listGiverDoorReactions: ListGiverDoorReactions;
  readonly toggleGiverReaction: ToggleGiverReaction;
}
