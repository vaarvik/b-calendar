import {
  AddDoorCommentUseCase,
  AddGiverDoorCommentUseCase,
  EditDoorCommentUseCase,
  EditGiverDoorCommentUseCase,
  RemoveOwnDoorCommentUseCase,
  KeyCalendarAccessAuthenticator,
  ListAdminDoorCommentsUseCase,
  ListDoorCommentsUseCase,
  RemoveDoorCommentUseCase,
  VisibleOpenedDoorLocator,
  ZodInputValidator,
} from '@b-calendar/application';
import {
  DoorLockedError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
  WatchOnlyError,
} from '@b-calendar/contracts';
import { T0, TestData, hoursAfter } from '@b-calendar/contracts/test-kit';
import {
  ConstantTimeSecretMatcher,
  OpensAtRecipientDoorPresenter,
  UrlDoorLinkClassifier,
} from '@b-calendar/domain';
import {
  InMemoryCalendarRepository,
  InMemoryDoorCommentRepository,
  InMemoryDoorRepository,
  InMemoryMemberRepository,
} from '@b-calendar/in-memory';
import { describe, expect, it } from 'vitest';
import { ManualClock, RandomIds, RecordingCommentNotifier } from '../shared/fakes.js';

async function setup() {
  const data = new TestData();
  const calendars = new InMemoryCalendarRepository();
  const doors = new InMemoryDoorRepository();
  const comments = new InMemoryDoorCommentRepository();
  const clock = new ManualClock();
  const members = new InMemoryMemberRepository();
  const calendar = data.calendar();
  await calendars.create(calendar);
  const karoline = data.member(calendar.id, { name: 'Karoline' });
  await members.create(karoline);
  const open = data.door(calendar.id, { number: 1, opensAt: hoursAfter(T0, -1) });
  const locked = data.door(calendar.id, { number: 2, opensAt: hoursAfter(T0, 1) });
  const secret = data.door(calendar.id, { number: 3, opensAt: hoursAfter(T0, 2), hidden: true });
  for (const door of [open, locked, secret]) {
    await doors.create(door);
  }
  const notifier = new RecordingCommentNotifier();
  const validator = new ZodInputValidator();
  const locator = new VisibleOpenedDoorLocator(
    new KeyCalendarAccessAuthenticator(calendars, members, new ConstantTimeSecretMatcher()),
    doors,
    new OpensAtRecipientDoorPresenter(new UrlDoorLinkClassifier()),
    clock,
  );
  return {
    data,
    calendar,
    open,
    comments,
    clock,
    karoline,
    hers: { slug: calendar.slug, accessKey: karoline.key },
    followers: { slug: calendar.slug, accessKey: calendar.followerKey },
    notifier,
    locked,
    add: new AddDoorCommentUseCase(locator, comments, notifier, new RandomIds(), clock, validator),
    giver: new AddGiverDoorCommentUseCase(
      calendars,
      doors,
      comments,
      notifier,
      new RandomIds(),
      clock,
      validator,
    ),
    list: new ListDoorCommentsUseCase(locator, comments),
    edit: new EditDoorCommentUseCase(locator, comments, comments, clock, validator),
    removeOwn: new RemoveOwnDoorCommentUseCase(locator, comments, comments),
    editGiver: new EditGiverDoorCommentUseCase(comments, comments, clock, validator),
    listAdmin: new ListAdminDoorCommentsUseCase(comments),
    remove: new RemoveDoorCommentUseCase(comments),
  };
}

