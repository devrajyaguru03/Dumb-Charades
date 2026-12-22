import { awardFor, shareScore } from "./awards";
import { total } from "./game";

export const gameUrl = "https://playcineflip.vercel.app";

// Export without points for the static social image. Scores stay on the device.
export async function renderCard(points?: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas unavailable");
  const ghost = new Image(440, 440);
  ghost.src = "/ghost.svg";
  await Promise.all([
    ghost.decode(),
    document.fonts.load('900 100px "Outfit Variable"'),
  ]);
  const glow = c.createRadialGradient(305, 270, 20, 400, 300, 790);
  glow.addColorStop(0, "#7431ca");
  glow.addColorStop(0.52, "#29104e");
  glow.addColorStop(1, "#090717");
  c.fillStyle = glow;
  c.fillRect(0, 0, 1200, 630);
  for (let i = 0; i < 90; i++) {
    c.fillStyle = "rgba(205,180,255,.4)";
    c.beginPath();
    c.arc((i * 193) % 1200, (i * i * 43) % 630, 1 + (i % 2), 0, Math.PI * 2);
    c.fill();
  }
  c.save();
  c.translate(285, 313);
  c.rotate(-0.32);
  c.strokeStyle = "#cd9cff66";
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(0, 0, 264, 117, 0, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  for (const [x, y, r, color] of [
    [105, 138, 30, "#35e7ff"],
    [455, 91, 21, "#ffa4df"],
    [475, 500, 33, "#ffcf78"],
    [81, 483, 18, "#f689cd"],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y);
    c.quadraticCurveTo(x, y, x, y - r);
    c.fill();
  }
  c.drawImage(ghost, 65, 90, 440, 440);
  c.textAlign = "center";
  c.textBaseline = "middle";
  const line = (
    s: string,
    y: number,
    size: number,
    color: string,
    weight = 900,
  ) => {
    c.font = weight + " " + size + 'px "Outfit Variable", sans-serif';
    c.fillStyle = color;
    c.fillText(s, 820, y, 665);
  };
  c.save();
  c.translate(820, points === undefined ? 244 : 115);
  c.transform(1, -0.06, -0.13, 1, 0, 0);
  c.font = "900 " + (points === undefined ? 139 : 75) + 'px "Outfit Variable"';
  c.letterSpacing = "-4px";
  const w = c.measureText("CINE").width,
    v = c.measureText("FLIP").width;
  c.shadowColor = "#561cb0";
  c.shadowOffsetY = 7;
  c.fillStyle = "#fff";
  c.fillText("CINE", -v / 2, 0);
  c.fillStyle = "#c18aff";
  c.fillText("FLIP", w / 2, 0);
  c.restore();
  if (points === undefined) {
    line("MOVIE CHARADES", 112, 31, "#58e9ff", 700);
    line("Lights. Camera. Guess!", 374, 49, "#faf6ff", 700);
  } else {
    line(points + "/" + total, 254, 154, "#fff");
    line(awardFor(points).title, 372, 49, "#65e9ff");
    line("Can you beat my score?", 443, 34, "#eadcfc", 600);
  }
  line(
    new URL(gameUrl).host,
    points === undefined ? 493 : 536,
    32,
    "#cfadff",
    600,
  );
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], "cineflip.png", { type: "image/png" }))
          : reject(Error("Image export failed")),
      "image/png",
    ),
  );
}

export async function sendScore(
  points: number,
  card: File | null,
  api: Pick<Navigator, "share" | "canShare" | "clipboard"> = navigator,
) {
  const text = shareScore(points, gameUrl);
  try {
    if (api.share) {
      const data: ShareData = { text };
      if (card && api.canShare?.({ files: [card] })) data.files = [card];
      await api.share(data);
      return "";
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return "";
  }
  try {
    await api.clipboard.writeText(text);
    return "Score and link copied!";
  } catch {
    return text;
  }
}
