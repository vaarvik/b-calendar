import { describeActivityRepositoryContract } from '@b-calendar/contracts/test-kit';
import {
  InMemoryActivityAnswerRepository,
  InMemoryActivityMeetupRepository,
  InMemoryActivityRevealRepository,
  InMemoryCalendarRepository,
  InMemoryDoorRepository,
  InMemoryMemberRepository,
} from '@b-calendar/in-memory';

describeActivityRepositoryContract('InMemoryActivityAnswerRepository', () => {
  const repository = new InMemoryActivityAnswerRepository();
  return Promise.resolve({
    writer: repository,
    reader: repository,
    reveals: new InMemoryActivityRevealRepository(),
    meetups: new InMemoryActivityMeetupRepository(),
    calendars: new InMemoryCalendarRepository(),
    doors: new InMemoryDoorRepository(),
    members: new InMemoryMemberRepository(),
  });
});