describe('AddDoorComment and ListDoorComments', () => {
  it('writes a member’s comments with their name, which the follower link reads but cannot write', async () => {
    const { add, list, hers, followers, karoline, notifier } = await setup();

    await add.execute({ ...hers, number: 1, text: '  Gleder meg! ' });
    await expect(add.execute({ ...followers, number: 1, text: 'Jeg også' })).rejects.toBeInstanceOf(
      WatchOnlyError,
    );

    await expect(list.execute({ ...followers, number: 1 })).resolves.toMatchObject([
      {
        author: 'Karoline',
        role: 'member',
        memberId: karoline.id,
        text: 'Gleder meg!',
        createdAt: T0,
      },
    ]);
    expect(notifier.notified).toHaveLength(1);
  });

  it('tells everyone else about a comment, but not the writer’s own phone', async () => {
    const { add, hers, notifier } = await setup();

    const comment = await add.execute({
      ...hers,
      number: 1,
      text: 'Hei',
      endpoint: 'https://push.example/hers',
    });
    await add.execute({ ...hers, number: 1, text: 'Igjen' });

    expect(notifier.notified).toEqual([
      { comment, except: 'https://push.example/hers' },
      { comment: expect.objectContaining({ text: 'Igjen' }) as unknown, except: null },
    ]);
  });

  it('refuses doors that have not opened, secret ones as if they did not exist', async () => {
    const { add, list, hers } = await setup();

    await expect(add.execute({ ...hers, number: 2, text: 'Hei' })).rejects.toBeInstanceOf(
      DoorLockedError,
    );
    await expect(list.execute({ ...hers, number: 2 })).rejects.toBeInstanceOf(DoorLockedError);
    await expect(add.execute({ ...hers, number: 3, text: 'Hei' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(list.execute({ ...hers, number: 9 })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('refuses an empty or too long text and a wrong key', async () => {
    const { add, hers } = await setup();

    await expect(add.execute({ ...hers, number: 1, text: '   ' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      add.execute({ ...hers, number: 1, text: 'x'.repeat(1001) }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      add.execute({ ...hers, accessKey: 'wrong', number: 1, text: 'Hei' }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});

describe('a GIF in a comment', () => {
  it('takes a GIF from Giphy, with or without words, and nothing from elsewhere', async () => {
    const { add, giver, hers, open } = await setup();
    const gif = 'https://media2.giphy.com/media/abc/200.gif';

    await expect(
      add.execute({ ...hers, number: 1, text: ' ', gifUrl: gif }),
    ).resolves.toMatchObject({
      text: '',
      gifUrl: gif,
    });
    await expect(
      giver.execute({ doorId: open.id, author: 'Johann', text: '😂', gifUrl: gif }),
    ).resolves.toMatchObject({ gifUrl: gif });
    await expect(
      add.execute({ ...hers, number: 1, text: '', gifUrl: 'https://evil.example.com/a.gif' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('ListAdminDoorComments and RemoveDoorComment', () => {
  it('shows the admin a door’s comments and removes one', async () => {
    const { add, listAdmin, remove, hers, open } = await setup();
    const comment = await add.execute({ ...hers, number: 1, text: 'Fjern meg' });

    await expect(listAdmin.execute({ doorId: open.id })).resolves.toEqual([comment]);
    await remove.execute({ commentId: comment.id });
    await expect(listAdmin.execute({ doorId: open.id })).resolves.toEqual([]);
  });
});

describe('AddGiverDoorComment', () => {
  it('lets the giver comment behind a door before it opens, quietly, and seen once it opens', async () => {
    const { giver, list, hers, locked, notifier, clock } = await setup();

    const comment = await giver.execute({
      doorId: locked.id,
      author: ' Johann ',
      text: 'Kos deg!',
    });

    expect(comment).toMatchObject({
      author: 'Johann',
      role: 'giver',
      memberId: null,
      text: 'Kos deg!',
    });
    expect(notifier.notified).toEqual([]);
    await expect(list.execute({ ...hers, number: 2 })).rejects.toBeInstanceOf(DoorLockedError);
    clock.set(hoursAfter(T0, 1));
    await expect(list.execute({ ...hers, number: 2 })).resolves.toEqual([comment]);
  });

  it('tells everyone about the giver’s comment on a door that has opened', async () => {
    const { giver, open, notifier } = await setup();

    await giver.execute({
      doorId: open.id,
      author: 'Johann',
      text: 'Hei',
      endpoint: 'https://push.example/giver',
    });

    expect(notifier.notified).toMatchObject([{ except: 'https://push.example/giver' }]);
  });

  it('refuses an unknown door and a comment without a name', async () => {
    const { giver, open, data } = await setup();

    await expect(
      giver.execute({ doorId: data.doorId(), author: 'Johann', text: 'Hei' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      giver.execute({ doorId: open.id, author: ' ', text: 'Hei' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('EditDoorComment and RemoveOwnDoorComment', () => {
  it('lets a member change and remove their own comment, and nobody else’s', async () => {
    const { add, giver, edit, removeOwn, list, hers, followers, clock, open } = await setup();
    const mine = await add.execute({ ...hers, number: 1, text: 'Hei' });
    const givers = await giver.execute({ doorId: open.id, author: 'Johann', text: 'Kos deg' });
    clock.set(hoursAfter(T0, 1));

    await expect(
      edit.execute({ ...hers, number: 1, commentId: mine.id, text: ' Hei igjen ' }),
    ).resolves.toEqual({ ...mine, text: 'Hei igjen', editedAt: hoursAfter(T0, 1) });
    await expect(
      edit.execute({ ...hers, number: 1, commentId: givers.id, text: 'Nei' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      edit.execute({ ...followers, number: 1, commentId: mine.id, text: 'Nei' }),
    ).rejects.toBeInstanceOf(WatchOnlyError);
    await expect(
      edit.execute({ ...hers, number: 1, commentId: mine.id, text: ' ' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      removeOwn.execute({ ...followers, number: 1, commentId: mine.id }),
    ).rejects.toBeInstanceOf(WatchOnlyError);
    await expect(
      removeOwn.execute({ ...hers, number: 1, commentId: givers.id }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await removeOwn.execute({ ...hers, number: 1, commentId: mine.id });
    await expect(list.execute({ ...hers, number: 1 })).resolves.toEqual([givers]);
  });
});

describe('EditGiverDoorComment', () => {
  it('lets the giver change their own comments only', async () => {
    const { add, giver, editGiver, hers, open, clock } = await setup();
    const givers = await giver.execute({ doorId: open.id, author: 'Johann', text: 'Kos deg' });
    const hersComment = await add.execute({ ...hers, number: 1, text: 'Hei' });
    clock.set(hoursAfter(T0, 2));

    await expect(editGiver.execute({ commentId: givers.id, text: 'Kos dere' })).resolves.toEqual({
      ...givers,
      text: 'Kos dere',
      editedAt: hoursAfter(T0, 2),
    });
    await expect(
      editGiver.execute({ commentId: hersComment.id, text: 'Nei' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
