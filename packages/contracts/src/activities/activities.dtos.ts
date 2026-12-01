import { z } from 'zod';
import { ActivityAnswerInputSchema } from './activities.model.js';
import type { ActivityAnswerInput, ActivityView } from './activities.model.js';

/**
 * An activity view on the wire: `revealAt` as ISO 8601, and `kind` a string, so an app from
 * before a new kind can say it needs updating instead of failing.
 */
export interface ActivityViewDto extends Omit<
  ActivityView,
  'revealAt' | 'opensAt' | 'kind' | 'image' | 'meetup'
> {
  readonly kind: string;
  readonly opensAt: string;
  readonly revealAt: string;
  /** `effect` a string too, for effects added later. */
  readonly image: { readonly url: string; readonly effect: string } | null;
  readonly meetup: {
    readonly what: string;
    readonly link: string | null;
    readonly at: string | null;
  } | null;
}

const PairMessageDtoSchema = z.object({
  from: z.string().nullable(),
  to: z.string(),
  text: z.string().nullable(),
  mediaUrl: z.string().nullable(),
});

export const ActivityViewDtoSchema: z.ZodType<ActivityViewDto> = z.object({
  kind: z.string(),
  prompt: z.string(),
  opensAt: z.string().default(''),
  revealAt: z.string(),
  image: z.object({ url: z.string(), effect: z.string() }).nullable().default(null),
  sound: z.object({ url: z.string() }).nullable().default(null),
  meetup: z
    .object({ what: z.string(), link: z.string().nullable(), at: z.string().nullable() })
    .nullable()
    .default(null),
  revealed: z.boolean(),
  canAnswer: z.boolean(),
  role: z.enum(['answer', 'guess']).nullable(),
  answerGroup: z.string().nullable(),
  options: z.array(z.string()),
  mine: z
    .object({
      choice: z.string().nullable(),
      text: z.string().nullable(),
      mediaUrl: z.string().nullable(),
    })
    .nullable(),
  answered: z.int(),
  expected: z.int(),
  pairedWith: z.string().nullable(),
  received: z.array(PairMessageDtoSchema),
  results: z
    .object({
      correct: z.array(z.string()),
      tally: z.array(z.object({ option: z.string(), count: z.int(), names: z.array(z.string()) })),
      answers: z.array(
        z.object({
          id: z.string().default(''),
          name: z.string(),
          choice: z.string().nullable(),
          text: z.string().nullable(),
          mediaUrl: z.string().nullable(),
          right: z.boolean().nullable(),
          late: z.boolean().default(false),
        }),
      ),
      pairs: z.array(PairMessageDtoSchema),
      loneWolves: z.array(z.string()),
      points: z.array(z.object({ name: z.string(), points: z.int() })),
    })
    .nullable(),
  telephone: z
    .object({
      step: z.int(),
      expects: z.enum(['photo', 'text']),
      word: z.string().nullable(),
      previous: z
        .object({ text: z.string().nullable(), mediaUrl: z.string().nullable() })
        .nullable(),
      final: z.boolean(),
      chains: z
        .array(
          z.object({
            word: z.string(),
            steps: z.array(
              z.object({
                name: z.string(),
                text: z.string().nullable(),
                mediaUrl: z.string().nullable(),
              }),
            ),
          }),
        )
        .nullable(),
    })
    .nullable()
    .default(null),
});

export type AnswerActivityRequestDto = ActivityAnswerInput;
export const AnswerActivityRequestDtoSchema: z.ZodType<AnswerActivityRequestDto> =
  ActivityAnswerInputSchema;
