import {
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
  useReducer,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Settings,
  ArrowLeft,
  Play,
  CircleHelp,
  Timer,
  Clapperboard,
  Layers,
  Trophy,
  Pause,
  ArrowDown,
  ArrowUp,
  Check,
  FastForward,
  Popcorn,
  Film,
  Shuffle,
  Ticket,
  Share2,
  RotateCcw,
  Star,
  Smartphone,
  Drama,
  Speech,
  Zap,
} from "lucide-react";
import {
  rules,
  defaults,
  filter,
  select,
  reducer,
  initial,
  score,
  genres,
  total,
  type Movie,
  type Result,
} from "./game";
import { useFullscreen } from "./fullscreen";
import { allow, useMotionControls } from "./useMotionControls";
import "@fontsource-variable/outfit/index.css";
import "./style.css";
const prefs = {
  sound: true,
  vibration: true,
  motion: matchMedia("(pointer:coarse)").matches,
  reverse: false,
  reduced: false,
  duration: rules.seconds,
  best: -1,
  recent: [] as string[],
  filters: defaults,
};
function load() {
  try {
    const p = JSON.parse(localStorage.phantom);
    if (
      ["Mixed", "Bollywood", "Hollywood"].includes(p.filters.industry) &&
      modes.includes(p.filters.mode) &&
      ["Easy", "Medium", "Hard", "Random"].includes(p.filters.difficulty) &&
      p.best >= -1 &&
      p.best <= total &&
      Object.keys(prefs).every(
        (k) => typeof p[k] === typeof prefs[k as keyof typeof prefs],
      ) &&
      Array.isArray(p.recent) &&
      rules.durations.includes(p.duration) &&
      Number.isInteger(p.best) &&
      Array.isArray(p.filters.genres) &&
      p.filters.genres.every((x: string) => genres.includes(x)) &&
      ["industry", "mode", "difficulty"].every(
        (k) => typeof p.filters[k] === "string",
      )
    )
      return p as typeof prefs;
  } catch {}
  return prefs;
}
let ctx: AudioContext;
function cue(p: typeof prefs, notes: number[], buzz = 0) {
  try {
    if (p.vibration && buzz) navigator.vibrate?.(buzz);
    if (!p.sound || !window.AudioContext) return;
    ctx ??= new AudioContext();
    void ctx.resume().catch(() => {});
    notes.forEach((hz, i) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime + i * 0.075;
      o.type = "triangle";
      o.frequency.value = hz;
      o.connect(g).connect(ctx.destination);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.145);
      o.start(t);
      o.stop(t + 0.2);
    });
  } catch {}
}
const mascot = <img className="ghost" alt="Phantom" src="/ghost.svg" />;
const catalogue = Promise.all(
  ["bollywood", "hollywood"].map((x) =>
    fetch("/data/" + x + ".json").then((r) => r.json()),
  ),
).then((a) => a.flat() as Movie[]);
const modes = ["Classic Acting", "Explain the Plot", "Mixed Madness"];
function MovieTitle({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!,
      box = node.parentElement!,
      board = box.parentElement!;
    function fit() {
      const limit =
        board.clientHeight -
        board.querySelector("header")!.offsetHeight -
        board.lastElementChild!.clientHeight -
        parseFloat(getComputedStyle(board).paddingTop) -
        parseFloat(getComputedStyle(board).paddingBottom) -
        6;
      let min = 16,
        max = Math.min(innerWidth * 0.135, innerHeight * 0.21, 138);
      while (max - min > 1) {
        const mid = (min + max) / 2;
        node.style.fontSize = mid + "px";
        if (box.scrollHeight > limit || node.scrollWidth > node.clientWidth)
          max = mid;
        else min = mid;
      }
      node.style.fontSize = Math.floor(min) + "px";
    }
    const observer = new ResizeObserver(fit);
    observer.observe(board);
    fit();
    document.fonts.ready.then(() => {
      if (node.isConnected) fit();
    });
    return () => observer.disconnect();
  }, [title]);
  return <h2 ref={ref}>{title}</h2>;
}
function App() {
  const [p, save] = useState(load),
    [f, set] = useState(p.filters),
    [data, fill] = useState<Movie[]>([]),
    [error, fail] = useState(false);
  const [s, d] = useReducer(reducer, initial),
    [now, time] = useState(0),
    [modal, show] = useState(false),
    [help, tell] = useState(false),
    [denied, deny] = useState(false),
    [record, mark] = useState(false),
    [message, say] = useState("");
  const [promptMotion, prompt] = useState(false);
  const [portrait, rotate] = useState(innerHeight > innerWidth);
  const { phase: q, answers: a, round: r, deck } = s,
    n = a.length,
    points = score(a),
    practice = q === "calibration",
    live = q === "playing",
    paused = q === "paused",
    count = q === "countdown",
    feedback = q === "feedback",
    handoff = q === "handoff",
    final = q === "finalResults";
  const go = (phase: typeof q) => d({ type: "go", phase });
  const act = (
    type: "Correct" | "Skipped" | "pause" | "resume" | "ready" | "tick",
  ) => d({ type, now: performance.now() });
  const fullscreen = useFullscreen();
  const completed = useRef<Movie[] | null>(null);
  const pause = () => {
    if (paused) void fullscreen.enter();
    act(paused ? "resume" : "pause");
  };
  const status = useMotionControls(
    s.motion && (live || practice) && !portrait,
    practice,
    p.reverse,
    act,
    () => act("pause"),
  );
  const seconds = Math.max(0, Math.ceil((s.deadline - now) / 1000)),
    digit = Math.max(0, Math.ceil((s.until - now - 450) / 1000));
  useEffect(() => {
    catalogue.then(fill).catch(() => fail(true));
  }, []);
  useEffect(() => {
    try {
      localStorage.phantom = JSON.stringify(p);
    } catch {}
  }, [p]);
  useEffect(() => {
    function resize() {
      const vertical = innerHeight > innerWidth;
      rotate(vertical);
      if (vertical && s.motion) act("pause");
    }
    function hide() {
      if (document.hidden) act("pause");
    }
    function key(e: KeyboardEvent) {
      if (
        (paused && s.motion && portrait) ||
        help ||
        promptMotion ||
        modal ||
        !["Space", "ArrowDown", "ArrowUp"].includes(e.code) ||
        !(paused || live || feedback)
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Space") pause();
      else if (live) act(e.code === "ArrowDown" ? "Correct" : "Skipped");
    }
    window.addEventListener("keydown", key);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [q, help, modal, s.motion, promptMotion, portrait]);
  useEffect(() => {
    if (!(count || live || feedback)) return;
    let previous = -1;
    const tick = () => {
      const t = performance.now();
      const value = Math.ceil(
        ((count ? s.until - 450 : s.deadline) - t) / 1000,
      );
      if (value !== previous) {
        time(t);
        previous = value;
      }
      if (t >= (live ? s.deadline : s.until)) d({ type: "tick", now: t });
    };
    tick();
    const timer = setInterval(tick, 50);
    return () => clearInterval(timer);
  }, [q]);
  useEffect(() => {
    if (count) cue(p, digit ? [440] : [660, 880], 30);
    if (live && seconds > 0 && seconds <= 10) cue(p, [1100]);
  }, [count ? digit : live && seconds <= 10 ? seconds : -1, q]);
  useEffect(() => {
    if (feedback)
      cue(p, a.at(-1) === "Correct" ? [880, 1320, 1760] : [660, 330], 55);
    if (handoff) cue(p, [660, 880]);
    if (final && completed.current !== deck) {
      completed.current = deck;
      const best = points > p.best;
      mark(best);
      save({
        ...p,
        best: Math.max(points, p.best),
        recent: deck.map((m) => m.id),
      });
      cue(p, best ? [660, 880, 1100, 1320, 1760] : [660, 880, 1320]);
    }
    if (final || q === "home" || q === "setup") void fullscreen.leave();
  }, [q]);
  async function start(test = false, touch = false, approved = false) {
    if (!test && !touch && p.motion && !approved) {
      void fullscreen.enter();
      prompt(true);
      return;
    }
    const motion = !touch && (test || p.motion) && (await allow());
    prompt(false);
    deny(!touch && (test || p.motion) && !motion);
    if (test) {
      d({ type: "start", deck: [], seconds: p.duration, motion });
      return;
    }
    save({ ...p, filters: f });
    say("");
    d({
      type: "start",
      deck: select(filter(data, f), p.recent),
      seconds: p.duration,
      motion,
    });
    if (!motion && (touch || !p.motion)) ready(true);
  }
  function ready(touch = false) {
    if (touch) d({ type: "touch" });
    time(performance.now());
    act("ready");
    void fullscreen.enter();
  }
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [q, help, promptMotion]);
  const back = (fn = () => go("home")) => (
    <button aria-label="Back" className="icon" onClick={fn}>
      <ArrowLeft />
    </button>
  );
  const toggle = (
    k: "sound" | "motion" | "vibration" | "reverse" | "reduced",
    label: string,
  ) => (
    <button
      key={k}
      role="switch"
      aria-checked={p[k]}
      onClick={() => save({ ...p, [k]: !p[k] })}
    >
      {label}
      <i />
    </button>
  );
  const settings = modal && (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={() => show(false)}
    >
      <h2>Settings</h2>
      {toggle("sound", "Sound effects")}
      {toggle("vibration", "Vibration")}
      {toggle("motion", "Motion controls")}
      {toggle("reverse", "Reverse tilt direction")}
      {toggle("reduced", "Reduced animations")}
      <h3>Round duration</h3>
      <div className="flex gap-1">
        {rules.durations.map((duration) => (
          <button
            key={duration}
            aria-pressed={p.duration === duration}
            onClick={() => save({ ...p, duration })}
          >
            {duration}s
          </button>
        ))}
      </div>
      <button
        onClick={() =>
          confirm("Clear your best score?") && save({ ...p, best: -1 })
        }
      >
        Reset personal best
      </button>
      <button className="primary" onClick={() => show(false)}>
        Done
      </button>
    </dialog>
  );
  const stats = (list: Result[]) => (
    <p>
      {score(list)} correct · {list.filter((x) => x === "Skipped").length}{" "}
      skipped · {list.filter((x) => x === "Unattempted").length} unattempted
    </p>
  );
  function screenUI() {
    if (promptMotion)
      return (
        <section>
          {mascot}
          <h2>Play with tilt?</h2>
          <p>
            Allow motion access to detect a downward tilt for correct guesses
            and an upward tilt to skip. Readings stay on this device. If your
            browser asks, choose Allow.
          </p>
          <button className="primary" onClick={() => start(false, false, true)}>
            Allow Motion
          </button>
          <button onClick={() => start(false, true)}>Use Touch Controls</button>
          <button
            onClick={() => {
              prompt(false);
              if (!paused) void fullscreen.leave();
            }}
          >
            Back
          </button>
        </section>
      );
    if (q === "home")
      return (
        <section className="home">
          <button
            className="gear icon"
            aria-label="Settings"
            onClick={() => show(true)}
          >
            <Settings />
          </button>
          <div className="art">
            <div className="orbit" />
            <Film />
            <Ticket />
            <Zap />
            <Star />
            {mascot}
          </div>
          <h1>
            Phantom<span>Charades</span>
          </h1>
          <p className="tag">Lights. Camera. Guess!</p>
          <div className="facts">
            <div>
              <Layers />3 rounds
            </div>
            <div>
              <Clapperboard />
              30 movies
            </div>
            <div>
              <Timer />
              {p.duration}s / round
            </div>
          </div>
          <button className="primary" onClick={() => go("setup")}>
            <Play fill="currentColor" />
            Let's Play
          </button>
          <button onClick={() => go("instructions")}>
            <CircleHelp />
            How to Play
          </button>
          {p.best >= 0 && (
            <small>
              <Trophy /> Personal best · {p.best}/30
            </small>
          )}
          {settings}
        </section>
      );
    if (q === "setup") {
      const pool = filter(data, f);
      function options(
        key: "industry" | "difficulty" | "mode",
        labels: string[],
        desc: string[] = [],
      ) {
        return (
          <div className={"options " + key}>
            {labels.map((x, i) => {
              const Icon = (
                key === "mode"
                  ? [Drama, Speech, Shuffle]
                  : [Popcorn, Film, Shuffle]
              )[i];
              return (
                <button
                  key={x}
                  aria-pressed={f[key] === x}
                  onClick={() => set({ ...f, [key]: x })}
                >
                  {key !== "difficulty" && <Icon />}
                  {x}
                  {desc[i] && <small>{desc[i]}</small>}
                </button>
              );
            })}
          </div>
        );
      }
      return (
        <section className="setup">
          {back()}
          <h2>Build Your Game</h2>
          <h3>Movie industry</h3>
          {options("industry", ["Bollywood", "Hollywood", "Mixed"])}
          <h3>Genres</h3>
          <div className="flex flex-wrap gap-2">
            {["All Genres", ...genres].map((g, i) => {
              const on = i ? f.genres.includes(g) : !f.genres.length;
              return (
                <button
                  className="chip"
                  key={g}
                  aria-pressed={on}
                  onClick={() =>
                    set({
                      ...f,
                      genres: !i
                        ? []
                        : on
                          ? f.genres.filter((x) => x !== g)
                          : [...f.genres, g],
                    })
                  }
                >
                  {g}
                </button>
              );
            })}
          </div>
          <h3>Difficulty</h3>
          {options(
            "difficulty",
            ["Easy", "Medium", "Hard", "Random"],
            ["Big hits", "Fan picks", "Deep cuts", "All levels"],
          )}
          <h3>Game mode</h3>
          {options("mode", modes, [
            "Act silently",
            "Describe without banned words",
            "Alternate each movie",
          ])}
          <h3>Controls</h3>
          {toggle("motion", "Motion controls")}
          <footer>
            {error ? (
              <button onClick={() => location.reload()}>
                Retry loading movies
              </button>
            ) : !data.length ? (
              "Loading movies…"
            ) : (
              <>
                {pool.length} movies available{" "}
                {pool.length < total ? (
                  <>
                    <p>Choose at least 30 to play.</p>
                    <button onClick={() => set({ ...defaults, mode: f.mode })}>
                      Broaden all filters
                    </button>
                  </>
                ) : (
                  <button className="primary" onClick={() => start()}>
                    Start Game <Play />
                  </button>
                )}
              </>
            )}
          </footer>
        </section>
      );
    }
    if (q === "instructions" || help)
      return (
        <section>
          {back(() => (help ? tell(false) : go("home")))}
          <h2>How to Play</h2>
          {[
            "Turn your phone sideways.",
            "Hold it at your forehead, facing friends.",
            "Friends act silently or explain without banned words.",
            "Tilt down for a correct guess.",
            "Tilt up to skip.",
            "Return upright before your next tilt.",
          ].map((x, i) => {
            const Icon = [
              Smartphone,
              Smartphone,
              Drama,
              ArrowDown,
              ArrowUp,
              RotateCcw,
            ][i];
            return (
              <article key={x}>
                <Icon
                  className={
                    i < 2 ? "rotate-90" : i === 3 ? "down" : i === 4 ? "up" : ""
                  }
                />
                {x}
              </article>
            );
          })}
          <p>
            Motion access lets the phone sense tilts locally. Tap Correct or
            Skip, or use ↓ and ↑. Space pauses or resumes.
          </p>
          {help ? (
            <button onClick={() => tell(false)}>Back to pause</button>
          ) : (
            <>
              <button className="primary" onClick={() => start(true)}>
                Try Motion Controls
              </button>
              <button
                onClick={() => {
                  save({ ...p, motion: false });
                  go("setup");
                }}
              >
                Use Touch Controls
              </button>
            </>
          )}
        </section>
      );
    if (practice) {
      const test = !deck.length;
      return (
        <section className="calibrate">
          <h2>
            {denied
              ? "Motion unavailable"
              : portrait
                ? "Rotate your phone"
                : "Hold your phone against your forehead"}
          </h2>
          {portrait && !denied && <Smartphone className="spin" />}
          <p>
            {denied
              ? "Check browser permissions and HTTPS, or play with touch."
              : "Motion senses your guesses. Tilt down for correct, up to skip, then return upright."}
          </p>
          {denied && (
            <button
              onClick={async () => {
                if (await allow()) {
                  deny(false);
                  d({ type: "enableMotion" });
                }
              }}
            >
              Retry motion permission
            </button>
          )}
          {s.motion && !portrait && (
            <>
              <h2 aria-live="polite">{status}</h2>
              <button
                className="primary"
                disabled={!status.startsWith("Ready")}
                onClick={() => {
                  if (test) {
                    save({ ...p, motion: true });
                    go("setup");
                  } else ready();
                }}
              >
                Start Playing
              </button>
            </>
          )}
          <button
            onClick={() => {
              if (test) {
                save({ ...p, motion: false });
                go("setup");
              } else ready(true);
            }}
          >
            Use Touch Controls
          </button>
          <button
            onClick={() => {
              if (test || (!n && !s.left) || confirm("Leave this game?"))
                go("home");
            }}
          >
            Exit to Home
          </button>
        </section>
      );
    }
    if (count)
      return (
        <section>
          {mascot}
          <h3 className="text-center!">Round {r} / 3</h3>
          <strong key={digit}>{digit || "GO!"}</strong>
        </section>
      );
    if (feedback) {
      const ok = a.at(-1) === "Correct";
      return (
        <div className={"flash " + (ok ? "yes" : "no")}>
          {ok ? <Check /> : <FastForward />}
          {ok ? "+1" : "Skipped"}
        </div>
      );
    }
    if (live) {
      const m = deck[n],
        acting = f.mode === modes[0] || (f.mode === modes[2] && n % 2 === 0);
      return (
        <div className="board">
          <header>
            Round {r}/3
            <b className={seconds <= 10 ? "warn" : ""}>
              {String(Math.floor(seconds / 60)).padStart(2, "0")}:
              {String(seconds % 60).padStart(2, "0")}
            </b>
            <span>
              {(n % 10) + 1}/10　★ {points}
            </span>
            <button aria-label="Pause" className="icon" onClick={pause}>
              <Pause />
            </button>
          </header>
          <div className="movie">
            <label>{acting ? "Act it out" : "Explain the plot"}</label>
            <MovieTitle title={m.title} />
            <small className="capitalize">
              {m.industry} · {m.genres[0]} · {m.year}
            </small>
            <p>{acting ? m.actingHints.join("　•　") : m.plot}</p>
            {!acting && <em>Avoid saying {m.forbiddenWords.join(", ")}</em>}
          </div>
          <div className="flex gap-3">
            <button className="yes" onClick={() => act("Correct")}>
              <ArrowDown />
              Correct
            </button>
            <button className="no" onClick={() => act("Skipped")}>
              <ArrowUp />
              Skip
            </button>
          </div>
        </div>
      );
    }
    if (paused && s.motion && portrait)
      return (
        <section>
          <Smartphone className="spin" />
          <h2>Rotate your phone</h2>
          <p>
            Round paused. Turn sideways to recalibrate or keep playing here.
          </p>
          <button
            className="primary"
            onClick={() => {
              d({ type: "touch" });
              pause();
            }}
          >
            Use Touch Controls
          </button>
          <button onClick={() => confirm("Leave this game?") && go("home")}>
            Exit to Home
          </button>
        </section>
      );
    if (paused)
      return (
        <section>
          <h2>Paused</h2>
          {!fullscreen.full && (
            <>
              <button onClick={() => fullscreen.enter()}>
                Enter fullscreen
              </button>
              {fullscreen.failed && (
                <p>
                  Fullscreen unavailable. Add this game to your Home Screen and
                  open it there for a larger view.
                </p>
              )}
            </>
          )}
          <button className="primary" onClick={pause}>
            Resume
          </button>
          <button
            onClick={() => confirm("Discard scores and restart?") && start()}
          >
            Restart Game
          </button>
          <button onClick={() => tell(true)}>How to Play</button>
          {toggle("sound", "Sound effects")}
          <button onClick={() => confirm("Leave this game?") && go("home")}>
            Exit to Home
          </button>
        </section>
      );
    if (handoff)
      return (
        <section>
          <label>Pass the phone</label>
          <h2>Ready for round {r + 1}?</h2>
          <button
            className="primary"
            onClick={() => {
              d({ type: "next" });
              if (!s.motion) ready(true);
              else void fullscreen.enter();
            }}
          >
            Start Round {r + 1}
          </button>
        </section>
      );
    if (final) {
      const text =
        "I scored " + points + "/30 on Phantom Charades! " + location.origin;
      return (
        <section className="results">
          {Array.from({ length: 35 }, (_, i) => (
            <i
              className="confetti"
              key={i}
              style={{
                left: i * 2.8 + "%",
                animationDelay: (i % 8) * 0.12 + "s",
              }}
            />
          ))}
          {mascot}
          <label>
            {record ? "New personal best!" : "Best · " + p.best + "/30"}
          </label>
          <div
            className="ring"
            style={{
              background:
                "conic-gradient(var(--cyan) " +
                (points / total) * 100 +
                "%,#342851 0)",
            }}
          >
            <b>
              {points}/{total}
            </b>
          </div>
          <h2>
            {
              [
                "Movie Beginner",
                "Weekend Watcher",
                "Cinema Lover",
                "Movie Expert",
                "Film Superstar",
                "Cinema Legend",
                "Ultimate Movie Champion",
              ][points === 30 ? 6 : Math.max(0, Math.ceil(points / 5) - 1)]
            }
          </h2>
          {stats(a)}
          <table>
            <caption>All rounds</caption>
            <thead>
              <tr>
                <th>Round</th>
                <th>Correct</th>
                <th>Skipped</th>
                <th>Unplayed</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rules.rounds }, (_, i) => {
                const row = a.slice(i * rules.size, (i + 1) * rules.size);
                return (
                  <tr key={i}>
                    <th>{i + 1}</th>
                    <td>{score(row)}</td>
                    <td>{row.filter((x) => x === "Skipped").length}</td>
                    <td>{row.filter((x) => x === "Unattempted").length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button className="primary" onClick={() => start()}>
            Play Again
          </button>
          <button onClick={() => go("setup")}>Change Settings</button>
          <button onClick={() => go("review")}>Review Movies</button>
          <button
            onClick={async () => {
              try {
                if (navigator.share) return await navigator.share({ text });
              } catch (e) {
                if ((e as Error).name === "AbortError") return;
              }
              try {
                await navigator.clipboard.writeText(text);
                say("Score copied!");
              } catch {
                say(text);
              }
            }}
          >
            <Share2 />
            Share Score
          </button>
          {message}
          <button onClick={() => go("home")}>Back to Home</button>
        </section>
      );
    }
    return (
      <section>
        {back(() => go("finalResults"))}
        <h2>Movie Review</h2>
        {deck.map((m, i) => (
          <article className="block!" key={m.id}>
            <label>
              Round {1 + Math.floor(i / 10)} · {a[i]}
            </label>
            <h3>
              {m.title} · {m.year}
            </h3>
            {m.genres.join(" · ")}
            <p>{m.plot}</p>
          </article>
        ))}
      </section>
    );
  }
  return (
    <main
      className={p.reduced ? "reduced" : ""}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button") && !live) cue(p, [550]);
      }}
      key={q + String(help) + String(promptMotion)}
    >
      {screenUI()}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
