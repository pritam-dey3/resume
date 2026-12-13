import projectsData from "../../about-me-data/projects.json";
import { getPillar } from "../data/skills";

/** A tool call as emitted by the backend stream. Unknown names are allowed. */
export interface BotTool {
  name: string;
  arguments: Record<string, string>;
  tool_call_id: string;
}

export type AgentToolKind =
  | "experience"
  | "project"
  | "section"
  | "open-source"
  | "search"
  | "capability"
  | "unknown";

export interface AgentToolTarget {
  kind: AgentToolKind;
  /** Verb phrase for the activity row, e.g. "Opening experience". */
  title: string;
  /** Human-readable subject, e.g. "Amgen". */
  detail?: string;
  elementId?: string;
  sectionId?: string;
  searchQuery?: string;
}

const SECTION_IDS: Record<string, string> = {
  about: "about-me",
  "about-me": "about-me",
  aboutme: "about-me",
  capabilities: "capabilities",
  capability: "capabilities",
  skills: "capabilities",
  skillset: "capabilities",
  experience: "experience",
  projects: "projects",
  blogs: "blogs",
  blog: "blogs",
  education: "education",
  publication: "publications",
  publications: "publications",
  "open-source": "open-source",
  opensource: "open-source",
};

const SECTION_LABELS: Record<string, string> = {
  "about-me": "About me",
  capabilities: "Skillset",
  experience: "Experience",
  projects: "Projects",
  blogs: "Writing",
  education: "Education",
  publications: "Publications",
  "open-source": "Open source",
};

const COMPANY_NAMES: Record<string, string> = {
  "ai-lens": "AI Lens",
  syngenta: "Syngenta",
  "dr.reddys": "Dr. Reddy's",
  amgen: "Amgen",
};

const OPEN_SOURCE_NAMES: Record<string, string> = {
  wingmate: "WingMate",
  interact: "Interact",
  pyautoguide: "PyAutoGuide",
  snatch: "Snatch",
};

const projectNames = new Map(
  projectsData.map((project) => [
    project.project_id.toLowerCase(),
    project.project_name,
  ])
);

const arg = (tool: BotTool, key: string): string =>
  String(tool.arguments?.[key] ?? "").trim();

const prettify = (value: string): string =>
  value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();

/** Maps a tool call to a human label plus the DOM target it should spotlight. */
export function describeTool(tool: BotTool): AgentToolTarget {
  switch (tool.name) {
    case "show_experience": {
      const company = arg(tool, "company_name").toLowerCase();
      return {
        kind: "experience",
        title: "Opening experience",
        detail: COMPANY_NAMES[company] ?? prettify(company),
        elementId: `experience-${company}`,
        sectionId: "experience",
      };
    }

    case "show_project": {
      const id = arg(tool, "project_id");
      return {
        kind: "project",
        title: "Opening project",
        detail: projectNames.get(id.toLowerCase()) ?? id,
        elementId: `project-${id}`,
        sectionId: "projects",
      };
    }

    case "show_section": {
      const requested = arg(tool, "section_name").toLowerCase();
      const sectionId = SECTION_IDS[requested] ?? requested;
      return {
        kind: "section",
        title: "Jumping to section",
        detail: SECTION_LABELS[sectionId] ?? prettify(requested),
        elementId: sectionId,
      };
    }

    case "show_open_source": {
      const project = arg(tool, "project").toLowerCase();
      return {
        kind: "open-source",
        title: "Opening open source",
        detail: OPEN_SOURCE_NAMES[project] ?? prettify(project),
        elementId: `opensource-${project}`,
        sectionId: "open-source",
      };
    }

    case "search_projects": {
      const query = arg(tool, "query");
      return {
        kind: "search",
        title: "Searching projects",
        detail: query,
        elementId: "projects-search",
        sectionId: "projects",
        searchQuery: query,
      };
    }

    case "show_skills":
    case "show_capability": {
      const pillarId = arg(tool, "pillar_id") || arg(tool, "capability");
      const pillar = getPillar(pillarId);
      return {
        kind: "capability",
        title: "Highlighting skill",
        detail: pillar?.title ?? (pillarId ? prettify(pillarId) : "Skillset"),
        elementId: pillar ? `skill-${pillar.id}` : "capabilities",
        sectionId: "capabilities",
      };
    }

    default:
      return {
        kind: "unknown",
        title: prettify(tool.name) || "Agent step",
      };
  }
}
