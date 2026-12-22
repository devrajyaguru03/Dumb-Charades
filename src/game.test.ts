import { test, expect } from "vitest";
import {
  defaults,
  filter,
  initial,
  reducer,
  select,
  score,
  type Movie,
} from "./game";
import { Gesture, gravityPitch, pitch, wrap } from "./useMotionControls";
import bol from "../public/data/bollywood.json";
import hol from "../public/data/hollywood.json";
const movies = [...bol, ...hol] as Movie[];
test("industry and difficulty", () =>
  expect(
    filter(movies, {
      ...defaults,
      industry: "Bollywood",
      difficulty: "Easy",
    }).every((m) => m.difficulty === "Easy" && m.industry === "bollywood"),
  ).toBe(true));
test("OR genres", () =>
  expect(filter(movies, { ...defaults, genres: ["Action", "Comedy"] })).toEqual(
    movies.filter(
      (m) => m.genres.includes("Action") || m.genres.includes("Comedy"),
    ),
  ));
test("unique titles and IDs", () =>
  expect(new Set(select([...movies, ...movies]).map((m) => m.id)).size).toBe(
    30,
  ));
test("seed changes shuffle", () =>
  expect(select(movies, [], () => 0)).not.toEqual(
    select(movies, [], () => 0.7),
  ));
test("five each per round", () => {
  const a = select(movies);
  for (let i = 0; i < 30; i += 10)
    expect(
      a.slice(i, i + 10).filter((m) => m.industry === "bollywood"),
    ).toHaveLength(5);
});
test("fills shortage", () =>
  expect(select(movies.slice(100))).toHaveLength(30));
test("rejects too few", () =>
  expect(() => select(movies.slice(0, 29))).toThrow());
test("recent titles avoided", () => {
  const ids = select(movies).map((m) => m.id);
  expect(select(movies, ids).every((m) => !ids.includes(m.id))).toBe(true);
});
const start = {
  type: "start" as const,
  seconds: 90,
  deck: select(movies),
  motion: false,
};
const countdown = reducer(reducer(initial, start), { type: "ready", now: 0 });
const game = reducer(countdown, { type: "tick", now: 3450 });
const hit = reducer(game, { type: "Correct", now: 4000 });
test("deadline starts after countdown", () =>
  expect(game.deadline).toBe(93450));
test("score and feedback guard", () =>
  expect(score(reducer(hit, { type: "Correct", now: 4100 }).answers)).toBe(1));
test("skip scores zero", () =>
  expect(score(reducer(game, { type: "Skipped", now: 5000 }).answers)).toBe(0));
test("tenth ends round", () =>
  expect(
    reducer(
      { ...hit, answers: Array(10).fill("Correct") },
      { type: "tick", now: 4500 },
    ).phase,
  ).toBe("handoff"));
test("expired answers rejected", () => {
  const s = reducer(game, { type: "Correct", now: 93450 });
  expect(s.answers).toEqual(Array(10).fill("Unattempted"));
  expect(reducer(s, { type: "tick", now: 94000 })).toBe(s);
});
test("pause freezes", () => {
  const s = reducer(game, { type: "pause", now: 5000 });
  expect(reducer(s, { type: "resume", now: 10000 }).deadline).toBe(98450);
});
test("reset", () =>
  expect(reducer(hit, start)).toEqual(reducer(initial, start)));
