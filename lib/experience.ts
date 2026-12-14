// Single source of truth for the home Experience section and the /experience page.
//
// To add a role: put a new object at the TOP of the list (newest first) and fill
// the same fields as the roles below. Set `current: true` on the role you hold now
// and remove it from the old one; the current role is the large card on the home page.
//
// `visual` is the picture for the role: a small diagram of what you built or studied,
// drawn by the diagram kit in public/assets/diagrams (spec format: the taste-skill
// references/diagrams.md). Copy one of the two below and change the labels:
//   - wabi-sabi: "lanes" (one input, a core, three parallel jobs). It pulses, for work you built.
//   - jsw-steel: "tree" (one root branching out), held still with "motion": {"pulse": "none"},
//     for things you studied rather than built.
// Keep labels to one to three words, taken from the role's own facts. Icons are
// "fastapi", "docker" (brand files) or "ui:<lucide-name>" glyphs; every icon a spec names
// must exist in public/assets/icons. Fetch a new one from the repo root with
//   node <taste-skill>/scripts/icons.mjs fetch <id> --out public/assets/icons
// `visual` can be left out: the card then shows text only, at full width.
//
// `tags[].logo` is a Simple Icons slug (https://simpleicons.org), as in lib/techstack.ts.
// Leave it out when the tool has no logo there; the pill then shows the name alone.

export type ExperienceTag = { label: string; logo?: string };

/** A diagram spec for public/assets/diagrams/diagram.js (see the note above). */
export type DiagramSpec = Record<string, unknown> & { layout: string; alt: string };

export type Experience = {
  /** Anchor on the /experience page, e.g. /experience#wabi-sabi. */
  slug: string;
  role: string;
  org: string;
  /** Kind of engagement: "Internship", "Full time", "Research"… */
  type: string;
  date: string;
  /** Marks the role you hold right now (pulsing dot). */
  current?: boolean;
  /** One line shown on the home page and as the lead on the full page. */
  summary: string;
  /** Optional headline numbers. Leave out when a role has none. */
  highlights?: { value: string; label: string }[];
  /** Full detail, shown on the /experience page. */
  bullets: string[];
  tags: ExperienceTag[];
  /** Optional diagram of the work (see the note at the top). */
  visual?: DiagramSpec;
};

export const experience: Experience[] = [
  {
    slug: "wabi-sabi",
    role: "AI Intern",
    org: "Wabi Sabi Tech Solutions",
    type: "Internship",
    date: "June 2026 – Present",
    current: true,
    summary:
      "Building a live agentic voice helpline, plus the evaluation pipelines and containerised services that keep it reliable in production.",
    highlights: [
      { value: "60%", label: "less manual review time" },
      { value: "40%", label: "better deployment reliability" },
    ],
    bullets: [
      "Engineered a live agentic voice helpline using a RAG pipeline grounded in the company's knowledge base. Built and maintained the inference APIs in FastAPI, optimising for low latency real time interactions and defining strict API contracts.",
      "Curated domain specific datasets from unstructured cybersecurity policies to automate risk assessments. Wrote automated evaluation pipelines and structured feedback loops to benchmark model accuracy, reducing manual review time by 60%.",
      "Containerised LLM services and backend workflows using Docker. Collaborated with product teams to handle inference edge cases, monitor models in production and improve deployment reliability by 40%.",
    ],
    tags: [
      { label: "FastAPI", logo: "fastapi" },
      { label: "RAG" },
      { label: "Voice agents" },
      { label: "LLM evaluation" },
      { label: "Docker", logo: "docker" },
    ],
    visual: {
      layout: "lanes",
      alt: "A live call reaches the voice agent, which retrieves from the company knowledge base, calls the FastAPI inference API and runs on Dockerised LLM services.",
      input: { label: "Caller", sub: "Live voice call", icon: "ui:phone-call" },
      core: { label: "Voice agent", icon: "ui:bot" },
      lanes: [
        { label: "Knowledge base", sub: "RAG retrieval", icon: "ui:database" },
        { label: "FastAPI", sub: "Inference API", icon: "fastapi" },
        { label: "Docker", sub: "LLM services", icon: "docker" },
      ],
    },
  },
  {
    slug: "jsw-steel",
    role: "Cybersecurity Intern",
    org: "JSW Steel",
    type: "Internship",
    date: "June – July 2025",
    summary:
      "Time inside an enterprise security team, learning how a large steel maker designs, monitors and defends its network.",
    bullets: [
      "Learned enterprise cybersecurity practices, including network security architecture, firewall configurations, access controls and threat mitigation strategies.",
      "Observed security operations and incident response workflows to understand enterprise security monitoring and risk management processes.",
      "Studied the role of enterprise security solutions including Fortinet, Netskope and CyberArk in network security, CASB/SASE and privileged access management.",
    ],
    tags: [
      { label: "Network security" },
      { label: "Incident response" },
      { label: "Fortinet", logo: "fortinet" },
      { label: "Netskope" },
      { label: "CyberArk" },
    ],
    visual: {
      layout: "tree",
      alt: "Three layers of enterprise security studied at JSW Steel: Fortinet for network security, Netskope for CASB and SASE, CyberArk for privileged access.",
      motion: { pulse: "none" },
      root: {
        label: "Enterprise security",
        icon: "ui:shield",
        children: [
          { label: "Fortinet", sub: "Network security" },
          { label: "Netskope", sub: "CASB / SASE" },
          { label: "CyberArk", sub: "Privileged access" },
        ],
      },
    },
  },
];
