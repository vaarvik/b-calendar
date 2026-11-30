import { DomainError } from '../shared/shared.errors.js';

/** The activity takes no answer from this member now: it is revealed, or not theirs to answer. */
export class ActivityClosedError extends DomainError {
  public constructor(message: string) {
    super('activity_closed', message);
    this.name = 'ActivityClosedError';
  }
}
