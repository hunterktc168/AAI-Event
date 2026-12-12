export interface Track {
  id: "models" | "collab" | "agents" | "safety";
  label: string;
  bg: string;
  fg: string;
  chipBg: string;
  chipFg: string;
  motif: string;
  desc: string;
}

export interface Room {
  id: string;
  name: string;
  nickname: string;
  seats: string;
  level: number;
  features: string[];
}

export interface DayInfo {
  id: "d1" | "d2" | "d3";
  date: string;
  label: string;
  shortLabel: string;
  fullLabel: string;
  num: string;
  theme: string;
  doors: string;
}

export interface Speaker {
  id: string;
  name: string;
  initials: string;
  role: string;
  org: string;
  city: string;
  track: Track["id"];
  bio: string;
  visual: {
    seed: number;
    accent: string;
    secondary: string;
    focusTopic: string;
  };
}

export interface Session {
  id: string;
  day: DayInfo["id"];
  start: string;
  end: string;
  room: string;
  type: "Keynote" | "Talk" | "Workshop" | "Panel";
  track: Track["id"];
  speakers: string[];
  title: string;
  abstract: string;
}

export interface BreakItem {
  day: DayInfo["id"];
  start: string;
  end: string;
  room: string;
  title: string;
}

export interface TicketTier {
  id: "three-day" | "day" | "community";
  name: string;
  price: number;
  allocation: number;
  sold: number;
  left: number;
  includes: string;
  color: string;
}

export interface VenuePlanItem {
  id: string;
  label: string;
  chip?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  text: string;
}

