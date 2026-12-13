import type { EducationData } from "../../about-me-data/dataTypes";
import {
  ArrowUpRightIcon,
  CertificateIcon,
  GraduationCapIcon,
} from "@phosphor-icons/react";
import { trackEvent } from "../lib/analytics";
import SectionHeader from "./SectionHeader";

interface EducationProps {
  data: EducationData;
}

const Education = ({ data }: EducationProps) => {
  return (
    <section id="education" className="space-y-6">
      <SectionHeader eyebrow="Academic background" title="Education" />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.education.map((item) => (
          <div
            key={`${item.institution}-${item.degree}`}
            className="card glass-2 glass-hover rounded-box"
          >
            <div className="card-body gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-field bg-primary/12 text-primary">
                  <GraduationCapIcon size={22} weight="duotone" />
                </span>
                <div>
                  <h3 className="card-title text-base leading-snug text-neutral md:text-lg">
                    {item.institution}
                  </h3>
                  <p className="font-medium text-secondary">{item.degree}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="badge badge-primary badge-outline badge-sm">
                  {item.duration}
                </span>
                <span className="badge badge-ghost badge-sm">{item.marks}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-neutral">
          Selected courses &amp; certifications
        </h3>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {data.courses.map((course) => (
            <li
              key={`${course.name}-${course.year}`}
              className="glass-1 glass-hover rounded-box p-3"
            >
              <div className="flex items-center gap-3">
                <CertificateIcon
                  size={20}
                  weight="duotone"
                  className="shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{course.name}</p>
                  <p className="text-sm text-base-content/70">
                    {course.platform} · {course.year}
                  </p>
                </div>
                {course.certificate && (
                  <a
                    href={course.certificate}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View certificate for ${course.name}`}
                    className="badge badge-secondary badge-outline badge-sm shrink-0 gap-1 transition-colors hover:bg-secondary hover:text-secondary-content"
                    onClick={() =>
                      trackEvent("certificate_click", { course: course.name })
                    }
                  >
                    Certificate
                    <ArrowUpRightIcon
                      size={12}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Education;