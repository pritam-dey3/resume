import { useMemo, useRef, useState } from "react";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import type { ProjectItem } from "../../about-me-data/dataTypes";
import { createProjectIndex, searchProjects } from "../lib/project-search";
import { trackEvent } from "../lib/analytics";
import SectionHeader from "./SectionHeader";

interface ProjectsProps {
  data: ProjectItem[];
}

const MAX_TAGS = 10;

const Projects = ({ data: projects }: ProjectsProps) => {
  const [query, setQuery] = useState("");
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const searchTrackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const index = useMemo(() => createProjectIndex(projects), [projects]);

  const popularTags = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((project) =>
      project.tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1))
    );
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_TAGS)
      .map(([tag]) => tag);
  }, [projects]);

  const filteredProjects = useMemo(() => {
    let result = projects;
    const trimmed = query.trim();

    if (trimmed) {
      result = searchProjects(projects, index, trimmed);
    }

    if (activeTags.length > 0) {
      result = result.filter((project) =>
        activeTags.every((tag) => project.tags.includes(tag))
      );
    }

    return result;
  }, [projects, index, query, activeTags]);

  const toggleTag = (tag: string) => {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
    trackEvent("project_filter", { tag });
  };

  const handleSearchChange = (value: string) => {
    setQuery(value);
    if (searchTrackTimer.current) clearTimeout(searchTrackTimer.current);
    if (value.trim()) {
      searchTrackTimer.current = setTimeout(() => {
        trackEvent("project_search", { query: value.trim().slice(0, 100) });
      }, 800);
    }
  };

  const hasFilters = query.trim().length > 0 || activeTags.length > 0;

  return (
    <section id="projects" className="space-y-6">
      <SectionHeader eyebrow="Things I have built" title="Projects" />

      <div className="space-y-3">
        <label
          className="input input-bordered glass-1 flex w-full items-center gap-2"
          htmlFor="projects-search"
        >
          <MagnifyingGlassIcon
            size={18}
            className="shrink-0 text-base-content/60"
            aria-hidden="true"
          />
          <input
            id="projects-search"
            type="text"
            className="grow bg-transparent focus:outline-none"
            placeholder="Search projects, tools or domains (use ; to combine)..."
            value={query}
            onChange={(event) => handleSearchChange(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              className="btn btn-ghost btn-xs btn-circle"
              onClick={() => handleSearchChange("")}
            >
              <XIcon size={14} />
            </button>
          ) : null}
        </label>

        <div className="flex flex-wrap items-center gap-2">
          {popularTags.map((tag) => {
            const active = activeTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                className={`btn btn-xs rounded-full ${
                  active ? "btn-primary" : "btn-ghost border border-base-content/15"
                }`}
                onClick={() => toggleTag(tag)}
              >
                {tag}
              </button>
            );
          })}
          {hasFilters ? (
            <button
              type="button"
              className="btn btn-xs btn-link"
              onClick={() => {
                handleSearchChange("");
                setActiveTags([]);
              }}
            >
              Reset
            </button>
          ) : null}
        </div>

        <p className="text-sm text-base-content/65" aria-live="polite">
          Showing {filteredProjects.length} of {projects.length} projects
        </p>
      </div>

      {filteredProjects.length === 0 ? (
        <div className="card glass-1 rounded-box">
          <div className="card-body items-center text-center">
            <p className="font-medium">No projects match that filter.</p>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                handleSearchChange("");
                setActiveTags([]);
              }}
            >
              Show all projects
            </button>
          </div>
        </div>
      ) : (
        <div className="grid max-h-[60vh] grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-1 scrollbar-thin md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => (
            <article
              key={project.project_id}
              id={`project-${project.project_id}`}
              className="card glass-2 glass-hover rounded-box card-corner-borders"
            >
              <div className="card-body gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="card-title text-base leading-snug text-secondary md:text-lg">
                    {project.project_name}
                  </h3>
                  <span className="badge badge-sm badge-ghost shrink-0">
                    {project.duration}
                  </span>
                </div>

                <p className="text-xs uppercase tracking-wider text-base-content/60">
                  {project.organization}
                </p>

                <p className="text-sm text-base-content/85 md:text-base">
                  {project.description}
                </p>

                {project.key_points.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-sm text-base-content/75">
                    {project.key_points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {project.tech_stack.map((tech) => (
                    <span
                      key={tech}
                      className="badge badge-sm badge-primary badge-outline"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="badge badge-sm badge-ghost cursor-pointer transition-colors hover:badge-primary"
                      onClick={() => toggleTag(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

export default Projects;