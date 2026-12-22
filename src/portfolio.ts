/**
 * Pencil on a screenshot: a loop round something (or a line under it) and maybe a note beside it.
 * `at` is left, top, width and height in percent of the picture. Notes sit in the margin on their
 * `side`, at `y` percent of the picture's height (the middle of the mark if left out).
 */
export type Mark = {
  at: [number, number, number, number];
  note?: string;
  side?: "left" | "right";
  y?: number;
  line?: boolean;
  /** Where its number goes, in percent, when above-left of the loop would sit on another one. */
  no?: [number, number];
};
export type ProjectImage = {
  image: string;
  imageSrcSet?: string;
  imageWidth: number;
  imageHeight: number;
  alt: string;
  caption: string;
  featured?: boolean;
  marks?: Mark[];
  /**
   * The part a phone shows instead of a whole desktop screen: left, top, width and height in
   * percent of the picture. A tap opens all of it.
   */
  phone?: [number, number, number, number];
};
export type CaseStudy = ProjectImage & {
  id: string;
  name: string;
  kind: string;
  summary: string;
  /**
   * What search engines and link previews show. `app` describes the product in structured data:
   * a schema.org application category, and whether it runs in the browser.
   */
  seo: { title: string; description: string };
  contribution: string;
  stage: string;
  stack: string[];
  examples?: ProjectImage[];
  galleryHeading?: string;
  galleryIntro?: string;
  features?: (ProjectImage & { title: string; body: string })[];
  source?: string;
  demo?: string;
  demoLabel?: string;
  intro: string;
  sections: { title: string; body: string; link?: { href: string; label: string } }[];
  flow: string[];
};