export const DATA = {
  tokens: {
    navyDark: "#070D19",
    navyMid: "#0C1629",
    navyLight: "#12203B",
    paper: "#FFFFFF",
    ink: "#070D19",
    neonOrange: "#FF5C1A",
    neonOrangeBright: "#FF7840",
    cobalt: "#3B82F6",
    amber: "#F59E0B",
    cyan: "#22D3EE",
    coral: "#F43F5E",
    mint: "#10B981"
  },
  meta: {
    name: "CIA · AAI",
    organiser: "Collaborative Intelligence Architecture (CIA / AAI) Forum",
    dates: { start: "2027-09-15", end: "2027-09-17" },
    doorsUTC: "2027-09-15T02:00:00Z",
    firstTalkUTC: "2027-09-15T03:00:00Z",
    venue: {
      name: "Chaktomuk Hall",
      street: "Sisowath Quay 29",
      city: "Daun Penh, Phnom Penh 120207",
      country: "KH"
    },
    capacity: 640,
    rooms: 2,
    tracks: 4,
    speakers: 10,
    sessions: 18
  },
  nav: [
    { label: "Schedule", href: "#/schedule" },
    { label: "Speakers", href: "#/speakers" },
    { label: "Talks", href: "#/talks" },
    { label: "Venue", href: "#/venue" },
    { label: "Pass Studio", href: "#/badge" }
  ],
  tracks: [
    {
      id: "models",
      label: "Foundation Models",
      bg: "#0C1629",
      fg: "#FF5C1A",
      chipBg: "#FF5C1A",
      chipFg: "#070D19",
      motif: "attention graph",
      desc: "Reasoning architectures, post-training alignment, multimodal representation, and evaluation."
    },
    {
      id: "collab",
      label: "Human-AI Collaboration",
      bg: "#0C1629",
      fg: "#3B82F6",
      chipBg: "#3B82F6",
      chipFg: "#070D19",
      motif: "feedback orbit",
      desc: "Co-creative interfaces, mixed-initiative workflows, intent calibration, and shared agency."
    },
    {
      id: "agents",
      label: "Applied ML & Agents",
      bg: "#0C1629",
      fg: "#22D3EE",
      chipBg: "#22D3EE",
      chipFg: "#070D19",
      motif: "orchestration dag",
      desc: "Tool-using agents, planning loops, semantic retrieval, and production reliability."
    },
    {
      id: "safety",
      label: "Trust & Alignment",
      bg: "#0C1629",
      fg: "#F59E0B",
      chipBg: "#F59E0B",
      chipFg: "#070D19",
      motif: "calibration manifold",
      desc: "Interpretability, uncertainty communication, human oversight, and verifiable AI behaviour."
    }
  ] as Track[],
  rooms: [
    { id: "hall-a", name: "Hall A", nickname: "Main Auditorium", seats: "520", level: 0, features: ["step-free", "hearing loop", "live captions on every session", "recorded"] },
    { id: "studio-b", name: "Studio B", nickname: "Collaboration Lab", seats: "120", level: 0, features: ["tables and power at every seat", "live model sandbox Wi-Fi", "step-free"] },
    { id: "foyer", name: "Foyer", nickname: "Commons", seats: "—", level: 0, features: ["registration", "coffee", "lunch", "cloakroom next door"] },
    { id: "rooftop", name: "Rooftop", nickname: "Evening Lounge", seats: "300 standing", level: 3, features: ["lift access", "Wednesday reception"] },
    { id: "quiet", name: "Quiet Room", nickname: "—", seats: "12", level: 1, features: ["no talking", "dimmable light", "lift access"] },
    { id: "cloak", name: "Cloakroom", nickname: "—", seats: "—", level: 0, features: ["free", "staffed 08.30–21.30"] }
  ] as Room[],
  days: [
    { id: "d1", date: "2027-09-15", label: "Wednesday 15", shortLabel: "Wed 15", fullLabel: "Wednesday 15 September 2027", num: "15", theme: "Foundations", doors: "09.00" },
    { id: "d2", date: "2027-09-16", label: "Thursday 16", shortLabel: "Thu 16", fullLabel: "Thursday 16 September 2027", num: "16", theme: "Collaboration", doors: "09.30" },
    { id: "d3", date: "2027-09-17", label: "Friday 17", shortLabel: "Fri 17", fullLabel: "Friday 17 September 2027", num: "17", theme: "Deployment", doors: "09.30" }
  ] as DayInfo[],
  speakers: [
    {
      id: "mara-velde",
      name: "Mara Velde",
      initials: "MV",
      role: "VP of Applied AI",
      org: "Northstar Systems",
      city: "Utrecht",
      track: "models",
      bio: "Mara leads research on reasoning models and structured inference for enterprise decision support. Before Northstar she spent six years building reinforcement learning and evaluation harnesses for scientific discovery teams. Her work focuses on turning raw model capability into dependable reasoning partners.",
      visual: { seed: 104, accent: "#FF5C1A", secondary: "#3B82F6", focusTopic: "Reasoning Chains" }
    },
    {
      id: "tomas-ikeda-ruiz",
      name: "Tomás Ikeda-Ruiz",
      initials: "TI",
      role: "Human-AI Interaction Lead",
      org: "CoFrame Lab",
      city: "Lisbon",
      track: "collab",
      bio: "Tomás designs mixed-initiative workspaces for writers, researchers, and software engineers. His studio studies how interface structure shapes human judgment when working alongside generative models—moving past single-box chat threads into spatial, editable co-authoring environments.",
      visual: { seed: 217, accent: "#3B82F6", secondary: "#FF5C1A", focusTopic: "Shared Agency" }
    },
    {
      id: "nadia-osei",
      name: "Nadia Osei",
      initials: "NO",
      role: "AI Calibration Researcher",
      org: "Plainsight Lab",
      city: "Accra",
      track: "safety",
      bio: "Nadia studies how people interpret AI confidence, citations, and model uncertainty across high-stakes public services. Her lab has evaluated over 300 deployed decision-support interfaces across healthcare and civic operations, championing honest uncertainty signals over polished hallucinations.",
      visual: { seed: 331, accent: "#F59E0B", secondary: "#22D3EE", focusTopic: "Uncertainty Calibration" }
    },
    {
      id: "junseo-baek",
      name: "Jun-seo Baek",
      initials: "JB",
      role: "Staff ML Researcher",
      org: "Hangul AI",
      city: "Seoul",
      track: "models",
      bio: "Jun-seo works on multimodal alignment and long-horizon memory architectures that connect documents, diagrams, and live user context. He investigates when models should rely on retrieved evidence versus parametric knowledge, and how to make those choices inspectable to users.",
      visual: { seed: 449, accent: "#FF5C1A", secondary: "#22D3EE", focusTopic: "Multimodal Grounding" }
    },
    {
      id: "priya-ramaswamy",
      name: "Priya Ramaswamy",
      initials: "PR",
      role: "Principal ML Architect",
      org: "Fieldwork AI",
      city: "Bengaluru",
      track: "agents",
      bio: "Priya architects multi-step agentic workflows for climate modeling, agricultural logistics, and field research. She specializes in building tool-using ML systems with explicit checkpoints, human approval gates, and graceful recovery when real-world APIs or environments drift.",
      visual: { seed: 563, accent: "#22D3EE", secondary: "#FF5C1A", focusTopic: "Agentic Recovery" }
    },
    {
      id: "leo-marchetti",
      name: "Leo Marchetti",
      initials: "LM",
      role: "Creative AI Technologist",
      org: "Politecnico Studio",
      city: "Turin",
      track: "collab",
      bio: "Leo explores generative tools that augment human taste rather than replacing creative friction. His interactive prototypes let designers steer latent representations directly with constraints, sketches, and semantic sliders instead of writing endless prompt paragraphs.",
      visual: { seed: 678, accent: "#3B82F6", secondary: "#10B981", focusTopic: "Co-Creative Steering" }
    },
    {
      id: "ines-calderon",
      name: "Inês Calderón",
      initials: "IC",
      role: "Director of AI Product Design",
      org: "Civic Pattern Office",
      city: "Madrid",
      track: "collab",
      bio: "Inês oversees human-AI collaboration standards across 40 municipal services. Her team replaced opaque automated triage with transparent copilot workflows, cutting caseworker review time by 31% while preserving clear human accountability at every decision boundary.",
      visual: { seed: 782, accent: "#3B82F6", secondary: "#F59E0B", focusTopic: "Workspace Copilot UX" }
    },
    {
      id: "kofi-adjei-brandt",
      name: "Kofi Adjei-Brandt",
      initials: "KA",
      role: "ML Systems Lead",
      org: "Kestrel Compute",
      city: "Hamburg",
      track: "agents",
      bio: "Kofi builds multi-model orchestration routers that pair fast specialist classifiers with deep reasoning models in real time. His focus is collaborative responsiveness: keeping conversational and co-editing loops natural while coordinating complex background inference.",
      visual: { seed: 891, accent: "#22D3EE", secondary: "#3B82F6", focusTopic: "Model Orchestration" }
    },
    {
      id: "sanna-lindqvist",
      name: "Sanna Lindqvist",
      initials: "SL",
      role: "AI Evaluation Fellow",
      org: "Nordic AI Institute",
      city: "Umeå",
      track: "safety",
      bio: "Sanna develops human-centered evaluation benchmarks that test how well an AI system actually helps a person finish messy work—rather than how well it scores on isolated multiple-choice tests. She advises research labs on longitudinal deployment audits and provenance.",
      visual: { seed: 915, accent: "#F59E0B", secondary: "#FF5C1A", focusTopic: "Workflow Benchmarks" }
    },
    {
      id: "yusuf-demir",
      name: "Yusuf Demir",
      initials: "YD",
      role: "Research Director",
      org: "Bosporus ML",
      city: "Istanbul",
      track: "safety",
      bio: "Yusuf investigates mechanistic interpretability and representation steering in large neural networks. His team builds diagnostic probes that expose why a model reached a conclusion and how teams can steer internal concepts reliably without degrading reasoning.",
      visual: { seed: 987, accent: "#F59E0B", secondary: "#3B82F6", focusTopic: "Representation Steering" }
    }
  ] as Speaker[],
  sessions: [
    { id: "s01", day: "d1", start: "10:00", end: "10:45", room: "hall-a", type: "Keynote", track: "models", speakers: ["mara-velde"], title: "Reasoning beyond next-token prediction", abstract: "Modern foundation models are shifting from fluent pattern completion to deliberative multi-step reasoning. Mara opens CIA · AAI with twelve real production case studies comparing zero-shot prompting, inference-time search, and human-guided verification—showing where model reasoning shines and where human judgment remains irreplaceable." },
    { id: "s02", day: "d1", start: "11:00", end: "11:40", room: "hall-a", type: "Talk", track: "collab", speakers: ["tomas-ikeda-ruiz"], title: "Shared agency in AI-assisted workflows", abstract: "When an AI tool writes half a document or refactors a module, who holds the mental model? Tomás breaks down interaction patterns that keep humans in active cognitive control: granular diff proposals, reversible intent trees, and collaborative critiques instead of one-click black-box rewrites." },
    { id: "s03", day: "d1", start: "11:00", end: "12:30", room: "studio-b", type: "Workshop", track: "collab", speakers: ["leo-marchetti"], title: "Co-creativity without prompt fatigue", abstract: "Move beyond typing long paragraphs into a chat box. In this 90-minute studio lab we prototype direct-manipulation AI interfaces—combining spatial canvases, constraint sliders, and live semantic branching—so human intent drives every iteration. 120 seats with power and lab Wi-Fi." },
    { id: "s04", day: "d1", start: "13:30", end: "14:15", room: "hall-a", type: "Panel", track: "models", speakers: ["mara-velde", "yusuf-demir", "junseo-baek"], title: "What makes a model dependable?", abstract: "Accuracy on static benchmarks rarely predicts success in messy human-AI teams. Three ML leads debate post-training alignment, multimodal grounding, and interpretability—comparing what actually catches subtle reasoning failures before users trust an answer." },
    { id: "s05", day: "d1", start: "14:30", end: "15:10", room: "hall-a", type: "Talk", track: "safety", speakers: ["nadia-osei"], title: "Communicating model uncertainty clearly", abstract: "Polished confidence is the enemy of good human-AI collaboration. Drawing on 300 usability audits across clinical and civic tools, Nadia presents concrete patterns for calibrated confidence indicators, verifiable source attribution, and graceful abstention when a model does not know." },
    { id: "s06", day: "d1", start: "14:30", end: "16:00", room: "studio-b", type: "Workshop", track: "agents", speakers: ["kofi-adjei-brandt"], title: "Orchestrating specialist models live", abstract: "A hands-on ML systems workshop on routing tasks dynamically between fast lightweight classifiers, embedding retrievers, and frontier reasoning models. We build an interactive evaluation trace to measure answer quality, cost, and human waiting experience end to end." },
    { id: "s07", day: "d2", start: "10:00", end: "10:40", room: "hall-a", type: "Talk", track: "agents", speakers: ["priya-ramaswamy"], title: "Tool-use loops that recover gracefully", abstract: "Autonomous agents fail silently when external APIs return partial data or ambiguous errors. Priya shares architectural patterns from deployed ML pipelines—bounded action budgets, semantic state verification, and structured handoffs that ask a human teammate at the exact right moment." },
    { id: "s08", day: "d2", start: "10:00", end: "11:30", room: "studio-b", type: "Workshop", track: "collab", speakers: ["tomas-ikeda-ruiz"], title: "Designing mixed-initiative canvases", abstract: "Learn how to structure an application where both human and AI act as first-class editors on shared state. We prototype cursor-aware suggestions, asynchronous background critiques, and conflict-free collaboration queues in a live web workspace. 120 seats." },
    { id: "s09", day: "d2", start: "11:00", end: "11:40", room: "hall-a", type: "Talk", track: "models", speakers: ["junseo-baek"], title: "Multimodal grounding in complex domains", abstract: "Text-only prompts fall short when teams collaborate over architecture diagrams, charts, and scientific figures. Jun-seo explores how modern multimodal encoders align visual evidence with structured reasoning—and how retrieval memory keeps long project threads coherent." },
    { id: "s10", day: "d2", start: "13:30", end: "14:10", room: "hall-a", type: "Talk", track: "collab", speakers: ["ines-calderon"], title: "From chatbots to native AI workspaces", abstract: "Inês's team replaced forty bolted-on chat sidebars with task-native collaborative patterns across municipal services. She shares the field research, the human-oversight checkpoints, and the measured outcome: 31% faster case resolution with higher operator confidence." },
    { id: "s11", day: "d2", start: "13:30", end: "15:00", room: "studio-b", type: "Workshop", track: "models", speakers: ["mara-velde"], title: "Evaluating multi-step model reasoning", abstract: "Stop guessing whether your prompt tweak helped. Together we build a repeatable evaluation suite for multi-step reasoning tasks—combining deterministic assertions, pairwise preference rubrics, and human error taxonomy in Python notebooks." },
    { id: "s12", day: "d2", start: "14:30", end: "15:10", room: "hall-a", type: "Talk", track: "safety", speakers: ["sanna-lindqvist"], title: "Benchmarks that mirror real collaboration", abstract: "Single-turn QA scores hide how models behave over five turns of human clarification and correction. Sanna introduces interactive human-AI evaluation protocols that measure adaptability, instruction adherence, and cumulative time saved." },
    { id: "s13", day: "d3", start: "10:00", end: "10:40", room: "hall-a", type: "Talk", track: "collab", speakers: ["leo-marchetti"], title: "Mixed-initiative interfaces that earn trust", abstract: "How do we design AI collaborators that feel attentive without being intrusive? Leo walks through the five-stage human-AI co-adaptation loop featured in our interactive architecture diagram—showing live examples of intent capture, model critique, and user-controlled refinement." },
    { id: "s14", day: "d3", start: "10:00", end: "11:30", room: "studio-b", type: "Workshop", track: "safety", speakers: ["nadia-osei"], title: "Red-teaming collaborative workflows", abstract: "Test where human-AI teams break down together: automation bias, subtle hallucinated citations, and runaway tool calls. In 90 minutes we run structured adversarial scenarios and craft an actionable calibration checklist for your own product." },
    { id: "s15", day: "d3", start: "11:00", end: "11:40", room: "hall-a", type: "Talk", track: "agents", speakers: ["kofi-adjei-brandt"], title: "Latency, streaming, and perceived intelligence", abstract: "Human-AI collaboration collapses when every keystroke waits four seconds for inference. Kofi details speculative decoding UX, progressive structured streaming, and optimistic UI patterns that make deep ML workflows feel immediate and responsive." },
    { id: "s16", day: "d3", start: "13:30", end: "14:15", room: "hall-a", type: "Panel", track: "safety", speakers: ["sanna-lindqvist", "leo-marchetti", "ines-calderon"], title: "Who owns co-authored intelligence?", abstract: "An evaluation fellow, a creative technologist, and a civic product director examine provenance, accountability, and attribution when humans and machine learning systems co-produce code, policy, and research together." },
    { id: "s17", day: "d3", start: "13:30", end: "15:00", room: "studio-b", type: "Workshop", track: "agents", speakers: ["priya-ramaswamy"], title: "Building verifiable agent pipelines", abstract: "Design an end-to-end agent workflow with schema validation, sandboxed tool execution, and human-in-the-loop checkpoints. Bring a laptop and leave with reusable orchestration patterns that fail safely under uncertainty. 120 seats." },
    { id: "s18", day: "d3", start: "15:30", end: "16:30", room: "hall-a", type: "Keynote", track: "safety", speakers: ["yusuf-demir"], title: "Steering representations, not just prompts", abstract: "Prompt engineering only nudges the surface of a neural network. Yusuf closes the CIA · AAI summit by demonstrating how probing and steering internal model representations unlocks safer alignment, transparent reasoning, and deeper human-AI collaboration." }
  ] as Session[],
  breaks: [
    { day: "d1", start: "09:00", end: "10:00", room: "foyer", title: "Doors and pass pickup" },
    { day: "d1", start: "12:30", end: "13:30", room: "foyer", title: "Lunch" },
    { day: "d1", start: "18:00", end: "21:00", room: "rooftop", title: "Evening Reception on the Roof" },
    { day: "d2", start: "09:30", end: "10:00", room: "foyer", title: "Doors and coffee" },
    { day: "d2", start: "12:30", end: "13:30", room: "foyer", title: "Lunch" },
    { day: "d2", start: "17:00", end: "19:00", room: "foyer", title: "Collab Demo Mixer & Pass Exchange" },
    { day: "d3", start: "09:30", end: "10:00", room: "foyer", title: "Doors and coffee" },
    { day: "d3", start: "12:30", end: "13:30", room: "foyer", title: "Lunch" },
    { day: "d3", start: "16:30", end: "17:30", room: "foyer", title: "Closing drinks" }
  ] as BreakItem[],
  tickets: [
    { id: "three-day", name: "Three-day pass", price: 420, allocation: 440, sold: 318, left: 122, includes: "All 18 sessions, workshop sign-up, lunch on 3 days, Rooftop Reception", color: "#FF5C1A" },
    { id: "day", name: "Day pass", price: 190, allocation: 120, sold: 104, left: 16, includes: "One day of your choice, all sessions and lunch", color: "#3B82F6" },
    { id: "community", name: "Community pass", price: 95, allocation: 80, sold: 66, left: 14, includes: "All 3 days for students, researchers, and open-source ML maintainers", color: "#22D3EE" }
  ] as TicketTier[],
  faq: [
    { q: "What is CIA / AAI?", a: "Collaborative Intelligence Architecture (CIA), also known as AAI, is an engineering and design framework focused on systems where human judgment and machine intelligence co-adapt together. This site is an interactive conference showcase demonstrating those principles—nothing on this site charges payment." },
    { q: "What does a pass include?", a: "Every session on the days your pass covers, lunch, coffee, and a seat in Hall A or Studio B. Hands-on Studio B labs hold 120 attendees and include free sign-up on arrival." },
    { q: "Is the venue step-free?", a: "Yes. Every hall and lab is step-free or reachable by lift. Hall A includes an induction hearing loop and real-time AI-assisted live captions on every session." },
    { q: "Are talks recorded?", a: "All Hall A keynotes, talks, and panels are recorded and published within 14 days. Interactive Studio B workshops are not recorded to encourage candid live prototyping." },
    { q: "Is there a code of conduct?", a: "Yes. Six trained team members in neon orange lanyards handle reports in person, by email, or by message during all conference hours." },
    { q: "Can I get a refund?", a: "Full refunds until 15 August 2027. Attendee name transfers are free at any time." }
  ],
  venuePlan: [
    { id: "hall-a", label: "Hall A", x: 1, y: 1, w: 22, h: 14, fill: "#FF5C1A", text: "#070D19" },
    { id: "studio-b", label: "Studio B", x: 24, y: 1, w: 15, h: 9, fill: "#3B82F6", text: "#070D19" },
    { id: "quiet", label: "Quiet", chip: "L1", x: 24, y: 11, w: 7, h: 4, fill: "#F59E0B", text: "#070D19" },
    { id: "cloak", label: "Cloak", x: 32, y: 11, w: 7, h: 4, fill: "#F43F5E", text: "#FFFFFF" },
    { id: "foyer", label: "Foyer", x: 1, y: 16, w: 38, h: 7, fill: "#22D3EE", text: "#070D19" },
    { id: "rooftop", label: "Rooftop", chip: "L3", x: 30, y: 17, w: 8, h: 5, fill: "#10B981", text: "#070D19" }
  ] as VenuePlanItem[],
  copy: {
    siteTitleSuffix: " — CIA · AAI",
    homeTitle: "Collaborative Intelligence Architecture (CIA / AAI) — 15–17 September 2027, Phnom Penh",
    heroH1: "Collaborative Intelligence Architecture (CIA / AAI) in Phnom Penh.",
    heroSub: "Three days on AI, machine learning, and human-AI collaboration. Ten researchers and product leaders sharing 40-minute engineering talks, 90-minute studio labs, and keynotes on CIA and AAI systems.",
    heroAddress: ["Chaktomuk Hall", "Phnom Penh 120207", "KH"],
    heroDate: "15–17.09.2027",
    heroCycle: [
      { id: "attention", title: "Attention Graph", caption: "Multi-Head Attention · Dynamic token & context weighting" },
      { id: "manifold", title: "Latent Manifold", caption: "Embedding Space · Semantic concept clustering" },
      { id: "collab", title: "CIA / AAI Loop", caption: "Collaborative Intelligence Architecture · Shared intent & model refinement" }
    ],
    aboutLead: "Collaborative Intelligence Architecture (CIA / AAI) explores how machine intelligence and human judgment compound when designed together.",
    aboutP1: "Every talk runs 40 minutes, every studio lab 90, and every keynote features a single practitioner with zero vendor pitches. Hall A seats 520 and Studio B seats 120 for deep interactive prototyping.",
    aboutP2: "Hosted by the Collaborative Intelligence Architecture (CIA / AAI) Forum in Phnom Penh. Every Hall A session is live-captioned, the riverfront hall is step-free, and Level 1 provides a 12-seat quiet workspace.",
    tracksLead: "Four focused tracks spanning models, collaboration, agents, and alignment.",
    daysLead: "Foundations on Wednesday, collaboration on Thursday, deployment on Friday.",
    speakersLead: "Ten researchers and builders shipping reasoning models, agents, and collaborative AI.",
    scheduleTitle: "Three days, two halls.",
    scheduleLead: "All times ICT (Phnom Penh). Hall A sessions are live-captioned and recorded. Studio B labs include tables, power, and live sandbox Wi-Fi at every seat.",
    speakersTitle: "Ten speakers, 18 sessions.",
    speakersLeadPage: "Hover any speaker card to inspect their neural focus ring, or open a profile to explore attention layer depth.",
    talksTitle: "18 sessions, every abstract.",
    talksLead: "Search by topic, speaker, or method. Select any row to read the full abstract and add it to your agenda.",
    venueTitle: "Chaktomuk Hall, Phnom Penh",
    venueLead: "Sisowath Quay 29, Daun Penh, Phnom Penh. A New Khmer modernist riverfront hall retrofitted with step-free lifts, acoustic baffling, and collaborative studio labs.",
    venueGettingThere: "Ten minutes by tuk-tuk or on foot from Wat Phnom along the Tonle Sap riverfront promenade. Covered bicycle and moto parking at the north pavilion; drop-off lane along Sisowath Quay.",
    venueAccess: [
      "Step-free ground entrance and lift access to every level",
      "Induction hearing loop and real-time live captions in Hall A",
      "Dedicated 12-seat Quiet Room on Level 1",
      "Gender-neutral restrooms on every floor",
      "Staffed free cloakroom open 08.30–21.30"
    ],
    badgeTitle: "Design your conference pass",
    badgeLead: "Configure your generative neural emblem, select your track motif and colorway, and download a printable vector CIA · AAI pass.",
    colophon: "Set in Plus Jakarta Sans, DM Sans, and JetBrains Mono on a custom vector CIA / AAI visual engine.",
    honesty: "Collaborative Intelligence Architecture (CIA / AAI) is a showcase conference built to demonstrate modern human-AI systems engineering.",
    version: "© 2026 CIA · AAI Forum",
    countdownOver: "Doors are open in Phnom Penh."
  }
};
