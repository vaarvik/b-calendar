import { ConflictError, NotFoundError } from '@b-calendar/contracts';
import type {
  DoorId,
  Reaction,
  ReactionId,
  ReactionReader,
  ReactionWriter,
} from '@b-calendar/contracts';

/** Reactions in a map. Copies on the way in and out, like a database would. */
export class InMemoryReactionRepository implements ReactionReader, ReactionWriter {
  private readonly rows = new Map<ReactionId, Reaction>();

  public listByDoor(doorId: DoorId): Promise<Reaction[]> {
    return Promise.resolve(this.list((reaction) => reaction.doorId === doorId));
  }

  public listSince(since: Date): Promise<Reaction[]> {
    return Promise.resolve(
      this.list((reaction) => reaction.createdAt.getTime() >= since.getTime()),
    );
  }

  public create(reaction: Reaction): Promise<void> {
    const taken = [...this.rows.values()].some(
      (row) =>
        row.id === reaction.id ||
        (row.doorId === reaction.doorId &&
          row.commentId === reaction.commentId &&
          row.memberId === reaction.memberId &&
          row.emoji === reaction.emoji),
    );
    if (taken) {
      return Promise.reject(new ConflictError('That reaction is there already.'));
    }
    this.rows.set(reaction.id, structuredClone(reaction));
    return Promise.resolve();
  }

  public remove(id: ReactionId): Promise<void> {
    if (!this.rows.delete(id)) {
      return Promise.reject(new NotFoundError('Reaction', id));
    }
    return Promise.resolve();
  }

  private list(keep: (reaction: Reaction) => boolean): Reaction[] {
    return [...this.rows.values()]
      .filter(keep)
      .map((reaction) => structuredClone(reaction))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
}