const blockwright: CaseStudy = {
  id: "blockwright",
  name: "Blockwright",
  contribution:
    "Solo: the studio in the game, the local agent runtime, the Python geometry toolkit, the block data read from the game, and the checks behind every delivered build.",
  stage: "Personal toolchain · private repository",
  kind: "Minecraft studio for coding agents",
  summary:
    "A studio inside Minecraft where AI agents design, render and check whole buildings. Describe what you want in the game, and get back a plan of every block that you can still edit: a schematic, which the Litematica mod loads.",
  seo: {
    title: "Blockwright: AI Minecraft build studio | Vincent May",
    description:
      "Blockwright lets Codex and Claude design Minecraft builds in Python, render and check them, and deliver Litematica schematics. See the builds.",
  },
  stack: ["Python", "NumPy", "Java", "Fabric", "Minecraft"],
  image: "/projects/blockwright-tidal.webp",
  imageSrcSet:
    "/projects/blockwright-tidal-960.webp 960w, /projects/blockwright-tidal-1920.webp 1920w, /projects/blockwright-tidal.webp 3840w",
  imageWidth: 3840,
  imageHeight: 2400,
  alt: "The Tidal Engine: a Minecraft power station with a giant cut-away turbine of copper and prismarine blades between two unequal towers, above a narrow blue water channel, rendered on black.",
  caption: "Tidal Engine · 300 × 200 × 240 blocks · studio render of the delivered schematic",
  phone: [14, 8, 66, 86],
  // The same build as the brief and the review further down the case study.
  marks: [
    {
      at: [42.5, 26, 21.5, 46],
      note: "The brief asked for one giant turbine, cut open. It does not turn, and the agent said so.",
      side: "right",
      y: 34,
    },
    {
      at: [28, 33, 11, 9],
      note: "The shorter of two unequal towers, as the brief described them.",
      side: "left",
      y: 30,
    },
    {
      at: [52, 72.5, 10.5, 11],
      note: "The narrow seawater channel from the brief runs under the turbine.",
      side: "right",
      y: 80,
    },
  ],
  examples: [
    {
      image: "/projects/blockwright-fable-universe.webp",
      imageSrcSet:
        "/projects/blockwright-fable-universe-960.webp 960w, /projects/blockwright-fable-universe-1920.webp 1920w, /projects/blockwright-fable-universe.webp 3840w",
      imageWidth: 3840,
      imageHeight: 2400,
      featured: true,
      alt: "Fable Universe: a volumetric Minecraft universe with a white spiral galaxy, blue dust lanes, a ringed gas giant, a blue-green planet, coloured nebulae, and a surrounding three-dimensional star field",
      caption: "Fable Universe · 400 × 250 × 400 blocks · schematic render",
    },
    {
      image: "/projects/blockwright-solar.webp",
      imageSrcSet:
        "/projects/blockwright-solar-960.webp 960w, /projects/blockwright-solar-1920.webp 1920w, /projects/blockwright-solar.webp 3840w",
      imageWidth: 3840,
      imageHeight: 2400,
      alt: "Solar Containment: a floating Minecraft sculpture with broken copper rings, layered dark fins, glass, and a bright amber core visible through the open frame",
      caption: "Solar Containment · schematic render",
    },
    {
      image: "/projects/blockwright-stellar-002.webp",
      imageSrcSet:
        "/projects/blockwright-stellar-002-960.webp 960w, /projects/blockwright-stellar-002-1920.webp 1920w, /projects/blockwright-stellar-002.webp 3840w",
      imageWidth: 3840,
      imageHeight: 2400,
      alt: "Stellar Star 002: the outline of a four-pointed star built from a thin line of white blocks, with a tilted ring through its middle, on black",
      caption: "Stellar Star 002 · schematic render",
    },
    {
      image: "/projects/blockwright-under-glass.webp",
      imageSrcSet:
        "/projects/blockwright-under-glass-960.webp 960w, /projects/blockwright-under-glass-1920.webp 1920w, /projects/blockwright-under-glass.webp 3840w",
      imageWidth: 3840,
      imageHeight: 2400,
      featured: true,
      alt: "Universe Under Glass: a three-dimensional Minecraft universe sculpture, with cutaway glass shells, blue and purple spiral arms, intersecting orbital rings, and a raised viewing walkway",
      caption: "Universe Under Glass · schematic render",
    },
  ],
  intro:
    "A Fabric mod puts a studio inside Minecraft and talks to a local Python daemon that runs Codex and Claude. The agent writes each build as a Python script, with NumPy, geometry helpers and block data taken from the game itself. Blockwright lints the script, exports a Litematica schematic and renders it, and the agent looks at the render and revises. It never places blocks in a live world: the schematic is the product, with its versions and the evidence of every check attached.",
  flow: [
    "Brief & references",
    "In-game agent thread",
    "Programmatic geometry",
    "Inspect & revise",
    "Verified schematic",
  ],
  sections: [
    {
      title: "Persistent agents inside the game",
      body: "Threads live in the daemon and keep their conversations, drafts, build versions and tool activity. You can steer a running agent, queue the next request, attach an image, or give it a selected area’s terrain and player position. Closing the screen leaves the daemon in charge of the work.",
    },
    {
      title: "Geometry and materials the agent can inspect",
      body: "The agent’s Python places exact Minecraft block states. A block reference, Blockpedia, tells it the measured colours and textures, and the shapes of blocks that are not plain cubes come from the game itself. The agent looks at renders and structural checks of its own work and corrects what is wrong, instead of stopping at the first export.",
    },
    {
      title: "Verification tied to the delivered schematic",
      body: "The exported blocks are checked against the game’s own block registry and against the structure of the build. If a build is meant to do something, an isolated Minecraft GameTest can try it, and the result is recorded for exactly the file it ran on. A list of materials and a check against the terrain help to plan where it goes.",
    },
  ],
  galleryHeading: "Builds the agents made.",
  galleryIntro:
    "Each started from a different brief. Fable Universe has planets throughout its whole volume. Solar Containment is a sculpture around an amber core that looks like machinery but does not work as one. Stellar Star 002 is only the outline of a star, with a tilted ring through its middle, and Universe Under Glass has spiral arms inside cutaway glass shells. The pictures are studio renders of the delivered schematics, not game screenshots.",
  features: [
    {
      image: "/projects/blockwright-studio.webp",
      imageSrcSet:
        "/projects/blockwright-studio-960.webp 960w, /projects/blockwright-studio-1440.webp 1440w, /projects/blockwright-studio.webp 1920w",
      imageWidth: 1920,
      imageHeight: 760,
      alt: "Blockwright’s Minecraft studio showing the Tidal Engine brief and the agent’s design response.",
      caption: "Build brief · in-game studio",
      phone: [19, 24, 44, 62],
      marks: [{ at: [20.5, 78.4, 16.7, 3.4] }, { at: [81.8, 82.6, 15.6, 3.2] }],
      title: "Direct the build in a persistent agent thread.",
      body: "Give the agent a brief, a reference image, or terrain context from the game. It can write geometry code, inspect renders, and revise the build in the same thread. The thread keeps the model, the design intent, the tool activity and every version together.",
    },
    {
      image: "/projects/blockwright-review.webp",
      imageSrcSet:
        "/projects/blockwright-review-960.webp 960w, /projects/blockwright-review-1440.webp 1440w, /projects/blockwright-review.webp 1920w",
      imageWidth: 1920,
      imageHeight: 760,
      alt: "Blockwright’s studio with the delivered Tidal Engine schematic, structural evidence, and the independent review-model menu open.",
      caption: "Schematic delivered · choosing another model for the review",
      phone: [19, 26, 42, 58],
      marks: [{ at: [20.8, 53.9, 17.7, 6.6] }, { at: [82.6, 34, 15, 20.5] }],
      title: "A separate model can review the build.",
      body: "Pick another model from the list for a fresh look at the build. It can read but not change anything, and its verdict stays apart from the structural checks and the tests in the game. Every result names the version of the schematic it belongs to.",
    },
  ],
};

