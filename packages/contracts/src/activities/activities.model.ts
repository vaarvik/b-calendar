import { z } from 'zod';
import { GifUrlSchema } from '../gifs/gifs.model.js';
import { DoorIdSchema } from '../shared/shared.model.js';
import type { ActivityAnswerId, DoorId, MemberId } from '../shared/shared.model.js';

/** A choice everyone answers: a poll, follow the herd, a team vote, a quiz. */
export interface ChoiceActivity {
  readonly kind: 'choice';
  readonly prompt: string;
  /** The options; ignored when `optionsFromMembers`. */
  readonly options: readonly string[];
  /** The options are the members' names ("whose childhood photo is this?"). */
  readonly optionsFromMembers: boolean;
  /**
   * How answers score: `none` (a plain poll), `correct` (the option equal to `correct`), or
   * `majority` (what most of `answerGroup`, or everyone, picked: follow the herd).
   */
  readonly scoring: 'none' | 'correct' | 'majority';
  readonly correct: string | null;
  /** Team vote: only this group's answers make the majority. null: everyone's. */
  readonly answerGroup: string | null;
  /** Team vote: only this group guesses the other group's majority, and scores. null: everyone. */
  readonly guessGroup: string | null;
  /**
   * A meetup (avtale): the options are times of day (`HH:MM`), and once the answers are out
   * everyone gets a push at the time most picked. null for an ordinary choice.
   */
  readonly meetup: Meetup | null;
}

/** What everyone does together at the time they vote for, and where (a FaceTime or Meet link). */
export interface Meetup {
  readonly what: string;
  readonly link: string | null;
}

/** A time of day, `HH:MM`: a meetup's options. */
export const MEETUP_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Two people at a time: each member writes to the one the door pairs them with. */
export interface PairActivity {
  readonly kind: 'pair';
  readonly prompt: string;
  /** Secret Santa: the receiver sees "someone 🤫" until the reveal. */
  readonly anonymous: boolean;
  /** Everyone sees every pair's message at the reveal; otherwise it stays between the two. */
  readonly public: boolean;
}

/** Like BeReal: everyone takes a photo when the door opens; they all come out at the reveal. */
export interface PhotoActivity {
  readonly kind: 'photo';
  readonly prompt: string;
  /** A photo within this many minutes of the door opening is on time; later ones say so. */
  readonly onTimeMinutes: number;
}

/** Everyone writes their guess; it scores when it matches the answer, case and accents aside. */
export interface GuessActivity {
  readonly kind: 'guess';
  readonly prompt: string;
  readonly answer: string;
  /** Other spellings that count as right. */
  readonly alsoAccepted: readonly string[];
}

/**
 * Photo telephone, over several doors: each member starts a chain with a secret word and takes a
 * photo of it; on the next door they get the photo from the one before them in a ring and guess
 * the word; then photograph that guess, and so on. The last door's reveal shows every chain.
 */
export interface TelephoneActivity {
  readonly kind: 'telephone';
  readonly prompt: string;
  /** The secret words the chains start with (first door only); handed out in turn. */
  readonly words: readonly string[];
  /** The door before this one in the chain; null on the first. */
  readonly previousDoorId: DoorId | null;
}

export type DoorActivity =
  ChoiceActivity | PairActivity | PhotoActivity | GuessActivity | TelephoneActivity;

/** How a riddle photo hides until the reveal: blurred, or zoomed in on one spot. */
export const RIDDLE_EFFECTS = ['none', 'blur', 'zoom'] as const;
export type RiddleEffect = (typeof RIDDLE_EFFECTS)[number];

/** A photo to guess from, clearer and clearer until the reveal. */
export interface RiddleImage {
  readonly url: string;
  readonly effect: RiddleEffect;
}
export type ActivityKind = DoorActivity['kind'];

/** A sound to guess from (a song, a voice): only its first seconds play until the reveal. */
export interface RiddleSound {
  readonly url: string;
}

