import { describeDoorGiftRepositoryContract } from '@b-calendar/contracts/test-kit';
import {
  InMemoryCalendarRepository,
  InMemoryDoorGiftRepository,
  InMemoryDoorRepository,
  InMemoryMakerReminderRepository,
  InMemoryMemberRepository,
} from '@b-calendar/in-memory';

describeDoorGiftRepositoryContract('InMemoryDoorGiftRepository', () => {
  const doors = new InMemoryDoorRepository();
  const repository = new InMemoryDoorGiftRepository(doors);
  return Promise.resolve({
    writer: repository,
    reader: repository,
    reminders: new InMemoryMakerReminderRepository(),
    calendars: new InMemoryCalendarRepository(),
    doors,
    members: new InMemoryMemberRepository(),
  });
});
