import { total } from "./game";

const awards = [
  [3, "Popcorn Expert", "Came for the snacks.", "popcorn"],
  [7, "Weekend Watcher", "Your watchlist is calling.", "popcorn"],
  [11, "Movie Rookie", "Your cinematic journey begins.", "popcorn"],
  [15, "Drama Master", "A little filmy, a lot of fun.", "shades"],
  [19, "Movie Buff", "You know your movies!", "shades"],
  [23, "Blockbuster Brain", "Box office material.", "shades"],
  [26, "Cinema Royalty", "Born for the big screen.", "crown"],
  [29, "Legendary Cinephile", "You've watched almost everything.", "crown"],
  [total, "Ultimate CineFlip Champion", "Cinema itself bows to you.", "gold"],
] as const;

export function awardFor(points: number) {
  const [, title, message, look] = awards.find(([limit]) => points <= limit)!;
  return { title, message, look };
}

export function shareScore(points: number, url: string) {
  return `🎬 I scored ${points}/${total} on CineFlip!\n🏆 ${awardFor(points).title}\n\nCan you beat my score?\n${url}`;
}
