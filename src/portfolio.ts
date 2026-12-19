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
  sections: { title: string; body: string }[];
  flow: string[];
};
const gfosCode: CaseStudy = {
  id: "gfos-code",
  name: "GFOS Code",
  contribution:
    "Designed and built the ticket workflow, the multi-repository setup, incremental builds, the runtime lifecycle and activity review.",
  stage: "Self-directed project · private fork of T3 Code",
  kind: "Developer workspace · tickets across repositories",
  summary:
    "One ticket in business software can touch shared Java libraries, backend services and frontend apps. GFOS Code starts from that ticket: it prepares every repository it touches, gives each one a coding-agent thread, and builds and runs the application in its own isolated environment.",
  seo: {
    title: "GFOS Code: ticket workspace for coding agents | Vincent May",
    description:
      "How Vincent May extended T3 Code so one ticket becomes prepared worktrees, a coding agent per repository, incremental Maven builds and an isolated runtime.",
  },
  stack: ["TypeScript", "React", "Effect", "Node.js", "Electron", "Maven"],
  image: "/projects/gfos-code.webp",
  imageSrcSet:
    "/projects/gfos-code-960.webp 960w, /projects/gfos-code-1440.webp 1440w, /projects/gfos-code.webp 1920w",
  imageWidth: 1920,
  imageHeight: 1080,
  alt: "GFOS Code ticket workspace showing acceptance criteria, four repository threads, release context, and the running ticket Stack",
  caption: "Ticket workspace · fictional data · isolated test toolchain",
  marks: [
    {
      at: [14.6, 11.5, 34.4, 26.5],
      no: [16, 9],
      note: "The tickets waiting on you, with their state and due date.",
      side: "left",
    },
    {
      at: [51, 21.9, 15.6, 7.8],
      no: [69, 26],
      note: "Acceptance criteria come with the ticket.",
      side: "left",
      y: 44,
    },
    {
      at: [50.8, 34.3, 48.4, 25],
      no: [97, 46],
      note: "One coding-agent thread for each repository.",
      side: "right",
    },
    {
      at: [50.8, 63.4, 10, 3.4],
      line: true,
      note: "The ticket’s Stack: worktrees, builds and its own servers.",
      side: "right",
      y: 70,
    },
  ],
  features: [
    {
      image: "/projects/gfos-code-setup.webp",
      imageSrcSet:
        "/projects/gfos-code-setup-960.webp 960w, /projects/gfos-code-setup-1440.webp 1440w, /projects/gfos-code-setup.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "GFOS Code Stack setup reviewing four ticket repositories, worktree preparation, release, database, backend connection and deployable EARs",
      caption: "Stack setup · real interface with sample repositories",
      marks: [{ at: [34.6, 15.7, 17.5, 7.8] }],
      title: "Prepare every repository for the ticket.",
      body: "A ticket can touch several repositories. The setup finds its branches, reuses matching workspaces and creates a coding-agent thread for each repository. You review the release, database, backend connection and deployable artifacts in one dialog.",
    },
    {
      image: "/projects/gfos-code-build.webp",
      imageSrcSet:
        "/projects/gfos-code-build-960.webp 960w, /projects/gfos-code-build-1440.webp 1440w, /projects/gfos-code-build.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "GFOS Code Build preview showing five modules across three Java repositories, module selection and separate build-only and build-and-run actions",
      caption: "Build preview · sample Maven modules · test toolchain",
      marks: [{ at: [22.5, 34.1, 13.4, 2.6] }, { at: [22.9, 41.3, 6, 4.4] }],
      title: "Inspect the build before it runs.",
      body: "See which modules will build, and why, before anything runs. The Changed mode builds only edited modules and the ones that depend on them; Full build and Selected let you choose. The Build view keeps module results, output, diagnostics and history together, with separate actions for compilation and deployment.",
    },
    {
      image: "/projects/gfos-code-services.webp",
      imageSrcSet:
        "/projects/gfos-code-services-960.webp 960w, /projects/gfos-code-services-1440.webp 1440w, /projects/gfos-code-services.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "GFOS Code Services view with two isolated application servers, HTTP, management and debug ports, frontend dev server and backend selection",
      caption: "Services view · real orchestration with stubbed Maven, WildFly and npm",
      marks: [{ at: [70.3, 59.6, 6.8, 3.9] }, { at: [22.5, 79.3, 12.9, 2.6], line: true }],
      title: "Manage an isolated runtime for each ticket.",
      body: "Each ticket gets its own application-server instances, port allocation, build cache and frontend dev server. The Services view exposes startup steps, deployment state and the frontend’s backend connection. Stopping, restarting or tearing down the Stack leaves the repository threads and their context untouched.",
    },
  ],
  demo: "/demos/gfos-code/index.html",
  demoLabel: "Screenshot walkthrough",
  intro:
    "Before anyone writes code, someone has to match the ticket to the right branches, the right release toolchain and running services. GFOS Code takes over that part. It extends T3 Code’s open-source agent harness and clients with the ticket and the runtime around it.",
  flow: [
    "Ticket and requirements",
    "Coordinated worktrees",
    "Repository agent threads",
    "Build and deploy",
    "Review activity",
  ],
  sections: [
    {
      title: "Incremental builds with an explicit plan",
      body: "The build system derives dependency order from Maven POMs and tracks module inputs, including uncommitted changes. Changed mode also counts generated inputs and deployable EAR packages when it picks modules. A verified artifact can be reused when its inputs still match, while uncertain state falls back to a full build.",
    },
    {
      title: "One ticket, one runtime",
      body: "A Stack is shared by the ticket’s repository threads. It owns the ticket’s worktrees and Maven caches. It also keeps release-specific Java and WildFly settings, the frontend’s backend choice and the build history, and it recovers after a restart.",
    },
    {
      title: "An integration designed to survive upstream changes",
      body: "I built the GFOS workflow in dedicated modules on top of T3 Code’s open-source agent harness and clients. That gives repository threads the existing agent, diff and terminal experience while keeping the ticket and Stack lifecycle cohesive. The Windows client and the WSL environment keep clear ownership of paths, build tools and deployed artifacts.",
    },
    {
      title: "Review activity across agent sessions",
      body: "Ticket activity can be reviewed by week or month, with editable descriptions and an allocation of overlapping agent sessions. It connects the development work back to the ticket without double-counting simultaneous turns. These are activity estimates for review; they do not automatically book time into company systems.",
    },
  ],
};

