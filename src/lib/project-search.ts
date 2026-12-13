import FlexSearch from "flexsearch";
import type { ProjectItem } from "../../about-me-data/dataTypes";
import { requestSpotlight } from "./spotlight";

const INDEXED_FIELDS = [
  "project_name",
  "description",
  "tags",
  "hidden_tags",
  "tech_stack",
  "organization",
  "key_points",
] as const;

export const createProjectIndex = (projects: ProjectItem[]) => {
  const index = new FlexSearch.Document({
    tokenize: "full",
    document: {
      id: "project_id",
      index: [...INDEXED_FIELDS],
    },
  });

  projects.forEach((project) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    index.add(project as any);
  });

  return index;
};

export type ProjectIndex = ReturnType<typeof createProjectIndex>;

/** Semicolon-separated terms are OR-ed, matching the search box behaviour. */
export const searchProjects = (
  projects: ProjectItem[],
  index: ProjectIndex,
  query: string
): ProjectItem[] => {
  const matches = new Set<string | number>();

  query.split(";").forEach((subQuery) => {
    const cleaned = subQuery.trim();
    if (!cleaned) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results = index.search(cleaned) as any[];
    results.forEach((result) => {
      (result.result ?? []).forEach((id: string | number) => matches.add(id));
    });
  });

  return projects.filter((project) => matches.has(project.project_id));
};

/**
 * The agent's `search_projects` tool writes into the projects search box.
 * React ignores a plain `element.value = x`, so the native setter is used and
 * an `input` event is dispatched to go through the normal onChange path.
 */
export function setProjectSearchQuery(query: string): boolean {
  const element = document.getElementById(
    "projects-search"
  ) as HTMLInputElement | null;
  if (!element) return false;

  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  setter?.call(element, query);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

/** Fills the projects search box and brings it into view. */
export function showProjectSearch(query: string, label?: string): void {
  if (!setProjectSearchQuery(query)) return;
  requestSpotlight({
    elementId: "projects-search",
    sectionId: "projects",
    label: label ?? query,
    action: "Searching projects",
  });
}