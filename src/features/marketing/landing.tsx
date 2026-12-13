import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import useEmblaCarousel from "embla-carousel-react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Layers3,
  Menu,
  Quote,
  Stethoscope,
  Target,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

/**
 * Public landing page — the front door shown to signed-out visitors at `/`.
 * Signed-in students/coaches get the study shell instead (see routes/index.tsx).
 *
 * Redesigned after the marketing prototype: a playful claymorphic
 * story that walks from "study it" to "use it". It reuses the app's own design
 * language — Nunito display type, pastel `-soft` surfaces, `clay-card` depth,
 * pill chips and the shared `Button` — so the front door matches the product
 * behind it, and stays responsive from small phones up to wide desktops.
 */

type SoftColor = "lavender" | "pink" | "blue" | "mint" | "yellow";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#reviews", label: "Reviews" },
];

const FEATURES: {
  icon: typeof HeartPulse;
  color: SoftColor;
  title: string;
  body: string;
  href: string;
}[] = [
  {
    icon: HeartPulse,
    color: "lavender",
    title: "Clinical cases",
    body: "Take a history, examine, order tests and treat a simulated patient, then review every decision in the debrief.",
    href: "#how",
  },
  {
    icon: Stethoscope,
    color: "pink",
    title: "OSCE practice",
    body: "Practise history taking, counselling, data interpretation, acute management and handover stations, with a marked debrief.",
    href: "#how",
  },
  {
    icon: BookOpenText,
    color: "blue",
    title: "Exam Generator",
    body: "Generate a practice exam from your PDFs and slides, and save any question to flashcards.",
    href: "/register",
  },
  {
    icon: FlaskConical,
    color: "mint",
    title: "Labs",
    body: "Study anatomy in guided 3D pathways or free exploration, and histology from real specimens.",
    href: "/register",
  },
  {
    icon: Layers3,
    color: "yellow",
    title: "Flashcards",
    body: "Build your own decks and review them on a spaced-repetition schedule.",
    href: "/register",
  },
  {
    icon: GraduationCap,
    color: "lavender",
    title: "USMLE Prep",
    body: "Find a coach, join a class for Step 1, Step 2 CK or Step 3, and message your coach.",
    href: "/register",
  },
];

const LOOP: { color: SoftColor; step: string; label: string }[] = [
  {
    color: "lavender",
    step: "Learn",
    label: "Generate a practice exam from your notes.",
  },
  {
    color: "yellow",
    step: "Remember",
    label: "Review key facts with flashcards.",
  },
  { color: "blue", step: "Apply", label: "Work through a clinical case or OSCE station." },
  { color: "mint", step: "Improve", label: "Use the debrief to focus on what you missed." },
];

/** Literal class strings per tone so Tailwind can see every one of them. */
const REVIEW_TONES = {
  pink: { card: "bg-pink-soft", accent: "text-pink", fill: "bg-pink" },
  lavender: { card: "bg-lavender-soft", accent: "text-lavender", fill: "bg-lavender" },
  blue: { card: "bg-blue-soft", accent: "text-blue", fill: "bg-blue" },
} as const;

const REVIEWS: {
  quote: string;
  name: string;
  topic: string;
  icon: typeof HeartPulse;
  tone: keyof typeof REVIEW_TONES;
}[] = [
  {
    quote:
      "The OSCE felt like a real station in the finals. And the clock counting, rubric and real time feedback are great additions",
    name: "Joel M.",
    topic: "OSCE practice",
    icon: Stethoscope,
    tone: "pink",
  },
  {
    quote:
      "The structural organization of action in cases helps with conditioning for the actual clinic",
    name: "Sharon N.",
    topic: "Clinical cases",
    icon: HeartPulse,
    tone: "lavender",
  },
  {
    quote:
      "It is very convenient since it provides you with an opportunity to build over what you've already learnt from your pdf and reduce exam fear, but I think it could use another feature where it gives you particularly high yield questions.",
    name: "Phoebe A.",
    topic: "Exam Generator",
    icon: BookOpenText,
    tone: "blue",
  },
];

/** How long each review stays centred before the carousel moves on. */
const REVIEW_AUTOPLAY_MS = 6500;

