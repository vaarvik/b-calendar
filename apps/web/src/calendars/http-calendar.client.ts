import {
  MadeDoorDtoSchema,
  MadeDoorsResponseDtoSchema,
  ScoreboardResponseDtoSchema,
  GifConfigResponseDtoSchema,
  GifsResponseDtoSchema,
  UploadMediaResponseDtoSchema,
  ActivityViewDtoSchema,
  DoorCommentDtoSchema,
  DoorCommentsResponseDtoSchema,
  DoorReactionsResponseDtoSchema,
  OpenDoorResponseDtoSchema,
  PushConfigResponseDtoSchema,
  RecipientCalendarResponseDtoSchema,
} from '@b-calendar/contracts';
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
import type { JsonHttpClient } from '../shared/shared.ports';
import type { CalendarClient } from './calendars.ports';

export class HttpCalendarClient implements CalendarClient {
  public constructor(private readonly http: JsonHttpClient) {}

  public view(access: CalendarAccess): Promise<RecipientCalendarResponseDto> {
    return this.http.request({
      path: this.base(access),
      headers: this.headers(access),
      schema: RecipientCalendarResponseDtoSchema,
    });
  }

  public open(access: CalendarAccess, number: number): Promise<OpenDoorResponseDto> {
    return this.http.request({
      method: 'POST',
      path: `${this.base(access)}/doors/${String(number)}/open`,
      headers: this.headers(access),
      schema: OpenDoorResponseDtoSchema,
    });
  }

  public subscribe(access: CalendarAccess, endpoint: PushEndpoint): Promise<void> {
    return this.http.request({
      method: 'POST',
      path: `${this.base(access)}/subscriptions`,
      headers: this.headers(access),
      body: endpoint,
    });
  }

  public async comments(
    access: CalendarAccess,
    number: number,
  ): Promise<readonly DoorCommentDto[]> {
    const { comments } = await this.http.request({
      path: `${this.base(access)}/doors/${String(number)}/comments`,
      headers: this.headers(access),
      schema: DoorCommentsResponseDtoSchema,
    });
    return comments;
  }

  public comment(
    access: CalendarAccess,
    number: number,
    comment: AddDoorCommentRequestDto,
  ): Promise<DoorCommentDto> {
    return this.http.request({
      method: 'POST',
      path: `${this.base(access)}/doors/${String(number)}/comments`,
      headers: this.headers(access),
      body: comment,
      schema: DoorCommentDtoSchema,
    });
  }

  public editComment(
    access: CalendarAccess,
    number: number,
    commentId: string,
    text: string,
  ): Promise<DoorCommentDto> {
    return this.http.request({
      method: 'PUT',
      path: `${this.base(access)}/doors/${String(number)}/comments/${commentId}`,
      headers: this.headers(access),
      body: { text },
      schema: DoorCommentDtoSchema,
    });
  }

  public removeComment(access: CalendarAccess, number: number, commentId: string): Promise<void> {
    return this.http.request({
      method: 'DELETE',
      path: `${this.base(access)}/doors/${String(number)}/comments/${commentId}`,
      headers: this.headers(access),
    });
  }

  public reactions(access: CalendarAccess, number: number): Promise<DoorReactionsResponseDto> {
    return this.http.request({
      path: `${this.base(access)}/doors/${String(number)}/reactions`,
      headers: this.headers(access),
      schema: DoorReactionsResponseDtoSchema,
    });
  }

  public react(
    access: CalendarAccess,
    number: number,
    reaction: ToggleReactionRequestDto,
  ): Promise<DoorReactionsResponseDto> {
    return this.http.request({
      method: 'POST',
      path: `${this.base(access)}/doors/${String(number)}/reactions`,
      headers: this.headers(access),
      body: reaction,
      schema: DoorReactionsResponseDtoSchema,
    });
  }

  public async uploadPhoto(access: CalendarAccess, photo: Blob): Promise<string> {
    const { url } = await this.http.request({
      method: 'POST',
      path: `${this.base(access)}/photos`,
      headers: this.headers(access),
      body: photo,
      schema: UploadMediaResponseDtoSchema,
    });
    return url;
  }

  public activity(access: CalendarAccess, number: number): Promise<ActivityViewDto> {
    return this.http.request({
      path: `${this.base(access)}/doors/${String(number)}/activity`,
      headers: this.headers(access),
      schema: ActivityViewDtoSchema,
    });
  }

  public answer(
    access: CalendarAccess,
    number: number,
    answer: AnswerActivityRequestDto,
  ): Promise<ActivityViewDto> {
    return this.http.request({
      method: 'PUT',
      path: `${this.base(access)}/doors/${String(number)}/activity/answer`,
      headers: this.headers(access),
      body: answer,
      schema: ActivityViewDtoSchema,
    });
  }

  public async madeDoors(access: CalendarAccess): Promise<readonly MadeDoorDto[]> {
    const { doors } = await this.http.request({
      path: `${this.base(access)}/made-doors`,
      headers: this.headers(access),
      schema: MadeDoorsResponseDtoSchema,
    });
    return doors;
  }

  public writeMadeDoor(
    access: CalendarAccess,
    doorId: string,
    content: GiftContent,
  ): Promise<MadeDoorDto> {
    return this.http.request({
      method: 'PUT',
      path: `${this.base(access)}/made-doors/${doorId}`,
      headers: this.headers(access),
      body: content,
      schema: MadeDoorDtoSchema,
    });
  }

  public scoreboard(access: CalendarAccess): Promise<ScoreboardResponseDto> {
    return this.http.request({
      path: `${this.base(access)}/scoreboard`,
      headers: this.headers(access),
      schema: ScoreboardResponseDtoSchema,
    });
  }

  public async gifsEnabled(): Promise<boolean> {
    const { enabled } = await this.http.request({
      path: '/v1/gifs/config',
      schema: GifConfigResponseDtoSchema,
    });
    return enabled;
  }

  public async gifs(access: CalendarAccess, query: string): Promise<readonly Gif[]> {
    const { gifs } = await this.http.request({
      path: `${this.base(access)}/gifs?q=${encodeURIComponent(query)}`,
      headers: this.headers(access),
      schema: GifsResponseDtoSchema,
    });
    return gifs;
  }

  public async vapidPublicKey(): Promise<string | null> {
    const config = await this.http.request({
      path: '/v1/push/config',
      schema: PushConfigResponseDtoSchema,
    });
    return config.vapidPublicKey;
  }

  private base(access: CalendarAccess): string {
    return `/v1/calendars/${encodeURIComponent(access.slug)}`;
  }

  private headers(access: CalendarAccess): Record<string, string> {
    return { 'x-access-key': access.accessKey };
  }
}
