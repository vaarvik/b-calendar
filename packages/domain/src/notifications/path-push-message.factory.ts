import type {
  Calendar,
  CalendarLocale,
  Door,
  DoorComment,
  PushMessage,
  PushMessageFactory,
} from '@b-calendar/contracts';

const TEST_COPY: Readonly<Record<CalendarLocale, { title: string; body: string }>> = {
  nb: { title: 'Varsler virker 🎉', body: 'Du får beskjed når neste luke åpner.' },
  en: { title: 'Notifications work 🎉', body: 'You will hear from us when the next door opens.' },
};

const COMMENTED: Readonly<Record<CalendarLocale, (author: string, number: number) => string>> = {
  nb: (author, number) => `💬 ${author} kommenterte luke ${String(number)}`,
  en: (author, number) => `💬 ${author} commented on door ${String(number)}`,
};

const LOVED_TITLE: Readonly<Record<CalendarLocale, string>> = {
  nb: '🔥 Dagens mest elskede',
  en: '🔥 Today’s most loved',
};

const LOVED: Readonly<
  Record<CalendarLocale, (number: number, author: string | null, count: number) => string>
> = {
  nb: (number, author, count) =>
    `${author === null ? `Luke ${String(number)}` : `Kommentaren fra ${author} på luke ${String(number)}`} fikk ${String(count)} ${count === 1 ? 'reaksjon' : 'reaksjoner'} i dag.`,
  en: (number, author, count) =>
    `${author === null ? `Door ${String(number)}` : `${author}’s comment on door ${String(number)}`} got ${String(count)} ${count === 1 ? 'reaction' : 'reactions'} today.`,
};

const REACTED: Readonly<
  Record<CalendarLocale, (reactor: string | null, emoji: string, number: number) => PushCopy>
> = {
  nb: (reactor, emoji, number) => ({
    title: `${emoji} ${reactor ?? 'Giveren'} reagerte på kommentaren din`,
    body: `Luke ${String(number)}`,
  }),
  en: (reactor, emoji, number) => ({
    title: `${emoji} ${reactor ?? 'The giver'} reacted to your comment`,
    body: `Door ${String(number)}`,
  }),
};

const REACTED_PHOTO: Readonly<
  Record<CalendarLocale, (reactor: string | null, emoji: string, number: number) => PushCopy>
> = {
  nb: (reactor, emoji, number) => ({
    title: `${emoji} ${reactor ?? 'Giveren'} reagerte på bildet ditt`,
    body: `Luke ${String(number)}`,
  }),
  en: (reactor, emoji, number) => ({
    title: `${emoji} ${reactor ?? 'The giver'} reacted to your photo`,
    body: `Door ${String(number)}`,
  }),
};

const MAKER_REMINDER: Readonly<Record<CalendarLocale, (number: number) => PushCopy>> = {
  nb: (number) => ({
    title: `🎁 Luke ${String(number)} åpner i morgen`,
    body: 'Du lager den, og den er tom ennå. Fyll den inn nå!',
  }),
  en: (number) => ({
    title: `🎁 Door ${String(number)} opens tomorrow`,
    body: 'You make it, and it is still empty. Fill it in now!',
  }),
};

const REVEALED: Readonly<
  Record<
    CalendarLocale,
    (number: number, top: { option: string; count: number } | null) => PushCopy
  >
> = {
  nb: (number, top) => ({
    title: `📣 Svarene på luke ${String(number)} er ute!`,
    body:
      top === null ? 'Se hva alle svarte.' : `Flest valgte ${top.option} (${String(top.count)}).`,
  }),
  en: (number, top) => ({
    title: `📣 The answers to door ${String(number)} are out!`,
    body:
      top === null
        ? 'See what everyone said.'
        : `Most picked ${top.option} (${String(top.count)}).`,
  }),
};

const PAIRED: Readonly<Record<CalendarLocale, (from: string | null, number: number) => PushCopy>> =
  {
    nb: (from, number) => ({
      title: `💌 Du har fått noe fra ${from ?? 'noen 🤫'}`,
      body: `Luke ${String(number)}`,
    }),
    en: (from, number) => ({
      title: `💌 You got something from ${from ?? 'someone 🤫'}`,
      body: `Door ${String(number)}`,
    }),
  };

