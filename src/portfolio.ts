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
    "Designed and built the ticket workflow, multi-repository orchestration, incremental builds, runtime lifecycle, and activity review.",
  stage: "Self-directed project · private T3 Code fork",
  kind: "Developer tools · multi-repository workspaces",
  summary:
    "A ticket-driven workspace for multi-repository development. Coordinate coding agents, incremental builds, and isolated application environments.",
  seo: {
    title: "GFOS Code: Developer Workspace | Vincent May",
    description:
      "Explore Vincent May’s GFOS Code project: a T3 Code fork connecting tickets, coding agents, multi-repository worktrees, Maven builds, and isolated runtimes.",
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
      note: "The tickets waiting on you, with their state and due date.",
      side: "left",
    },
    {
      at: [51, 21.9, 15.6, 7.8],
      note: "Acceptance criteria come with the ticket.",
      side: "left",
      y: 44,
    },
    {
      at: [50.8, 34.3, 48.4, 25],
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
      alt: "GFOS Code Stack setup reviewing four ticket repositories, worktree preparation, release, database, backend connection, and deployable EARs",
      caption: "Stack setup · real interface with sample repositories",
      marks: [{ at: [34.6, 15.7, 17.5, 7.8] }],
      title: "Prepare every repository for the ticket.",
      body: "A ticket can touch several repositories. The setup finds its branches, reuses matching workspaces, and creates a coding-agent thread for each participant. Review the release, database, backend connection, and deployable artifacts together. Preparing the worktrees is a separate choice from building and starting the application.",
    },
    {
      image: "/projects/gfos-code-build.webp",
      imageSrcSet:
        "/projects/gfos-code-build-960.webp 960w, /projects/gfos-code-build-1440.webp 1440w, /projects/gfos-code-build.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "GFOS Code Build preview showing five modules across three Java repositories, module selection, and separate build-only and build-and-run actions",
      caption: "Build preview · sample Maven modules · test toolchain",
      marks: [{ at: [22.5, 34.1, 13.4, 2.6] }, { at: [22.9, 41.3, 6, 4.4] }],
      title: "Inspect the build before it runs.",
      body: "See which modules will build and why before execution. Changed mode follows module inputs and affected dependencies; Full build and Selected give explicit control. The Build view keeps module results, output, diagnostics, and history together, with separate actions for compilation and deployment.",
    },
    {
      image: "/projects/gfos-code-services.webp",
      imageSrcSet:
        "/projects/gfos-code-services-960.webp 960w, /projects/gfos-code-services-1440.webp 1440w, /projects/gfos-code-services.webp 1920w",
      imageWidth: 1920,
      imageHeight: 1080,
      alt: "GFOS Code Services view with two isolated application servers, HTTP, management and debug ports, frontend dev server, and backend selection",
      caption: "Service lifecycle · actual orchestration · Maven, WildFly, and npm stubs",
      marks: [{ at: [70.3, 59.6, 6.8, 3.9] }, { at: [22.5, 79.3, 12.9, 2.6], line: true }],
      title: "Manage an isolated runtime for each ticket.",
      body: "Each ticket gets its own application-server instances, port allocation, build cache, and frontend dev server. The Services view exposes startup steps, deployment state, and the frontend’s backend connection. Stop, restart, and teardown act on the ticket’s Stack while its repository threads retain the shared context.",
    },
  ],
  demo: "/demos/gfos-code/index.html",
  demoLabel: "View the walkthrough",
  intro:
    "A business-software change can span shared Java libraries, backend services, and frontend applications. Before development starts, someone has to connect the ticket to the right branches, release toolchain, and running services. I’m building GFOS Code to coordinate that workflow: prepare the ticket’s repositories, work with coding agents, and build and run the application in an isolated environment. My integration extends T3 Code’s agent harness and clients with the ticket and runtime lifecycle.",
  flow: [
    "Ticket & requirements",
    "Coordinated worktrees",
    "Repository agent threads",
    "Build & deploy",
    "Review activity",
  ],
  sections: [
    {
      title: "Incremental builds with an explicit plan",
      body: "The build system derives dependency order from Maven POMs and tracks module inputs, including uncommitted changes. Auto mode selects changed modules and their affected consumers; generated inputs and deployable EAR packages are part of that decision. Build previews explain the selection before execution. A verified artifact can be reused when its inputs still match, while uncertain state falls back to a full build.",
    },
    {
      title: "One ticket, explicit runtime ownership",
      body: "A Stack is shared by the ticket’s repository threads. It owns isolated worktrees, Maven caches, application-server instances, and allocated ports. Build and deployment are separate actions: prepare the code, build selected modules, or build and start the application. Release-specific Java and WildFly configurations, frontend backend selection, retained build history, and restart recovery make the lifecycle inspectable.",
    },
    {
      title: "An integration designed to survive upstream changes",
      body: "I build the GFOS workflow in dedicated modules on top of T3 Code’s open-source agent harness and base clients. That gives repository threads the existing agent, diff, and terminal experience while keeping the ticket and Stack lifecycle cohesive. The Windows client and WSL execution environment retain explicit ownership of paths, build tools, and deployed artifacts.",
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
    "Built the in-game studio, local agent runtime, Python geometry toolkit, game-derived material data, and artifact verification pipeline.",
  stage: "Personal toolchain · private repository",
  kind: "Agent workspace · creative tooling",
  summary:
    "An in-game workspace for coding agents to design, render, and verify Minecraft builds. From a brief to an editable Litematica schematic.",
  seo: {
    title: "Blockwright: AI Minecraft Building | Vincent May",
    description:
      "Blockwright gives Codex and Claude a Minecraft studio, Python geometry tools, renders, and artifact checks to create and revise Litematica schematics.",
  },
  stack: ["Python", "NumPy", "Java", "Fabric", "Minecraft"],
  image: "/projects/blockwright-stellar-002.webp",
  imageSrcSet:
    "/projects/blockwright-stellar-002-960.webp 960w, /projects/blockwright-stellar-002-1920.webp 1920w, /projects/blockwright-stellar-002.webp 3840w",
  imageWidth: 3840,
  imageHeight: 2400,
  alt: "Stellar Star 002: the outline of a four-pointed star built from a thin line of white blocks, with two small spurs near the centre and a tilted ring through its middle, on black",
  caption: "Stellar Star 002 · schematic render",
  marks: [
    {
      at: [49, 8.8, 2.3, 10.4],
      note: "Four long arms that taper to sharp points.",
      side: "right",
      y: 12,
    },
    {
      at: [31.3, 47.5, 8.3, 5.8],
      note: "Only the outline is built: every arm is a hollow line of blocks.",
      side: "left",
      y: 62,
    },
    {
      at: [42.7, 37.5, 14.6, 23.3],
      note: "A tilted ring of blocks passes through the centre.",
      side: "left",
      y: 30,
    },
    {
      at: [45, 90, 10, 0],
      line: true,
      note: "A render of the delivered schematic with studio lighting, not a game screenshot.",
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
      alt: "A volumetric Minecraft universe with a white spiral galaxy, blue dust lanes, a ringed gas giant, a blue-green planet, coloured nebulae, and a surrounding three-dimensional star field",
      caption: "Fable Universe · 400 × 250 × 400 blocks · schematic render",
    },
    {
      image: "/projects/blockwright-solar.webp",
      imageSrcSet:
        "/projects/blockwright-solar-960.webp 960w, /projects/blockwright-solar-1920.webp 1920w, /projects/blockwright-solar.webp 3840w",
      imageWidth: 3840,
      imageHeight: 2400,
      alt: "A floating Minecraft sculpture with broken copper rings, layered dark fins, glass, and a bright amber core visible through the open frame",
      caption: "Solar Containment · schematic render",
    },
    {
      image: "/projects/blockwright-tidal.webp",
      imageSrcSet:
        "/projects/blockwright-tidal-960.webp 960w, /projects/blockwright-tidal-1920.webp 1920w, /projects/blockwright-tidal.webp 3840w",
      imageWidth: 3840,
      imageHeight: 2400,
      alt: "An angled render of the Tidal Engine Minecraft schematic: a layered copper-and-prismarine rotor between two unequal towers, with bridges, stairs, and illuminated walkways",
      caption: "Tidal Engine · schematic render",
    },
    {
      image: "/projects/blockwright-under-glass.webp",
      imageSrcSet:
        "/projects/blockwright-under-glass-960.webp 960w, /projects/blockwright-under-glass-1920.webp 1920w, /projects/blockwright-under-glass.webp 3840w",
      imageWidth: 3840,
      imageHeight: 2400,
      featured: true,
      alt: "A three-dimensional Minecraft universe sculpture, with cutaway glass shells, blue and purple spiral arms, intersecting orbital rings, and a raised viewing walkway",
      caption: "Universe Under Glass · schematic render",
    },
  ],
  intro:
    "Blockwright gives coding agents a complete toolchain for Minecraft creation. Start a conversation in the game, describe a build, and provide image references or terrain context. The agent writes Python geometry code, renders the result, inspects it, and revises the design. Each delivered Litematica schematic keeps its version history and verification evidence. I built the studio, agent runtime, authoring tools, and review pipeline to support open-ended work ranging from architecture to volumetric sculptures and tested mechanisms.",
  flow: [
    "Brief & references",
    "In-game agent thread",
    "Programmatic geometry",
    "Inspect & revise",
    "Verified artifact",
  ],
  sections: [
    {
      title: "Persistent agents inside the game",
      body: "The Fabric studio connects to native Codex and Claude runtimes through a local Python daemon. Threads retain their conversations, drafts, build versions, and tool activity. You can steer a running agent, queue the next request, attach an image, or give it a selected area’s terrain and player position. Closing the screen leaves the daemon in charge of the work.",
    },
    {
      title: "Geometry and materials the agent can inspect",
      body: "Python, NumPy, geometry helpers, and exact Minecraft block states give the agent a programmable design space. Blockpedia supplies measured colour and texture information; game-derived geometry includes shaped blocks and transparent materials. Renders and structural checks let the agent inspect the result and make targeted revisions instead of stopping at its first export.",
    },
    {
      title: "Verification tied to the delivered schematic",
      body: "Registry and structural checks validate the exported blocks. Independent visual review runs in a fresh, read-only agent session with a selectable model. A build’s declared mechanical behaviour can be tested in an isolated Minecraft GameTest, with evidence bound to the exact schematic and test bytes. Material reports and terrain-fit checks support placement planning. Delivery produces a schematic for the player to load with Litematica.",
    },
    {
      title: "From a single star to a volumetric universe",
      body: "Stellar Star 002 is the outline of a four-pointed star, built as a thin line of blocks with a tilted ring through its centre. The other examples explore transparent enclosures, industrial sections, orbital structures, and a universe with planets arranged throughout its full volume. These presentation renders use the authored voxel geometry with studio lighting. The turbine and containment array are sculptural designs; their appearance does not imply working machinery.",
    },
  ],
  galleryHeading: "Builds created with the agent toolchain.",
  galleryIntro:
    "Sculptures, orbital structures, and volumetric universes created from different briefs. These studio renders use the delivered schematics’ voxel geometry with presentation lighting.",
  features: [
    {
      image: "/projects/blockwright-studio.webp",
      imageSrcSet:
        "/projects/blockwright-studio-960.webp 960w, /projects/blockwright-studio-1440.webp 1440w, /projects/blockwright-studio.webp 1920w",
      imageWidth: 1920,
      imageHeight: 760,
      alt: "Blockwright’s Minecraft studio showing the Tidal Engine brief and the agent’s design response.",
      caption: "Build brief · in-game Studio",
      marks: [{ at: [20.5, 78.4, 16.7, 3.4] }, { at: [81.8, 82.6, 15.6, 3.2] }],
      title: "Direct the build in a persistent agent thread.",
      body: "Give the agent a brief, a reference image, or terrain context from the game. It can write geometry code, inspect renders, and revise the build in the same thread. The Studio keeps the model, design intent, tool activity, and subsequent versions together, with steering and queued follow-ups while work is running.",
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
      title: "An independent review, tied to the build.",
      body: "The versioned schematic and its verification record stay attached to the conversation. Choose a separate model for a fresh, read-only visual review. Structural checks and mechanical tests are reported separately; GameTest evidence binds to the exact artifact and test bytes, keeping each claim traceable to the delivered build.",
    },
  ],
};

const povline: CaseStudy = {
  id: "povline",
  name: "POVLINE",
  demo: "https://povline.vincentmay.com/",
  demoLabel: "Try POVLINE",
  contribution:
    "Designed and built the discovery-to-viewer experience, interactive layouts, crew following, live-data backend, scene library, map, and broadcast history.",
  stage: "Independent fan project",
  kind: "Live web product · multi-stream viewing",
  summary:
    "A NoPixel multi-stream viewer connecting creators, crews, live perspectives, and broadcast history. Arrange your view and save it for later.",
  seo: {
    title: "POVLINE: NoPixel Multi-stream Viewer | Vincent May",
    description:
      "POVLINE is Vincent May’s independent NoPixel viewer: customizable multi-stream layouts, creator and crew discovery, saved views, maps, and broadcast history.",
  },
  stack: ["React", "TypeScript", "Effect", "Cloudflare Workers", "Durable Objects", "Leaflet"],
  image: "/projects/povline-main.webp",
  imageWidth: 1672,
  imageHeight: 1080,
  alt: "POVLINE’s Brick Bois viewer with anthonyz as the main perspective and live-channel previews from buddha, omie, and xqc stacked alongside.",
  caption: "Brick Bois · one main perspective · three supporting live previews",
  marks: [
    {
      at: [12.5, 9.7, 36, 3.5],
      note: "Switch the layout, undo a change, add a perspective.",
      side: "left",
      y: 9,
    },
    {
      at: [1.5, 24.2, 5.4, 10.2],
      note: "Crews, broadcast history and the city map.",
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
    "NoPixel roleplay unfolds across multiple creators’ streams. Following a crew means finding its channels, choosing perspectives, and keeping track of events across broadcasts. I built POVLINE to connect those tasks in one web application: discover creators, arrange a live multi-stream view, save it, and revisit moments through the map and broadcast history. The project covers the viewing interface, browser-local library, and live-data infrastructure. It is an independent fan project.",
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
      body: "Save up to 24 perspectives in a view and watch up to four at once. Start with equal tiles or one main perspective, then move or swap panes, resize the splits, focus a channel, and undo layout changes. Playback, audio, and chat controls follow the selected channels. Supported players retain their identity during rearrangement, and the desktop mini-player keeps the view available while browsing. Reloads restore the selection with playback stopped.",
    },
    {
      title: "Live data with explicit freshness and recovery",
      body: "The Effect backend validates public feeds, caches snapshots, coalesces requests, and backs off after source failures. On Cloudflare, a Durable Object coordinates refreshes with alarms, persists snapshots and cooldowns, and sends updates over hibernating WebSockets. Supporting browsers share one connection across tabs; hidden or offline pages disconnect and recover from current snapshots. Polling remains a fallback. Source timestamps distinguish fresh, expired, and unavailable data.",
    },
    {
      title: "Saved views with clear privacy boundaries",
      body: "Discovery, watching, following, and saving work without an account. Search, filters, perspectives, and history dates are URL state, while saved views, follows, favourites, and notes stay in the browser’s library. Validated backups support private transfer and recovery. Shared links include the viewing configuration and exclude private notes and personal preferences. Public discovery, creator, crew, map, and history pages render on the server with descriptive titles and canonical URLs.",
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
      caption: "Brick Bois · equal tiles · source-provided live previews",
      marks: [{ at: [17.9, 11.5, 5.6, 3.3] }],
      title: "Arrange multiple perspectives in one view.",
      body: "Give one perspective the main stage, or keep all four equally visible. Switch between layout presets, move or swap panes, and resize the splits to follow the story your way. Each channel keeps its own playback and audio controls.",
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
      body: "Find a crew, inspect its roster, and open the available live perspectives together. A crew view can follow roster updates or become a saved selection you control. Twitch and Kick preferences connect discovery directly to the viewer.",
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
      body: "The city map connects reported incidents with named participants and source details. It adds context to discovery while keeping the difference between a reported event and a confirmed live perspective visible.",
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
      body: "Choose a time to compare overlapping broadcasts and revisit available recordings. Twitch links can jump to an approximate offset. Saved private moments connect the viewer back to that history, even when you return later.",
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
  kind: "AI study companion · course material",
  summary:
    "Lemma syncs Moodle courses and lecture transcripts to a student’s own computer and cites the exact slide or minute. Their own Claude Code or Codex turns it into practice exams, flashcards and a study plan.",
  seo: {
    title: "Lemma: AI Study Companion for Moodle | Vincent May",
    description:
      "Lemma syncs Moodle courses and lecture transcripts, cites the exact slide or lecture minute, and uses the student’s own Claude Code or Codex for exams and study plans.",
  },
  contribution:
    "Product, design and full-stack engineering. 1,056 of 1,086 commits; a second contributor added 28.",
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
      note: "Runs on the student’s own Claude Code or Codex. Pick the model and effort.",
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
      at: [37.1, 94.6, 7.6, 1.6],
      line: true,
      note: "What a lecturer only said out loud, with the minute they said it.",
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
      title: "Every source, one click from the right page.",
      body: "Lemma syncs the student’s Moodle courses, files and timestamped Panopto transcripts, and searches all of it at once. Every source keeps a lasting ID, so a citation like “S. 23” or “45:10” opens the right page or second, also after the next sync.",
    },
    {
      ...shot("lemma-notes", 1200, 912),
      alt: "Lemma study notes for Betriebssysteme written by Claude Code, with a table of contents and an exam note linked to minute 9:00 of a lecture.",
      caption: "Study notes · written in an agent thread · sample module",
      marks: [{ at: [14.4, 12.3, 26.5, 1.8], line: true }, { at: [29.5, 56.6, 19.6, 2.7] }],
      title: "Ask and generate with your own agent.",
      body: "Threads run on the student’s own Claude Code, through the Agent SDK, or on Codex. Pick the model and effort, queue a follow-up or steer an answer while it runs. Notes, flashcards and summaries are checked against schemas before they are saved, and they cite the material they came from.",
    },
    {
      ...shot("lemma-exam", 1200, 760),
      alt: "A Lemma practice exam: task 1 of 16 with true or false statements about processes and threads, a timer and a hand-in button.",
      caption: "Practice exam · online-exam format · sample questions",
      marks: [{ at: [7.6, 22.4, 16.9, 36.5] }],
      title: "Practice that adapts.",
      body: "Practice exams follow FOM’s online-exam format. Flashcards use a port of FSRS-6 spaced repetition, with up to four variants of a question. The semester plan weighs each module by its exam and plans again every day from what was actually done.",
    },
    {
      ...shot("lemma-inbox", 1440, 1040),
      alt: "Lemma inbox with six upcoming items from Moodle, the campus system and a lecture, a meeting invitation from the group and an open task.",
      caption: "Inbox · Moodle, campus and lecture deadlines · sample data",
      marks: [{ at: [34, 44, 23.5, 7.1] }],
      title: "Deadlines, also the ones only said out loud.",
      body: "The inbox and calendar gather deadlines from Moodle and the campus system, and things a lecturer only said in a lecture, with the minute they said it. Work that was handed in ticks itself off. The rest the student ticks off by hand.",
    },
  ],
  intro:
    "Course material is spread over Moodle pages, slide decks, lecture recordings and a campus portal. Lemma brings it together on the student’s own computer: it syncs everything, makes it searchable and cites the exact slide, page or lecture moment. It has no model access of its own to sell. It runs on the subscription the student already has, Claude Code or Codex, to write practice exams, flashcards, notes and a semester plan. A phone or browser connects to that computer over an end-to-end encrypted channel, an MCP server opens the same material to other agents, and groups can share their work.",
  flow: [
    "Sync Moodle and lectures",
    "Search with citations",
    "Ask your own agent",
    "Practise and plan",
    "Take it along",
  ],
  sections: [
    {
      title: "Bring your own subscription",
      body: "Lemma has no model API of its own. Adapters for Claude, through the Agent SDK, and for the Codex app-server feed one orchestrator, which writes each action to an SQLite event log before it runs. The live stream and the stored log are the same data, so a client that loses its connection resumes from a sequence number instead of starting over.",
    },
    {
      title: "Remote access that never exposes course material",
      body: "Every browser has its own signing key, and the computer only accepts its owner’s Convex session. Each direction has its own encryption key, and every request is sealed and numbered, so the Cloudflare tunnel and Convex only ever see ciphertext. When the computer is off, the app shows a private copy kept in Convex.",
    },
    {
      title: "Citations as a contract",
      body: "Source IDs come from where files live on disk, so one file decides that layout: renaming a folder would change every ID. Sync never deletes. Shared items describe their sources by file hash, so a colleague’s copy opens the same page in their own files.",
    },
  ],
};

const kiming: CaseStudy = {
  id: "kiming",
  name: "Kiming",
  kind: "Esports and chess tracker · live web app",
  summary:
    "Live matches, schedules, brackets and rankings for seven esports and chess in one calm view, in your own time zone. Kiming reads each event’s format from its matches and rates teams with its own model.",
  seo: {
    title: "Kiming: Esports and Chess Tracker | Vincent May",
    description:
      "Kiming tracks live matches, schedules, brackets and rankings for seven esports and chess, with formats read from the matches and a team rating fitted every day.",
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
      note: "The biggest match being played comes first.",
      side: "right",
      y: 22,
    },
    {
      at: [7.3, 93.8, 5, 4.8],
      note: "Start times in your own time zone.",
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
      caption: "Live · light theme · real public data",
      marks: [{ at: [82.3, 17.3, 8.5, 2.7] }],
      title: "The biggest match first, the rest close by.",
      body: "Live opens on the biggest match being played, then what comes next and the latest results, grouped by event. Ctrl K finds any team, player or event. Following builds a personal timeline, and scores can stay hidden for watching later.",
    },
    {
      ...shot("kiming-schedule", 1440, 900),
      alt: "Kiming’s schedule for 7 December: a day picker, game filters, a live DreamLeague round, a chess world championship match at 3:00 pm and other running events.",
      caption: "Schedule · one day · real public data",
      marks: [{ at: [81.5, 15.3, 9.2, 4.7] }, { at: [7.6, 71.3, 5.4, 5] }],
      title: "Every match, in your own time zone.",
      body: "The schedule goes day by day, by game or only what you follow. Calendar feeds put matches into your own calendar, Web Push alerts say when a followed match starts, and shared links come with a picture drawn on the backend.",
    },
    {
      ...shot("kiming-rankings", 1440, 900),
      alt: "Kiming rankings with the top five in Counter-Strike 2, League of Legends and Rocket League, and chess players by FIDE rating.",
      caption: "Rankings · every game on one page",
      marks: [{ at: [6.6, 37.5, 29, 4.5] }, { at: [57.4, 59.2, 7.2, 2] }],
      title: "Rankings next to the official ones.",
      body: "Every game has a ranking with recent form and an uncertainty band. Counter-Strike shows Kiming’s rating next to Valve’s ranking, chess shows FIDE next to a live Kiming rating, and a rebuilt roster is marked as one.",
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
    "Following esports means following many games at once, each with its own sites, time zones and tournament formats. Kiming gathers live matches, schedules, brackets and rankings for Counter-Strike 2, League of Legends, Rocket League, Valorant, Dota 2, Rainbow Six Siege, Trackmania and chess into one calm view. It reads each stage’s format from who met whom and in what order, and draws brackets, Swiss stages, tables, duels, heats and lists each their own way. Lichess broadcasts play move by move with Stockfish in a browser worker, and Twitch streams play in the page. Kiming is open source under AGPL-3.0.",
  flow: [
    "Gather the sources",
    "One model for every game",
    "Read the formats",
    "Rate every map",
    "Show it calmly",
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
  metaTitle: "Vincent May | Product Engineer & Full-stack Developer",
  metaDescription:
    "Vincent May is a product engineer and full-stack developer in Hattingen, Germany. Explore an AI study companion, an esports tracker, a multi-stream viewer and agent tooling.",
  heroStatement: "From idea to working software.",
  intro:
    "I design and build products from the interface to the systems behind them: a study companion that runs on your own AI, an esports tracker, a multi-stream viewer and a Minecraft studio for coding agents. Full-stack developer at GFOS.",
  cta: "Explore my work",
  read: "Explore the project",
  source: "Source code",
  demo: "Explore the workflow",
  aboutBody: [
    "I’m a full-stack developer at GFOS mbH in Hattingen, Germany, building business software with Java, React, and TypeScript. In my own time I design and build independent products and take them from the first idea to release.",
    "I’m looking for a product engineering role where I can own features from the initial problem through release, work directly with users, and keep improving the result. I care about clear interfaces and reliable systems.",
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
      { name: "Marla", role: "Chief Executive Officer" },
      { name: "Manuka", role: "Chief Operating Officer" },
    ],
    normie: "average dev",
    chart:
      "Results: two arrows racing. The average developer's arrow runs steadily ahead. The team's arrow waits at the desks, then curves up and shoots straight past it.",
  },
  contactBody:
    "For product engineering roles, collaboration, or questions about these projects, contact me by email.",
  legal: "Legal notice / Impressum",
  privacy: "Privacy",
  back: "All projects",
  previous: "Previous project",
  overview: "Project overview",
  engineering: "Engineering decisions",
  next: "Next project",
} as const;
