/** One member's place on a list. */
export interface ScoreLine {
  readonly name: string;
  readonly score: number;
}

/** The calendar's lists, best first: points from activities, and reactions received. */
export interface Scoreboard {
  /** Points from every revealed activity: right answers, following the herd, guesses. */
  readonly points: readonly ScoreLine[];
  /** Reactions on each member's comments and photos. */
  readonly loved: readonly ScoreLine[];
}