function Wordmark({ compact = false }: { compact?: boolean }) {
  return compact ? (
    <BrandLogo markClassName="size-9" wordmarkClassName="h-7.5" />
  ) : (
    <BrandLogo wordmarkClassName="h-8" />
  );
}

function LandingNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="app-container flex items-center justify-between gap-3 py-3.5 md:py-4">
        <Link to="/" aria-label="Jua home" onClick={() => setOpen(false)}>
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Sections">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm font-extrabold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="secondary"
            className="hidden bg-card shadow-sm hover:bg-card sm:inline-flex"
          >
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild variant="lavender">
            <Link to="/register">
              Get started <ArrowRight size={16} />
            </Link>
          </Button>
          <button
            type="button"
            className="clay-button flex size-11 items-center justify-center bg-card text-foreground lg:hidden"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          className="app-container flex flex-col gap-1 pb-4 lg:hidden"
          aria-label="Sections (mobile)"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-3 text-sm font-extrabold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/login"
            onClick={() => setOpen(false)}
            className="rounded-2xl px-4 py-3 text-sm font-extrabold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:hidden"
          >
            Sign in
          </Link>
        </nav>
      )}
    </header>
  );
}

const STUDY_OVERVIEW_METRICS = [
  { icon: Target, value: "3", label: "Topics", color: "text-purple-600" },
  { icon: Layers3, value: "12", label: "Activities", color: "text-violet-500" },
  { icon: Clock3, value: "2h 40m", label: "Study time", color: "text-amber-500" },
];