/** A door's activity and when its answers are revealed. */
export interface DoorActivitySettings {
  readonly activity: DoorActivity;
  /** Minutes after the door opens that the answers are revealed. */
  readonly revealAfterMinutes: number;
  /** A photo to guess from (whose childhood photo, a zoomed-in thing); null for none. */
  readonly image: RiddleImage | null;
  /** A sound to guess from; null for none. */
  readonly sound: RiddleSound | null;
}

const mediaPath = z
  .string()
  .max(500)
  .regex(/^\/media\/[A-Za-z0-9._-]+$/);

const prompt = z.string().trim().min(1).max(300);
const group = z.string().trim().min(1).max(30).nullable().default(null);

export const DoorActivitySettingsSchema: z.ZodType<DoorActivitySettings> = z
  .object({
    activity: z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('choice'),
        prompt,
        options: z.array(z.string().trim().min(1).max(80)).max(8).default([]),
        optionsFromMembers: z.boolean().default(false),
        scoring: z.enum(['none', 'correct', 'majority']).default('none'),
        correct: z.string().trim().min(1).max(80).nullable().default(null),
        answerGroup: group,
        guessGroup: group,
        meetup: z
          .object({
            what: z.string().trim().min(1).max(120),
            link: z
              .url({ protocol: /^https$/ })
              .max(500)
              .nullable()
              .default(null),
          })
          .nullable()
          .default(null),
      }),
      z.object({
        kind: z.literal('pair'),
        prompt,
        anonymous: z.boolean().default(false),
        public: z.boolean().default(false),
      }),
      z.object({
        kind: z.literal('photo'),
        prompt,
        onTimeMinutes: z
          .number()
          .int()
          .min(1)
          .max(24 * 60)
          .default(10),
      }),
      z.object({
        kind: z.literal('telephone'),
        prompt,
        words: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
        previousDoorId: DoorIdSchema.nullable().default(null),
      }),
      z.object({
        kind: z.literal('guess'),
        prompt,
        answer: z.string().trim().min(1).max(120),
        alsoAccepted: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
      }),
    ]),
    revealAfterMinutes: z
      .number()
      .int()
      .min(0)
      .max(60 * 24 * 14),
    image: z
      .object({
        url: z
          .string()
          .max(500)
          .regex(/^\/media\/[A-Za-z0-9._-]+$/),
        effect: z.enum(RIDDLE_EFFECTS).default('blur'),
      })
      .nullable()
      .default(null),
    sound: z.object({ url: mediaPath }).nullable().default(null),
  })
  .refine(
    ({ activity }) =>
      activity.kind !== 'choice' ||
      activity.meetup === null ||
      activity.options.every((option) => MEETUP_TIME.test(option)),
    { message: 'A meetup’s options are times of day, HH:MM.', path: ['activity', 'options'] },
  );

