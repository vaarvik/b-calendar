import { describeReactionRepositoryContract } from '@b-calendar/contracts/test-kit';
import {
  InMemoryCalendarRepository,
  InMemoryDoorCommentRepository,
  InMemoryDoorRepository,
  InMemoryMemberRepository,
  InMemoryReactionDigestRepository,
  InMemoryReactionRepository,
} from '@b-calendar/in-memory';

describeReactionRepositoryContract('InMemoryReactionRepository', () => {
  const repository = new InMemoryReactionRepository();
  return Promise.resolve({
    writer: repository,
    reader: repository,
    digests: new InMemoryReactionDigestRepository(),
    calendars: new InMemoryCalendarRepository(),
    doors: new InMemoryDoorRepository(),
    comments: new InMemoryDoorCommentRepository(),
    members: new InMemoryMemberRepository(),
  });
});
