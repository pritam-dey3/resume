import type { BlogItem } from "../../about-me-data/dataTypes";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { trackEvent } from "../lib/analytics";
import SectionHeader from "./SectionHeader";

interface BlogsProps {
  data: BlogItem[];
}

const Blogs = ({ data }: BlogsProps) => {
  return (
    <section id="blogs" className="space-y-6">
      <SectionHeader eyebrow="Writing" title="Blogs" />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.map((blog) => (
          <article
            key={blog.headline}
            className="relative flex flex-col overflow-hidden rounded-box glass-2 glass-hover p-5"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1 bg-secondary"
            />
            <h3 className="mb-2 text-lg font-bold leading-snug text-neutral">
              {blog.headline}
            </h3>
            <p className="flex-1 text-sm text-base-content/80">
              {blog.description}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {blog.tags.map((tag) => (
                <span key={tag} className="badge badge-sm badge-ghost">
                  {tag}
                </span>
              ))}
            </div>
            <a
              href={blog.link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Read post: ${blog.headline}`}
              className="group link link-hover mt-3 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-secondary"
              onClick={() =>
                trackEvent("blog_click", { title: blog.headline })
              }
            >
              Read post
              <ArrowRightIcon
                size={14}
                className="shrink-0 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                aria-hidden="true"
              />
            </a>
          </article>
        ))}
      </div>
    </section>
  );
};

export default Blogs;