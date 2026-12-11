// Threads: poems that answer each other, recur, or were written close
// together. Each thread is a slide: the CLUE is its name tag, the FINDING is
// what it turns out to be. Tiered by biosafety level (by finding).
// Generated from ~/Desktop/threads-work/threads.py (Oct 2026 grouping) —
// poems added since then aren't in any thread yet (they're "unlabeled").

export interface ThreadDef {
  id: string;
  clue: string;
  finding: string;
  bsl: 1 | 2 | 3 | 4;
  why: string;
  slugs: string[];
  continuations: { from: string; to: string; why: string }[];
}

export const THREADS: ThreadDef[] = [
 {
  "id": "i",
  "clue": "I",
  "finding": "EYE",
  "bsl": 2,
  "why": "i and eye: from hating the word i, to the eye that watches itself, to i and eye meeting and talking. The densest thread of the last months.",
  "slugs": [
   "i-hate-that-i",
   "the-very-thing",
   "heart-and-mind-are-cross-and-jesus-is-the-eye",
   "i-wrote-that-i-hate-that-i-use-i",
   "i-chose-a-new-spot-for-writing",
   "dual-monochrome",
   "probably-a-tragic-myth",
   "the-eye-that-cant-stop-watching-itself-watching",
   "i-look-in-my-eyes",
   "i-feel-so-much-cant-think-of-a-title",
   "i-broke-eye-saw-i-broke-aye-aye",
   "sun-aug-2-2323",
   "thank-you",
   "see-me-like-my-neighbour-does-i-eye-enacted-the-thrill-pain-gives",
   "hear-hear-were-here",
   "put-god-in-the-doorstep-he-wouldnt-eat-whats-in-my-fridge",
   "eye-moved-on-i-kept-dreaming",
   "untitledaugust31a-journey-to-the-sea",
   "eye-was-teary-i-forgot"
  ],
  "continuations": [
   {
    "from": "i-hate-that-i",
    "to": "i-wrote-that-i-hate-that-i-use-i",
    "why": "'i hate that i always use i' → 'i wrote that i hate that i use i'"
   },
   {
    "from": "probably-a-tragic-myth",
    "to": "i-feel-so-much-cant-think-of-a-title",
    "why": "'not iful, but eyeful' → 'as i wasn't iful. i was eyeful.'"
   },
   {
    "from": "untitledaugust31a-journey-to-the-sea",
    "to": "eye-was-teary-i-forgot",
    "why": "'eye was teary eyed' at the sea → 'eye was teary, i forgot'"
   }
  ]
 },
 {
  "id": "ink",
  "clue": "INK",
  "finding": "BLOOD",
  "bsl": 2,
  "why": "bleeding onto the page: william blake, the typewriter, blood so livid → so vivid, then no longer bleeding.",
  "slugs": [
   "william-blake-painting",
   "i-was-painting",
   "cough",
   "hi-paper",
   "nowadays-before-i-write-i",
   "thunder-and-a-wave-of-sonder",
   "see-me-like-my-neighbour-does",
   "the-mattress-you-slept-on",
   "see-me-like-my-neighbour-does-i-eye-enacted-the-thrill-pain-gives"
  ],
  "continuations": [
   {
    "from": "i-was-painting",
    "to": "thunder-and-a-wave-of-sonder",
    "why": "'bled my blood so livid' → 'i used to bleed my blood so vivid'"
   },
   {
    "from": "see-me-like-my-neighbour-does",
    "to": "see-me-like-my-neighbour-does-i-eye-enacted-the-thrill-pain-gives",
    "why": "same title, three months apart: see me like my neighbour does"
   }
  ]
 },
 {
  "id": "primordial",
  "clue": "PRIMORDIAL",
  "finding": "ORDEAL",
  "bsl": 3,
  "why": "'what was the whole deal with this ordeal' — Feb 2025 → folquenesch quotes it → primordial fear in the thunder → same ordeal, primordial.",
  "slugs": [
   "this-whole-deal-seems-so-weird",
   "folquenesch",
   "folquenesch-1",
   "accumulation-accumulating",
   "same-ordeal-primordial"
  ],
  "continuations": [
   {
    "from": "this-whole-deal-seems-so-weird",
    "to": "folquenesch",
    "why": "folquenesch quotes 'what's the whole deal with this ordeal / this whole shit seems so weird'"
   },
   {
    "from": "folquenesch",
    "to": "same-ordeal-primordial",
    "why": "the ordeal returns: 'same ordeal, primordial'"
   }
  ]
 },
 {
  "id": "will",
  "clue": "WILL",
  "finding": "FIRE",
  "bsl": 2,
  "why": "fire gone, fire needed → fire was water before it → starting more fires than i keep lit → addicted to fire → i stilled a dancing flame → the two fire poems 16 minutes apart → burning my will.",
  "slugs": [
   "calling-for-silence",
   "folquenesch",
   "someday-ill-get-it",
   "im-an-addict",
   "september-4-reminiscing",
   "fire-said-burnings-great",
   "fire-was-it-before-me-falling-objects-scare-me",
   "2121-a-bird-chirps-still-a-recovering-ill-burning-my-will"
  ],
  "continuations": [
   {
    "from": "fire-said-burnings-great",
    "to": "fire-was-it-before-me-falling-objects-scare-me",
    "why": "fire, 16 minutes apart"
   }
  ]
 },
 {
  "id": "apple",
  "clue": "APPLE",
  "finding": "EDEN",
  "bsl": 3,
  "why": "the forbidden fruit, from the apple that got you banished to 'today i am it' — with the tomato saplings growing in between.",
  "slugs": [
   "ive-been-away",
   "god-is-the-devil",
   "this-year-was",
   "putting-down-my-sorrows",
   "i-flunked-fucking-a-flock-of-birds",
   "nothing-cures-my-sadness",
   "i-feel-so-much-cant-think-of-a-title",
   "i-thought-this-drought-would-bear-fruit-whatever-they-say-gods-not-cute",
   "something-juicy"
  ],
  "continuations": []
 },
 {
  "id": "womb",
  "clue": "WOMB",
  "finding": "MOTHER",
  "bsl": 4,
  "why": "mother: leaving her world and wrecking her flowers to build your own, her absence (the babysitter, the hollow), and finding the way back to her womb — the arrival a c-section never gave.",
  "slugs": [
   "a-barrier-is-necessary",
   "my-mom-taught-me",
   "when-plates-get-angry",
   "feels-like-ive-been-here-before",
   "moms-like-mom-and-dads-like",
   "i-went-to-see",
   "shitting",
   "painful-story-1",
   "i-hit-my-flex-as-usual",
   "being-denied-home-by-my-own-lungs",
   "a-poem-talking-about-talking-about-myself-talks-about-myself"
  ],
  "continuations": []
 },
 {
  "id": "origin",
  "clue": "ORIGIN",
  "finding": "STARS",
  "bsl": 1,
  "why": "the star i once was, shooting stars, a shrinking star, dead stars hammered down, the path to stars, star dust under the bed.",
  "slugs": [
   "the-star-i-once-was",
   "is-the-shooting-stars",
   "i-fear-not-suffering",
   "a-shrinking-star",
   "my-cult-cigar-butt",
   "this-table",
   "the-dictator",
   "the-span-the-distance-first-place-and-the-resting-place"
  ],
  "continuations": []
 },
 {
  "id": "sun",
  "clue": "SUN",
  "finding": "FATHER",
  "bsl": 4,
  "why": "sun as god, sun's own perspective, the table where the sun left, every winter i gaze, wishing for a ship that outruns sunset.",
  "slugs": [
   "im-sorry",
   "hi",
   "have-you-ever",
   "is-there-a-sacred-place",
   "how-to-tell-if-someone-is-hideous",
   "sun-from-suns-perspective",
   "this-table",
   "every-winter-i-gaze",
   "my-face-pretty-as-fuck-yours-i-prefer-one-without-one",
   "eye-moved-on-i-kept-dreaming"
  ],
  "continuations": []
 },
 {
  "id": "moon",
  "clue": "MOON",
  "finding": "PRAYER",
  "bsl": 1,
  "why": "always face to face with the moon, never in prayer.",
  "slugs": [
   "broken-in-my-failure",
   "have-you-ever",
   "one-last-one-fore-psych-visit",
   "moon-demands-my-eyes-sotto-voce",
   "moon-makes-me-cry",
   "i-summon-thee"
  ],
  "continuations": []
 },
 {
  "id": "acclimatization",
  "clue": "ACCLIMATIZATION",
  "finding": "NOISE",
  "bsl": 1,
  "why": "the neighbours' fountain → atv sounds → construction sounds → meditating with construction sounds → car noises dullified: rage turning into practice.",
  "slugs": [
   "today",
   "good-and-bad-of-today",
   "and-piss-on-their-corpse",
   "i-will-be-more-selective-when-it-comes-to-feeling-feelings",
   "bohemian-whereabouts-and-sick-of-atv-sounds",
   "i-like-construction-sounds-today",
   "im-meditating-with-construction-sounds",
   "the-mattress-you-slept-on",
   "this-cant-be-goodbye",
   "fuck-what-you-heard",
   "is-there-really-that-much-going-around",
   "reductio-ad-absurdum"
  ],
  "continuations": [
   {
    "from": "good-and-bad-of-today",
    "to": "and-piss-on-their-corpse",
    "why": "same day: the fountain, then breaking the fountain"
   }
  ]
 },
 {
  "id": "stripping",
  "clue": "STRIPPING",
  "finding": "SILENCE",
  "bsl": 2,
  "why": "silence keeps vices, my silences are very silent — then quoted back years later: 'is your silences, silent?'",
  "slugs": [
   "silence-keeps-vices",
   "broken-in-my-failure",
   "calling-for-silence",
   "my-silences-are-very-silent",
   "language-fails",
   "and-piss-on-their-corpse",
   "fuck-what-you-heard",
   "on-communication",
   "percept-and-define-intercept-the-divine"
  ],
  "continuations": [
   {
    "from": "my-silences-are-very-silent",
    "to": "fuck-what-you-heard",
    "why": "'my silences are very silent' quoted back in caps"
   },
   {
    "from": "my-silences-are-very-silent",
    "to": "percept-and-define-intercept-the-divine",
    "why": "…and again: 'is your silences, silent?'"
   }
  ]
 },
 {
  "id": "ill",
  "clue": "ILL",
  "finding": "DOC",
  "bsl": 4,
  "why": "the psychiatrist, the night before the visit, the pills killing the ego, forgetting the meds, 600 mg, anti-depressants ain't.",
  "slugs": [
   "mental-institutions",
   "bipolar-isnt-bipolar",
   "what-is-it-about",
   "one-last-one-fore-psych-visit",
   "imma-fuck-you-up-tomorrow",
   "we-can-have-a-good-thing-doc",
   "doctor-them-pills-are-killing-my-ego",
   "doctor-im-fucking",
   "i-knew",
   "what-needs-repressing",
   "practice",
   "welcome-to-todays-session",
   "pills-are-cool-anti-depressants-aint"
  ],
  "continuations": [
   {
    "from": "one-last-one-fore-psych-visit",
    "to": "we-can-have-a-good-thing-doc",
    "why": "the night before the psych visit, three poems to doc"
   }
  ]
 },
 {
  "id": "frienemy",
  "clue": "FRIENEMY",
  "finding": "BRAIN",
  "bsl": 4,
  "why": "one night, Feb 25 2025: nine poems fighting your own brain.",
  "slugs": [
   "i-dont-give-a-fuck-about-any-of-you",
   "its-a-new-day-and-i-still-wanna-fuck-myself",
   "im-going-to-fight-you-till-we-stop-and-fuck",
   "i-need-to-have-sex-with-myself",
   "you-are-asked-to-step-forward",
   "i-am-going-to-shout-now",
   "i-cant-handle-my-brain",
   "im-the-greatest-ever",
   "i-need-cocaine",
   "i-havent-felt-dumb-in-a-while"
  ],
  "continuations": []
 },
 {
  "id": "atone",
  "clue": "ATONE",
  "finding": "SORRY",
  "bsl": 4,
  "why": "at-one. Not apologies for wrongs — apologies for being: too much, too big, too alive. To everyone for taking up space, to the mother for growing, for god, and at last i to eye: 'i'm sorry for the absence… now i am finally able to let it go and join you'.",
  "slugs": [
   "im-sorry",
   "im-sorry-1",
   "i-dont-shoot-down",
   "a-barrier-is-necessary",
   "god-is-the-devil",
   "nikola-tosic-said",
   "ive-been",
   "hr-girlfriend",
   "how-to-tell-if-someone-is-hideous",
   "the-live-edge-over-the-dead-core",
   "saying-ugly-things-to-an-ugly-thing",
   "hear-hear-were-here"
  ],
  "continuations": []
 },
 {
  "id": "kiddo",
  "clue": "KIDDO",
  "finding": "CHILD",
  "bsl": 4,
  "why": "'you don't need to be anything kiddo, you're already that'. The kid you guard from the world — headphones blasting, ice-cream, staring at the moon — turns out to be you: from the boy who beat you at rock paper scissors to 'invisible child now seen'.",
  "slugs": [
   "why-the-mom",
   "silence-keeps-vices",
   "you-will",
   "pitiful",
   "broken-in-my-failure",
   "is-the-shooting-stars",
   "if-i-had-kids",
   "nothing-cures-my-sadness",
   "i-hit-my-flex-as-usual",
   "schoolyard",
   "september-4-reminiscing"
  ],
  "continuations": []
 },
 {
  "id": "door",
  "clue": "DOOR",
  "finding": "HOME",
  "bsl": 3,
  "why": "the door locked with paper on the den, doors shut and blown open, god left at the doorstep ('i'm home but i'm homesick'), the soul as an inn — and at last 'knocked on many doors, some belonged to me… i now am in'.",
  "slugs": [
   "for-a-overlooker-to-see",
   "ive-been-away",
   "my-mom-taught-me",
   "a-lot-has-changed-in-the-midst-of-the-storm",
   "practice",
   "how-to-tell-if-someone-is-hideous",
   "this-table",
   "two-people-at-a-door-each-seeing-something-different",
   "being-denied-home-by-my-own-lungs",
   "pope-with-a-home-outside-of-church",
   "my-face-pretty-as-fuck-yours-i-prefer-one-without-one",
   "put-god-in-the-doorstep-he-wouldnt-eat-whats-in-my-fridge",
   "and-joy-enjoy",
   "the-span-the-distance-first-place-and-the-resting-place",
   "2121-a-bird-chirps-still-a-recovering-ill-burning-my-will",
   "eye-was-teary-i-forgot"
  ],
  "continuations": [
   {
    "from": "pope-with-a-home-outside-of-church",
    "to": "put-god-in-the-doorstep-he-wouldnt-eat-whats-in-my-fridge",
    "why": "'put god at the doorstep' → becomes the title"
   }
  ]
 },
 {
  "id": "witness",
  "clue": "WITNESS",
  "finding": "PAPER",
  "bsl": 2,
  "why": "the page as someone you talk to: from 'my god is paper' and the blank page with a pulse, to greeting it after an absence, asking it to lie, and 'dear paper i've been far from you and close to myself'.",
  "slugs": [
   "william-blake-painting",
   "ive-been-away",
   "blimp-blimp",
   "no-title-everything-sucks",
   "hi-paper",
   "whos-a-twat-and-whos-a-good-boy",
   "hi-paper-lie-paper",
   "cabs-fare",
   "bo-kat-grnd-kadar-bo-mudur",
   "shake-but-nothing-left-carbonation-gone-flat",
   "6-days-to-sunday"
  ],
  "continuations": [
   {
    "from": "blimp-blimp",
    "to": "cabs-fare",
    "why": "'staring at a blank page but there is a pulse / with other gods there is a sense of false' reused"
   },
   {
    "from": "hi-paper",
    "to": "whos-a-twat-and-whos-a-good-boy",
    "why": "'who's a twat and who's a good boy' — last line becomes the next title"
   }
  ]
 },
 {
  "id": "righter",
  "clue": "RIGHTER",
  "finding": "RIDER",
  "bsl": 2,
  "why": "not a writer, a righter: 're-writer of all wrongly regarded', 'i right as wrongs surface', riding the rhymes until 'no longer riding the rhymes' — the claim behind the tagline.",
  "slugs": [
   "what-to-be",
   "am-i-supposed-to",
   "im-not-a-writer",
   "i-need-to-be-slow",
   "i-chose-a-new-spot-for-writing",
   "i-am-not-a-writer",
   "fighter-all-nighter",
   "i-have-a-serious-addiction",
   "waiting-takes-too-longvoice-change",
   "every-yes-is-a-death-of-no",
   "see-me-like-my-neighbour-does",
   "in-life-one-is-always-lonely",
   "put-on-your-gold-ring-old-king",
   "ars-poetica-1",
   "to-follow-or-lead",
   "me-and-him",
   "pope-with-a-home-outside-of-church"
  ],
  "continuations": []
 },
 {
  "id": "bells",
  "clue": "BELLS",
  "finding": "DEATH",
  "bsl": 4,
  "why": "death approached again and again and life returned to each time — 'the millionth aborted one'. The tolling bells as reminders of how little you've lived, and the schoolyard bell that calls everyone inside.",
  "slugs": [
   "consumption",
   "this-whole-deal-seems-so-weird",
   "pitiful",
   "life-is-a-funeral",
   "there-is-a-bus",
   "i-hate-that-i",
   "you-shall-be",
   "is-living-neglecting",
   "leap-of-faith-and-the-remember-me-button",
   "this-table",
   "in-life-one-is-always-lonely",
   "being-denied-home-by-my-own-lungs",
   "i-look-in-my-eyes",
   "schoolyard",
   "and-joy-enjoy",
   "the-span-the-distance-first-place-and-the-resting-place"
  ],
  "continuations": []
 },
 {
  "id": "mask",
  "clue": "MASK",
  "finding": "FACE",
  "bsl": 3,
  "why": "faces worn off a rack, hiding you, losing you in mazes — 'en güzel maske benim yüzüm', the most beautiful mask is my face — until one is taken off: 'rebellion with a face attached'.",
  "slugs": [
   "life-is-a-funeral",
   "you-rob-me-of-the-things-i-have",
   "how-i-feel-in-turkish",
   "folquenesch",
   "a-veil-unveiled",
   "i-was-painting",
   "my-face-tells-the-tale-of-mazes",
   "how-to-tell-if-someone-is-hideous",
   "i-look-in-my-eyes",
   "i-feel-so-much-cant-think-of-a-title",
   "my-face-pretty-as-fuck-yours-i-prefer-one-without-one",
   "september-4-reminiscing",
   "eye-was-teary-i-forgot"
  ],
  "continuations": []
 },
 {
  "id": "lamb",
  "clue": "LAMB",
  "finding": "PREY",
  "bsl": 3,
  "why": "hunter and hunted at once: the lamb hunted for its prettiness and roaring louder than any lion, the wolf that sees a lamb in its reflection, 'my scent attracts hunters, i'm not a prey' — and the open question: 'if it's a lamb, or a / or a'.",
  "slugs": [
   "a-barrier-is-necessary",
   "pretty-bitches-on-four",
   "moms-like-mom-and-dads-like",
   "im-not-the-largest",
   "vulnerability-teaches-you-youre-not-strong",
   "is-there-really-that-much-going-around",
   "this-message-is-broadcasted-from-a-primal-place",
   "friday-september-11",
   "and-joy-enjoy",
   "the-span-the-distance-first-place-and-the-resting-place"
  ],
  "continuations": []
 },
 {
  "id": "water",
  "clue": "WATER",
  "finding": "SEA",
  "bsl": 1,
  "why": "water: the water machine, sunken ship, skinny dipping, back to the womb underwater, the journey to the sea, still water still moves.",
  "slugs": [
   "severe-pain",
   "calling-for-silence",
   "disregard-everything-that-comes-out-of-my-mouth",
   "can-poetry-ever-be-a-sung-song",
   "same-nakedness-different-framing",
   "i-hit-my-flex-as-usual",
   "being-denied-home-by-my-own-lungs",
   "untitledaugust31a-journey-to-the-sea",
   "september-4-reminiscing",
   "eye-was-teary-i-forgot"
  ],
  "continuations": [
   {
    "from": "untitledaugust31a-journey-to-the-sea",
    "to": "eye-was-teary-i-forgot",
    "why": "'eye was teary eyed' at the sea → 'eye was teary, i forgot'"
   }
  ]
 },
 {
  "id": "promised",
  "clue": "PROMISED",
  "finding": "WINTER",
  "bsl": 1,
  "why": "seasons: two summers orangeless, last rain before bloom, this year was, every winter i gaze ('winter is promised'), a dostoyevsky winter.",
  "slugs": [
   "knots-and-puzzles",
   "last-rain-before-bloom",
   "today",
   "this-year-was",
   "bruises-on-my-legs-are-identical",
   "every-winter-i-gaze",
   "6-days-to-sunday",
   "eye-was-teary-i-forgot"
  ],
  "continuations": []
 },
 {
  "id": "crown",
  "clue": "CROWN",
  "finding": "PURPLE",
  "bsl": 1,
  "why": "blue and purple space, purple my crown, the purple girl, 42 weeks: purple, portal, immortal.",
  "slugs": [
   "ive-been",
   "bruises-on-my-legs-are-identical",
   "being-denied-home-by-my-own-lungs",
   "purple-girl-do-you-wanna-dance-in-purple-rain",
   "42-weeks",
   "sun-aug-2-2323"
  ],
  "continuations": []
 },
 {
  "id": "spar",
  "clue": "SPAR",
  "finding": "GOD",
  "bsl": 3,
  "why": "sparring with god: god never read the bible, i boxed god, god is the devil, what does god do, god you need a god too.",
  "slugs": [
   "my-first-note",
   "angels-swing-their-feet-off-my-collar-bone",
   "hi",
   "god-is-the-devil",
   "i-got-a-question-that-hasnt-formed-yet",
   "im-going-to-fuck-you-till-it-all-makes-sense",
   "practice",
   "the-live-edge-over-the-dead-core",
   "pope-with-a-home-outside-of-church",
   "put-god-in-the-doorstep-he-wouldnt-eat-whats-in-my-fridge"
  ],
  "continuations": [
   {
    "from": "pope-with-a-home-outside-of-church",
    "to": "put-god-in-the-doorstep-he-wouldnt-eat-whats-in-my-fridge",
    "why": "'put god at the doorstep' → becomes the title"
   }
  ]
 },
 {
  "id": "earned",
  "clue": "EARNED",
  "finding": "SLEEP",
  "bsl": 1,
  "why": "earning sleep: my sleep, o sleep, sleeping pill on a sleepless night — and a year later, earned my rest.",
  "slugs": [
   "my-sleep",
   "it-was-a-mistake",
   "i-dont-like",
   "ive-been",
   "what-is-it-about",
   "i-really-have-no-idea-whatsoever",
   "i-really-love-my-friends",
   "whats-greater-than-love",
   "nothing-new",
   "earned-my-rest"
  ],
  "continuations": [
   {
    "from": "my-sleep",
    "to": "earned-my-rest",
    "why": "'i earned my sleep today' → 'i don't feel like i earned my rest'"
   }
  ]
 },
 {
  "id": "crowded",
  "clue": "CROWDED",
  "finding": "ALONE",
  "bsl": 3,
  "why": "lonely in a crowded room, always lonely, a mind so thinned, and the isolation poems written back to back on Jul 3.",
  "slugs": [
   "have-you-ever",
   "in-life-one-is-always-lonely",
   "today-im-writing-an-ugly-poem-consisting-of-ugly-habits-and-ugly-thoughts",
   "a-mind-so-thinned-it-cant-reconstruct-the-abundance-it-once-had",
   "two-lives-no-identity",
   "occupied-in-isolation",
   "to-follow-or-lead",
   "ramblings-of-a-god-and-loneliness-of-a-human"
  ],
  "continuations": [
   {
    "from": "two-lives-no-identity",
    "to": "occupied-in-isolation",
    "why": "'i don't wanna go into isolation when i resign to myself' → 'i don't wanna be alone when i resign to myself'"
   }
  ]
 },
 {
  "id": "space",
  "clue": "SPACE",
  "finding": "LOVE",
  "bsl": 2,
  "why": "love: the deskmate, wind carries your scent, the door, the cab's fare, love lee, purple girl, be in the same space.",
  "slugs": [
   "i-really-love-my-friends",
   "whats-greater-than-love",
   "i-knew",
   "wind-carries-your-scent",
   "two-people-at-a-door-each-seeing-something-different",
   "cabs-fare",
   "abandonment-of-meaning-in-favor-of-presence",
   "love-lee",
   "ranking-my-best-sexes",
   "purple-girl-do-you-wanna-dance-in-purple-rain",
   "be-in-the-same-space",
   "mistakes-mistakes-mistakes-all-i-ever-do-is-mistakes-fuck-up-fuck-up-fuck-up-im-fucked-up"
  ],
  "continuations": []
 }
];