const blockwright: CaseStudy = {
  id: "blockwright",
  name: "Blockwright",
  contribution:
    "Built the in-game studio, the local agent runtime, the Python geometry toolkit, block data read from the game, and the checks behind every delivered schematic.",
  stage: "Personal toolchain · private repository",
  kind: "Minecraft studio for coding agents",
  summary:
    "A studio inside Minecraft where coding agents design, render and check builds. Describe what you want in the game, and get back an editable schematic to load with the Litematica mod.",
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
  // The same build as the brief and the review further down the case study.
  marks: [
    {
      at: [42.5, 26, 21.5, 46],
      note: "The brief asked for one giant turbine, cut open. It does not turn, and the agent reported that motion as unverified.",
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
      body: "Exact Minecraft block states turn the agent’s Python into a programmable design space. A block reference, Blockpedia, supplies measured colour and texture data; game-derived geometry includes shaped blocks and transparent materials. Renders and structural checks let the agent inspect the result and make targeted revisions instead of stopping at its first export.",
    },
    {
      title: "Verification tied to the delivered schematic",
      body: "Checks against the game’s block registry and the build’s structure validate the exported blocks. A build’s declared mechanical behaviour can be tested in an isolated Minecraft GameTest, with evidence recorded against the exact schematic it ran on. Material reports and terrain-fit checks support placement planning. Delivery produces a schematic for the player to load with Litematica.",
    },
  ],
  galleryHeading: "Builds the agents made.",
  galleryIntro:
    "Each started from a different brief. Fable Universe has planets throughout its whole volume. Solar Containment is a sculpture around an amber core that looks like machinery but does not work as one. Stellar Star 002 is a star drawn as a single line of blocks, and Universe Under Glass has spiral arms inside cutaway glass shells. The pictures are studio renders of the delivered schematics, not game screenshots.",
  features: [
    {
      image: "/projects/blockwright-studio.webp",
      imageSrcSet:
        "/projects/blockwright-studio-960.webp 960w, /projects/blockwright-studio-1440.webp 1440w, /projects/blockwright-studio.webp 1920w",
      imageWidth: 1920,
      imageHeight: 760,
      alt: "Blockwright’s Minecraft studio showing the Tidal Engine brief and the agent’s design response.",
      caption: "Build brief · in-game studio",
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
      caption: "Schematic delivery · independent review",
      marks: [{ at: [20.8, 53.9, 17.7, 6.6] }, { at: [82, 25.5, 17, 7.4] }],
      title: "A separate model can review the build.",
      body: "Choose a separate model for a fresh, read-only visual review. Its verdict is kept apart from the structural checks and in-game mechanical tests, and each test result names the schematic version it ran on. The versioned schematic and its record stay attached to the conversation.",
    },
  ],
};

