// ── Throwaway preview — NOT part of the site. ──
//
// First moving mockup of the after-hours lab that will replace the tag
// home page: a dim bench under one lamp, threads as real glass slides,
// a slide goes under the microscope and its poems show up on the field,
// circled and joined by red strands in the order they were written. The
// specimen card types the thread's clue; the finding (the crossword
// answer) is typed only once the lens comes into focus.
//
// Shapes are greybox on purpose — this pass is only about whether the
// camera moves feel right. Thread membership is hardcoded from
// ~/Desktop/threads-work/threads.py (WOMB, ATONE, BLOOD) until threads
// get a real home in the repo.
//
// Deliberately not linked from anywhere, and noindexed.

import type { Metadata } from "next";
import { getPostBySlug } from "@/lib/posts";
import LabScene, { type LabThread } from "./LabScene";

export const metadata: Metadata = {
  title: "lab preview",
  robots: { index: false, follow: false },
};

const THREADS = [
  {
    id: "womb",
    specimen: "WOMB",
    finding: "MOTHER",
    note: "strands run back to her",
    no: "BB-04",
    image: "/preview-lab/slide-womb.jpg",
    labelX: 0.125,
    stain: "unstained",
    slugs: ["a-barrier-is-necessary", "my-mom-taught-me", "when-plates-get-angry", "feels-like-ive-been-here-before", "moms-like-mom-and-dads-like", "i-went-to-see", "shitting", "painful-story-1", "i-hit-my-flex-as-usual", "being-denied-home-by-my-own-lungs", "a-poem-talking-about-talking-about-myself-talks-about-myself"],
    continuations: [] as [string, string][],
  },
  {
    id: "atone",
    specimen: "ATONE",
    finding: "SORRY",
    note: "apologies for being",
    no: "BB-01",
    image: "/preview-lab/slide-atone.jpg",
    labelX: 0.125,
    stain: "stained",
    slugs: ["im-sorry", "im-sorry-1", "i-dont-shoot-down", "a-barrier-is-necessary", "god-is-the-devil", "nikola-tosic-said", "ive-been", "hr-girlfriend", "how-to-tell-if-someone-is-hideous", "the-live-edge-over-the-dead-core", "saying-ugly-things-to-an-ugly-thing", "hear-hear-were-here"],
    continuations: [] as [string, string][],
  },
  {
    id: "ink",
    specimen: "INK",
    finding: "BLOOD",
    note: "bleeding onto the page",
    no: "BB-02",
    image: "/preview-lab/slide-ink.jpg",
    labelX: 0.83,
    stain: "unstained",
    slugs: ["william-blake-painting", "i-was-painting", "cough", "hi-paper", "nowadays-before-i-write-i", "thunder-and-a-wave-of-sonder", "see-me-like-my-neighbour-does", "the-mattress-you-slept-on", "see-me-like-my-neighbour-does-i-eye-enacted-the-thrill-pain-gives"],
    continuations: [
      ["i-was-painting", "thunder-and-a-wave-of-sonder"],
      ["see-me-like-my-neighbour-does", "see-me-like-my-neighbour-does-i-eye-enacted-the-thrill-pain-gives"],
    ] as [string, string][],
  },
] as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const stamp = (d: string) => {
  const [y, m, day] = d.split("-");
  return `${Number(day)} ${MONTHS[Number(m) - 1]} ${y}`;
};

export default function LabPreviewPage() {
  const threads: LabThread[] = THREADS.map((t) => {
    const poems = t.slugs
      .map((slug) => getPostBySlug(slug))
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .map((p) => ({ slug: p.slug, title: p.title, date: p.date, time: p.time ?? null, body: p.content.trim() }))
      .sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
    const first = poems[0]?.date ?? "";
    const last = poems[poems.length - 1]?.date ?? "";
    return {
      id: t.id,
      specimen: t.specimen,
      finding: t.finding,
      image: t.image,
      labelX: t.labelX,
      stain: t.stain,
      continuations: [...t.continuations],
      poems,
      card: {
        thread: `${poems.length} poems, ${t.note}`,
        collected: `${stamp(first)} - ${stamp(last)}`,
        no: `${t.no}.${String(poems.length).padStart(3, "0")}`,
      },
    };
  });

  return <LabScene threads={threads} />;
}
