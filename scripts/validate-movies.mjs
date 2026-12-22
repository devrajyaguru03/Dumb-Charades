import fs from "node:fs";
import assert from "node:assert/strict";
const ids = new Set(),
  keys = new Set(),
  seen = new Map();
for (const industry of ["bollywood", "hollywood"]) {
  const movies = JSON.parse(
    fs.readFileSync("public/data/" + industry + ".json"),
  );
  const counts = {};
  for (const m of movies) {
    const check = (ok) => assert(ok, "Invalid record " + m.title);
    const valid = (s, max = 90) =>
      typeof s === "string" && s.trim().length && s.length <= max;
    const key = m.title?.toLowerCase().trim() + m.year;
    check(
      valid(m.id) &&
        valid(m.title) &&
        !ids.has(m.id) &&
        !keys.has(key) &&
        m.industry === industry &&
        valid(m.language),
    );
    ids.add(m.id);
    keys.add(key);
    check(
      Number.isInteger(m.year) &&
        m.year >= 1888 &&
        m.year <= new Date().getFullYear() &&
        valid(m.plot, 260) &&
        m.plot.length >= 55,
    );
    check(
      ["Easy", "Medium", "Hard"].includes(m.difficulty) &&
        Array.isArray(m.genres) &&
        m.genres.length,
    );
    for (const g of m.genres)
      check(
        "Action Comedy Romance Horror Thriller Drama Adventure Sci-Fi Mystery Fantasy Crime Animation Family Sports Historical"
          .split(" ")
          .includes(g),
      );
    for (const g of [m.difficulty, ...m.genres])
      counts[g] = (counts[g] || 0) + 1;
    for (const list of [m.actingHints, m.explanationHints, m.forbiddenWords]) {
      check(
        Array.isArray(list) &&
          new Set(list).size === list.length &&
          (list === m.forbiddenWords
            ? list.length >= 2 && list.length <= 5
            : list.length === 3),
      );
      for (const hint of list) {
        check(valid(hint));
        if (list !== m.forbiddenWords) {
          const k = hint.trim().toLowerCase();
          seen.set(k, (seen.get(k) || 0) + 1);
          check(seen.get(k) < 4);
        }
      }
    }
  }
  console.log(industry, movies.length, counts);
}
