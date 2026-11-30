import type {
  Calendar,
  Logger,
  MemberId,
  MemberNotifier,
  PushMessage,
  PushSender,
  SubscriptionReader,
  SubscriptionWriter,
} from '@b-calendar/contracts';

/** Pushes to the phones a member's link subscribed, and forgets the ones that are gone. */
export class PushMemberNotifier implements MemberNotifier {
  public constructor(
    private readonly subscriptionReader: SubscriptionReader,
    private readonly subscriptionWriter: SubscriptionWriter,
    private readonly push: PushSender,
    private readonly logger: Logger,
  ) {}

  public async notify(calendar: Calendar, memberId: MemberId, message: PushMessage): Promise<void> {
    const subscriptions = await this.subscriptionReader.listByCalendar(calendar.id);
    for (const subscription of subscriptions.filter((s) => s.memberId === memberId)) {
      const outcome = await this.push.send(subscription, message);
      if (outcome === 'gone') {
        await this.subscriptionWriter.remove(subscription.id);
      } else if (outcome === 'failed') {
        this.logger.warn('A notification to a member failed', {
          memberId,
          subscriptionId: subscription.id,
        });
      }
    }
  }
}