function StudyOverviewPreview() {
  const progress = 60;

  return (
    <section
      aria-label="Study overview preview"
      className="relative mx-auto w-full max-w-xl rounded-[1.75rem] border border-purple-100/70 bg-card/90 p-4 shadow-[0_10px_28px_-8px_rgba(140,54,175,0.2)] sm:p-6 lg:mr-0 lg:p-7"
    >
      <div aria-hidden className="pointer-events-none absolute -right-2 -top-4 h-6 w-9 sm:-top-6">
        <span className="absolute left-0 top-0 h-3 w-1 -rotate-3 rounded-full bg-amber-400" />
        <span className="absolute left-3 top-0 h-4 w-1 rotate-[34deg] rounded-full bg-amber-400" />
        <span className="absolute right-1 top-3 h-3 w-1 rotate-[67deg] rounded-full bg-amber-400" />
      </div>

      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-sm font-black sm:gap-3 sm:text-lg">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-fuchsia-100 text-purple-600 sm:size-9">
            <ChartNoAxesColumnIncreasing aria-hidden className="size-4 sm:size-5" strokeWidth={3} />
          </span>
          Your study overview
        </h2>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-fuchsia-50 px-2 py-1.5 text-[11px] font-extrabold sm:gap-2 sm:px-4 sm:text-sm">
          This week <ChevronDown aria-hidden size={14} strokeWidth={2.5} />
        </span>
      </div>

      <ul className="mt-3.5 grid grid-cols-3 divide-x divide-purple-100/70 rounded-2xl border border-purple-100/55 bg-purple-50/60 py-3 sm:py-4">
        {STUDY_OVERVIEW_METRICS.map(({ icon: Icon, value, label, color }) => (
          <li key={label} className="flex items-center justify-center gap-1.5 sm:gap-3">
            <Icon aria-hidden className={`size-4 shrink-0 sm:size-8 ${color}`} strokeWidth={2.5} />
            <div className="leading-tight">
              <p className="font-display text-sm font-black whitespace-nowrap sm:text-2xl">
                {value}
              </p>
              <p className="text-[11px] font-semibold whitespace-nowrap sm:text-sm">{label}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 sm:mt-6">
        <h3 className="font-display text-sm font-black sm:text-base">Continue learning</h3>
        <div className="mt-2 flex items-center gap-3 rounded-2xl border border-violet-100 bg-violet-100/75 p-2.5 sm:gap-4 sm:px-4 sm:py-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-card text-2xl sm:size-13 sm:text-3xl"
          >
            🫁
          </span>
          <div className="flex-1">
            <p className="font-display text-sm font-black sm:text-base">Respiratory System</p>
            <p className="text-xs font-semibold sm:text-sm">Pathway · Stage 2 of 4</p>
          </div>
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-full bg-purple-200 text-violet-700 sm:size-8"
          >
            <ChevronRight size={17} strokeWidth={2.75} />
          </span>
        </div>
      </div>

      <div className="mt-6 sm:mt-8">
        <div className="flex items-center justify-between font-display text-sm font-black sm:text-base">
          <h3>Your progress</h3>
          <span>{progress}%</span>
        </div>
        <div aria-hidden className="mt-2 h-3.5 rounded-full bg-fuchsia-100 sm:h-4.5">
          <div className="h-full rounded-full bg-purple-500" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </section>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(42rem 28rem at 16% -8%, var(--lavender-soft), transparent 70%), radial-gradient(38rem 26rem at 98% 4%, var(--pink-soft), transparent 68%), radial-gradient(34rem 24rem at 62% 112%, var(--blue-soft), transparent 72%)",
        }}
      />
      <div className="app-container grid items-center gap-10 pb-10 pt-5 md:pb-16 md:pt-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.18fr)] lg:gap-4 lg:pt-10 xl:gap-8">
        <div>
          <h1 className="font-display text-5xl font-black leading-[1.05] tracking-tight md:text-6xl lg:text-7xl">
            Study it.
            <br />
            Recall it.
            <br />
            <span className="relative isolate whitespace-nowrap text-primary">
              Use it.
              <span
                aria-hidden
                className="absolute -bottom-1 left-0 -z-10 h-3 w-full rounded-full bg-yellow"
                style={{ transform: "rotate(-2deg)" }}
              />
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            Clinical cases, OSCE stations, anatomy and histology labs, flashcards and practice exams
            from your own notes, in one place.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild variant="lavender" size="lg" className="text-base">
              <Link to="/register">
                Get started <ArrowRight size={18} />
              </Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              size="lg"
              className="bg-card text-base hover:bg-card"
            >
              <a href="#how">
                See how it works <ChevronDown size={18} />
              </a>
            </Button>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <span className="flex -space-x-1.5" aria-hidden>
              <span className="grid size-7 place-items-center rounded-lg border-2 border-background bg-lavender-soft text-xs">
                ♡
              </span>
              <span className="grid size-7 place-items-center rounded-lg border-2 border-background bg-mint-soft text-xs">
                ✚
              </span>
              <span className="grid size-7 place-items-center rounded-lg border-2 border-background bg-yellow-soft text-xs">
                ✦
              </span>
            </span>
            Made for medical &amp; health-science students
          </p>
        </div>

        <StudyOverviewPreview />
      </div>
    </section>
  );
}

function SectionHead({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: ReactNode;
  body?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="text-xs font-black uppercase tracking-wider text-pink">{eyebrow}</span>
      <h2 className="mt-3 font-display text-3xl font-black leading-tight md:text-5xl">{title}</h2>
      {body && <p className="mt-4 text-base leading-relaxed text-ink-soft md:text-lg">{body}</p>}
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="app-container scroll-mt-24">
      <SectionHead
        eyebrow="What's in Jua"
        title={
          <>
            Your study tools, <span className="text-lavender">in one place.</span>
          </>
        }
        body="Learn a topic, review it, then apply it to a patient."
      />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => {
          const inner = (
            <>
              <div className="flex items-center justify-between">
                <span
                  className={`flex size-14 items-center justify-center rounded-2xl bg-card text-${f.color} shadow-[inset_0_2px_1px_var(--card)]`}
                >
                  <f.icon size={26} strokeWidth={2.3} />
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-card/70 text-ink-soft transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight size={17} />
                </span>
              </div>
              <h3 className="mt-5 font-display text-2xl font-black leading-snug">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{f.body}</p>
            </>
          );
          const cls = `clay-card group block bg-${f.color}-soft p-6`;
          return f.href.startsWith("#") ? (
            <a key={f.title} href={f.href} className={cls}>
              {inner}
            </a>
          ) : (
            <Link key={f.title} to={f.href} className={cls}>
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function LearningLoop() {
  return (
    <section id="how" className="scroll-mt-24 rounded-[2.5rem] bg-pink-soft/60 py-16 md:py-20">
      <div className="app-container">
        <SectionHead
          eyebrow="How it works"
          title={
            <>
              Learn, review,
              <br />
              <span className="text-pink">apply, improve.</span>
            </>
          }
          body="Each part of Jua leads into the next, from first reading to clinical practice."
        />
        <div className="relative mt-12 grid gap-y-10 gap-x-4 sm:grid-cols-2 md:grid-cols-4">
          <div
            aria-hidden
            className="absolute left-[12%] right-[12%] top-10 hidden border-t-2 border-dashed border-pink/35 md:block"
          />
          {LOOP.map((item, i) => (
            <div key={item.step} className="relative flex flex-col items-center text-center">
              <span
                className={`relative z-10 flex size-20 items-center justify-center rounded-3xl bg-${item.color}-soft font-display text-3xl font-black text-foreground ring-4 ring-background`}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-5 font-display text-xl font-black">{item.step}</h3>
              <p className="mt-2 max-w-[13rem] text-sm leading-relaxed text-ink-soft">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * Student reviews as a looping carousel: the selected review sits in the
 * centre with its neighbours peeking in either side, and it slides on to the
 * next one by itself. Autoplay pauses while the pointer is over it, while it
 * has keyboard focus, mid-drag, off screen, and for reduced-motion users.
 *
 * Embla only loops when the other slides can cover the viewport, so with three
 * reviews every slide must stay wider than half of it (see the basis classes).
 */
function Reviews() {
  const [viewportRef, api] = useEmblaCarousel({ loop: true, align: "center", duration: 34 });
  const regionRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [inView, setInView] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const playing = inView && !hovered && !focused && !dragging && !reducedMotion;

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    const onPointerDown = () => setDragging(true);
    const onPointerUp = () => setDragging(false);
    onSelect();
    api.on("select", onSelect).on("reInit", onSelect);
    api.on("pointerDown", onPointerDown).on("pointerUp", onPointerUp);
    return () => {
      api.off("select", onSelect).off("reInit", onSelect);
      api.off("pointerDown", onPointerDown).off("pointerUp", onPointerUp);
    };
  }, [api]);

  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? false),
      {
        threshold: 0.35,
      },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Re-armed on every selection, so a manual move also restarts the countdown.
  useEffect(() => {
    if (!api || !playing) return;
    const timer = window.setTimeout(() => api.scrollNext(), REVIEW_AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [api, playing, selected]);

  const activeTone = REVIEW_TONES[REVIEWS[selected]?.tone ?? "pink"];

  return (
    <section id="reviews" className="app-container scroll-mt-24">
      <SectionHead
        eyebrow="Reviews"
        title={
          <>
            What students <span className="text-lavender">are saying.</span>
          </>
        }
        body="Feedback from students studying with Jua."
      />

      <div
        ref={regionRef}
        className="mt-8 md:mt-10"
        role="region"
        aria-roledescription="carousel"
        aria-label="Student reviews"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            api?.scrollPrev();
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            api?.scrollNext();
          }
        }}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(false)}
        onFocus={(e) => {
          // Only keyboard focus pauses; a clicked arrow keeps focus after the
          // mouse leaves and would otherwise stop the carousel for good.
          if (e.target.matches(":focus-visible")) setFocused(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
        }}
      >
        <div
          ref={viewportRef}
          className="overflow-hidden py-5 [mask-image:linear-gradient(90deg,transparent,#000_5%,#000_95%,transparent)]"
        >
          <div className="flex touch-pan-y touch-pinch-zoom" aria-live={playing ? "off" : "polite"}>
            {REVIEWS.map((review, i) => {
              const tone = REVIEW_TONES[review.tone];
              const active = i === selected;
              return (
                <div
                  key={review.name}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${REVIEWS.length}: ${review.name}`}
                  className="min-w-0 shrink-0 grow-0 basis-[80%] px-1.5 sm:basis-[72%] sm:px-2 md:basis-[62%] md:px-3 lg:basis-[56%]"
                  onClick={() => {
                    if (!active) api?.scrollTo(i);
                  }}
                >
                  <div
                    className={`h-full transition-[opacity,transform] duration-500 ease-out ${
                      active ? "scale-100 opacity-100" : "scale-[0.93] cursor-pointer opacity-45"
                    }`}
                  >
                    <figure
                      className={`clay-card relative flex h-full flex-col overflow-hidden p-6 sm:p-8 md:p-10 ${tone.card}`}
                    >
                      <Quote
                        aria-hidden
                        className={`pointer-events-none absolute -right-3 -top-3 size-28 opacity-30 md:size-36 ${tone.accent}`}
                        fill="currentColor"
                        strokeWidth={0}
                      />
                      <span className="relative inline-flex w-fit items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-xs font-black uppercase tracking-wider text-foreground">
                        <review.icon
                          aria-hidden
                          size={14}
                          strokeWidth={2.6}
                          className={tone.accent}
                        />
                        {review.topic}
                      </span>
                      <blockquote className="relative mt-5 flex-1 font-display text-base font-bold leading-relaxed text-foreground sm:pr-10 sm:text-lg md:mt-6 md:pr-16 md:text-xl">
                        “{review.quote}”
                      </blockquote>
                      <figcaption className="relative mt-6 flex items-center gap-3">
                        <span
                          aria-hidden
                          className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-card font-display text-lg font-black shadow-[inset_0_2px_1px_var(--card)] ${tone.accent}`}
                        >
                          {review.name.charAt(0)}
                        </span>
                        <span className="font-display text-base font-black">{review.name}</span>
                      </figcaption>
                    </figure>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-4">
          <button
            type="button"
            className="clay-button grid size-11 place-items-center bg-card text-foreground"
            aria-label="Previous review"
            onClick={() => api?.scrollPrev()}
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>
          <div className="flex items-center">
            {REVIEWS.map((review, i) => {
              const active = i === selected;
              return (
                <button
                  key={review.name}
                  type="button"
                  className="group grid h-8 place-items-center px-1"
                  aria-label={`Show review from ${review.name}`}
                  aria-current={active ? "true" : undefined}
                  onClick={() => api?.scrollTo(i)}
                >
                  <span
                    className={`relative block h-2.5 overflow-hidden rounded-full transition-[width,background-color] duration-300 ${
                      active
                        ? "w-10 bg-foreground/10"
                        : "w-2.5 bg-foreground/15 group-hover:bg-foreground/30"
                    }`}
                  >
                    {active && (
                      <span
                        // Remounted per review and per pause/resume, so the fill
                        // always restarts in step with the autoplay timer.
                        key={`${selected}-${playing}`}
                        className={`absolute inset-y-0 left-0 rounded-full ${activeTone.fill} ${
                          playing ? "review-dot-fill" : "w-full"
                        }`}
                        style={
                          playing ? { animationDuration: `${REVIEW_AUTOPLAY_MS}ms` } : undefined
                        }
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="clay-button grid size-11 place-items-center bg-card text-foreground"
            aria-label="Next review"
            onClick={() => api?.scrollNext()}
          >
            <ChevronRight size={20} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="app-container">
      <div className="clay-card relative overflow-hidden progress-gradient p-9 text-center md:p-14">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(20rem 14rem at 14% 8%, #fff, transparent 60%), radial-gradient(22rem 16rem at 90% 92%, #fff, transparent 60%)",
          }}
        />
        <div className="relative">
          <h2 className="font-display text-3xl font-black leading-tight text-foreground md:text-5xl">
            Start studying with Jua.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base font-semibold leading-relaxed text-foreground/80 md:text-lg">
            Create an account to start with a clinical case, an OSCE station or your own notes.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-card text-base text-foreground hover:bg-card">
              <Link to="/register">
                Create an account <ArrowRight size={18} />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="bg-foreground/10 text-base text-foreground hover:bg-foreground/15"
            >
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="app-container">
      <div className="flex flex-col items-center justify-between gap-6 border-t border-border/70 py-10 md:flex-row">
        <Wordmark compact />
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs font-extrabold text-muted-foreground">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors hover:text-pink">
              {item.label}
            </a>
          ))}
          <Link to="/register" className="transition-colors hover:text-pink">
            Get started
          </Link>
        </nav>
      </div>
      <p className="pb-10 text-center text-xs leading-relaxed text-muted-foreground">
        © {new Date().getFullYear()} Jua. Jua is a learning aid, not a substitute for qualified
        clinical advice, supervision or validated guidance.
      </p>
    </footer>
  );
}

export function LandingPage() {
  return (
    <div className="app-shell bg-background">
      <LandingNav />
      <main className="space-y-20 pb-8 md:space-y-28">
        <Hero />
        <Features />
        <LearningLoop />
        <Reviews />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
