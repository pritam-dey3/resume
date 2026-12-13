import type { OpenSourceItem } from "../../about-me-data/dataTypes";
import { GithubLogoIcon } from "@phosphor-icons/react";
import { trackEvent } from "../lib/analytics";
import SectionHeader from "./SectionHeader";

interface OpenSourceProps {
  data: OpenSourceItem[];
}

const OpenSource = ({ data }: OpenSourceProps) => {
  return (
    <section id="open-source" className="space-y-6">
      <SectionHeader eyebrow="Public work" title="Open Source" />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.map((item) => (
          <article
            key={item.name}
            id={`opensource-${item.name.toLowerCase()}`}
            className="card glass-2 glass-hover rounded-box"
          >
            <div className="card-body gap-3">
              <h3 className="card-title text-lg">
                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link link-hover flex w-full items-center justify-between gap-2 text-accent"
                  onClick={() =>
                    trackEvent("opensource_click", { name: item.name })
                  }
                >
                  {item.name}
                  <GithubLogoIcon
                    size={22}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                </a>
              </h3>
              <p
                className="text-base-content/85"
                dangerouslySetInnerHTML={{ __html: item.description }}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

export default OpenSource;