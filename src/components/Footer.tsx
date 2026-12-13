import { trackEvent } from "../lib/analytics";

const Footer = () => {
  return (
    <footer className="footer footer-center mt-10 gap-3 p-6">
      <aside className="space-y-4">
        <p className="text-sm text-base-content/70">
          Copyright © {new Date().getFullYear()} Pritam Dey
        </p>
        <nav
          aria-label="Resume formats"
          className="flex flex-wrap justify-center gap-4 text-sm"
        >
          <a
            href="/resume.html"
            className="link link-hover"
            onClick={() => trackEvent("resume_open", { format: "html" })}
          >
            Resume
          </a>
          <a
            href="/resume.md"
            className="link link-hover"
            onClick={() => trackEvent("resume_open", { format: "markdown" })}
          >
            Markdown resume
          </a>
        </nav>
      </aside>
    </footer>
  );
};

export default Footer;