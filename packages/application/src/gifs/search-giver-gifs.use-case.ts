import type { Gif, GifSearch, SearchGiverGifs } from '@b-calendar/contracts';

/** How many GIFs one search shows. */
const LIMIT = 24;

export class SearchGiverGifsUseCase implements SearchGiverGifs {
  public constructor(private readonly gifs: GifSearch) {}

  public execute(input: { readonly query: string }): Promise<Gif[]> {
    return this.gifs.search(input.query.trim().slice(0, 50), LIMIT);
  }
}