/** A member's answer to a door's activity. One per member and door; changeable until the reveal. */
export interface ActivityAnswer {
  readonly id: ActivityAnswerId;
  readonly doorId: DoorId;
  readonly memberId: MemberId;
  /** The option picked (its text). */
  readonly choice: string | null;
  readonly text: string | null;
  /** An uploaded photo. */
  readonly mediaUrl: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** What a member sends as their answer; which parts count depends on the activity. */
export interface ActivityAnswerInput {
  readonly choice?: string;
  readonly text?: string;
  readonly mediaUrl?: string;
}

export const ActivityAnswerInputSchema: z.ZodType<ActivityAnswerInput> = z.object({
  choice: z.string().trim().min(1).max(80).exactOptional(),
  text: z.string().trim().min(1).max(1000).exactOptional(),
  mediaUrl: z
    .union([
      z
        .string()
        .max(500)
        .regex(/^\/media\/[A-Za-z0-9._-]+$/),
      GifUrlSchema,
    ])
    .exactOptional(),
});

/** One option and who picked it, after the reveal. */
export interface ChoiceTally {
  readonly option: string;
  readonly count: number;
  readonly names: readonly string[];
}

/** One answer as everyone sees it after the reveal. */
export interface RevealedAnswer {
  /** Its id: reactions on a photo point at it. */
  readonly id: string;
  readonly name: string;
  readonly choice: string | null;
  readonly text: string | null;
  readonly mediaUrl: string | null;
  /** Whether it scored; null when nothing scores. */
  readonly right: boolean | null;
  /** A photo door's answer that came after the on-time minutes. */
  readonly late: boolean;
}

/** A message between two members. `from` is null while it is anonymous. */
export interface PairMessage {
  readonly from: string | null;
  readonly to: string;
  readonly text: string | null;
  readonly mediaUrl: string | null;
}

/** Points per member from one door, or a whole calendar. */
export interface ActivityPoints {
  readonly name: string;
  readonly points: number;
}

/** What everyone sees once the answers are out. */
export interface ActivityResults {
  /** The right option or text, or the majority's options; empty when nothing scores. */
  readonly correct: readonly string[];
  readonly tally: readonly ChoiceTally[];
  readonly answers: readonly RevealedAnswer[];
  readonly pairs: readonly PairMessage[];
  /** Follow the herd: who picked what nobody else did. */
  readonly loneWolves: readonly string[];
  readonly points: readonly ActivityPoints[];
}

/** One step of a telephone chain: who did it, and the photo or the guess. */
export interface TelephoneStep {
  readonly name: string;
  readonly text: string | null;
  readonly mediaUrl: string | null;
}

/** One telephone chain, from its word to where it ended up. */
export interface TelephoneChain {
  readonly word: string;
  readonly steps: readonly TelephoneStep[];
}

/** A telephone door as one viewer sees it. */
export interface TelephoneView {
  /** 0 on the chain's first door. */
  readonly step: number;
  /** Even steps take a photo, odd ones a guess. */
  readonly expects: 'photo' | 'text';
  /** The secret word to photograph, on the first door. */
  readonly word: string | null;
  /** What the one before this viewer made on the door before: a photo to guess, or a guess. */
  readonly previous: { readonly text: string | null; readonly mediaUrl: string | null } | null;
  /** Whether this is the chain's last door, whose reveal shows the chains. */
  readonly final: boolean;
  /** Every chain; only on the last door once revealed, or for the giver. */
  readonly chains: readonly TelephoneChain[] | null;
}

/** A door's activity as one viewer sees it. Answers stay hidden until `revealAt`. */
export interface ActivityView {
  readonly kind: ActivityKind;
  readonly prompt: string;
  /** When the door opened: a riddle photo clears from then to the reveal. */
  readonly opensAt: Date;
  readonly revealAt: Date;
  readonly image: RiddleImage | null;
  /** A sound to guess from: its first seconds, longer and longer until the reveal. */
  readonly sound: RiddleSound | null;
  /** A meetup: what, where, and (once the answers are out) when; null for other doors. */
  readonly meetup: (Meetup & { readonly at: Date | null }) | null;
  readonly revealed: boolean;
  /** Whether this viewer may answer now. */
  readonly canAnswer: boolean;
  /** In a team vote: whether this viewer answers or guesses; null otherwise. */
  readonly role: 'answer' | 'guess' | null;
  /** For a team vote: the group that answers. */
  readonly answerGroup: string | null;
  readonly options: readonly string[];
  readonly mine: {
    readonly choice: string | null;
    readonly text: string | null;
    readonly mediaUrl: string | null;
  } | null;
  /** How many have answered, and how many may. */
  readonly answered: number;
  readonly expected: number;
  /** A pair door: whom this viewer writes to, and what they got. */
  readonly pairedWith: string | null;
  readonly received: readonly PairMessage[];
  readonly results: ActivityResults | null;
  /** On a telephone door; null on others. */
  readonly telephone: TelephoneView | null;
}

/** Who looks at an activity: a member, the giver (sees every answer), or the follower link. */
export type ActivityViewer =
  | { readonly kind: 'member'; readonly memberId: MemberId }
  | { readonly kind: 'giver' }
  | { readonly kind: 'follower' };

/** How a door's answers scored. */
export interface ActivityScore {
  /** The right option or text, or the majority's options. */
  readonly correct: readonly string[];
  /** Per member who answered: whether it scored; null when nothing scores. */
  readonly right: ReadonlyMap<MemberId, boolean | null>;
  /** Follow the herd: members who picked what nobody else did. */
  readonly loneWolves: readonly MemberId[];
}
