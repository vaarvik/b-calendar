import type { AnswerActivity, ViewActivity, ViewGiverActivity } from '@b-calendar/contracts';

/** Everything about activities over HTTP. */
export interface ActivityUseCases {
  readonly viewActivity: ViewActivity;
  readonly answerActivity: AnswerActivity;
  readonly viewGiverActivity: ViewGiverActivity;
}
