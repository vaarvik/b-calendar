import { DomainError } from '../shared/shared.errors.js';

/** The follower link only watches: it does not comment, react or take part. */
export class WatchOnlyError extends DomainError {
  public constructor() {
    super('watch_only', 'The follower link only watches.');
    this.name = 'WatchOnlyError';
  }
}
