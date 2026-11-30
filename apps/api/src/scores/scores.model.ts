import type { ViewGiverScoreboard, ViewScoreboard } from '@b-calendar/contracts';

/** The calendar's lists over HTTP. */
export interface ScoreUseCases {
  readonly viewScoreboard: ViewScoreboard;
  readonly viewGiverScoreboard: ViewGiverScoreboard;
}
