import "./App.css";
import AboutMe, { type HeroStat } from "./components/AboutMe";
import AgentSpotlight from "./components/AgentSpotlight";
import Blogs from "./components/Blogs";
import Capabilities from "./components/Capabilities";
import Education from "./components/Education";
import Experience from "./components/Experience";
import Footer from "./components/Footer";
import Nav from "./components/Nav";
import OpenSource from "./components/OpenSource";
import PcbBackground from "./components/PcbBackground";
import Projects from "./components/Projects";
import Publications from "./components/Publications";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import experienceData from "../about-me-data/experience.json";
import educationData from "../about-me-data/education.json";
import openSourceData from "../about-me-data/open-source.json";
import personalData from "../about-me-data/personal.json";
import blogsData from "../about-me-data/blogs.json";
import projectsData from "../about-me-data/projects.json";
import { trackEvent } from "./lib/analytics";
import { trackClicks } from "./lib/click-tracking";

const Chatbot = lazy(() => import("./components/Chatbot"));

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const YEAR_MS = 1000 * 60 * 60 * 24 * 365.25;

// Counted from the start of the master's degree, not the first job. Computed
// once at module scope so the render stays pure.
const YEARS_SINCE_MASTERS = (() => {
  const masters = educationData.education.find((item) =>
    /master|mstat/i.test(item.degree)
  );
  const startYear = masters?.duration.match(/\d{4}/)?.[0];
  if (!startYear) return 0;
  return Math.floor(
    (Date.now() - new Date(`${startYear}-01-01`).getTime()) / YEAR_MS
  );
})();

function App() {
  const [showChatbot, setShowChatbot] = useState(false);
  const seenSections = useRef<Set<string>>(new Set());

  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme) {
      return savedTheme;
    }
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "mydark";
    }
    return "mylight";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    const newTheme = theme === "mydark" ? "mylight" : "mydark";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
    trackEvent("theme_toggle", { to: newTheme });
  };

  useEffect(() => {
    const id = window.setTimeout(() => setShowChatbot(true), 2500);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh);
    return () => window.removeEventListener("load", refresh);
  }, []);

  // One `click` event for every click on the page.
  useEffect(() => trackClicks(), []);

  const githubUrl =
    personalData.personal_information["Social media profiles"].GitHub;

  // Live count of public repos; the curated list is the fallback.
  const [repoCount, setRepoCount] = useState(openSourceData.length);

  useEffect(() => {
    const handle = githubUrl.split("/").filter(Boolean).pop();
    if (!handle) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`https://api.github.com/users/${handle}`, {
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          const count = Number(data?.public_repos);
          if (Number.isFinite(count) && count > 0) setRepoCount(count);
        })
        .catch(() => {
          // Keep the curated fallback when GitHub is unreachable.
        });
    }, 1200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [githubUrl]);

  const heroStats = useMemo<HeroStat[]>(
    () => [
      {
        label: "Years",
        value: `${YEARS_SINCE_MASTERS}+`,
        sectionId: "experience",
      },
      {
        label: "Projects",
        value: String(projectsData.length),
        sectionId: "projects",
      },
      { label: "Open source", value: String(repoCount), url: githubUrl },
      { label: "Papers", value: "1", sectionId: "publications" },
    ],
    [repoCount, githubUrl]
  );

  const navigateTo = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    gsap.to(window, {
      scrollTo: { y: target, offsetY: 80 },
      duration: 0.9,
      ease: "power2.out",
    });
  }, []);

  useGSAP(
    () => {
      const headers = gsap.utils.toArray(".section-title") as HTMLElement[];
      // The underline grows with scroll position (scrub) and, on top of that,
      // stretches with scroll velocity so it overshoots on a fast flick and
      // eases back when you stop. The stretch is a separate custom property so
      // the two effects compose in the ::after width.
      const clampStretch = gsap.utils.clamp(0, 45);
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      headers.forEach((header) => {
        gsap.set(header, { "--header-underline-stretch": "0%" });
        gsap.fromTo(
          header,
          {
            "--header-underline-width": "50%",
          },
          {
            "--header-underline-width": "160%",
            ease: "none",
            scrollTrigger: {
              trigger: header,
              start: "bottom 80%",
              end: "bottom 30%",
              scrub: reducedMotion ? true : 0.8,
            },
          }
        );
      });

      // One shared velocity loop drives every underline's stretch.
      const velocityState = { stretch: 0 };
      const applyStretch = () => {
        headers.forEach((header) =>
          gsap.set(header, {
            "--header-underline-stretch": `${velocityState.stretch.toFixed(2)}%`,
          })
        );
      };
      ScrollTrigger.create({
        onUpdate: (self) => {
          const pxPerFrame = self.getVelocity() / 60;
          const target = clampStretch(Math.abs(pxPerFrame) * 0.35);
          gsap.to(velocityState, {
            stretch: target,
            duration: 0.25,
            overwrite: "auto",
            onUpdate: applyStretch,
          });
        },
      });

      gsap.utils.toArray<HTMLElement>("#main section[id]").forEach((section) => {
        ScrollTrigger.create({
          trigger: section,
          start: "top 60%",
          once: true,
          onEnter: () => {
            if (seenSections.current.has(section.id)) return;
            seenSections.current.add(section.id);
            trackEvent("section_view", { section: section.id });
          },
        });
      });
    },
    { scope: "#root" }
  );

  return (
    <div id="root">
      <PcbBackground />
      <Nav
        theme={theme}
        toggleTheme={toggleTheme}
        onNavigate={navigateTo}
      />
      <div id="content">
        <main
          id="main"
          className="relative mx-auto mb-24 max-w-339 space-y-16 p-4 md:space-y-24"
        >
          <AboutMe
            data={personalData}
            stats={heroStats}
            onNavigate={navigateTo}
          />
          <Capabilities projects={projectsData} />
          <Experience data={experienceData} />
          <Projects data={projectsData} />
          <Blogs data={blogsData} />
          <Education data={educationData} />
          <Publications data={personalData.publications} />
          <OpenSource data={openSourceData} />
        </main>
        <Footer />
      </div>
      <AgentSpotlight />
      {showChatbot && (
        <Suspense fallback={null}>
          <Chatbot />
        </Suspense>
      )}
    </div>
  );
}

export default App;