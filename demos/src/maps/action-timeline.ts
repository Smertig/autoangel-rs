/** One of the clips that an action plays in a row. */
export interface ActionStep<Clip> {
  clip: Clip;
  /** Endless if negative. */
  loops: number;
}

export interface ActionMoment<Clip> {
  clip: Clip;
  /** Since the clip has begun. */
  seconds: number;
  /** How many times all the steps have been played. */
  round: number;
  step: number;
  loop: number;
  /** When the step begins in a round where every clip plays once: events of the action are timed so. */
  stepStart: number;
  /** The last frame stays from now on. */
  ended: boolean;
}

const times = (loops: number) => (loops < 0 ? Infinity : Math.max(1, loops));

/** What an action shows `time` seconds after its start; it repeats `loops` times, endlessly if negative. */
export function actionAt<Clip extends { duration: number }>(
  steps: ReadonlyArray<ActionStep<Clip>>, loops: number, time: number,
): ActionMoment<Clip> {
  // An endless clip without length is a pose that stays.
  const lengths = steps.map(({ clip, loops: own }) => (own < 0 ? Infinity : clip.duration * times(own)));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  // Without any length there is only a pose, however many times it repeats.
  const ended = total === 0 || time >= total * times(loops);
  const round = !ended ? Math.floor(time / total) : loops < 0 ? 0 : times(loops) - 1;
  let rest = ended ? total : Math.max(0, time - (round && round * total));
  let step = 0;
  let stepStart = 0;
  for (; step < steps.length - 1; step++) {
    if (rest < lengths[step]) break;
    rest -= lengths[step];
    stepStart += steps[step].clip.duration;
  }
  const { clip, loops: own } = steps[step];
  if (clip.duration === 0) return { clip, seconds: 0, round, step, loop: 0, stepStart, ended: ended || own < 0 };
  const loop = Math.min(Math.floor(rest / clip.duration), times(own) - 1);
  return { clip, seconds: Math.min(clip.duration, rest - loop * clip.duration), round, step, loop, stepStart, ended };
}