const povline: CaseStudy = {
  id: "povline",
  name: "POVLINE",
  demo: "https://povline.vincentmay.com/",
  demoLabel: "Try POVLINE",
  contribution:
    "Solo: product, design, the viewer and its layouts, the live-data backend, the library, the city map and the broadcast history.",
  stage: "Independent fan project · live",
  kind: "Multi-stream viewer for GTA V roleplay · live web app",
  summary:
    "On NoPixel, a GTA V server, streamers play characters who share one city, so every story is on several streams at once. POVLINE finds who is live in a crew, puts up to four streams side by side the way you like, and finds a moment again across the recordings.",
  seo: {
    title: "POVLINE: NoPixel multi-stream viewer | Vincent May",
    description:
      "POVLINE by Vincent May: watch up to four NoPixel streams from Twitch and Kick side by side, follow crews, save scenes and find a moment again.",
  },
  stack: ["React", "TypeScript", "Effect", "Cloudflare Workers", "Durable Objects", "Leaflet"],
  image: "/projects/povline-main.webp",
  imageWidth: 1672,
  imageHeight: 1080,
  alt: "POVLINE’s Brick Bois viewer with a large preview of anthonyz’s stream and smaller ones of buddha, omie and xqc stacked beside it.",
  caption: "One crew · a large stream and three beside it · October 2026",
  phone: [12.5, 9, 87.5, 86],
  marks: [
    {
      at: [12.5, 9.7, 36, 3.5],
      no: [31, 4.6],
      note: "Switch the layout, undo a change, add a stream.",
      side: "left",
      y: 9,
    },
    {
      at: [1.5, 24.2, 5.4, 10.2],
      no: [10.4, 29.5],
      note: "Open crews, broadcast history and the city map.",
      side: "left",
      y: 36,
    },
    {
      at: [92.5, 1.5, 6, 2.6],
      note: "Start again with an empty stage. No account needed.",
      side: "right",
      y: 8,
    },
    {
      at: [81.6, 56.1, 7, 2.9],
      note: "Every stream starts on its own and has its own sound.",
      side: "right",
    },
  ],
  intro:
    "To follow a crew you have to find its channels, choose whom to watch and keep track of what happened where. POVLINE does that in a React app on Cloudflare Workers with an Effect backend. I built it around three choices: a layout the viewer controls, live data that says how fresh it is, and a library that stays private.",
  flow: [
    "Public feeds: streams, crews, reports",
    "Effect services check and cache them",
    "A Durable Object keeps the latest state",
    "WebSockets bring changes to open tabs",
    "The browser keeps your scenes",
  ],
  sections: [
    {
      title: "A viewing layout you can control",
      body: "A scene holds up to 24 streams, and up to four of them play at once. Moving a pane does not reload the players that allow it, and on a computer a mini-player keeps the streams going while you browse the rest of POVLINE. After a reload the same streams are there again, but nothing starts to play by itself.",
    },
    {
      title: "Live data that says how fresh it is",
      body: "The Effect backend checks every public feed it reads, caches what it got, merges identical requests and backs off when a source fails. On Cloudflare, a Durable Object refreshes the data on a timer, keeps the last snapshot and pushes updates over WebSockets that sleep while nothing happens. Tabs in one browser share a connection; hidden or offline pages let go of it and catch up from the latest snapshot, with polling as a fallback. Each source’s timestamp shows whether its data is fresh, old or missing.",
    },
    {
      title: "Saved scenes that stay private",
      body: "Finding, watching, following and saving all work without an account: scenes, follows, favourites and notes stay in the browser. Signing in is optional and keeps them the same in every browser you use. The streams and the search are in the address of the page, so a link opens the same scene for somebody else, without your notes and settings.",
    },
  ],
  imageSrcSet:
    "/projects/povline-main-960.webp 960w, /projects/povline-main-1440.webp 1440w, /projects/povline-main.webp 1672w",
  features: [
    {
      image: "/projects/povline-viewer.webp",
      imageSrcSet:
        "/projects/povline-viewer-960.webp 960w, /projects/povline-viewer-1440.webp 1440w, /projects/povline-viewer.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "POVLINE’s layout with four tiles of the same size: previews of the Twitch streams of anthonyz, buddha, omie and xqc.",
      caption: "The same crew · four tiles of one size · October 2026",
      phone: [13, 15, 87, 84],
      marks: [{ at: [17.9, 11.5, 5.6, 3.3] }],
      title: "Arrange the streams the way you watch.",
      body: "Give one stream the main stage, or keep all four the same size. Pick a layout, move or swap the panes, and drag the lines between them.",
    },
    {
      image: "/projects/povline-crews.webp",
      imageSrcSet:
        "/projects/povline-crews-960.webp 960w, /projects/povline-crews-1440.webp 1440w, /projects/povline-crews.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "POVLINE’s Brick Bois page for the crew Brick Bois: five members, four of them live with a preview of their stream, and a button that opens all four.",
      caption: "A crew with four members live · public community data · October 2026",
      phone: [65.4, 27, 33.4, 40],
      marks: [{ at: [89.8, 34.4, 6.9, 3.7] }],
      title: "Open a whole crew at once.",
      body: "Find a crew, see who is in it and open everybody who is live with one click. The scene can follow the crew when members come and go, or stay a selection of your own. If you prefer Twitch or Kick, the viewer remembers.",
    },
    {
      image: "/projects/povline-map.webp",
      imageSrcSet:
        "/projects/povline-map-960.webp 960w, /projects/povline-map-1440.webp 1440w, /projects/povline-map.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1200,
      alt: "POVLINE’s map of the game’s city and its surroundings, with a fishing contest by the sea selected and its report open beside the map.",
      caption: "Map of the game’s world · a fishing contest in the game · December 2026",
      phone: [57, 8, 42, 42],
      marks: [{ at: [59.6, 26.2, 4.5, 6.8] }, { at: [74.4, 30.6, 11.6, 1.6], line: true }],
      title: "See what is going on in the city.",
      body: "The map shows events the community reports from inside the game, like this fishing contest, and the streamers who are around. A report names its source and time, and POVLINE never takes it as proof that somebody is showing the event live.",
    },
    {
      image: "/projects/povline-history.webp",
      imageSrcSet:
        "/projects/povline-history-960.webp 960w, /projects/povline-history-1440.webp 1440w, /projects/povline-history.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1200,
      alt: "POVLINE’s comparison of the broadcasts that were running on 20 December 2026 at 20:30: 101 of them, each with the time since it started and a link to the recording.",
      caption: "Every broadcast at one moment · public data · 20 December 2026",
      phone: [18.5, 8, 46, 46],
      marks: [{ at: [20.3, 14.7, 27.8, 4.9] }, { at: [81.6, 57.9, 14.1, 4.2] }],
      title: "Find the moment across broadcasts.",
      body: "Choose a time and see every broadcast that was running then. On Twitch the link jumps to about the right place in the recording. A moment you save stays private and opens the same list again later.",
    },
  ],
};

