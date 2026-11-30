import { WatchOnlyError } from '@b-calendar/contracts';
import type {
  CalendarAccess,
  CalendarAccessAuthenticator,
  Gif,
  GifSearch,
  SearchGifs,
} from '@b-calendar/contracts';

/** How many GIFs one search shows. */
const LIMIT = 24;

export class SearchGifsUseCase implements SearchGifs {
  public constructor(
    private readonly access: CalendarAccessAuthenticator,
    private readonly gifs: GifSearch,
  ) {}

  public async execute(input: CalendarAccess & { readonly query: string }): Promise<Gif[]> {
    const viewer = await this.access.authenticate(input);
    if (viewer.kind !== 'member') {
      throw new WatchOnlyError();
    }
    return this.gifs.search(input.query.trim().slice(0, 50), LIMIT);
  }
}