test("both landscape directions", () => {
  expect(pitch(0, 45, 90)).toBeCloseTo(-45);
  expect(pitch(180, -45, 270)).toBeCloseTo(45);
  expect(wrap(-358)).toBe(2);
});
test("threshold hold, duplicates and neutral recovery", () => {
  const g = new Gesture();
  g.feed(0, 0);
  g.feed(14, 50);
  expect(g.feed(-15, 210)).toBeUndefined();
  expect(g.feed(-15, 360)).toBe("Correct");
  expect(g.feed(-15, 1000)).toBeUndefined();
  g.feed(7, 1050);
  g.feed(15, 1200);
  expect(g.feed(15, 1400)).toBe("Skipped");
});
test("rotation around screen normal does not manufacture a tilt", () => {
  expect(pitch(90, 0, 90)).toBeCloseTo(0);
  expect(pitch(0, -90, 0)).toBeCloseTo(0);
});
test("gravity rejects acceleration spikes and detects both directions", () => {
  expect(gravityPitch(0, 0, 20)).toBeNaN();
  expect(gravityPitch(6.93, 0, -6.93)).toBeCloseTo(45);
  expect(gravityPitch(-6.93, 0, 6.93)).toBeCloseTo(-45);
});
test("stale tilt and short spikes cannot score", () => {
  const g = new Gesture();
  g.feed(0, 0);
  g.feed(50, 20);
  expect(g.feed(51, 700)).toBeUndefined();
  g.feed(0, 720);
  g.feed(-55, 760);
  expect(g.feed(0, 820)).toBeUndefined();
});
test("last timeout goes straight to combined results", () => {
  const result = reducer(
    { ...game, round: 3, answers: Array(21).fill("Correct") },
    { type: "tick", now: game.deadline },
  );
  expect(result.phase).toBe("finalResults");
  expect(result.answers).toHaveLength(30);
  expect(score(result.answers)).toBe(21);
});
test("last feedback goes straight to combined results", () => {
  expect(
    reducer(
      { ...hit, round: 3, answers: Array(30).fill("Skipped") },
      { type: "tick", now: hit.until },
    ).phase,
  ).toBe("finalResults");
});
test.each([
  [11, 14],
  [15, 18],
  [22, 25],
])("sensitivity %i requires an intentional tilt", (threshold, angle) => {
  const gesture = new Gesture(threshold);
  gesture.feed(0, 0);
  gesture.feed(threshold - 1, 20);
  expect(gesture.feed(-angle, 190)).toBeUndefined();
  expect(gesture.feed(-angle, 350)).toBe("Correct");
  expect(gesture.feed(-angle, 950)).toBeUndefined();
});
test("feedback lasts 400ms", () => {
  expect(reducer(hit, { type: "tick", now: 4399 }).phase).toBe("feedback");
  expect(reducer(hit, { type: "tick", now: 4400 }).phase).toBe("playing");
});
test("touch handoff starts exactly after seven seconds", () => {
  const gap = reducer(game, { type: "tick", now: game.deadline });
  expect(reducer(gap, { type: "tick", now: gap.until - 1 })).toBe(gap);
  expect(gap.until - game.deadline).toBe(7000);
  expect(reducer(gap, { type: "tick", now: gap.until })).toMatchObject({
    phase: "playing",
    round: 2,
    deadline: gap.until + 90000,
  });
});
test("motion handoff waits for steady input without spending playing time", () => {
  const gap = reducer(
    { ...game, motion: true },
    { type: "tick", now: game.deadline },
  );
  expect(reducer(gap, { type: "ready", now: gap.until - 1 })).toBe(gap);
  expect(reducer(gap, { type: "tick", now: gap.until + 2000 })).toBe(gap);
  expect(reducer(gap, { type: "ready", now: gap.until + 3000 })).toMatchObject({
    phase: "playing",
    round: 2,
    deadline: gap.until + 93000,
  });
});
test("small movements, hold duration and cooldown", () => {
  const g = new Gesture();
  g.feed(0, 0);
  g.feed(-6, 100);
  g.feed(-15, 200);
  expect(g.feed(-15, 319)).toBeUndefined();
  expect(g.feed(-15, 320)).toBe("Correct");
  g.feed(0, 500);
  g.feed(17, 650);
  expect(g.feed(17, 800)).toBeUndefined();
  g.feed(17, 920);
  expect(g.feed(17, 1040)).toBe("Skipped");
});
