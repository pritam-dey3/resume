import { ArrowUpRightIcon } from "@phosphor-icons/react";
import type { Publication } from "../../about-me-data/dataTypes";
import { trackEvent } from "../lib/analytics";
import SectionHeader from "./SectionHeader";

interface PublicationsProps {
  data: Publication;
}

const Publications = ({ data }: PublicationsProps) => {
  return (
    <section id="publications" className="space-y-6">
      <SectionHeader eyebrow="Research" title="Publications" />

      <article className="card glass-2 glass-hover rounded-box card-corner-borders">
        <div className="card-body gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-primary badge-sm">
              Journal of Alzheimer&apos;s Disease Reports
            </span>
            <span className="badge badge-ghost badge-sm">2024</span>
          </div>
          <h3 className="text-lg font-semibold leading-snug text-neutral">
            {data.description}
          </h3>
          <p className="text-sm text-base-content/75">
            A variational autoencoder combined with classical machine-learning
            classifiers for MRI-based classification of mild cognitive
            impairment and Alzheimer&apos;s disease.
          </p>
          <div className="card-actions">
            <a
              href={data.link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm btn-primary"
              onClick={() => trackEvent("publication_click")}
            >
              Read the paper
              <ArrowUpRightIcon size={14} />
            </a>
          </div>
        </div>
      </article>
    </section>
  );
};

export default Publications;