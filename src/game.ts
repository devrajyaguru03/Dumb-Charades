export const rules = {
  rounds: 3,
  size: 10,
  durations: [30, 60, 90, 120],
  seconds: 90,
  countdown: 3,
  correct: 1,
  skip: 0,
  sensitivity: { Low: 22, Normal: 15, High: 11 },
  neutral: 7,
  hold: 120,
  handoff: 7000,
  calibration: 1500,
  cooldown: 600,
  feedback: 400,
};
export const total = rules.size * rules.rounds;
export const genres =
  "Action Comedy Romance Horror Thriller Drama Adventure Sci-Fi Mystery Fantasy Crime Animation Family Sports Historical".split(
    " ",
  );
export interface Movie {
  sourceUrl?: string;
  id: string;
  title: string;
  year: number;
  industry: "bollywood" | "hollywood";
  language: string;
  genres: string[];
  difficulty: string;
  plot: string;
  actingHints: string[];
  explanationHints: string[];
  forbiddenWords: string[];
}
export const defaults = {
  industry: "Mixed",
  genres: [] as string[],
  difficulty: "Random",
  mode: "Classic Acting",
};
export function filter(data: Movie[], f: typeof defaults) {
  const seen = new Set<string>();
  return data.filter((m) => {
    const key = m.title.toLowerCase() + m.year;
    if (
      seen.has(key) ||
      seen.has(m.id) ||
      (f.industry !== "Mixed" && m.industry !== f.industry.toLowerCase()) ||
      (f.difficulty !== "Random" && f.difficulty !== m.difficulty) ||
      (f.genres.length && !m.genres.some((g) => f.genres.includes(g)))
    )
      return false;
    seen.add(key).add(m.id);
    return true;
  });
}
export function select(
  pool: Movie[],
  recent: string[] = [],
  random = Math.random,
) {
  const shuffle = (a: Movie[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const all = shuffle(filter(pool, defaults));
  if (all.length < total) throw Error("Too few movies");
  const queue = (name: string) =>
    all
      .filter((m) => m.industry === name)
      .sort(
        (a, b) => Number(recent.includes(a.id)) - Number(recent.includes(b.id)),
      );
  const a = queue("bollywood"),
    b = queue("hollywood");
  return Array.from({ length: rules.rounds }, () =>
    shuffle(
      Array.from({ length: rules.size }, (_, i) => {
        const [x, y] = i % 2 ? [a, b] : [b, a];
        return (
          !x.length ||
          (recent.includes(x[0].id) && y.length && !recent.includes(y[0].id))
            ? y
            : x
        ).shift()!;
      }),
    ),
  ).flat();
}
type Phase =
  | "home"
  | "setup"
  | "instructions"
  | "calibration"
  | "countdown"
  | "playing"
  | "feedback"
  | "paused"
  | "handoff"
  | "finalResults"
  | "review";
export type Result = "Correct" | "Skipped" | "Unattempted";
export const initial = {
  phase: "home" as Phase,
  deck: [] as Movie[],
  answers: [] as Result[],
  round: 1,
  deadline: 0,
  left: 0,
  until: 0,
  duration: 0,
  motion: false,
};
type State = typeof initial;
type Action =
  | { type: "start"; deck: Movie[]; seconds: number; motion: boolean }
  | { type: "go"; phase: Phase }
  | { type: "enableMotion" }
  | { type: "touch" }
  | {
      type: "pause" | "resume" | "tick" | "Correct" | "Skipped" | "ready";
      now: number;
    };
export const score = (answers: Result[]) =>
  answers.reduce(
    (n, r) => n + (r === "Correct" ? rules.correct : rules.skip),
    0,
  );
export function reducer(s: State, a: Action): State {
  if (a.type === "go")
    return a.phase === "home" ? initial : { ...s, phase: a.phase };
  if (a.type === "start")
    return {
      ...initial,
      deck: a.deck,
      duration: a.seconds * 1000,
      motion: a.motion,
      phase: "calibration",
    };
  if (a.type === "enableMotion") return { ...s, motion: true };
  if (a.type === "touch") return { ...s, motion: false };
  if (s.phase === "handoff") {
    if (a.now < s.until || (s.motion ? a.type !== "ready" : a.type !== "tick"))
      return s;
    return {
      ...s,
      phase: "playing",
      round: s.round + 1,
      left: 0,
      deadline: a.now + s.duration,
    };
  }
  const end = s.round * rules.size;
  const finish = (): State => ({
    ...s,
    until: a.now + rules.handoff,
    phase: s.round === rules.rounds ? "finalResults" : "handoff",
    answers: s.answers.concat(
      Array(end - s.answers.length).fill("Unattempted"),
    ),
  });
  if (a.type === "ready" && s.phase === "calibration")
    return {
      ...s,
      phase: "countdown",
      until: a.now + rules.countdown * 1000 + 450,
    };
  if (a.type === "resume" && s.phase === "paused")
    return s.motion
      ? { ...s, phase: "calibration" }
      : { ...s, phase: "playing", deadline: a.now + s.left };
  if (s.phase === "countdown") {
    if (a.type === "pause")
      return { ...s, phase: "paused", left: s.left || s.duration };
    return a.now >= s.until
      ? { ...s, phase: "playing", deadline: a.now + (s.left || s.duration) }
      : s;
  }
  if (s.phase !== "playing" && s.phase !== "feedback") return s;
  if (s.phase === "feedback" && s.answers.length === end)
    return a.now >= s.until || a.type === "pause" ? finish() : s;
  if (a.now >= s.deadline) return finish();
  if (a.type === "pause")
    return { ...s, phase: "paused", left: s.deadline - a.now };
  if (s.phase === "feedback")
    return a.now >= s.until ? { ...s, phase: "playing" } : s;
  if (a.type === "Correct" || a.type === "Skipped")
    return {
      ...s,
      answers: [...s.answers, a.type],
      phase: "feedback",
      until: a.now + rules.feedback,
    };
  return s;
}
