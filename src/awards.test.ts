import { test, expect } from "vitest";
import { awardFor, shareScore } from "./awards";

test("all 31 scores earn the right title and mascot", () => {
  const tiers = [
    [0, 3, "Popcorn Expert", "popcorn"],
    [4, 7, "Weekend Watcher", "popcorn"],
    [8, 11, "Movie Rookie", "popcorn"],
    [12, 15, "Drama Master", "shades"],
    [16, 19, "Movie Buff", "shades"],
    [20, 23, "Blockbuster Brain", "shades"],
    [24, 26, "Cinema Royalty", "crown"],
    [27, 29, "Legendary Cinephile", "crown"],
    [30, 30, "Ultimate CineFlip Champion", "gold"],
  ] as const;
  for (const [first, last, title, look] of tiers)
    for (let n: number = first; n <= last; n++)
      expect(awardFor(n)).toMatchObject({ title, look });
});
test("share includes the game, title, score and current origin", () => {
  const text = shareScore(25, "https://example.org");
  for (const part of [
    "CineFlip",
    "Cinema Royalty",
    "25/30",
    "Can you beat my score?",
    "https://example.org",
  ])
    expect(text).toContain(part);
});
