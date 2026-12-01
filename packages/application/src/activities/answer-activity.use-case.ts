import {
  ActivityAnswerInputSchema,
  ActivityClosedError,
  NotFoundError,
  ValidationError,
  WatchOnlyError,
} from '@b-calendar/contracts';
import type {
  TelephoneChainLoader,
  MeetupLoader,
  ActivityAnswerReader,
  ActivityAnswerWriter,
  ActivityPresenter,
  ActivityView,
  AnswerActivity,
  AnswerActivityInput,
  Clock,
  IdGenerator,
  InputValidator,
  MemberNotifier,
  MemberReader,
  OpenedDoorLocator,
  PairMatcher,
  PushMessageFactory,
} from '@b-calendar/contracts';

export class AnswerActivityUseCase implements AnswerActivity {
  public constructor(
    private readonly doors: OpenedDoorLocator,
    private readonly members: MemberReader,
    private readonly answerReader: ActivityAnswerReader,
    private readonly answerWriter: ActivityAnswerWriter,
    private readonly presenter: ActivityPresenter,
    private readonly chains: TelephoneChainLoader,
    private readonly meetups: MeetupLoader,
    private readonly matcher: PairMatcher,
    private readonly notifier: MemberNotifier,
    private readonly messages: PushMessageFactory,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly validator: InputValidator,
  ) {}

  public async execute(input: AnswerActivityInput): Promise<ActivityView> {
    const { viewer, door } = await this.doors.locate(input);
    const { activity } = door;
    if (activity === null) {
      throw new NotFoundError('Activity', String(input.number));
    }
    if (viewer.kind !== 'member') {
      throw new WatchOnlyError();
    }
    const answer = this.validator.validate(ActivityAnswerInputSchema, input.answer);
    const now = this.clock.now();
    const activityDoor = { ...door, activity };
    const me = { kind: 'member', memberId: viewer.member.id } as const;
    const [members, answers, chain] = await Promise.all([
      this.members.listByCalendar(door.calendarId),
      this.answerReader.listByDoor(door.id),
      this.chains.load(activityDoor),
    ]);
    const before = this.presenter.present(activityDoor, me, members, answers, now, chain);
    if (!before.canAnswer) {
      throw new ActivityClosedError(
        before.revealed ? 'The answers are out.' : 'This activity does not ask you.',
      );
    }
    let choice: string | null = null;
    if (activity.activity.kind === 'choice') {
      const picked = before.options.find(
        (option) => option.toLowerCase() === (answer.choice ?? '').toLowerCase(),
      );
      if (picked === undefined) {
        throw new ValidationError('Pick one of the options.', [
          { path: ['choice'], message: 'Pick one of the options.' },
        ]);
      }
      choice = picked;
    } else if (before.telephone?.expects === 'photo' && answer.mediaUrl === undefined) {
      throw new ValidationError('Take a photo.', [
        { path: ['mediaUrl'], message: 'Take a photo.' },
      ]);
    } else if (before.telephone?.expects === 'text' && answer.text === undefined) {
      throw new ValidationError('Write your guess.', [
        { path: ['text'], message: 'Write your guess.' },
      ]);
    } else if (activity.activity.kind === 'guess' && answer.text === undefined) {
      throw new ValidationError('Write your guess.', [
        { path: ['text'], message: 'Write your guess.' },
      ]);
    } else if (activity.activity.kind === 'photo' && answer.mediaUrl === undefined) {
      throw new ValidationError('Take a photo.', [
        { path: ['mediaUrl'], message: 'Take a photo.' },
      ]);
    } else if (answer.text === undefined && answer.mediaUrl === undefined) {
      throw new ValidationError('Write something, or add a photo.', [
        { path: ['text'], message: 'Write something, or add a photo.' },
      ]);
    }
    await this.answerWriter.upsert({
      id: this.ids.activityAnswerId(),
      doorId: door.id,
      memberId: viewer.member.id,
      choice,
      text: activity.activity.kind === 'choice' ? null : (answer.text ?? null),
      mediaUrl: activity.activity.kind === 'choice' ? null : (answer.mediaUrl ?? null),
      createdAt: now,
      updatedAt: now,
    });
    const first = before.mine === null;
    const to = this.matcher.match(door.id, members).get(viewer.member.id);
    if (activity.activity.kind === 'pair' && first && to !== undefined) {
      await this.notifier.notify(
        viewer.calendar,
        to,
        this.messages.pairMessage(
          viewer.calendar,
          door,
          activity.activity.anonymous ? null : viewer.member.name,
        ),
      );
    }
    const after = await this.answerReader.listByDoor(door.id);
    return this.presenter.present(
      activityDoor,
      me,
      members,
      after,
      now,
      await this.chains.load(activityDoor),
      await this.meetups.load(activityDoor, after),
    );
  }
}
