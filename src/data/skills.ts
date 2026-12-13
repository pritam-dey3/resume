import skillsJson from "./skills.json";

export interface CapabilityPillar {
  id: string;
  /** Short eyebrow label shown on the Skillset card (e.g. "ISI Calcutta M.Stat"). */
  tag: string;
  title: string;
  tagline: string;
  /** One short line shown under the heading in the Skillset card. */
  brief: string;
  summary: string;
  /** Self-assessed depth, 1 to MAX_DEPTH. Edit here to change the strength bar. */
  depth: number;
  depthLabel: string;
  /** Used by the generated resume / llms.txt files. */
  highlights: string[];
  skills: string[];
  /** Semicolon-separated OR query used by the projects search button. */
  searchQuery: string;
}

export interface ToolboxGroup {
  group: string;
  items: string[];
}

export interface SkillsData {
  pillars: CapabilityPillar[];
  toolbox: ToolboxGroup[];
}

export const MAX_DEPTH = 5;

export const skills = skillsJson as SkillsData;

export const getPillar = (id: string): CapabilityPillar | undefined =>
  skills.pillars.find((pillar) => pillar.id === id);