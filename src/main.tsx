import {
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
  useReducer,
} from "react";
import { renderCard, sendScore } from "./share";
import { awardFor } from "./awards";
import { createRoot } from "react-dom/client";
import {
  Settings,
  ArrowLeft,
  Play,
  CircleHelp,
  Timer,
  Clapperboard,
  Layers,
  Crown,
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
  sensitivity: "Normal" as keyof typeof rules.sensitivity,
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
    if (!Object.hasOwn(rules.sensitivity, p.sensitivity))
      p.sensitivity = "Normal";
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
function cue(p: typeof prefs, notes: number[], buzz: number | number[] = 0) {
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
const mascot = <img className="ghost" alt="CineFlip ghost" src="/ghost.svg" />;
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
    // Mobile browser bars can change the visible height during fullscreen transitions.
    const viewport = window.visualViewport;
    const syncHeight = () =>
      board.style.setProperty(
        "--visible-height",
        (viewport?.height ?? innerHeight) + "px",
      );
    syncHeight();
    viewport?.addEventListener("resize", syncHeight);
    const observer = new ResizeObserver(fit);
    observer.observe(board);
    fit();
    document.fonts.ready.then(() => {
      if (node.isConnected) fit();
    });
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", syncHeight);
    };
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
  const [card, setCard] = useState<File | null>(null);
  useEffect(() => {
    if (!final) return;
    let active = true;
    renderCard(points)
      .then((file) => {
        if (active) setCard(file);
      })
      .catch(() => {});
    return () => {
      active = false;
      setCard(null);
    };
  }, [final, points]);
  const go = (phase: typeof q) => d({ type: "go", phase });
  const act = (
    type: "Correct" | "Skipped" | "pause" | "resume" | "ready" | "tick",
  ) => d({ type, now: performance.now() });
  const fullscreen = useFullscreen();
  const completed = useRef<Movie[] | null>(null);
  const pause = () => {
    if (paused && !fullscreen.full) void fullscreen.enter();
    act(paused ? "resume" : "pause");
  };
  const remaining = handoff
    ? Math.max(
        0,
        Math.min(rules.handoff / 1000, Math.ceil((s.until - now) / 1000)),
      )
    : 0;
  const settling = handoff && remaining <= rules.countdown;
  const status = useMotionControls(
    s.motion && (live || feedback || practice || settling) && !portrait,
    practice || settling,
    p.reverse,
    rules.sensitivity[p.sensitivity],
    handoff ? s.until : 0,
    () => {
      if (deck.length) {
        cue(p, [1040], 25);
        ready();
      }
    },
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
        modal ||
        !["Space", "ArrowDown", "ArrowUp"].includes(e.code) ||
        !(paused || live || feedback)
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Space") pause();
      else if (live) act(e.code === "ArrowUp" ? "Correct" : "Skipped");
    }
    window.addEventListener("keydown", key);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [q, help, modal, s.motion, portrait]);
  useEffect(() => {
    if (!(count || live || feedback || handoff)) return;
    let previous = -1;
    const tick = () => {
      const t = performance.now();
      const value = Math.ceil(
        ((count ? s.until - 450 : handoff ? s.until : s.deadline) - t) / 1000,
      );
      if (value !== previous) {
        time(t);
        previous = value;
      }
      if (
        (!handoff || (!s.motion && !document.hidden)) &&
        t >= (live ? s.deadline : s.until)
      )
        d({ type: "tick", now: t });
    };
    tick();
    const timer = setInterval(tick, 50);
    return () => clearInterval(timer);
  }, [q, s.motion]);
  useEffect(() => {
    if (
      handoff &&
      remaining > 0 &&
      remaining <= rules.countdown &&
      !document.hidden
    )
      cue(p, [520], 25);
  }, [handoff, remaining]);
  useEffect(() => {
    if (count) cue(p, digit ? [440] : [660, 880], 30);
    if (live && seconds > 0 && seconds <= 10) cue(p, [1100]);
  }, [count ? digit : live && seconds <= 10 ? seconds : -1, q]);
  useEffect(() => {
    if (feedback) {
      if (a.at(-1) === "Correct") cue(p, [1040, 1560], 55);
      else cue(p, [660, 330], [30, 45, 30]);
    }
    if (handoff) cue(p, [880, 1320, 880], 100);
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
  async function start(test = false) {
    // Both APIs need the Start Game gesture. Request permission before
    // fullscreen consumes transient activation, without awaiting either first.
    const permission = test || p.motion ? allow() : null;
    if (!test) void fullscreen.enter();
    const motion = permission ? await permission : false;
    deny(!!permission && !motion);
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
    if (!p.motion) ready(true);
  }
  function ready(touch = false) {
    if (touch) d({ type: "touch" });
    time(performance.now());
    act("ready");
  }
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [q, help]);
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
  const controls = (
    <>
      {" "}
      {toggle("sound", "Sound effects")}
      {toggle("vibration", "Vibration")}
      {toggle("motion", "Motion controls")}
      {p.motion && (
        <>
          <h3>Tilt sensitivity</h3>
          <div className="flex gap-2">
            {(
              Object.keys(rules.sensitivity) as Array<
                keyof typeof rules.sensitivity
              >
            ).map((sensitivity) => (
              <button
                key={sensitivity}
                aria-pressed={p.sensitivity === sensitivity}
                onClick={() => save({ ...p, sensitivity })}
              >
                {sensitivity} · {rules.sensitivity[sensitivity]}°
              </button>
            ))}
          </div>
          {toggle("reverse", "Reverse tilt direction")}
        </>
      )}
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
    </>
  );
  const settings = modal && (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={() => show(false)}
    >
      <h2>Settings</h2>
      {controls}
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
    <div className="totals">
      {(["Correct", "Skipped", "Unattempted"] as const).map((x) => (
        <div key={x}>
          <b>{list.filter((v) => v === x).length}</b>
          {x === "Unattempted" ? "Missed" : x}
        </div>
      ))}
    </div>
  );
  function screenUI() {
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
            Cine<span>Flip</span>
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
                  {key === "mode"
                    ? ["Acting", "Explain plot", "Mixed"][i]
                    : x === "Random"
                      ? "All"
                      : x}
                </button>
              );
            })}
          </div>
        );
      }
      return (
        <section className="setup">
          <div className="setupTitle">
            {back()}
            <h2>Choose movies</h2>
          </div>
          <h3>Movie industry</h3>
          {options("industry", ["Bollywood", "Hollywood", "Mixed"])}
          <h3>Difficulty</h3>
          {options("difficulty", ["Easy", "Medium", "Hard", "Random"])}
          <h3>Game mode</h3>
          {options("mode", modes)}
          <details className="advanced">
            <summary>Advanced settings</summary>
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
            {controls}
          </details>
          <footer>
            {error ? (
              <button onClick={() => location.reload()}>
                Retry loading movies
              </button>
            ) : !data.length ? (
              "Loading movies…"
            ) : (
              <>
                <small>
                  {pool.length} movies · {p.duration}s per round ·{" "}
                  {p.motion ? "Tilt" : "Touch"}
                </small>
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
            "Tilt slightly up for a correct guess.",
            "Tilt slightly down to skip.",
            "Return upright before your next tilt.",
          ].map((x, i) => {
            const Icon = [
              Smartphone,
              Smartphone,
              Drama,
              ArrowUp,
              ArrowDown,
              RotateCcw,
            ][i];
            return (
              <article key={x}>
                <Icon
                  className={
                    i < 2 ? "rotate-90" : i === 3 ? "up" : i === 4 ? "down" : ""
                  }
                />
                {x}
              </article>
            );
          })}
          <p>
            You guess all three rounds. Each seven-second break ends
            automatically. Tap Correct or Skip, or use ↑ and ↓. Space pauses or
            resumes.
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
              : "Tilt slightly up for correct, down to skip. Return upright after each tilt."}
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
              {test && (
                <button
                  className="primary"
                  disabled={!status.startsWith("Ready")}
                  onClick={() => {
                    save({ ...p, motion: true });
                    go("setup");
                  }}
                >
                  Done
                </button>
              )}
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
        <div className={s.motion ? "board tilt" : "board"}>
          <header>
            {r}/3
            <b className={seconds <= 10 ? "warn" : ""}>
              {String(Math.floor(seconds / 60)).padStart(2, "0")}:
              {String(seconds % 60).padStart(2, "0")}
            </b>
            <button aria-label="Pause" className="icon" onClick={pause}>
              <Pause />
            </button>
          </header>
          <div className="movie">
            {f.mode === modes[2] && <label>{acting ? "Act" : "Explain"}</label>}
            <MovieTitle title={m.title} />
            <p>{acting ? m.actingHints.slice(0, 2).join("  •  ") : m.plot}</p>
            {!acting && <em>Avoid saying {m.forbiddenWords.join(", ")}</em>}
          </div>
          <div className="answers">
            <button className="yes" onClick={() => act("Correct")}>
              <ArrowUp />
              Correct
            </button>
            <button className="no" onClick={() => act("Skipped")}>
              <ArrowDown />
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
        <section className="handoff">
          <label>Round {r + 1}</label>
          <h2>
            {settling && s.motion
              ? portrait
                ? "Rotate your phone"
                : "Hold steady"
              : "Take a breather"}
          </h2>
          {remaining > 0 ? (
            <strong key={remaining}>{remaining}</strong>
          ) : (
            <p aria-live="polite">
              {portrait ? "Turn sideways to start" : status}
            </p>
          )}
          {s.motion && remaining === 0 ? (
            <button onClick={() => d({ type: "touch" })}>
              Use Touch Controls
            </button>
          ) : null}
        </section>
      );
    if (final) {
      const { title, message: tagline, look } = awardFor(points);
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
          <div className={"reward " + look} aria-hidden="true">
            {mascot}
            {look === "shades" ? (
              <svg viewBox="0 0 100 32">
                <path
                  fill="#17102e"
                  stroke="#7845de"
                  strokeWidth="3"
                  d="M2 4 Q21 0 45 5 H55 Q79 0 98 4 L94 20 Q88 34 66 28 Q58 26 55 12 H45 Q42 26 34 28 Q12 34 6 20 Z"
                />
                <path
                  stroke="#b295ff"
                  strokeWidth="3"
                  d="M15 17l10-10m43 10 10-10"
                />
              </svg>
            ) : look === "popcorn" ? (
              <Popcorn />
            ) : (
              <Crown />
            )}
            {look === "gold" && <Trophy />}
          </div>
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
          <div className="award">
            <h2>{title}</h2>
            <p>{tagline}</p>
          </div>
          {stats(a)}
          <details>
            <summary>Round breakdown</summary>
            <table>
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
          </details>
          <button className="primary" onClick={() => start()}>
            Play Again
          </button>
          <div className="resultActions">
            <button onClick={() => go("review")}>Review Movies</button>
            <button onClick={async () => say(await sendScore(points, card))}>
              <Share2 />
              Share Score
            </button>
          </div>
          {card && (
            <button
              onClick={() => {
                const url = URL.createObjectURL(card);
                const link = document.createElement("a");
                link.href = url;
                link.download = card.name;
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 30000);
              }}
            >
              Save Score Image
            </button>
          )}
          {message && <p role="status">{message}</p>}
          <button onClick={() => go("setup")}>Change Settings</button>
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
      key={q + String(help)}
    >
      {screenUI()}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