/** A screenshot in public/projects, with a 960px copy for small screens. */
const shot = (name: string, width: number, height: number) => ({
  image: `/projects/${name}.webp`,
  imageSrcSet: `/projects/${name}-960.webp 960w, /projects/${name}.webp ${width}w`,
  imageWidth: width,
  imageHeight: height,
});

const lemma: CaseStudy = {
  id: "lemma",
  name: "Lemma",
  kind: "AI study app · Moodle and lectures",
  summary:
    "Lemma brings a student’s courses and lecture recordings onto their own computer, finds anything in them and cites the exact slide or minute. The AI agent the student already pays for, Claude Code or Codex, turns them into practice exams, flashcards and a study plan.",
  seo: {
    title: "Lemma: AI study app for Moodle and lectures | Vincent May",
    description:
      "Lemma syncs Moodle courses and lectures, cites the exact slide or minute, and lets your own Claude Code or Codex write practice exams and a study plan.",
  },
  contribution:
    "Product, design and full-stack engineering: 97% of the commits. A second contributor made the other 28 commits.",
  stage: "Independent product · private beta, v1.4",
  stack: [
    "Electron",
    "React 19",
    "TanStack",
    "Effect",
    "SQLite",
    "Claude Agent SDK",
    "Convex",
    "Cloudflare",
  ],
  ...shot("lemma-today", 1440, 1120),
  alt: "Lemma’s home screen: a question box, today’s plan with two study sessions, an exam goal per module, and upcoming deadlines from Moodle and from a lecture.",
  caption: "Home · today’s plan · sample semester",
  phone: [32, 13.5, 41, 39],
  marks: [
    {
      at: [33.8, 19.9, 29, 1.7],
      line: true,
      note: "Ask about anything in the semester. The answer cites the slide or the minute.",
      side: "left",
      y: 22,
    },
    {
      at: [32.8, 34.3, 52.9, 11.8],
      note: "Today’s plan, made again every day from what was actually done.",
      side: "right",
      y: 38,
    },
    {
      at: [72.3, 51, 12.3, 6.8],
      no: [89.4, 54.4],
      note: "A goal for each exam. A higher goal gets more of the week.",
      side: "right",
      y: 58,
    },
    {
      at: [37.1, 95.8, 7.6, 1.6],
      no: [30.4, 96.4],
      line: true,
      note: "What a lecturer only said out loud, and the minute they said it.",
      side: "left",
      y: 88,
    },
  ],
  demo: "https://lemma.vincentmay.com",
  demoLabel: "Visit Lemma",
  features: [
    {
      ...shot("lemma-search", 1200, 776),
      alt: "Lemma search for “Scheduling” with eight results from section headings and slides of the Betriebssysteme module.",
      caption: "Search · slides, scripts and lectures · sample data",
      phone: [14.5, 32, 50, 60],
      marks: [{ at: [19, 85.6, 11.5, 2.1], line: true }],
      title: "Every citation opens the exact page or minute.",
      body: "Lemma syncs the student’s Moodle courses, files and timestamped Panopto transcripts, and searches all of it at once. Every source keeps a lasting ID, so a citation like “p. 21” or “45:10” opens the right page or second, even after the next sync.",
    },
    {
      ...shot("lemma-notes", 1200, 912),
      alt: "Lemma study notes for Betriebssysteme written by Claude Code, with a table of contents and an exam note linked to minute 9:00 of a lecture.",
      caption: "Study notes · written in an agent thread · sample module",
      phone: [27, 46, 47, 42],
      marks: [{ at: [14.4, 12.3, 26.5, 1.8], line: true }, { at: [29.8, 57.8, 16.5, 2.2], line: true }],
      title: "Ask your own agent, get cited notes.",
      body: "Each conversation runs on the student’s own Claude Code, through the Agent SDK, or on Codex. Queue a follow-up or steer an answer while it runs. Notes, flashcards and summaries are checked against schemas before they are saved, and they cite the material they came from.",
    },
    {
      ...shot("lemma-exam", 1200, 760),
      alt: "A Lemma practice exam: task 1 of 16 with true or false statements about processes and threads, a timer and a hand-in button.",
      caption: "Practice exam · online-exam format · sample questions",
      phone: [44.5, 6, 51, 50],
      marks: [{ at: [78.8, 9.6, 7.2, 5.2] }],
      title: "Practice that adapts.",
      body: "Practice exams follow the online-exam format of FOM, a German university of applied sciences. Flashcards adapt to the answers: a card that went wrong comes back soon, one that is known waits longer. A port of the FSRS‑6 scheduler decides when, and a question can have up to four variants.",
    },
    {
      ...shot("lemma-inbox", 1440, 1040),
      alt: "Lemma inbox with six upcoming items from Moodle, the campus system and a lecture, a meeting invitation from the group and an open task.",
      caption: "Inbox · Moodle, campus and lecture deadlines · sample data",
      phone: [30, 19, 42, 43],
      marks: [{ at: [34, 44, 23.5, 7.1] }],
      title: "Deadlines, even the ones only said out loud.",
      body: "The inbox and calendar gather deadlines from Moodle and the campus system and the lectures themselves, each with its source. Work that was handed in ticks itself off. The rest the student ticks off by hand.",
    },
  ],
  intro:
    "Course material is spread over Moodle pages, slide decks, lecture recordings and a campus portal. Lemma is a desktop app that brings it all onto the student’s computer and indexes it there. It has no AI of its own to sell: Claude Code or Codex do the writing, on the subscription the student already pays for. A phone or browser reaches that computer over an end-to-end encrypted channel, an MCP server opens the same material to other agents, and study groups can share what they make.",
  flow: [
    "Moodle and Panopto sync into one folder",
    "An index on the student’s computer",
    "Search gives every place a lasting ID",
    "Claude Code or Codex writes and cites them",
    "Phone and browser, over a sealed channel",
  ],
  sections: [
    {
      title: "Bring your own subscription",
      body: "Adapters for Claude, through the Agent SDK, and for the Codex app-server feed one orchestrator, which writes each action to an SQLite event log before it runs. The live stream and the stored log are the same data, so a client that loses its connection resumes from a sequence number instead of starting over.",
    },
    {
      title: "A sealed channel to the student’s computer",
      body: "Every browser has its own signing key, and the computer only accepts its owner’s Convex session. Each direction has its own encryption key, and every request is sealed and numbered, so the Cloudflare tunnel in between carries only ciphertext. There is one exception, and the student has to switch it on: a private copy in Convex, kept in the EU, for when the computer is off.",
    },
    {
      title: "Citations as a contract",
      body: "A source ID comes from where its file lives on disk, so renaming a folder would break every citation. That is why one file pins down the folder layout, and sync never deletes. Shared items describe their sources by file hash, so a classmate’s copy opens the same page in their own files.",
    },
  ],
};

