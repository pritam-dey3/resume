import { useMemo } from "react";
import type { Icon } from "@phosphor-icons/react";
import {
  BrainIcon,
  ChartPolarIcon,
  CpuIcon,
  RobotIcon,
} from "@phosphor-icons/react";
import type { ProjectItem } from "../../about-me-data/dataTypes";
import { skills } from "../data/skills";
import {
  createProjectIndex,
  searchProjects,
  showProjectSearch,
} from "../lib/project-search";
import { trackEvent } from "../lib/analytics";
import SectionHeader from "./SectionHeader";

interface CapabilitiesProps {
  projects: ProjectItem[];
}

const PILLAR_ICONS: Record<string, Icon> = {
  "classical-stats-ml": ChartPolarIcon,
  "machine-learning": CpuIcon,
  "deep-learning": BrainIcon,
  agentic: RobotIcon,
};

const Capabilities = ({ projects }: CapabilitiesProps) => {
  const index = useMemo(() => createProjectIndex(projects), [projects]);

  const rows = useMemo(
    () =>
      skills.pillars.map((pillar) => ({
        pillar,
        count: searchProjects(projects, index, pillar.searchQuery).length,
      })),
    [projects, index]
  );

  return (
    <section id="capabilities" className="space-y-6">
      <SectionHeader eyebrow="What I bring" title="Skillset" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="grid gap-4 sm:grid-cols-2">
          {rows.map(({ pillar, count }) => {
            const PillarIcon = PILLAR_ICONS[pillar.id] ?? ChartPolarIcon;
            return (
              <div
                key={pillar.id}
                id={`skill-${pillar.id}`}
                className="card glass-2 rounded-box h-full"
              >
                <div className="card-body gap-3 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-sm border-0 bg-primary/12 text-primary">
                      {pillar.tag}
                    </span>
                  </div>

                  <h3 className="flex items-center gap-2 text-lg font-bold leading-tight text-neutral">
                    <PillarIcon
                      size={20}
                      weight="duotone"
                      className="shrink-0 text-primary"
                    />
                    {pillar.title}
                  </h3>

                  <p className="text-sm leading-snug text-base-content/70">
                    {pillar.brief}
                  </p>

                  {count > 0 && (
                    <div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline mt-1"
                        onClick={() => {
                          trackEvent("skillset_projects", {
                            skill: pillar.id,
                            count,
                          });
                          showProjectSearch(pillar.searchQuery, pillar.title);
                        }}
                      >
                        Explore {count}{" "}
                        {count === 1 ? "project" : "projects"}
                      </button>
                    </div>
                  )}

                </div>
              </div>
            );
          })}
        </div>

        <div className="card glass-1 rounded-box">
          <div className="card-body gap-4 p-5">
            <div>
              <h3 className="card-title text-lg text-neutral">Toolbox</h3>
              <p className="text-xs text-base-content/60">
                Technologies &amp; specialized ecosystem
              </p>
            </div>
            {/* TODO: Rust and LiteLLM have no hidden_tags yet; add them when those projects exist. */}
            {skills.toolbox.map((group) => (
              <div key={group.group}>
                <p className="mb-1.5 text-xs uppercase tracking-wider text-base-content/60">
                  {group.group}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className="badge badge-sm badge-ghost cursor-pointer transition-colors hover:badge-primary"
                      onClick={() => {
                        trackEvent("toolbox_click", { tool: item });
                        showProjectSearch(item, item);
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Capabilities;