const povline: CaseStudy = {
  id: "povline",
  name: "POVLINE",
  demo: "https://povline.vincentmay.com/",
  demoLabel: "Try POVLINE",
  contribution:
    "Designed and built discovery, the viewer and its layouts, crew following, the live-data backend, the saved library, the city map and broadcast history.",
  stage: "Independent fan project · live",
  kind: "NoPixel multi-stream viewer · live web app",
  summary:
    "Watch several streams from NoPixel, a GTA V roleplay server, side by side. POVLINE finds creators and crews, puts their live perspectives in one view you arrange yourself, and helps you find a moment again across broadcasts.",
  seo: {
    title: "POVLINE: NoPixel multi-stream viewer | Vincent May",
    description:
      "POVLINE by Vincent May: watch up to four NoPixel streams from Twitch and Kick side by side, follow crews, save views and find a moment again.",
  },
  stack: ["React", "TypeScript", "Effect", "Cloudflare Workers", "Durable Objects", "Leaflet"],
  image: "/projects/povline-main.webp",
  imageWidth: 1672,
  imageHeight: 1080,
  alt: "POVLINE’s Brick Bois viewer with anthonyz as the main perspective and live-channel previews from buddha, omie, and xqc stacked alongside.",
  caption: "Brick Bois crew · one main perspective · three supporting live previews",
  marks: [
    {
      at: [12.5, 9.7, 36, 3.5],
      note: "Switch the layout, undo a change, add a perspective.",
      side: "left",
      y: 9,
    },
    {
      at: [1.5, 24.2, 5.4, 10.2],
      note: "Open crews, broadcast history and the city map.",
      side: "left",
      y: 36,
    },
    {
      at: [92.5, 1.5, 6, 2.6],
      note: "Views are saved in the browser, without an account.",
      side: "right",
      y: 8,
    },
    {
      at: [81.6, 56.1, 7, 2.9],
      note: "Each channel keeps its own playback and audio.",
      side: "right",
    },
  ],
  intro:
    "A NoPixel story plays out across many creators’ streams at once, so following a crew means finding its channels, picking perspectives and keeping track of what happened where. POVLINE is a React app on Cloudflare Workers with an Effect backend, built around three choices: a layout the viewer controls, live data that says how fresh it is, and a library that stays private.",
  flow: [
    "Discover creators",
    "Follow a crew",
    "Arrange perspectives",
    "Save your view",
    "Revisit a moment",
  ],
  sections: [
    {
      title: "A viewing layout you can control",
      body: "Save up to 24 perspectives in a view and watch up to four at once. Beyond the layouts above, you can focus a single channel. Playback, audio and chat controls follow the selected channels. Supported players are not reloaded when panes move, and the desktop mini-player keeps the streams playing while you browse the rest of POVLINE. Reloads restore the selection with playback stopped.",
    },
    {
      title: "Live data that says how fresh it is",
      body: "The Effect backend checks every public feed it reads, caches what it got, merges identical requests and backs off when a source fails. On Cloudflare, a Durable Object refreshes the data on a timer, keeps the last snapshot and pushes updates over WebSockets that sleep while nothing happens. Tabs in one browser share a connection; hidden or offline pages let go of it and catch up from the latest snapshot, with polling as a fallback. Each source’s timestamp shows whether its data is fresh, old or missing.",
    },
    {
      title: "Saved views that stay private",
      body: "Discovery, watching, following and saving work without an account. Search, filters, perspectives and history dates live in the URL, so a link reopens the same view, while saved views, follows, favourites and notes stay in the browser’s library. A checked backup file moves the library to another browser or restores it. Shared links include the viewing configuration and exclude private notes and personal preferences.",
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
      alt: "POVLINE’s equal-tile layout with four Brick Bois Twitch channel previews from anthonyz, buddha, omie, and xqc.",
      caption: "Brick Bois · equal tiles · live preview images",
      marks: [{ at: [17.9, 11.5, 5.6, 3.3] }],
      title: "Arrange multiple perspectives in one view.",
      body: "Give one perspective the main stage, or keep all four equally visible. Switch between layout presets, move or swap panes, and resize the splits to follow the story your way.",
    },
    {
      image: "/projects/povline-crews.webp",
      imageSrcSet:
        "/projects/povline-crews-960.webp 960w, /projects/povline-crews-1440.webp 1440w, /projects/povline-crews.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "POVLINE’s Brick Bois roster with five creators, four available live perspectives, stream previews, and controls for following or opening the crew together.",
      caption: "Brick Bois roster · four live perspectives · public community data",
      marks: [{ at: [89.8, 34.4, 6.9, 3.7] }],
      title: "Open a crew’s live perspectives together.",
      body: "Find a crew, inspect its roster and open the available live perspectives together. A crew view can follow roster updates or become a saved selection you control. A preference for Twitch or Kick carries from discovery into the viewer.",
    },
    {
      image: "/projects/povline-map.webp",
      imageSrcSet:
        "/projects/povline-map-960.webp 960w, /projects/povline-map-1440.webp 1440w, /projects/povline-map.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "POVLINE’s Los Santos map with a selected reported incident and participant details.",
      caption: "City map · selected source-reported incident",
      marks: [{ at: [34.7, 43.7, 1.5, 2.6] }, { at: [81.8, 48.7, 13.5, 2.8], line: true }],
      title: "Explore reported events on the city map.",
      body: "The city map connects reported incidents with named participants and source details. It adds context to discovery and never presents a reported event as a confirmed live perspective.",
    },
    {
      image: "/projects/povline-history.webp",
      imageSrcSet:
        "/projects/povline-history-960.webp 960w, /projects/povline-history-1440.webp 1440w, /projects/povline-history.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "POVLINE’s broadcast-history comparison showing six overlapping broadcasts and approximate offsets for a selected time.",
      caption: "Broadcast comparison · reported starts and available VODs",
      marks: [{ at: [15.3, 16.7, 20.6, 4.1] }, { at: [79.6, 43.1, 16.8, 3.3] }],
      title: "Find the moment across broadcasts.",
      body: "Choose a time to compare overlapping broadcasts and revisit available recordings. Twitch links can jump to an approximate offset. A saved moment stays private and reopens that history later.",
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
    "Lemma brings a student’s Moodle courses and lecture recordings onto their own computer, finds anything in them and cites the exact slide or minute. The student’s own Claude Code or Codex turns it into practice exams, flashcards and a study plan.",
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
  marks: [
    {
      at: [40.9, 23.3, 7, 2.3],
      note: "Pick the model and effort for each question.",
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
      note: "A goal for each exam. A higher goal gets more of the week.",
      side: "right",
      y: 58,
    },
    {
      at: [37.1, 95.8, 7.6, 1.6],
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
      marks: [{ at: [18.3, 85, 12.4, 2.4] }],
      title: "Every citation opens the exact page or minute.",
      body: "Lemma syncs the student’s Moodle courses, files and timestamped Panopto transcripts, and searches all of it at once. Every source keeps a lasting ID, so a citation like “S. 23” or “45:10” opens the right page or second, even after the next sync.",
    },
    {
      ...shot("lemma-notes", 1200, 912),
      alt: "Lemma study notes for Betriebssysteme written by Claude Code, with a table of contents and an exam note linked to minute 9:00 of a lecture.",
      caption: "Study notes · written in an agent thread · sample module",
      marks: [{ at: [14.4, 12.3, 26.5, 1.8], line: true }, { at: [29.5, 56.6, 19.6, 2.7] }],
      title: "Ask your own agent, get cited notes.",
      body: "Each conversation runs on the student’s own Claude Code, through the Agent SDK, or on Codex. Queue a follow-up or steer an answer while it runs. Notes, flashcards and summaries are checked against schemas before they are saved, and they cite the material they came from.",
    },
    {
      ...shot("lemma-exam", 1200, 760),
      alt: "A Lemma practice exam: task 1 of 16 with true or false statements about processes and threads, a timer and a hand-in button.",
      caption: "Practice exam · online-exam format · sample questions",
      marks: [{ at: [7.6, 22.4, 16.9, 36.5] }],
      title: "Practice that adapts.",
      body: "Practice exams follow the online-exam format of FOM, a German university of applied sciences. Flashcards use a port of FSRS-6 spaced repetition, with up to four variants of a question.",
    },
    {
      ...shot("lemma-inbox", 1440, 1040),
      alt: "Lemma inbox with six upcoming items from Moodle, the campus system and a lecture, a meeting invitation from the group and an open task.",
      caption: "Inbox · Moodle, campus and lecture deadlines · sample data",
      marks: [{ at: [34, 44, 23.5, 7.1] }],
      title: "Deadlines, even the ones only said out loud.",
      body: "The inbox and calendar gather deadlines from Moodle and the campus system and the lectures themselves, each with its source. Work that was handed in ticks itself off. The rest the student ticks off by hand.",
    },
  ],
  intro:
    "Course material is spread over Moodle pages, slide decks, lecture recordings and a campus portal. Lemma is a desktop app that brings it all onto the student’s computer and indexes it there. It has no AI of its own to sell: Claude Code or Codex do the writing, on the subscription the student already pays for. A phone or browser reaches that computer over an end-to-end encrypted channel, an MCP server opens the same material to other agents, and study groups can share what they make.",
  flow: [
    "Sync Moodle and lectures",
    "Search with citations",
    "Ask your own agent",
    "Practise and plan",
    "Use it from a phone or browser",
  ],
  sections: [
    {
      title: "Bring your own subscription",
      body: "Adapters for Claude, through the Agent SDK, and for the Codex app-server feed one orchestrator, which writes each action to an SQLite event log before it runs. The live stream and the stored log are the same data, so a client that loses its connection resumes from a sequence number instead of starting over.",
    },
    {
      title: "Remote access that never exposes course material",
      body: "Every browser has its own signing key, and the computer only accepts its owner’s Convex session. Each direction has its own encryption key, and every request is sealed and numbered, so the Cloudflare tunnel and Convex only ever see ciphertext. When the computer is off, the app shows a private copy kept in Convex.",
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
  marks: [
    {
      at: [6.5, 9.2, 32.3, 4.3],
      note: "Esports and chess side by side, filtered by game.",
      side: "left",
      y: 10,
    },
    {
      at: [78.9, 1.8, 10.4, 4.2],
      note: "Ctrl K finds any team, player or event.",
      side: "right",
      y: 2,
    },
    {
      at: [80.8, 17.3, 10, 2.7],
      note: "A badge says why this match leads the page.",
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
      marks: [{ at: [82.3, 17.3, 8.5, 2.7] }],
      title: "The biggest match first, the rest close by.",
      body: "Live opens on the biggest match, live or next up, then what comes next and the latest results, grouped by event. Following builds a personal timeline, and scores can stay hidden for watching later.",
    },
    {
      ...shot("kiming-schedule", 1440, 900),
      alt: "Kiming’s schedule for 7 December: a day picker, game filters, a live DreamLeague round, a chess world championship match at 3:00 pm and other running events.",
      caption: "Schedule · one day · real public match data",
      marks: [{ at: [81.5, 15.3, 9.2, 4.7] }, { at: [7.6, 71.3, 5.4, 5] }],
      title: "Every match, in your own time zone.",
      body: "The schedule goes day by day, by game or only what you follow. Calendar feeds put matches into your own calendar, Web Push alerts say when a followed match starts, and shared links show a preview picture rendered on the server.",
    },
    {
      ...shot("kiming-rankings", 1440, 900),
      alt: "Kiming rankings with the top five in Counter-Strike 2, League of Legends and Rocket League, and chess players by FIDE rating.",
      caption: "Rankings · every game on one page",
      marks: [{ at: [6.6, 37.5, 29, 4.5] }, { at: [57.4, 59.2, 7.2, 2] }],
      title: "Rankings next to the official ones.",
      body: "Every game in the rankings shows recent form and an uncertainty band. Counter-Strike shows Kiming’s rating next to Valve’s ranking, chess shows FIDE next to a live Kiming rating, and a team with a rebuilt roster is flagged.",
    },
    {
      ...shot("kiming-rating", 1440, 900),
      alt: "The Kiming rating for League of Legends: 50 teams with ratings and uncertainty, and a chart of how close the top 15 are.",
      caption: "Kiming rating · League of Legends · 50 teams",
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
      body: "The first rating was Glicko-2. It ranked teams from isolated weak leagues too high, because they mostly played each other. Kiming now fits a per-map Bradley–Terry model, logs its predictions before the matches and scores them afterwards, so a change to the model has to win on real results.",
    },
    {
      title: "A sample world that plays forward",
      body: "Without a backend, Kiming runs on a generated world whose results move forward in time. Screenshot and motion checks run against it, so they repeat exactly and do not depend on what is live today.",
    },
  ],
};

/** The projects on the homepage, in this order. */
export const showcase: CaseStudy[] = [lemma, kiming, povline, blockwright];
/** Every case study with a page. GFOS Code keeps its page but is no longer on the homepage. */
export const work: CaseStudy[] = [...showcase, gfosCode];

export const words = {
  skip: "Skip to content",
  work: "Work",
  about: "About",
  contact: "Contact",
  role: "Product engineer",
  place: "Hattingen, Germany",
  metaTitle: "Vincent May, product engineer and full-stack developer",
  metaDescription:
    "Vincent May, a full-stack developer in Hattingen, Germany, builds products end to end. See how Lemma, Kiming, POVLINE and Blockwright were built.",
  /** The drawn statement under the hill, in two lines. */
  hero: ["From first sketch", "to working software"],
  intro:
    "Full-stack developer at GFOS by day. In my own time I build products end to end, from the first idea to the systems behind it. Here are four of them.",
  cta: "See my work",
  read: "How I built",
  source: "Source code",
  demo: "See the walkthrough",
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
  overview: "How it fits together",
  /** The drawn heading over each case study's technical part, in two lines. */
  engineering: ["Under the", "hood"],
  next: "Next project",
  more: "More projects",
} as const;
