import { CanvasImageResizer } from './admin/canvas-image.resizer';
import { HttpAdminClient } from './admin/http-admin.client';
import type { AdminClient, ImageResizer } from './admin/admin.ports';
import { HttpCalendarClient } from './calendars/http-calendar.client';
import { KeyValueAccessKeyStorage } from './calendars/key-value-access-key.storage';
import { KeyValueCommenterNameStorage } from './calendars/key-value-commenter-name.storage';
import { KeyValueGiverPostStorage } from './calendars/key-value-giver-post.storage';
import type {
  AccessKeyStorage,
  CalendarClient,
  CommenterNameStorage,
  GiverPostStorage,
} from './calendars/calendars.ports';
import { BrowserPushSubscriber } from './notifications/browser-push.subscriber';
import type { PushSubscriber } from './notifications/notifications.ports';
import { FetchJsonHttpClient } from './shared/fetch-json-http.client';
import { LocalKeyValueStorage } from './shared/local-key-value.storage';

export interface Services {
  readonly calendars: CalendarClient;
  readonly keys: AccessKeyStorage;
  readonly names: CommenterNameStorage;
  readonly giverPosts: GiverPostStorage;
  readonly push: PushSubscriber;
  readonly admin: AdminClient;
  readonly images: ImageResizer;
}

/** The only place in the web app that constructs services. */
export class CompositionRoot implements Services {
  public readonly calendars: CalendarClient;
  public readonly keys: AccessKeyStorage;
  public readonly names: CommenterNameStorage;
  public readonly giverPosts: GiverPostStorage;
  public readonly push: PushSubscriber;
  public readonly admin: AdminClient;
  public readonly images: ImageResizer;

  public constructor() {
    const http = new FetchJsonHttpClient(globalThis.fetch.bind(globalThis));
    const storage = new LocalKeyValueStorage('b-calendar:');
    this.calendars = new HttpCalendarClient(http);
    this.keys = new KeyValueAccessKeyStorage(storage);
    this.names = new KeyValueCommenterNameStorage(storage);
    this.giverPosts = new KeyValueGiverPostStorage(storage);
    this.push = new BrowserPushSubscriber('/sw.js');
    this.admin = new HttpAdminClient(http);
    this.images = new CanvasImageResizer();
  }
}
