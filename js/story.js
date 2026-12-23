const CRISIS_PATTERN = /\b(suicide|kill myself|kill yourself|end my life|want to die|don't want to live|do not want to live|self[- ]harm|hurt myself|cutting myself)\b/i;

const THEMES = [
  {
    id: "rest",
    words: ["tired", "exhausted", "sleep", "rest", "weary", "drained", "burned out", "burnt out"],
    place: "workshop",
    placeName: "Open Workshop",
    person: "kai",
    personName: "Kai",
    title: "A Slower Page",
  },
  {
    id: "worry",
    words: ["worried", "worry", "anxious", "anxiety", "scared", "afraid", "nervous", "panic", "overwhelmed"],
    place: "garden",
    placeName: "Quiet Garden",
    person: "mira",
    personName: "Mira",
    title: "What the Garden Hears",
  },
  {
    id: "boundary",
    words: ["boundary", "boundaries", "said yes", "pressure", "limit", "too much", "can't say no", "cannot say no"],
    place: "community_kitchen",
    placeName: "Community Kitchen",
    person: "rowan",
    personName: "Rowan",
    title: "A Line in Your Own Words",
  },
  {
    id: "overextend",
    words: ["overextend", "people pleasing", "no time", "everyone needs", "giving more"],
    place: "community_kitchen",
    placeName: "Community Kitchen",
    person: "jordan",
    personName: "Jordan",
    title: "Enough for This Chapter",
  },
  {
    id: "critic",
    words: ["stupid", "failure", "not enough", "critic", "hate how", "ashamed", "worthless"],
    place: "library",
    placeName: "Lantern Library",
    person: "jun",
    personName: "Jun",
    title: "The Sentence You Wrote",
  },
  {
    id: "grief",
    words: ["miss", "grief", "lost", "gone", "lonely", "alone", "absence", "remember"],
    place: "riverside",
    placeName: "Riverside Path",
    person: "elena",
    personName: "Elena",
    title: "What the River Keeps",
  },
  {
    id: "kindness",
    words: ["harsh", "unkind", "forgive", "compassion", "gentle", "kind to myself"],
    place: "overlook",
    placeName: "Hill Overlook",
    person: "soren",
    personName: "Soren",
    title: "A Kinder Next Line",
  },
];

const DEFAULT_THEME = {
  id: "present",
  place: "safe_haven",
  placeName: "Safe Haven",
  person: "alex",
  personName: "Alex",
  title: "The Page You Started",
};

export function looksLikeCrisis(text) {
  return CRISIS_PATTERN.test(String(text || ""));
}

export function excerptJournal(text, limit = 90) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  return `${clean.slice(0, limit - 1).trim()}…`;
}

export function classifyJournal(text) {
  const lower = String(text || "").toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const theme of THEMES) {
    const score = theme.words.reduce((count, word) => count + (lower.includes(word) ? 1 : 0), 0);
    if (score > bestScore) {
      best = theme;
      bestScore = score;
    }
  }
  return best || DEFAULT_THEME;
}

export function isStoryQuestId(questId) {
  return String(questId || "").startsWith("story_");
}

export function buildStoryQuest(chapter, entry, playerName) {
  const theme = classifyJournal(entry);
  const excerpt = excerptJournal(entry);
  const name = playerName || "Traveler";
  return {
    id: `story_${chapter}`,
    quest: {
      title: `${theme.title}`,
      description: `${name}, this chapter follows your journal: “${excerpt}”`,
      auto_start: false,
      personal: true,
      theme: theme.id,
      excerpt,
      steps: [
        {
          id: "visit",
          text: `Carry that sentence to the ${theme.placeName}.`,
          advance_on: { action: "visit", target: theme.place },
        },
        {
          id: "talk",
          text: `Talk with ${theme.personName} while that journal line is still yours.`,
          advance_on: { action: "talk", target: theme.person },
        },
        {
          id: "reflect",
          text: "Write one more journal sentence about what you noticed. Your words stay in this browser.",
          advance_on: { action: "journal" },
        },
      ],
      rewards: { mood: 4, awareness: 4, resilience: 2 },
    },
  };
}
