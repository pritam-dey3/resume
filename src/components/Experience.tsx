import { BriefcaseIcon } from "@phosphor-icons/react";
import type { ExperienceItem } from "../../about-me-data/dataTypes";
import { getCompanyKey } from "../lib/company";
import SectionHeader from "./SectionHeader";

interface ExperienceProps {
  data: ExperienceItem[];
}

const Experience = ({ data }: ExperienceProps) => {
  return (
    <section id="experience" className="space-y-6">
      <SectionHeader eyebrow="Where I have worked" title="Experience" />

      <ul className="timeline timeline-vertical max-md:timeline-compact w-full gap-4">
        {data.map((job) => (
            <li
              key={`${job.company}-${job.role}`}
              id={`experience-${getCompanyKey(job.company)}`}
              className="rounded-box"
            >
              <hr className="bg-primary/20" />
              <div className="timeline-start text-end max-md:text-start">
                <div className="text-base font-semibold text-neutral lg:text-lg">
                  {job.company}
                </div>
                <div className="font-medium text-secondary">{job.role}</div>
                <div className="text-sm text-base-content/65">
                  {job.duration.start} – {job.duration.end}
                </div>
              </div>
              <div className="timeline-middle px-3">
                <BriefcaseIcon size={24} className="text-primary" />
              </div>
              <div className="timeline-end justify-self-stretch">
                <div className="card glass-1 rounded-box">
                  <div className="card-body p-4 md:p-5">
                    <ul className="list-disc space-y-2 pl-5">
                      {job.responsibilities.map((responsibility) => (
                        <li key={responsibility} className="text-base-content/85">
                          {responsibility}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
              <hr className="bg-primary/20" />
            </li>
        ))}
      </ul>
    </section>
  );
};

export default Experience;