import { useGSAP } from "@gsap/react";
import {
  ChatTextIcon,
  ListIcon,
  MoonIcon,
  SunIcon,
} from "@phosphor-icons/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
import ScrollSpy from "react-scrollspy-navigation";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { requestChat } from "../lib/chat-events";
import { trackEvent } from "../lib/analytics";

gsap.registerPlugin(ScrollTrigger);

interface NavProps {
  theme: string;
  toggleTheme: () => void;
  onNavigate: (sectionId: string) => void;
}

const Nav = ({ theme, toggleTheme, onNavigate }: NavProps) => {
  const [sections, setSections] = useState<{ id: string; label: string }[]>(
    []
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const navRef = useRef(null);

  useEffect(() => {
    const mainDiv = document.getElementById("main");
    if (mainDiv) {
      const sectionElements = mainDiv.querySelectorAll("section");
      const newSections: { id: string; label: string }[] = [];
      sectionElements.forEach((section) => {
        if (section.id) {
          const h2 = section.querySelector("h2");
          if (h2) {
            newSections.push({ id: section.id, label: h2.innerText });
          }
        }
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSections(newSections);
    }
  }, []);

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: "#content",
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => setProgress(Math.round(self.progress * 100)),
    });
    return () => trigger.kill();
  }, []);

  useGSAP(
    () => {
      gsap.set(".mynav", { y: -100, opacity: 0 });

      const anim = gsap.to(".mynav", {
        y: 0,
        opacity: 1,
        duration: 0.5,
        ease: "power2.out",
        paused: true,
      });

      ScrollTrigger.create({
        trigger: ".avatar",
        start: "57% top",
        animation: anim,
        toggleActions: "play none none reverse",
      });
    },
    { scope: "#root" }
  );

  const go = (sectionId: string) => {
    trackEvent("nav_click", { section: sectionId });
    onNavigate(sectionId);
    setSheetOpen(false);
  };

  const activeClass = "text-primary font-semibold bg-primary/10";

  return (
    <div
      ref={navRef}
      className="mynav glass-bar fixed top-0 z-20 w-full px-4 py-2"
    >
      <div className="mx-auto flex w-full max-w-339 items-center gap-3">
        <div className="flex items-center gap-2">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open navigation menu"
                className="btn btn-ghost btn-sm btn-circle lg:hidden"
              >
                <ListIcon size={18} />
              </button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle className="text-base-content">Navigate</SheetTitle>
                <SheetDescription className="hidden">
                  Select a section to navigate to
                </SheetDescription>
              </SheetHeader>
              <ul className="menu mt-4 w-full bg-transparent p-0 text-lg">
                <ScrollSpy
                  activeClass={activeClass}
                  onClickEach={(event) => {
                    event.preventDefault();
                    const id = (event.currentTarget as HTMLAnchorElement)
                      .getAttribute("href")
                      ?.slice(1);
                    if (id) go(id);
                  }}
                >
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        onClick={(event) => event.preventDefault()}
                      >
                        {section.label}
                      </a>
                    </li>
                  ))}
                </ScrollSpy>
              </ul>
            </SheetContent>
          </Sheet>

          <button
            type="button"
            className="font-poiret text-lg font-bold tracking-wide"
            onClick={() => go("about-me")}
          >
            Pritam Dey
          </button>
        </div>

        <nav
          aria-label="Sections"
          className="hidden flex-1 justify-center lg:flex"
        >
          <ScrollSpy
            activeClass={activeClass}
            onClickEach={(event) => {
              event.preventDefault();
              const id = (event.currentTarget as HTMLAnchorElement)
                .getAttribute("href")
                ?.slice(1);
              if (id) go(id);
            }}
          >
            <ul className="menu menu-horizontal gap-1 px-1 text-sm">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="rounded-full px-3 py-1.5"
                    onClick={(event) => event.preventDefault()}
                  >
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </ScrollSpy>
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            aria-keyshortcuts="Meta+K Control+K"
            onClick={() => {
              trackEvent("chat_open", { source: "nav" });
              requestChat();
            }}
          >
            <ChatTextIcon size={16} weight="fill" />
            <span className="hidden sm:inline">Ask AI</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "mydark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="btn btn-ghost btn-sm btn-circle"
          >
            {theme === "mydark" ? <SunIcon size={20} /> : <MoonIcon size={20} />}
          </button>
        </div>
      </div>

      <progress
        className="progress progress-primary absolute bottom-0 left-0 h-0.5 w-full rounded-none"
        value={progress}
        max={100}
        aria-label="Reading progress"
      />
    </div>
  );
};

export default Nav;