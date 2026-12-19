import type {
  GiftContent,
  MadeDoorDto,
  ScoreboardResponseDto,
  Gif,
  ActivityViewDto,
  AnswerActivityRequestDto,
  AddDoorCommentRequestDto,
  CalendarAccess,
  DoorCommentDto,
  DoorReactionsResponseDto,
  ToggleReactionRequestDto,
  OpenDoorResponseDto,
  PushEndpoint,
  RecipientCalendarResponseDto,
} from '@b-calendar/contracts';

/** The recipient's side of the API. */
export interface CalendarClient {
  view(access: CalendarAccess): Promise<RecipientCalendarResponseDto>;
  open(access: CalendarAccess, number: number): Promise<OpenDoorResponseDto>;
  subscribe(access: CalendarAccess, endpoint: PushEndpoint): Promise<void>;
  /** The comments behind an opened door, oldest first. */
  comments(access: CalendarAccess, number: number): Promise<readonly DoorCommentDto[]>;
  comment(
    access: CalendarAccess,
    number: number,
    comment: AddDoorCommentRequestDto,
  ): Promise<DoorCommentDto>;
  /** A member changes their own comment. */
  editComment(
    access: CalendarAccess,
    number: number,
    commentId: string,
    text: string,
  ): Promise<DoorCommentDto>;
  /** A member removes their own comment. */
  removeComment(access: CalendarAccess, number: number, commentId: string): Promise<void>;
  /** The reactions behind an opened door. */
  reactions(access: CalendarAccess, number: number): Promise<DoorReactionsResponseDto>;
  /** A member's emoji on the door or a comment, or taken back; the door's reactions after. */
  react(
    access: CalendarAccess,
    number: number,
    reaction: ToggleReactionRequestDto,
  ): Promise<DoorReactionsResponseDto>;
  /** A member's photo for an activity; its `/media/…` URL. */
  uploadPhoto(access: CalendarAccess, photo: Blob): Promise<string>;
  /** The activity behind an opened door. */
  activity(access: CalendarAccess, number: number): Promise<ActivityViewDto>;
  /** A member's answer to it, or a changed one; the activity as it is after. */
  answer(
    access: CalendarAccess,
    number: number,
    answer: AnswerActivityRequestDto,
  ): Promise<ActivityViewDto>;
  /** The doors this member makes. */
  madeDoors(access: CalendarAccess): Promise<readonly MadeDoorDto[]>;
  /** Writes a door this member makes, until it opens. */
  writeMadeDoor(access: CalendarAccess, doorId: string, content: GiftContent): Promise<MadeDoorDto>;
  /** The calendar's points and most loved. */
  scoreboard(access: CalendarAccess): Promise<ScoreboardResponseDto>;
  /** Whether this server can search GIFs. */
  gifsEnabled(): Promise<boolean>;
  /** GIFs for a member to post; empty words for what is popular. */
  gifs(access: CalendarAccess, query: string): Promise<readonly Gif[]>;
  /** null when the server does not send notifications. */
  vapidPublicKey(): Promise<string | null>;
}

/** Remembers the key of each calendar opened on this device. */
export interface AccessKeyStorage {
  find(slug: string): string | null;
  save(access: CalendarAccess): void;
}

/**
 * Remembers, on this device, the friend doors whose giver's post was seen: those open on the
 * friend's door from then on.
 */
export interface GiverPostStorage {
  listSeen(slug: string): number[];
  saveSeen(slug: string, number: number): void;
}

/** Remembers the name a follower comments with, per calendar, on this device. */
export interface CommenterNameStorage {
  find(slug: string): string | null;
  save(slug: string, name: string): void;
}
