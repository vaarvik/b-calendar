import type {
  ScoreboardResponseDto,
  Gif,
  ActivityViewDto,
  AddDoorCommentRequestDto,
  AuthConfigResponseDto,
  MeResponseDto,
  CalendarDetailsResponseDto,
  CalendarDto,
  CalendarSettings,
  CalendarVersionDto,
  DoorCommentDto,
  DoorActivitySettings,
  DoorPreviewDto,
  DoorReactionsResponseDto,
  ToggleReactionRequestDto,
  MemberDto,
  SendTestNotificationResponseDto,
  UploadMediaResponseDto,
} from '@b-calendar/contracts';

/** A door as the admin's form sends it: times as ISO strings. Its number follows from the date. */
export interface DoorDraftDto {
  /** `YYYY-MM-DD` in the calendar's time zone. */
  readonly opensOn: string;
  /** `HH:MM`; null uses the calendar's default time. */
  readonly openTime: string | null;
  readonly featured: boolean;
  /** Not shown to her until it opens. */
  readonly hidden: boolean;
  readonly content: {
    readonly title: string;
    readonly message: string;
    readonly imageUrl: string | null;
    readonly secondImageUrl: string | null;
    readonly videoUrl: string | null;
    readonly audioUrl: string | null;
    readonly audioTitle: string | null;
    readonly linkUrl: string | null;
    readonly countdown: { readonly to: string; readonly label: string } | null;
    readonly confetti: boolean;
  };
  readonly notification: { readonly title: string; readonly body: string };
  readonly activity: DoorActivitySettings | null;
  /** A friend door: the member who fills it in; null for the giver. */
  readonly maker: string | null;
}

/** The owner's side of the API. Every call but the sign-in ones needs a session. */
export interface AdminClient {
  /** How one can sign in here. */
  authConfig(): Promise<AuthConfigResponseDto>;
  /** @returns who is signed in, or null when nobody is. */
  me(): Promise<MeResponseDto | null>;
  /** Where to send the browser to sign in with a provider, landing on `returnTo` after. */
  signInUrl(provider: string, returnTo: string): string;
  logOut(): Promise<void>;
  listCalendars(): Promise<readonly CalendarDto[]>;
  createCalendar(settings: CalendarSettings): Promise<CalendarDto>;
  updateCalendar(calendarId: string, settings: CalendarSettings): Promise<CalendarDto>;
  /** A new key for the follower link; the members' links keep working. */
  rotateFollowerKey(calendarId: string): Promise<CalendarDto>;
  /** A person sharing the calendar, with their own link. */
  addMember(calendarId: string, name: string): Promise<MemberDto>;
  renameMember(memberId: string, name: string): Promise<MemberDto>;
  /** A new key for one member's link; their old link stops working. */
  rotateMemberKey(memberId: string): Promise<MemberDto>;
  removeMember(memberId: string): Promise<void>;
  /** Puts a member in a group for team votes; null or empty takes them out. */
  setMemberGroup(memberId: string, group: string | null): Promise<MemberDto>;
  /** A calendar's points and most loved, counting the doors to come. */
  scoreboard(calendarId: string): Promise<ScoreboardResponseDto>;
  /** GIFs for the giver; empty words for what is popular. */
  gifs(query: string): Promise<readonly Gif[]>;
  /** A published door's activity with every answer. */
  doorActivity(doorId: string): Promise<ActivityViewDto>;
  calendar(calendarId: string): Promise<CalendarDetailsResponseDto>;
  addDoor(calendarId: string, draft: DoorDraftDto): Promise<DoorPreviewDto>;
  editDoor(doorId: string, draft: DoorDraftDto): Promise<DoorPreviewDto>;
  removeDoor(doorId: string): Promise<void>;
  /** A published door's comments, oldest first. */
  doorComments(doorId: string): Promise<readonly DoorCommentDto[]>;
  removeComment(commentId: string): Promise<void>;
  /** Changes one of the giver's own comments. */
  editComment(commentId: string, text: string): Promise<DoorCommentDto>;
  /** The giver's comment behind a published door, also one that has not opened. */
  addComment(doorId: string, comment: AddDoorCommentRequestDto): Promise<DoorCommentDto>;
  /** A published door's reactions, as the giver sees them. */
  doorReactions(doorId: string): Promise<DoorReactionsResponseDto>;
  /** The giver's emoji on an opened door or a comment, or taken back. */
  react(doorId: string, reaction: ToggleReactionRequestDto): Promise<DoorReactionsResponseDto>;
  /** Gives the members the draft as the calendar's next version. */
  publish(calendarId: string): Promise<CalendarVersionDto>;
  sendTestNotification(calendarId: string): Promise<SendTestNotificationResponseDto>;
  /** Uploads a photo, song or video; its type is the blob's type. */
  uploadMedia(file: Blob): Promise<UploadMediaResponseDto>;
}

/** Shrinks phone photos before upload and turns HEIC into JPEG. */
export interface ImageResizer {
  resize(file: Blob, maxSide: number): Promise<Blob>;
}
