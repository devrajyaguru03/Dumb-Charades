import fs from "node:fs";
for (const industry of ["bollywood", "hollywood"]) {
  const records = fs
    .readFileSync("scripts/" + industry + ".txt", "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const [title, meta, plot, hints, word, plex] = line.split("|");
      const [year, d, ...genres] = meta.split(" ");
      return {
        id: industry + "-" + year + "-" + title,
        title,
        ...(plex
          ? {
              sourceUrl: "https://watch.plex.tv/" + plex,
            }
          : {}),
        industry,
        year: +year,
        language: industry === "bollywood" ? "Hindi" : "English",
        genres,
        difficulty: { e: "Easy", m: "Medium", h: "Hard" }[d],
        plot: plot.replaceAll("/", " ") + ".",
        explanationHints: plot.split("/"),
        actingHints: hints.split(","),
        forbiddenWords: [title, word],
      };
    });
  fs.writeFileSync(
    "public/data/" + industry + ".json",
    JSON.stringify(records, null, 2),
  );
}
