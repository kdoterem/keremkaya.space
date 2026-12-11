"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import type { Assessment } from "../shared/assessments";

export interface ReaderPoem {
  slug: string;
  title: string;
  date: string;
  time: string | null;
}

export interface ReaderSlide {
  id: string;
  clue: string | null; // null: an unlabeled slide
  finding: string | null;
  bsl: 1 | 2 | 3 | 4 | null;
  image: string;
  ink: string;
  labelX: number;
  w: number;
  h: number;
  poems: ReaderPoem[];
  collected: string;
  continuations: { from: string; to: string; why: string }[];
  assessment: Assessment | null;
}

export interface ReaderScan {
  slug: string;
  title: string;
  date: string;
  cover: string;
  pages: number;
}

const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Nothing+You+Could+Do&family=Cutive+Mono&family=Courier+Prime:wght@400;700&display=swap";
const BSL_COLOR = { 1: "#3d7d4a", 2: "#b8891a", 3: "#c25a17", 4: "#9b1520" } as const;
const PEEL = { type: "spring", stiffness: 140, damping: 22, mass: 0.9 } as const;

// seeded, so the server and the browser write every label the same way
function seeded(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// hand C: uneven spacing, letters allowed to crash, thin letters keep their room
function Hand({ text, seed, className, calm }: { text: string; seed: string; className?: string; calm?: boolean }) {
  const words = useMemo(() => {
    const r = seeded(seed + text);
    const rr = (a: number, b: number) => a + r() * (b - a);
    const lean = rr(-5, 3);
    let drift = 0;
    const chars = [...text];
    const styled = chars.map((ch, i) => {
      const thin = /[Il1]/.test(ch) || /[Il1]/.test(chars[i - 1] ?? "");
      const p = r();
      drift += rr(-0.7, 0.7);
      return {
        ch,
        style: {
          transform: `translateY(${(drift + rr(-1.5, 1.5)).toFixed(2)}px) rotate(${(lean + rr(-7, 7)).toFixed(1)}deg) scale(${rr(0.86, 1.1).toFixed(2)}, ${rr(0.88, 1.12).toFixed(2)})`,
          // small writing (a list of titles) only brushes letters together; a big label crashes them
          marginLeft: i === 0 ? 0 : `${(thin ? rr(0.02, 0.1) : calm ? (p < 0.3 ? rr(-0.07, -0.02) : rr(-0.02, 0.05)) : p < 0.3 ? rr(-0.3, -0.14) : p > 0.85 ? rr(0.06, 0.2) : rr(-0.08, 0.04)).toFixed(2)}em`,
          opacity: rr(0.82, 1).toFixed(2),
        },
      };
    });
    // group into words so a long title wraps between words, never mid-word
    const out: (typeof styled)[] = [[]];
    styled.forEach((l) => (l.ch === " " ? out.push([]) : out[out.length - 1].push(l)));
    return out;
  }, [text, seed, calm]);
  return (
    <span className={`hand ${className ?? ""}`} aria-label={text}>
      {words.map((w, wi) => (
        <Fragment key={wi}>
          {wi > 0 && <span className="space" aria-hidden="true"> </span>}
          <span className="word" aria-hidden="true">
            {w.map((l, i) => (
              <span key={i} style={l.style}>{l.ch}</span>
            ))}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

// typed onto paper: uneven ribbon ink, keys that sit high or low, the odd double strike
function Typed({ text, seed, red }: { text: string; seed: string; red?: boolean }) {
  const strikes = useMemo(() => {
    const r = seeded(seed + text);
    return [...text].map(() => ({
      opacity: (0.5 + r() * 0.42).toFixed(2),
      transform: `translate(${(r() * 1.2 - 0.6).toFixed(2)}px, ${(r() * 2.8 - 1.4).toFixed(2)}px)`,
      textShadow: r() < 0.12 ? `${(0.4 + r() * 0.5).toFixed(2)}px 0 0 currentColor` : undefined,
    }));
  }, [text, seed]);
  return (
    <span className={red ? "typed red" : "typed"} aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={i} aria-hidden="true" style={strikes[i]}>
          {ch === " " ? "\u00a0" : ch}
        </span>
      ))}
    </span>
  );
}

function SlideCard({ s, onOpen, hidden }: { s: ReaderSlide; onOpen: () => void; hidden: boolean }) {
  const tilt = useMemo(() => (seeded(s.id)() - 0.5) * 1.6, [s.id]);
  return (
    <button type="button" className="slide-card" onClick={onOpen} aria-label={s.clue ? `Slide ${s.clue}` : `Unlabeled slide, ${s.collected}`} style={{ rotate: `${tilt}deg` }}>
      {!hidden && (
        <motion.div layoutId={`slide-${s.id}`} className="glass" transition={PEEL} style={{ aspectRatio: `${s.w} / ${s.h}` }}>
          <img src={s.image} alt="" draggable={false} />
          {!s.clue && (
            <span className="pencil" style={{ left: `${s.labelX * 100}%` }}>
              {s.collected}
            </span>
          )}
        </motion.div>
      )}
      {s.clue && !hidden && (
        <motion.span layoutId={`tag-${s.id}`} className="tag" transition={PEEL} style={{ left: `${s.labelX * 100}%`, ["--fit" as string]: Math.min(1, 4 / s.clue.length) }}>
          {s.bsl && <span className="tag-dot" style={{ background: BSL_COLOR[s.bsl] }} />}
          <Hand text={s.clue} seed={s.id} />
        </motion.span>
      )}
    </button>
  );
}

function Opened({
  s, onClose, onRead,
}: {
  s: ReaderSlide;
  onClose: () => void;
  onRead: (slug: string) => void;
}) {
  const n = s.poems.length;
  const wide = s.labelX > 0.5;
  // turned upright, the tag end is at the top (frosted) or the bottom (wide);
  // the writings run down the rest of the glass
  const area = wide ? { paddingTop: "calc(var(--L) * .04)", paddingBottom: "calc(var(--L) * .27)" } : { paddingTop: "calc(var(--L) * .29)", paddingBottom: "calc(var(--L) * .04)" };
  return (
    <motion.div
      className="opened"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      style={{ ["--W" as string]: `calc(var(--L) * ${(s.h / s.w).toFixed(4)})` }}
    >
      <button type="button" className="backdrop" aria-label="Put the slide back" onClick={onClose} />
      {s.clue ? (
        <motion.aside layoutId={`tag-${s.id}`} className="sticker" transition={PEEL}>
          <div className="sticker-clue" style={{ ["--fit" as string]: Math.min(1, 6 / s.clue.length) }}>
            <Hand text={s.clue} seed={s.id} />
          </div>
          <div className="sticker-body">
            <div className="fields">
              <span className="k">FINDING</span>
              <Typed text={s.finding ?? ""} seed={s.id + "f"} red />
              <span className="k">RECORDS</span>
              <Typed text={String(n)} seed={s.id + "n"} />
              <span className="k">COLLECTED</span>
              <Typed text={s.collected} seed={s.id + "c"} />
            </div>
            {s.bsl && (
              <span className="stamp" style={{ color: BSL_COLOR[s.bsl], borderColor: BSL_COLOR[s.bsl] }}>
                BSL-{s.bsl}
              </span>
            )}
            <h3>PRELIMINARY ASSESSMENT</h3>
            {s.assessment ? (
              <dl className="assessment">
                <dt>Key facts.</dt>
                <dd>{s.assessment.facts}</dd>
                <dt>Fault.</dt>
                <dd>{s.assessment.fault}</dd>
                <dt>Damages.</dt>
                <dd>{s.assessment.damages}</dd>
                <dt>Condition at last record.</dt>
                <dd>{s.assessment.condition}</dd>
              </dl>
            ) : (
              <p className="pending">Not yet assessed.</p>
            )}
          </div>
        </motion.aside>
      ) : (
        <motion.aside className="sticker blank" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
          <p className="pencil-note">{s.collected}</p>
          <p className="pending">No label. {n} records, written around the same time.</p>
        </motion.aside>
      )}

      <motion.div layoutId={`slide-${s.id}`} className="glass big" transition={PEEL} initial={{ rotate: 0 }} animate={{ rotate: 90 }} exit={{ rotate: 0 }}>
        <img src={s.image} alt={s.clue ? `Blood slide ${s.clue}` : "Unlabeled blood slide"} draggable={false} />
        {s.clue && <span className="tag-scar" style={{ left: `${s.labelX * 100}%` }} />}
      </motion.div>
      <motion.ol
        className="writings"
        style={{ ...area, ["--ink" as string]: s.ink }}
        initial="hide"
        animate="show"
        exit="hide"
        variants={{ show: { transition: { staggerChildren: 0.04, delayChildren: 0.55 } }, hide: { transition: { duration: 0.1 } } }}
      >
        {s.poems.map((p) => (
          <motion.li key={p.slug} variants={{ hide: { opacity: 0, x: -4 }, show: { opacity: 1, x: 0 } }}>
            <button type="button" onClick={() => onRead(p.slug)}>
              <Hand text={p.title} seed={p.slug} calm />
            </button>
          </motion.li>
        ))}
      </motion.ol>

      <button type="button" className="put-back" onClick={onClose}>
        PUT IT BACK
      </button>
    </motion.div>
  );
}

function Reading({ s, slug, body, onClose, onGo }: { s: ReaderSlide; slug: string; body: string; onClose: () => void; onGo: (slug: string) => void }) {
  const i = s.poems.findIndex((p) => p.slug === slug);
  const p = s.poems[i];
  if (!p) return null;
  const prev = s.poems[i - 1];
  const next = s.poems[i + 1];
  return (
    <motion.div className="reading" role="dialog" aria-label={p.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" className="backdrop" aria-label="Back to the slide" onClick={onClose} />
      <motion.article className="sheet" initial={{ y: 40, rotate: 2, opacity: 0 }} animate={{ y: 0, rotate: 0.5, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 22 }}>
        <header>
          <span>
            {s.clue ?? "UNLABELED"} · RECORD {String(i + 1).padStart(2, "0")} / {String(s.poems.length).padStart(2, "0")}
          </span>
          <button type="button" onClick={onClose}>BACK TO THE SLIDE</button>
        </header>
        <h2>{p.title}</h2>
        <div className="when">
          {p.date}
          {p.time ? ` · ${p.time}` : ""}
        </div>
        <pre>{body}</pre>
        <nav>
          {prev ? <button type="button" onClick={() => onGo(prev.slug)}>← {prev.title}</button> : <span />}
          {next ? <button type="button" onClick={() => onGo(next.slug)}>{next.title} →</button> : <span />}
        </nav>
      </motion.article>
    </motion.div>
  );
}

export default function SlidesReader({
  slides, unlabeled, bodies, scans, idCard,
}: {
  slides: ReaderSlide[];
  unlabeled: ReaderSlide[];
  bodies: Record<string, string>;
  scans: ReaderScan[];
  idCard: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const all = useMemo(() => [...slides, ...unlabeled], [slides, unlabeled]);
  const current = all.find((s) => s.id === open) ?? null;

  useEffect(() => {
    if (!document.querySelector("link[data-reader-fonts]")) {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = FONTS_HREF;
      l.dataset.readerFonts = "";
      document.head.appendChild(l);
    }
    // a slide can be linked to directly: /…#womb
    const h = location.hash.slice(1);
    if (h && all.some((s) => s.id === h)) setOpen(h);
  }, [all]);

  const show = useCallback((id: string | null) => {
    setOpen(id);
    setReading(null);
    history.replaceState(null, "", id ? `#${id}` : location.pathname);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (reading) setReading(null);
      else if (open) show(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, reading, show]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const tiers = [1, 2, 3, 4] as const;

  return (
    <div className="reader">
      <style>{CSS}</style>
      <header className="bar">
        <span className="name">BELIEVABLE BELIEF</span>
        <nav>
          <Link href="/writing">SEARCH</Link>
          <Link href="/scans">SCANS</Link>
          <Link href="/find-me">FIND ME</Link>
        </nav>
      </header>

      <LayoutGroup>
        <main>
          {tiers.map((t) => (
            <section key={t} className="tier" aria-label={`BSL-${t}`}>
              <h2>
                <span className="dot" style={{ background: BSL_COLOR[t] }} />
                BSL-{t}
              </h2>
              <div className="grid">
                {slides.filter((s) => s.bsl === t).map((s) => (
                  <SlideCard key={s.id} s={s} hidden={open === s.id} onOpen={() => show(s.id)} />
                ))}
              </div>
            </section>
          ))}

          <section className="tier" aria-label="Unlabeled">
            <h2>UNLABELED</h2>
            <div className="grid">
              {unlabeled.map((s) => (
                <SlideCard key={s.id} s={s} hidden={open === s.id} onOpen={() => show(s.id)} />
              ))}
            </div>
          </section>

          <section className="tier" aria-label="Scans">
            <h2>LIGHTBOX</h2>
            <div className="lightbox">
              <div className="films">
                {scans.map((sc, i) => (
                  <Link key={sc.slug} href={`/scans/${sc.slug}`} className="film" style={{ rotate: `${(seeded(sc.slug)() - 0.5) * 2.4}deg`, zIndex: i % 3 }}>
                    <img src={sc.cover} alt="" loading="lazy" />
                    <span>{sc.title}</span>
                  </Link>
                ))}
              </div>
              <Link href="/find-me" className="badge" aria-label="Find me">
                <img src={idCard} alt="" loading="lazy" />
                <span>FIND ME</span>
              </Link>
            </div>
          </section>
        </main>

        <AnimatePresence>
          {current && <Opened key={current.id} s={current} onClose={() => show(null)} onRead={setReading} />}
        </AnimatePresence>
      </LayoutGroup>

      <AnimatePresence>
        {current && reading && <Reading key="reading" s={current} slug={reading} body={bodies[reading] ?? ""} onClose={() => setReading(null)} onGo={setReading} />}
      </AnimatePresence>

      <footer className="credit">
        Slide photos: Coinmac, Reytan (Wikimedia Commons, CC BY-SA 3.0), varied.
      </footer>
    </div>
  );
}

const CSS = `
.reader {
  --surface: #e9e5dc; --paper: #f5f2ea; --ink: #2a2a2e; --print: #3f3c37; --faint: #8c877b; --red: #a3161c;
  min-height: 100vh; background: var(--surface); color: var(--ink);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.7' numOctaves='3'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .32 0 0 0 0 .28 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)'/%3E%3C/svg%3E");
  font-family: "Cutive Mono", "Courier New", monospace;
}
.reader .bar { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 22px max(28px, 4vw) 8px; font-family: "Courier Prime", monospace; font-weight: 700; font-size: 13px; letter-spacing: .14em; color: var(--print); }
.reader .bar nav { display: flex; gap: 22px; flex-wrap: wrap; }
.reader .bar a { color: inherit; text-decoration: none; border-bottom: 1.5px dotted transparent; }
.reader .bar a:hover, .reader .bar a:focus-visible { border-bottom-color: currentColor; outline: none; }
.reader main { padding: 8px max(28px, 4vw) 60px; display: grid; gap: 34px; }
.reader .tier h2 { display: flex; align-items: center; gap: 10px; font-family: "Courier Prime", monospace; font-weight: 700; font-size: 13px; letter-spacing: .18em; color: var(--print); margin: 0 0 16px; padding-bottom: 8px; border-bottom: 1.5px dotted var(--faint); }
.reader .tier h2 .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
.reader .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 26px 30px; }

.reader .slide-card { all: unset; position: relative; display: block; cursor: pointer; min-height: 40px; transition: transform .25s ease; }
.reader .slide-card:hover { transform: translateY(-3px); }
.reader .slide-card:focus-visible { outline: 2px solid var(--print); outline-offset: 6px; }
.reader .glass { position: relative; width: 100%; filter: drop-shadow(0 6px 6px rgba(60,45,30,.22)); }
.reader .glass img { display: block; width: 100%; height: 100%; mix-blend-mode: multiply; user-select: none; }
.reader .glass .dot { position: absolute; top: 12%; width: 4.2%; aspect-ratio: 1; border-radius: 50%; opacity: .85; translate: 0 0; }
.reader .pencil { position: absolute; top: 50%; translate: -50% -50%; font-size: clamp(10px, .8vw, 12px); color: #6d6a63; opacity: .8; rotate: -90deg; white-space: nowrap; }

/* the name tag: a white paper sticker on the frosted end */
.reader .tag { position: absolute; top: 50%; translate: -50% -50%; width: 21%; height: 62%; display: grid; place-items: center; background: #f7f4ec; border-radius: 2px; box-shadow: 0 1px 2px rgba(0,0,0,.18), inset 0 0 8px rgba(120,100,70,.08); color: #121318; font-size: calc(clamp(13px, 1.25vw, 22px) * var(--fit, 1)); overflow: hidden; }
.reader .tag-dot { position: absolute; left: 7%; top: 7%; width: 13%; aspect-ratio: 1; border-radius: 50%; opacity: .85; }
.reader .hand { font-family: "Nothing You Could Do", cursive; white-space: nowrap; line-height: 1; }
.reader .hand .word { display: inline-block; white-space: nowrap; }
.reader .hand .space { display: inline; white-space: normal; word-spacing: .12em; }
.reader .hand .word span { display: inline-block; transform-origin: 50% 70%; }

/* opened */
.reader .opened { position: fixed; inset: 0; z-index: 40; }
.reader .opened .backdrop, .reader .reading .backdrop { all: unset; position: absolute; inset: 0; background: rgba(233,229,220,.94); cursor: zoom-out; }
.reader .sticker { position: absolute; left: max(24px, 3vw); top: 8vh; bottom: 8vh; width: min(30vw, 460px); background: #f7f4ec; border-radius: 3px; rotate: -1.2deg; box-shadow: 0 28px 40px -22px rgba(40,30,20,.55), 0 2px 3px rgba(0,0,0,.12), inset 0 0 40px rgba(120,100,70,.07); display: flex; flex-direction: column; overflow: hidden; z-index: 2; }
.reader .sticker::after { content: ""; position: absolute; right: 0; bottom: 0; width: 46px; height: 46px; background: linear-gradient(135deg, rgba(0,0,0,0) 50%, rgba(214,208,194,1) 50%, #e9e5dc 100%); box-shadow: -3px -3px 6px rgba(0,0,0,.06); }
.reader .sticker-clue { padding: 5vh 28px 2vh; font-size: calc(clamp(44px, 5.4vw, 96px) * var(--fit, 1)); color: #121318; display: grid; place-items: center; min-height: 0; }
.reader .sticker-body { padding: 0 30px 40px; overflow: auto; display: grid; gap: 12px; align-content: start; position: relative; }
.reader .fields { display: grid; grid-template-columns: max-content 1fr; gap: 8px 16px; align-items: baseline; }
.reader .fields .k, .reader .sticker h3 { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12px; letter-spacing: .08em; color: var(--print); }
.reader .stamp { position: absolute; right: 26px; top: 0; font-family: "Courier Prime", monospace; font-weight: 700; font-size: 17px; letter-spacing: .1em; border: 2.5px solid; padding: 2px 9px; rotate: -5deg; opacity: .85; }
.reader .sticker h3 { margin: 14px 0 0; padding-top: 12px; border-top: 1.5px dotted var(--faint); letter-spacing: .14em; }
.reader .typed { color: var(--ink); font-size: 17px; letter-spacing: .02em; }
.reader .typed.red { color: var(--red); font-size: 20px; }
.reader .typed span { display: inline-block; min-width: .55em; }
.reader .assessment { margin: 0; font-size: 14.5px; line-height: 1.62; }
.reader .assessment dt { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12.5px; margin-top: 10px; }
.reader .assessment dd { margin: 2px 0 0; }
.reader .pending { color: var(--faint); font-size: 15px; margin: 0; }
.reader .sticker.blank { justify-content: center; padding: 30px; gap: 12px; }
.reader .pencil-note { font-size: 22px; color: #6d6a63; margin: 0; }

.reader .opened { --gap: max(24px, 3vw); --stick: min(30vw, 460px); --L: min(86vh, 980px); --cx: calc((var(--gap) + var(--stick) + 100vw) / 2); }
/* the slide's real (landscape) box, centred where it will stand upright once turned */
.reader .glass.big { position: absolute; width: var(--L); height: var(--W); left: calc(var(--cx) - var(--L) / 2); top: calc(50vh - var(--W) / 2); z-index: 1; }
.reader .tag-scar { position: absolute; top: 50%; translate: -50% -50%; width: 19%; height: 62%; border-radius: 2px; background: rgba(255,255,255,.22); box-shadow: inset 0 0 0 1px rgba(255,255,255,.35); }
/* the writings run down the upright slide */
.reader .writings { position: absolute; z-index: 2; box-sizing: border-box; width: var(--W); height: var(--L); left: calc(var(--cx) - var(--W) / 2); top: calc(50vh - var(--L) / 2); margin: 0; padding-left: calc(var(--W) * .1); padding-right: calc(var(--W) * .08); list-style: none; display: flex; flex-direction: column; justify-content: space-evenly; overflow-y: auto; }
.reader .writings li { min-width: 0; }
.reader .writings button { all: unset; cursor: pointer; display: block; color: var(--ink); font-size: clamp(14px, min(2.1vh, 1.3vw), 21px); line-height: 1.25; padding: 3px 2px; }
.reader .writings .hand { white-space: normal; color: var(--ink); text-shadow: 0 0 3px rgba(250,246,240,.95), 0 0 1px rgba(250,246,240,1); }
.reader .writings button:hover .hand, .reader .writings button:focus-visible .hand { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 5px; }
.reader .writings button:focus-visible { outline: 1.5px dotted var(--ink); }
.reader .put-back { position: absolute; right: max(24px, 3vw); top: 22px; z-index: 3; font-family: "Courier Prime", monospace; font-weight: 700; font-size: 13px; letter-spacing: .1em; background: transparent; color: var(--print); border: 1.5px solid rgba(63,60,55,.45); padding: 9px 14px; cursor: pointer; }

/* the lightbox: scans held up to the light, x-ray style */
.reader .lightbox { position: relative; background: radial-gradient(ellipse at 50% 45%, #fbfdfc, #dfe8e8 70%, #c9d4d6); border: 10px solid #26292b; border-radius: 4px; box-shadow: 0 0 60px rgba(200,230,235,.45), inset 0 0 30px rgba(120,150,160,.25); padding: 28px; display: grid; grid-template-columns: 1fr auto; gap: 28px; align-items: start; }
.reader .films { display: flex; flex-wrap: wrap; gap: 18px; }
.reader .film { width: 130px; text-decoration: none; color: #2b3437; display: grid; gap: 6px; transition: transform .2s ease; }
.reader .film:hover, .reader .film:focus-visible { transform: translateY(-3px) scale(1.03); outline: none; }
.reader .film img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; filter: grayscale(1) contrast(1.15) brightness(1.05); mix-blend-mode: multiply; opacity: .9; }
.reader .film span { font-size: 11.5px; line-height: 1.3; }
.reader .badge { width: 190px; text-decoration: none; color: #2b3437; display: grid; gap: 8px; rotate: 2deg; }
.reader .badge img { width: 100%; filter: grayscale(1) contrast(1.1); mix-blend-mode: multiply; box-shadow: 0 6px 12px -6px rgba(0,0,0,.4); }
.reader .badge span { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12px; letter-spacing: .16em; }

/* reading */
.reader .reading { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 20px; }
.reader .sheet { position: relative; width: min(620px, 100%); max-height: 88vh; overflow: auto; background: var(--paper); padding: 24px clamp(20px, 4vw, 42px) 28px; box-shadow: 0 30px 50px -24px rgba(40,30,20,.6); }
.reader .sheet header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12px; letter-spacing: .08em; color: #55524b; }
.reader .sheet button { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12px; letter-spacing: .06em; background: transparent; color: var(--ink); border: 1px solid rgba(42,42,46,.35); padding: 8px 10px; cursor: pointer; }
.reader .sheet h2 { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 21px; margin: 22px 0 4px; text-transform: uppercase; letter-spacing: .03em; }
.reader .sheet .when { font-size: 14px; color: #66625a; margin-bottom: 18px; }
.reader .sheet pre { font-family: "Cutive Mono", "Courier New", monospace; font-size: 16px; line-height: 1.7; white-space: pre-wrap; margin: 0; }
.reader .sheet nav { display: flex; justify-content: space-between; gap: 10px; margin-top: 26px; flex-wrap: wrap; }
.reader .credit { padding: 0 max(28px, 4vw) 28px; font-size: 11px; color: var(--faint); }
@media (prefers-reduced-motion: reduce) { .reader .slide-card, .reader .film { transition: none; } }
`;