const MEETUP: Readonly<Record<CalendarLocale, (what: string, number: number) => PushCopy>> = {
  nb: (what, number) => ({
    title: `⏰ Nå: ${what}`,
    body: `Dere avtalte det i luke ${String(number)}`,
  }),
  en: (what, number) => ({
    title: `⏰ Now: ${what}`,
    body: `You agreed on it behind door ${String(number)}`,
  }),
};

interface PushCopy {
  readonly title: string;
  readonly body: string;
}

/** A comment longer than this is shortened in its notification. */
const COMMENT_PREVIEW = 120;

/**
 * Notifications open the calendar's own page, without a key: each phone opens it with the link it
 * was set up with, so one person's tap never becomes someone else's.
 */
export class PathPushMessageFactory implements PushMessageFactory {
  public door(calendar: Calendar, door: Door): PushMessage {
    return {
      title: door.notification.title,
      body: door.notification.body,
      url: this.doorPath(calendar, door),
      tag: `door-${door.id}`,
    };
  }

  public comment(calendar: Calendar, door: Door, comment: DoorComment): PushMessage {
    const text =
      comment.text === ''
        ? 'GIF 🎞️'
        : comment.text.length > COMMENT_PREVIEW
          ? `${comment.text.slice(0, COMMENT_PREVIEW - 1)}…`
          : comment.text;
    return {
      title: COMMENTED[calendar.locale](comment.author, door.number),
      body: text,
      url: this.doorPath(calendar, door),
      tag: `comment-${comment.id}`,
    };
  }

  public reactionDigest(
    calendar: Calendar,
    door: Door,
    comment: DoorComment | null,
    count: number,
  ): PushMessage {
    return {
      title: LOVED_TITLE[calendar.locale],
      body: LOVED[calendar.locale](door.number, comment?.author ?? null, count),
      url: this.doorPath(calendar, door),
      tag: `loved-${calendar.id}`,
    };
  }

  public reactionToComment(
    calendar: Calendar,
    door: Door,
    reactor: string | null,
    emoji: string,
  ): PushMessage {
    return {
      ...REACTED[calendar.locale](reactor, emoji, door.number),
      url: this.doorPath(calendar, door),
      tag: `reacted-${door.id}`,
    };
  }

  public reactionToPhoto(
    calendar: Calendar,
    door: Door,
    reactor: string | null,
    emoji: string,
  ): PushMessage {
    return {
      ...REACTED_PHOTO[calendar.locale](reactor, emoji, door.number),
      url: this.doorPath(calendar, door),
      tag: `reacted-${door.id}`,
    };
  }

  public makerReminder(calendar: Calendar, door: Door): PushMessage {
    return {
      ...MAKER_REMINDER[calendar.locale](door.number),
      url: this.path(calendar),
      tag: `maker-${door.id}`,
    };
  }

  public activityRevealed(
    calendar: Calendar,
    door: Door,
    top: { readonly option: string; readonly count: number } | null,
  ): PushMessage {
    return {
      ...REVEALED[calendar.locale](door.number, top),
      url: this.doorPath(calendar, door),
      tag: `revealed-${door.id}`,
    };
  }

  public meetupStarting(calendar: Calendar, door: Door, what: string): PushMessage {
    return {
      ...MEETUP[calendar.locale](what, door.number),
      url: this.doorPath(calendar, door),
      tag: `meetup-${door.id}`,
    };
  }

  public pairMessage(calendar: Calendar, door: Door, from: string | null): PushMessage {
    return {
      ...PAIRED[calendar.locale](from, door.number),
      url: this.doorPath(calendar, door),
      tag: `paired-${door.id}`,
    };
  }

  public test(calendar: Calendar): PushMessage {
    return { ...TEST_COPY[calendar.locale], url: this.path(calendar), tag: 'test' };
  }

  private path(calendar: Calendar): string {
    return `/c/${calendar.slug}`;
  }

  private doorPath(calendar: Calendar, door: Door): string {
    return `${this.path(calendar)}?door=${String(door.number)}`;
  }
}
