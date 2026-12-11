// ── Throwaway preview — NOT part of the site (yet). ──
//
// Reader mode: every thread as a real blood slide on a plain surface,
// grouped by biosafety level. Click one and its name tag peels off and
// settles on the left (with the preliminary assessment typed on it); the
// slide moves right and its writings are listed on the glass in the colour
// of its blood. Poems not in any thread sit on unlabeled slides, by when
// they were written. The scans hang on a lightbox; the seafarer's ID is
// FIND ME.
//
// Deliberately not linked from anywhere, and noindexed.

import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import { getAllPosts, getPostBySlug } from "@/lib/posts";
import { THREADS } from "../shared/threads";
import { ASSESSMENTS } from "../shared/assessments";
import SLIDES from "../shared/slides.json";
import SlidesReader, { type ReaderSlide, type ReaderScan } from "./SlidesReader";

export const metadata: Metadata = {
  title: "slides preview",
  robots: { index: false, follow: false },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const day = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const span = (a: string, b: string) => (month(a) === month(b) ? month(a) : `${month(a)} – ${month(b)}`);

type SlideSpec = { ink: string; labelX: number; w: number; h: number };
const spec = SLIDES as Record<string, SlideSpec>;

export default function SlidesPreviewPage() {
  const all = getAllPosts();
  const meta = new Map(all.map((p) => [p.slug, p]));
  const bodies: Record<string, string> = {};
  for (const p of all) bodies[p.slug] = getPostBySlug(p.slug)?.content.trim() ?? "";

  const records = (slugs: string[]) =>
    slugs
      .map((s) => meta.get(s))
      .filter((p): p is NonNullable<typeof p> => !!p)
      .map((p) => ({ slug: p.slug, title: p.title, date: p.date, time: p.time ?? null }))
      .sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));

  const threaded: ReaderSlide[] = THREADS.map((t) => {
    const poems = records(t.slugs);
    return {
      id: t.id,
      clue: t.clue,
      finding: t.finding,
      bsl: t.bsl,
      image: `/preview-lab/slides/${t.id}.jpg`,
      ...spec[t.id],
      poems,
      collected: poems.length ? `${day(poems[0].date)} – ${day(poems[poems.length - 1].date)}` : "",
      continuations: t.continuations,
      assessment: ASSESSMENTS[t.id] ?? null,
    };
  }).sort((a, b) => a.bsl - b.bsl);

  // everything not in a thread, oldest first, in sets of up to 18 by when written
  const inThreads = new Set(THREADS.flatMap((t) => t.slugs));
  const loose = records(all.filter((p) => !inThreads.has(p.slug)).map((p) => p.slug));
  const unlabeled: ReaderSlide[] = [];
  for (let i = 0; i < loose.length; i += 18) {
    const poems = loose.slice(i, i + 18);
    const k = unlabeled.length;
    const id = `unlabeled-${(k % 10) + 1}`;
    unlabeled.push({
      id: `loose-${k + 1}`,
      clue: null,
      finding: null,
      bsl: null,
      image: `/preview-lab/slides/${id}.jpg`,
      ...spec[id],
      poems,
      collected: span(poems[0].date, poems[poems.length - 1].date),
      continuations: [],
      assessment: null,
    });
  }

  const scansDir = path.join(process.cwd(), "public", "scans");
  const scans: ReaderScan[] = fs
    .readdirSync(scansDir)
    .filter((d) => fs.existsSync(path.join(scansDir, d, "meta.json")))
    .map((d) => {
      const m = JSON.parse(fs.readFileSync(path.join(scansDir, d, "meta.json"), "utf8"));
      return { slug: d, title: m.title ?? d, date: m.date ?? "", cover: `/scans/${d}/${m.cover ?? "cover-thumb.jpg"}`, pages: m.pages?.length ?? 0 };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  return <SlidesReader slides={threaded} unlabeled={unlabeled} bodies={bodies} scans={scans} idCard="/scans/ghost-ship-the-paperwork/18.jpg" />;
}
