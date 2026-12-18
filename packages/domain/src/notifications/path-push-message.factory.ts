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

/** What came out at a reveal, as the push teases it. */
type RevealTease =
  | 'poll'
  | 'quiz'
  | 'herd'
  | 'team'
  | 'meetup'
  | 'guess'
  | 'photo'
  | 'santa'
  | 'letters'
  | 'telephone'
  | 'answers';

const REVEALED: Readonly<
  Record<CalendarLocale, Readonly<Record<RevealTease, (door: string, what: string) => PushCopy>>>
> = {
  nb: {
    poll: (door) => ({ title: '📣 Hvem vant?', body: `Se hva alle stemte på i ${door}.` }),
    quiz: (door) => ({ title: '📣 Fasiten er klar', body: `Se hvem som hadde rett i ${door}.` }),
    herd: (door) => ({
      title: '📣 Fulgte du flokken?',
      body: `Se hva de fleste valgte i ${door}.`,
    }),
    team: (door) => ({
      title: '📣 Kjenner dere hverandre?',
      body: `Se hvordan gjetningene traff i ${door}.`,
    }),
    meetup: (door, what) => ({
      title: '📣 Tidspunktet er bestemt',
      body: `${what}: se når i ${door}.`,
    }),
    guess: (door) => ({
      title: '📣 Fasiten er klar',
      body: `Se hvem som gjettet riktig i ${door}.`,
    }),
    photo: (door) => ({ title: '📣 Bildene er ute', body: `Se hva alle holdt på med i ${door}.` }),
    santa: (door) => ({
      title: '📣 Hvem var nissen din?',
      body: `Se hvem som skrev til deg i ${door}.`,
    }),
    letters: (door) => ({ title: '📣 Se hva alle skrev', body: `Meldingene i ${door} er ute.` }),
    telephone: (door) => ({
      title: '📣 Bildetelefonen er videre',
      body: `Se hva som skjedde i ${door}.`,
    }),
    answers: (door) => ({ title: '📣 Svarene er ute', body: `Se hva alle svarte i ${door}.` }),
  },
  en: {
    poll: (door) => ({ title: '📣 Who won?', body: `See what everyone voted for in ${door}.` }),
    quiz: (door) => ({ title: '📣 The answer is out', body: `See who got it right in ${door}.` }),
    herd: (door) => ({
      title: '📣 Did you follow the herd?',
      body: `See what most people picked in ${door}.`,
    }),
    team: (door) => ({
      title: '📣 How well do you know each other?',
      body: `See how the guesses landed in ${door}.`,
    }),
    meetup: (door, what) => ({
      title: '📣 The time is set',
      body: `${what}: see when in ${door}.`,
    }),
    guess: (door) => ({
      title: '📣 The answer is out',
      body: `See who guessed right in ${door}.`,
    }),
    photo: (door) => ({
      title: '📣 The photos are out',
      body: `See what everyone was up to in ${door}.`,
    }),
    santa: (door) => ({
      title: '📣 Who was your Secret Santa?',
      body: `See who wrote to you in ${door}.`,
    }),
    letters: (door) => ({
      title: '📣 See what everyone wrote',
      body: `The messages in ${door} are out.`,
    }),
    telephone: (door) => ({
      title: '📣 The photo telephone moved on',
      body: `See what happened in ${door}.`,
    }),
    answers: (door) => ({
      title: '📣 The answers are out',
      body: `See what everyone answered in ${door}.`,
    }),
  },
};

const DOOR_NAME: Readonly<Record<CalendarLocale, (number: number) => string>> = {
  nb: (number) => `luke ${String(number)}`,
  en: (number) => `door ${String(number)}`,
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

  public activityRevealed(calendar: Calendar, door: Door): PushMessage {
    const activity = door.activity?.activity;
    const what = activity?.kind === 'choice' ? (activity.meetup?.what ?? '') : '';
    return {
      ...REVEALED[calendar.locale][this.tease(door)](DOOR_NAME[calendar.locale](door.number), what),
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

  private tease(door: Door): RevealTease {
    const activity = door.activity?.activity;
    switch (activity?.kind) {
      case 'choice':
        if (activity.meetup !== null) {
          return 'meetup';
        }
        if (activity.answerGroup !== null) {
          return 'team';
        }
        return activity.scoring === 'correct'
          ? 'quiz'
          : activity.scoring === 'majority'
            ? 'herd'
            : 'poll';
      case 'guess':
        return 'guess';
      case 'photo':
        return 'photo';
      case 'pair':
        return activity.anonymous ? 'santa' : activity.public ? 'letters' : 'answers';
      case 'telephone':
        return 'telephone';
      case undefined:
        return 'answers';
    }
  }

  private path(calendar: Calendar): string {
    return `/c/${calendar.slug}`;
  }

  private doorPath(calendar: Calendar, door: Door): string {
    return `${this.path(calendar)}?door=${String(door.number)}`;
  }
}