const kiming: CaseStudy = {
  id: "kiming",
  name: "Kiming",
  kind: "Esports and chess tracker · live web app",
  summary:
    "Live matches, schedules, brackets and rankings for seven esports and chess in one calm view, in your own time zone. Every team gets a rating from Kiming’s own model.",
  seo: {
    title: "Kiming: esports and chess tracker | Vincent May",
    description:
      "Kiming shows live scores, schedules, brackets and rankings for CS2, League of Legends, Valorant, Dota 2, three more esports and chess. Open source.",
  },
  contribution: "Solo: product, brand, design, data pipelines, ratings research and deployment.",
  stage: "Independent product · live, early",
  stack: ["React 19", "TanStack", "TypeScript", "Convex", "Clerk", "Cloudflare Pages", "Stockfish"],
  ...shot("kiming-live", 1440, 900),
  alt: "Kiming’s Live page in the dark theme: a DreamLeague match between Natus Vincere and Liquid up front, three more live Dota games, the events running now and the next chess match.",
  caption: "Live · dark theme · real public match data",
  phone: [5.5, 14, 52, 42],
  marks: [
    {
      at: [6.5, 9.2, 32.3, 4.3],
      note: "Esports and chess side by side, filtered by game.",
      side: "left",
      y: 10,
    },
    {
      at: [78.9, 1.8, 10.4, 4.2],
      note: "One search for every team, player and event.",
      side: "right",
      y: 2,
    },
    {
      at: [80.8, 17.3, 10, 2.7],
      note: "Why this match comes first: it is the biggest one live.",
      side: "right",
      y: 22,
    },
    {
      at: [7.3, 93.8, 5, 4.8],
      note: "Each match shows its start time and how long until it starts.",
      side: "left",
      y: 90,
    },
  ],
  demo: "https://kiming.vincentmay.com",
  demoLabel: "Open Kiming",
  source: "https://github.com/vincentmay/Kiming",
  features: [
    {
      ...shot("kiming-light", 1440, 900),
      alt: "Kiming’s Live page in the light theme: the next big chess match up front, a PGL Major card with upcoming matches and results, and four live DreamLeague games.",
      caption: "Live · light theme · real public match data",
      phone: [44, 13.5, 49.5, 40],
      marks: [{ at: [82.3, 17.3, 8.5, 2.7] }],
      title: "The biggest match first, the rest close by.",
      body: "Live opens on the biggest match, live or next up: here the chess world championship, which goes on in three hours. Below it is what comes next and the latest results, grouped by event. Following builds a personal timeline, and scores can stay hidden for watching later.",
    },
    {
      ...shot("kiming-schedule", 1440, 900),
      alt: "Kiming’s schedule for 7 December: a day picker, game filters, a live DreamLeague round, a chess world championship match at 3:00 pm and other running events.",
      caption: "Schedule · one day · real public match data",
      phone: [5.5, 42, 42, 39],
      marks: [{ at: [81.5, 15.3, 9.2, 4.7] }, { at: [7.6, 71.3, 5.4, 5] }],
      title: "Every match, in your own time zone.",
      body: "The schedule goes day by day, by game or only what you follow. Calendar feeds put matches into your own calendar, Web Push alerts say when a followed match starts, and shared links show a preview picture rendered on the server.",
    },
    {
      ...shot("kiming-rankings", 1440, 900),
      alt: "Kiming rankings with the top five in Counter-Strike 2, League of Legends and Rocket League, and chess players by FIDE rating.",
      caption: "Rankings · every game on one page",
      phone: [5.5, 31, 44, 45],
      marks: [{ at: [6.6, 37.5, 29, 4.5] }, { at: [57.4, 59.2, 7.2, 2] }],
      title: "Rankings next to the official ones.",
      body: "Every esports ranking shows recent form and how sure the rating is, as a band. Counter-Strike shows Kiming’s rating next to Valve’s ranking, chess shows FIDE next to a live Kiming rating, and a team with a rebuilt roster is flagged.",
    },
    {
      ...shot("kiming-rating", 1440, 900),
      alt: "The Kiming rating for League of Legends: 50 teams with ratings and uncertainty, and a chart of how close the top 15 are.",
      caption: "Kiming rating · League of Legends · 50 teams",
      phone: [66.5, 46.5, 27, 48],
      marks: [{ at: [68.8, 50.3, 20.8, 2.3], line: true }, { at: [58.9, 55, 4.7, 3.7] }],
      title: "A rating fitted from every map.",
      body: "Every day Kiming fits a Bradley–Terry model over two years of map results, with a 120-day half-life, so recent maps count most. “How close the top is” draws each rating with its band and shows where the leaders really overlap.",
    },
  ],
  intro:
    "Keeping up with esports means following many games at once, each with its own sites, time zones and tournament formats. Kiming covers Counter-Strike 2, League of Legends, Rocket League, Valorant, Dota 2, Rainbow Six Siege, Trackmania and chess. It works out each stage’s format from who played whom and in what order, and draws brackets, Swiss stages, tables, duels, heats and lists each their own way. Lichess broadcasts play move by move with Stockfish in a browser worker, Twitch streams play in the page, and all of it is open source under AGPL‑3.0.",
  flow: [
    "Gather public match data",
    "One data model for every game",
    "Read the formats",
    "Rate every map",
    "Show it in your time zone",
  ],
  sections: [
    {
      title: "An edge snapshot to stay on free plans",
      body: "Convex builds one snapshot of the whole world from cached parts. Cloudflare keeps it at the edge for a few minutes, so the backend is asked once per window instead of once per visitor. That keeps a live site with eight games inside free plans.",
    },
    {
      title: "One canonical model, one mapper per source",
      body: "Every source is mapped into one model of games, teams, players, events, stages and matches. Sources often leave the format unsaid, so a format reader infers it from the matches: bracket, Swiss, table, duel, heats or list. Tests pin each shape down.",
    },
    {
      title: "Ratings driven by research",
      body: "The first rating was Glicko-2. It ranked teams from isolated weak leagues too high, because they mostly played each other. Kiming now fits a per-map Bradley–Terry model. In a test on matches it was never tuned on, its favourite won 65.6% of 11,703 Counter-Strike series, up from 63.2%, and 69.5% of 3,083 in League of Legends, up from 66.1%. It still logs every prediction before the match and scores it afterwards.",
      link: {
        href: "https://github.com/vincentmay/Kiming/blob/master/docs/research/RATINGS.md",
        label: "Read the study",
      },
    },
    {
      title: "A sample world that plays forward",
      body: "Without a backend, Kiming runs on a generated world whose results move forward in time. Screenshot and motion checks run against it, so they repeat exactly and do not depend on what is live today.",
    },
  ],
};

