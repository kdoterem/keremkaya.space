// Preliminary assessments: an examiner's first read of each thread, written
// from the records themselves. Key facts, fault, damages, condition at last
// record. Facts over interpretation; nothing that tells the reader what to
// conclude. Each one approved by Kerem before it goes in.

export interface Assessment {
  facts: string;
  fault: string;
  damages: string;
  condition: string;
}

export const ASSESSMENTS: Record<string, Assessment> = {
  womb: {
    facts:
      "11 records over 17 months (22 Feb 2025 – 27 Jul 2026). The mother is present in ten of them. The father enters twice, both times as comparison. Recurring material: the lamb (3 records), plants tended by the mother (2), the womb as a place to go back to (2). The records stop for eight months after July 2025; when they resume they are written in the evening.",
    fault: "Not assigned. Apologies run in both directions: “sorry i am mother”; “WELL SORRY MOM”.",
    damages: "An absence recorded early (“my mom, she was no show”). A separation from a sibling over “stuff with our mother”.",
    condition: "The subject reports returning to the womb and coming out new. The final record ends: “fated? / faded.”",
  },
  atone: {
    facts:
      "12 records over 18 months (20 Feb 2025 – 18 Aug 2026), six of them in the first five days. An apology or a request for forgiveness appears in eleven of the twelve. They are addressed to everybody, to god, to the mother, to sleep, to the mind, to a former lover, and, last, to i. “Too much” recurs.",
    fault:
      "Mostly assigned to the self (“i am the killer of me”). Once turned on god (“i am sorry for you / being weak”). Once withdrawn: “i sometimes feel sorry for being an asshole, / then i feel it was just.”",
    damages: "Being too much, and a refusal to settle: “i want everywhere to be home / i dont want one home”.",
    condition: "The apology is made to i, for the absence, and i answers. The final record ends: “no doubt. patience.”",
  },
  ink: {
    facts:
      "9 records over 18 months (20 Feb 2025 – 18 Aug 2026). Blood or bleeding is named in five. William Blake appears twice, the typewriter twice. From 2026 the bleeding is described in the past tense (“i used to bleed”, “i no longer do that”, “no longer am i bleeding”). One line returns nine months later: “bled my blood so livid” becomes “i used to bleed my blood so vivid”. One title is used twice, three months apart.",
    fault: "Not assigned. One record asks after an inheritance: “that's my inheritance? / some sick twisted experiments i am the evidence”.",
    damages: "“i can no longer see my face” (Aug 2025). “i really feel no / i really feel indifference” (Mar 2026).",
    condition: "Pain is described as a sensation to get close to. The final record ends: “let the ruin tell a story. / which you'll take, / which'll lead you.”",
  },
};
