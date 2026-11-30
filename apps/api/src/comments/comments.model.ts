import type {
  AddDoorComment,
  AddGiverDoorComment,
  EditDoorComment,
  EditGiverDoorComment,
  ListAdminDoorComments,
  ListDoorComments,
  RemoveDoorComment,
  RemoveOwnDoorComment,
} from '@b-calendar/contracts';

/** Everything about comments over HTTP. */
export interface CommentUseCases {
  readonly addDoorComment: AddDoorComment;
  readonly addGiverDoorComment: AddGiverDoorComment;
  readonly listDoorComments: ListDoorComments;
  readonly listAdminDoorComments: ListAdminDoorComments;
  readonly removeDoorComment: RemoveDoorComment;
  readonly editDoorComment: EditDoorComment;
  readonly removeOwnDoorComment: RemoveOwnDoorComment;
  readonly editGiverDoorComment: EditGiverDoorComment;
}