/** The projects, in this order everywhere. */
export const work: CaseStudy[] = [lemma, kiming, povline, blockwright];

export const words = {
  skip: "Skip to content",
  work: "Work",
  about: "About",
  contact: "Contact",
  role: "Product engineer",
  /** Under the name on the first screen: who, where and what they build. */
  tag: [
    "Product engineer in Hattingen, Germany.",
    "I design and build whole products: a study app, an esports tracker, a stream viewer, a Minecraft studio.",
  ],
  metaTitle: "Vincent May, product engineer and full-stack developer",
  metaDescription:
    "Vincent May, a full-stack developer in Hattingen, Germany, builds products end to end. See how Lemma, Kiming, POVLINE and Blockwright were built.",
  /** The drawn statement under the hill, in two lines. */
  hero: ["From first sketch", "to working software"],
  intro:
    "By day I’m a full-stack developer at GFOS, where I build business software. In my own time I build products end to end, from the first idea to the systems behind it. Here are four of them.",
  cta: "See my work",
  read: "How I built",
  source: "Source code",
  aboutBody: [
    "I’m Vincent. At GFOS I build business software with Java, React and TypeScript. The four projects above are my own.",
    "Next, I’d like a product engineering role: owning a feature from the problem to the release, working directly with the people who use it, and making it better after launch. I care about interfaces that explain themselves and systems that keep running.",
    "Away from the keyboard I look after far too many tropical plants, and two cats who think they work here.",
  ],
  team: {
    title: "Cat-Driven Development",
    /** After the Agile Manifesto: what they value, over what everyone else does. */
    values: "We have come to value",
    manifesto: [
      ["Naps", "meetings"],
      ["Breakfast at 6:00", "the backlog"],
      ["Sitting on the keyboard", "code review"],
    ],
    members: [
      { name: "Marla", role: "Snack Research Assistant" },
      { name: "Manuka", role: "Lead Bug Hunter" },
    ],
    normie: "average dev",
    chart:
      "Results: two arrows racing. The average developer's arrow runs steadily ahead. The team's arrow waits at the desks, then curves up and shoots straight past it.",
  },
  contactBody:
    "Hiring for a product engineering role, want to build something together, or curious about one of these projects? Write to me.",
  legal: ["Legal notice", "Impressum"],
  privacy: ["Privacy", "Datenschutz"],
  back: "All projects",
  previous: "Previous project",
  /** On a case study: down to the technical part, and to a mail. */
  how: "How it was built",
  invite: "A question about this project, or a role where this would help? Write to me.",
  overview: "How it fits together",
  /** The drawn heading over each case study's technical part, in two lines. */
  engineering: ["Under the", "hood"],
  next: "Next project",
} as const;
