import { expect, test, vi } from "vitest";
import { gameUrl, sendScore } from "./share";
function browser() {
  const writeText = vi.fn();
  return {
    share: vi.fn(),
    canShare: vi.fn(() => true),
    clipboard: { writeText } as unknown as Clipboard,
  };
}
const image = new File(["score"], "cineflip.png", { type: "image/png" });
test("share the card and challenge with the production URL", async () => {
  const api = browser();
  await sendScore(25, image, api);
  const data = api.share.mock.calls[0][0];
  expect(data.files).toEqual([image]);
  expect(data.text).toContain("Cinema Royalty");
  expect(data.text).toContain(gameUrl);
});
test("text-only sharing works without file support", async () => {
  const api = browser();
  api.canShare.mockReturnValue(false);
  await sendScore(25, image, api);
  expect(api.share).toHaveBeenCalledWith({
    text: expect.stringContaining("25/30"),
  });
});
test("cancel does not overwrite clipboard", async () => {
  const api = browser();
  api.share.mockRejectedValue({ name: "AbortError" });
  expect(await sendScore(25, image, api)).toBe("");
  expect(api.clipboard.writeText).not.toHaveBeenCalled();
});
test("unavailable share falls back to copy or selectable text", async () => {
  const api = browser();
  api.share.mockRejectedValue(new Error());
  await sendScore(25, null, api);
  expect(api.clipboard.writeText).toHaveBeenCalledWith(
    expect.stringContaining(gameUrl),
  );
  vi.mocked(api.clipboard.writeText).mockRejectedValue(new Error());
  expect(await sendScore(25, null, api)).toContain("25/30");
});
