import profileImg from "../assets/profile.webp";
import profileImg384 from "../assets/profile-384.webp";
import profileImg768 from "../assets/profile-768.webp";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AtIcon,
  GithubLogoIcon,
  LinkedinLogoIcon,
} from "@phosphor-icons/react";
import { trackEvent } from "../lib/analytics";

interface PersonalData {
  description: string;
  personal_information: {
    Name: string;
    "Contact information": {
      Email: string;
    };
    "Social media profiles": {
      LinkedIn: string;
      GitHub: string;
    };
  };
}

export interface HeroStat {
  label: string;
  value: string;
  /** Section to scroll to when the box is clicked. */
  sectionId?: string;
  /** External link, opened in a new tab. */
  url?: string;
}

interface AboutMeProps {
  data: PersonalData;
  stats: HeroStat[];
  onNavigate: (sectionId: string) => void;
}

const AboutMe = ({ data, stats, onNavigate }: AboutMeProps) => {
  const { description, personal_information } = data;
  const { LinkedIn, GitHub } = personal_information["Social media profiles"];
  const { Email } = personal_information["Contact information"];

  const container = useRef(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

      tl.from(".avatar", {
        opacity: 0,
        scale: 0.5,
        duration: 1,
        delay: 0.5,
      })
        .from(
          ".greeting",
          {
            opacity: 0,
            x: -20,
            duration: 0.8,
          },
          "-=0.5"
        )
        .from(
          ".name",
          {
            opacity: 0,
            x: 20,
            duration: 0.8,
          },
          "-=0.6"
        )
        .from(
          ".hero-copy",
          {
            y: 20,
            opacity: 0,
            duration: 0.8,
          },
          "-=0.6"
        )
        .from(
          ".hero-stat",
          {
            y: 16,
            opacity: 0,
            duration: 0.5,
            stagger: 0.08,
          },
          "-=0.5"
        )
        .from(
          ".social-link",
          {
            y: 20,
            opacity: 0,
            duration: 0.5,
            stagger: 0.1,
          },
          "-=0.5"
        );
    },
    { scope: container }
  );

  return (
    <section
      id="about-me"
      className="hero relative p-4 md:p-12"
      ref={container}
    >
      <h2 className="hidden!">About Me</h2>
      <div className="hero-content w-full flex-col items-center gap-10 lg:flex-row lg:gap-14">
        <div className="avatar shrink-0">
          <div className="h-64 w-64 overflow-hidden rounded-full shadow-2xl ring-2 ring-primary/40 ring-offset-4 ring-offset-base-100 max-[319px]:h-52 max-[319px]:w-52 md:h-80 md:w-80 lg:h-96 lg:w-96">
            <img
              src={profileImg768}
              srcSet={`${profileImg384} 384w, ${profileImg768} 768w, ${profileImg} 1200w`}
              sizes="(max-width: 319px) 208px, (min-width: 1024px) 384px, (min-width: 768px) 320px, 256px"
              width={1200}
              height={1200}
              alt={`${personal_information.Name}, data scientist`}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-6 text-center lg:text-left">
          <h1 className="text-4xl font-semibold leading-tight">
            <span className="greeting inline-block">Hi, I&apos;m</span>
            <span className="name font-pacifico ml-2 whitespace-nowrap text-5xl font-light text-neutral max-[319px]:text-4xl">
              {personal_information.Name}
            </span>
          </h1>

          <p className="hero-copy text-center text-lg leading-relaxed text-base-content/85 lg:text-start md:text-xl">
            {description}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <div className="flex items-center gap-3 text-accent">
              <a
                href={LinkedIn}
                target="_blank"
                rel="noopener noreferrer"
                className="social-link glass-1 glass-hover rounded-full p-2"
                aria-label="LinkedIn"
                onClick={() =>
                  trackEvent("social_click", { network: "linkedin" })
                }
              >
                <LinkedinLogoIcon size={28} />
              </a>
              <a
                href={GitHub}
                target="_blank"
                rel="noopener noreferrer"
                className="social-link glass-1 glass-hover rounded-full p-2"
                aria-label="GitHub"
                onClick={() =>
                  trackEvent("social_click", { network: "github" })
                }
              >
                <GithubLogoIcon size={28} />
              </a>
              <a
                href={`mailto:${Email}`}
                className="social-link glass-1 glass-hover rounded-full p-2"
                aria-label="Email"
                onClick={() =>
                  trackEvent("social_click", { network: "email" })
                }
              >
                <AtIcon size={28} />
              </a>
            </div>
          </div>

          <div className="mx-auto grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-4 lg:mx-0">
            {stats.map((stat) => {
              const content = (
                <>
                  <p className="text-[11px] uppercase tracking-wider text-base-content/60">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-semibold text-primary md:text-3xl">
                    {stat.value}
                  </p>
                </>
              );
              const boxClass =
                "hero-stat glass-1 glass-hover flex h-20 w-full cursor-pointer flex-col justify-between rounded-box px-4 py-3 text-center lg:text-left";

              return stat.url ? (
                <a
                  key={stat.label}
                  href={stat.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={boxClass}
                  aria-label={`${stat.label}: ${stat.value}. Opens GitHub in a new tab.`}
                  onClick={() =>
                    trackEvent("hero_stat_click", { stat: stat.label })
                  }
                >
                  {content}
                </a>
              ) : (
                <button
                  key={stat.label}
                  type="button"
                  className={boxClass}
                  aria-label={`${stat.label}: ${stat.value}. Jump to that section.`}                  onClick={() => {
                    trackEvent("hero_stat_click", { stat: stat.label });
                    onNavigate(stat.sectionId ?? "about-me");
                  }}
                >
                  {content}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default AboutMe;