// =========================================================
// Grettisson project registry — the homepage's single source of truth.
// To add a project, append one entry here; the grid, filters and
// counts all update automatically. Nothing else needs to change
// (except the <noscript> fallback list in index.html).
//
//   id       unique slug (used for DOM ids)
//   title    card title
//   icon     emoji shown in the icon tile
//   blurb    one-line summary, always visible
//   details  optional longer text behind the "more" expander
//   url      project path on grettisson.is
//   status   'live' | 'wip' | 'planned'
//   tags     filter labels, e.g. 'game', 'tool', 'daily'
//   featured true pins the card to the top with an amber edge
// =========================================================

const PROJECTS = [
  {
    id: 'godzilla',
    title: 'Godzilla — City Rampage',
    icon: '🦖',
    blurb: 'Auto-walking city smasher with a pink atomic beam — one seeded run per day, Wordle-style.',
    details: 'Swim sections, jumps and a pink atomic beam. Same seeded city for everyone in the daily challenge — one run per day, Wordle-style sharing.',
    url: '/projects/godzilla/',
    status: 'live',
    tags: ['game', 'daily'],
    featured: true
  },
  {
    id: 'coffee-empire',
    title: 'Coffee Empire',
    icon: '☕',
    blurb: "Incremental coffee tycoon — from street cart to the world's largest coffee corporation.",
    details: 'Farms, roasteries, logistics, research, commodity markets, competitors, acquisitions and a Legacy prestige system. 48 businesses, 276 upgrades, 45 achievements, offline progression and JSON saves. Works offline.',
    url: '/projects/coffee-empire/',
    status: 'live',
    tags: ['game'],
    featured: true
  },
  {
    id: 'prism',
    title: 'PRISM',
    icon: '🌐',
    blurb: 'Intelligence dashboard — events, feeds, watchlists and risk scoring.',
    details: 'Live event tracking, article feeds, watchlists and risk scoring. Built phase by phase, with a zero-dependency smoke-test suite at every step.',
    url: '/projects/prism/frontend/',
    status: 'live',
    tags: ['tool'],
    featured: true
  },
  {
    id: 'solar-system',
    title: 'Solar System',
    icon: '🪐',
    blurb: 'A real ephemeris-driven orrery — scrub through two millennia and watch the planets actually move.',
    details: 'Positions come from the JPL planetary ephemeris, not a canned animation, so Mars really does loop backwards at opposition. Drag through time, find the next conjunction, and fly to any of 22 moons. Saturn gets its rings, Uranus its sideways moons, and Triton orbits backwards.',
    url: '/projects/solar-system/',
    status: 'live',
    tags: ['tool', 'experiment'],
    featured: false
  },
  {
    id: 'chessbot',
    title: 'Chess',
    icon: '♟️',
    blurb: 'Chess against a five-level engine that thinks in a worker — or a friend, locally.',
    details: 'Minimax with alpha-beta, piece-square tables, quiescence search and a transposition table, running in a Web Worker across five difficulty levels. Or pass-and-play locally, play as Black, and watch the live eval bar.',
    url: '/projects/chessbot/',
    status: 'live',
    tags: ['game'],
    featured: false
  },
  {
    id: 'verdlengjan',
    title: 'Verðlengjan',
    icon: '🥐',
    blurb: 'Hvað kostar dæmið? Daily Krónan price guesser.',
    details: "Guess today's five prices and bake a vínarbrauðslengja — the closer your guess, the longer the pastry. Wordle-style sharing. The price bank is refreshed weekly from the official Krónan API.",
    url: '/projects/verdlengjan/',
    status: 'live',
    tags: ['game', 'daily'],
    featured: false
  },
  {
    id: 'daily-games-stats',
    title: 'Daily Games Stats',
    icon: '🏆',
    blurb: 'Shared leaderboard for the daily games.',
    details: 'Size It Up, Skuggabaldur, Krillion, Verðlengjan, TimeGuessr and Farflung. Register with a 4-digit PIN, paste your daily share text — the game is detected automatically — and compare scores with friends.',
    url: '/projects/daily-games-stats/',
    status: 'live',
    tags: ['tool', 'daily'],
    featured: false
  },
  {
    id: 'stickynotes',
    title: 'Sticky Notes',
    icon: '📝',
    blurb: 'Markdown-enabled sticky notes, right in your browser.',
    details: "Jot things down and keep them on your board. No account, no server — your notes live in your browser's local storage.",
    url: '/projects/stickynotes/',
    status: 'live',
    tags: ['tool'],
    featured: false
  },
  {
    id: 'fibonacci',
    title: 'Fibonacci Generator',
    icon: '🔢',
    blurb: 'Calculate the n-th Fibonacci number, exactly.',
    details: 'With a short introduction to the mathematics behind the sequence.',
    url: '/projects/fibonacci/',
    status: 'live',
    tags: ['tool', 'experiment'],
    featured: false
  },
  {
    id: 'katrin',
    title: 'EgMunVinna',
    icon: '🎬',
    blurb: "Katrín Leifsdóttir's personal page.",
    details: 'Hæ, ég heiti Katrín Leifsdóttir.',
    url: '/projects/katrin/',
    status: 'live',
    tags: ['site'],
    featured: false
  },
  {
    id: 'todolist',
    title: 'To Do List',
    icon: '✅',
    blurb: 'A simple to-do list app.',
    details: 'Coming soon — work in progress.',
    url: '/projects/todolist/',
    status: 'wip',
    tags: ['tool'],
    featured: false
  },
  {
    id: 'logic-simulator',
    title: 'Logic Simulator',
    icon: '🔌',
    blurb: 'Build digital circuits from individual logic gates — the road to a working CPU.',
    details: 'A browser-based digital logic simulator: drag gates onto a canvas, wire them up and watch signals propagate in real time. Phase 1 ships the circuit editor, basic gates and combinational simulation; sequential logic, memory and a full 8-bit CPU follow in later phases.',
    url: '/projects/logic-simulator/',
    status: 'wip',
    tags: ['tool', 'experiment'],
    featured: false
  },
  {
    id: 'the-cpu',
    title: 'The CPU',
    icon: '🧠',
    blurb: 'A photorealistic processor you can orbit — watch the silicon think.',
    details: 'Interactive 3D CPU: cinematic intro, scalable 4–32 core die, pipeline simulation with typed signal pulses, inspect/follow, lessons, viz modes (die / exploded / thermal / signals), workloads and live IPC/cache stats. Mobile LOD and dense-core framing included. A separate 8-bit breadboard page lives at /projects/the-cpu/8-bit/.',
    url: '/projects/the-cpu/',
    status: 'live',
    tags: ['tool', 'experiment'],
    featured: false
  },
  {
    id: 'logged-in',
    title: "INVESTIGATION: What's Really Inside Your Donut?",
    icon: '🖥️',
    blurb: 'Someone left the screen on.',
    details: 'The session never ended.',
    url: '/projects/logged-in/',
    status: 'live',
    tags: ['tool'],
    featured: false
  }
];
