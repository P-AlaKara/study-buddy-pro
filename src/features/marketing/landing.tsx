import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  Flame,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Layers3,
  Menu,
  Stethoscope,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

/**
 * Public landing page — the front door shown to signed-out visitors at `/`.
 * Signed-in students/coaches get the study shell instead (see routes/index.tsx).
 *
 * It reuses the app's own design language — Nunito display type, pastel
 * `-soft` surfaces, `clay-card` depth and the shared `Button` — so the front
 * door matches the product behind it. Every feature described here exists in
 * the app; the two mock-ups (case and exam) are labelled as examples.
 */

type SoftColor = "lavender" | "pink" | "blue" | "mint" | "yellow";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#exams", label: "Exam Generator" },
  { href: "#progress", label: "Progress" },
];

const FEATURES: {
  icon: typeof HeartPulse;
  color: SoftColor;
  title: string;
  body: string;
}[] = [
  {
    icon: HeartPulse,
    color: "lavender",
    title: "Clinical cases",
    body: "Take a history, examine, order tests and commit to a diagnosis and plan. Each case ends with a scored debrief.",
  },
  {
    icon: Stethoscope,
    color: "pink",
    title: "OSCE practice",
    body: "Five station types, each with a door note, a timed task and an examiner viva. You're marked against a rubric.",
  },
  {
    icon: FileText,
    color: "blue",
    title: "Exam Generator",
    body: "Upload notes and slides to generate a practice exam. Save questions to flashcards as you work.",
  },
  {
    icon: Layers3,
    color: "yellow",
    title: "Flashcards",
    body: "Study official decks or make your own. Cards come back for review when they're due.",
  },
  {
    icon: FlaskConical,
    color: "mint",
    title: "Labs",
    body: "Learn anatomy in guided 3D pathways, explore the body freely, and study histology slides.",
  },
  {
    icon: GraduationCap,
    color: "lavender",
    title: "USMLE Prep",
    body: "Find a coach, join a class for your Step exam, and message your coach directly.",
  },
];

const STEPS: { color: SoftColor; step: string; label: string }[] = [
  { color: "blue", step: "Revise", label: "Generate a practice exam from your lecture notes." },
  {
    color: "yellow",
    step: "Remember",
    label: "Save the questions you miss to flashcards and review them when they're due.",
  },
  { color: "lavender", step: "Apply", label: "Work through clinical cases and OSCE stations." },
  { color: "mint", step: "Review", label: "Read the debrief to see what you missed and why." },
];

const EXAM_POINTS = [
  "Multiple-choice, short-answer and long-answer questions",
  "Each question shows the slide or page it came from",
  "Save any question to a flashcard deck",
];

function LandingNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="app-container flex items-center justify-between gap-3 py-3.5 md:py-4">
        <Link to="/" aria-label="Jua home" onClick={() => setOpen(false)}>
          <BrandLogo wordmarkClassName="h-8" />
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
            <Link to="/register">Create account</Link>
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

const CASE_CHOICES = ["Ask about the onset of the pain", "Check vital signs", "Order an ECG"];

/** Example of a clinical case step; "Next step" cycles the highlighted choice. */
function CaseWindow() {
  const [active, setActive] = useState(1);
  const progress = 55 + active * 15;

  return (
    <div className="clay-card w-full bg-card p-4 md:p-5">
      <div className="flex items-center gap-3 rounded-2xl bg-lavender-soft p-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card text-lavender shadow-[inset_0_2px_1px_var(--card)]">
          <HeartPulse size={24} strokeWidth={2.3} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-base font-black leading-tight">
            Chest pain in the emergency department
          </p>
          <p className="text-xs font-bold text-ink-soft">Example case · Level 2</p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
          <span>Case progress</span>
          <span>{progress}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-lavender transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <p className="mt-4 font-display text-sm font-black">What would you do next?</p>
      <div className="mt-2 space-y-2">
        {CASE_CHOICES.map((choice, i) => {
          const selected = i === active;
          return (
            <div
              key={choice}
              className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                selected
                  ? "border-mint/60 bg-mint-soft text-foreground"
                  : "border-border bg-background text-ink-soft"
              }`}
            >
              <span
                className={`grid size-3.5 shrink-0 place-items-center rounded-full border ${
                  selected ? "border-mint bg-mint" : "border-border"
                }`}
              >
                {selected && <CheckCircle2 size={10} className="text-foreground" strokeWidth={3} />}
              </span>
              {choice}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={() => setActive((v) => (v + 1) % CASE_CHOICES.length)}
          className="clay-button inline-flex items-center gap-1 rounded-full bg-lavender px-3.5 py-2 text-xs font-black text-foreground"
        >
          Next step <ArrowRight size={13} />
        </button>
      </div>
    </div>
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
            "radial-gradient(42rem 28rem at 16% -8%, var(--lavender-soft), transparent 70%), radial-gradient(38rem 26rem at 98% 4%, var(--pink-soft), transparent 68%)",
        }}
      />
      <div className="app-container grid items-center gap-10 pb-10 pt-10 md:pb-16 md:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:pt-20">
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
            Practise clinical cases and OSCE stations, generate exams from your lecture notes, and
            review with flashcards. Built for medical and health-science students.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild variant="lavender" size="lg" className="text-base">
              <Link to="/register">
                Create account <ArrowRight size={18} />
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
        </div>

        <div className="mx-auto w-full max-w-md md:max-w-lg lg:mx-0 lg:rotate-[2deg]">
          <CaseWindow />
        </div>
      </div>
    </section>
  );
}

function SectionHead({ title, body }: { title: ReactNode; body?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="font-display text-3xl font-black leading-tight md:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-base leading-relaxed text-ink-soft md:text-lg">{body}</p>}
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="app-container scroll-mt-24">
      <SectionHead title="What you can do on Jua" />
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <li key={f.title} className="clay-card bg-card p-6">
            <span
              className={`flex size-12 items-center justify-center rounded-2xl bg-${f.color}-soft text-foreground`}
            >
              <f.icon size={24} strokeWidth={2.2} aria-hidden />
            </span>
            <h3 className="mt-4 font-display text-xl font-black">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{f.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-24 rounded-[2.5rem] bg-pink-soft/60 py-16 md:py-20">
      <div className="app-container">
        <SectionHead title="How it works" />
        <div className="relative mt-12">
          <div
            aria-hidden
            className="absolute left-[12%] right-[12%] top-10 hidden border-t-2 border-dashed border-pink/35 md:block"
          />
          <ol className="grid gap-x-4 gap-y-10 sm:grid-cols-2 md:grid-cols-4">
            {STEPS.map((item, i) => (
              <li key={item.step} className="relative flex flex-col items-center text-center">
                <span
                  className={`relative z-10 flex size-20 items-center justify-center rounded-3xl bg-${item.color}-soft font-display text-3xl font-black text-foreground ring-4 ring-background`}
                >
                  {i + 1}
                </span>
                <h3 className="mt-5 font-display text-xl font-black">{item.step}</h3>
                <p className="mt-2 max-w-[13rem] text-sm leading-relaxed text-ink-soft">
                  {item.label}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const EXAM_SAMPLE = {
  stem: "A 67-year-old with heart failure presents with sudden breathlessness and bibasal crackles. Which finding most strongly suggests acute pulmonary oedema?",
  options: [
    { id: "A", text: "Dry mucous membranes" },
    { id: "B", text: "Pink, frothy sputum" },
    { id: "C", text: "Reduced jugular venous pressure" },
  ],
  correct: "B",
};

function ExamSection() {
  const [mode, setMode] = useState<"take" | "save">("take");
  const saving = mode === "save";

  return (
    <section id="exams" className="app-container scroll-mt-24">
      <div className="clay-card grid items-center gap-10 bg-card p-6 md:p-10 lg:grid-cols-[0.95fr_1.05fr] lg:p-12">
        <div>
          <h2 className="font-display text-3xl font-black leading-tight md:text-4xl">
            Turn your notes into a practice exam
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-soft md:text-lg">
            Upload PDFs or PowerPoint slides. The Exam Generator writes questions across the topics
            in your material. Take the exam at your own pace, then review the answers and
            explanations.
          </p>
          <ul className="mt-6 space-y-3">
            {EXAM_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-mint-soft text-[color:var(--case-mint-ink)]">
                  <Check size={15} strokeWidth={3} />
                </span>
                <span className="text-sm font-semibold leading-relaxed text-foreground md:text-base">
                  {point}
                </span>
              </li>
            ))}
          </ul>
          <div
            className="mt-6 inline-flex gap-1.5 rounded-full bg-muted p-1"
            role="group"
            aria-label="Exam Generator example"
          >
            {(["take", "save"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`rounded-full px-4 py-2 text-xs font-black transition-colors ${
                  mode === m
                    ? "bg-blue text-foreground shadow-sm"
                    : "text-ink-soft hover:text-foreground"
                }`}
              >
                {m === "take" ? "Answer" : "Save to flashcards"}
              </button>
            ))}
          </div>
        </div>

        {/* Exam example */}
        <div className="relative rounded-3xl bg-muted p-4 soft-inset md:p-5">
          <div className="flex items-center justify-between rounded-2xl bg-card px-4 py-3 text-xs font-bold text-muted-foreground">
            <span className="truncate">Cardiovascular physiology · Question 12 of 86</span>
            <span className="hidden shrink-0 sm:inline">Multiple choice</span>
          </div>
          <div className="mt-3 rounded-2xl bg-background p-5 md:p-6">
            <h3 className="font-display text-base font-black leading-relaxed">
              {EXAM_SAMPLE.stem}
            </h3>
            <div className="mt-3 space-y-2">
              {EXAM_SAMPLE.options.map((o) => {
                const correct = o.id === EXAM_SAMPLE.correct;
                return (
                  <div
                    key={o.id}
                    className={`flex items-center gap-2.5 rounded-xl p-2.5 text-xs ${
                      correct && saving
                        ? "bg-mint-soft"
                        : correct
                          ? "bg-blue-soft ring-1 ring-blue"
                          : "bg-muted/60"
                    }`}
                  >
                    <span className="flex size-5 items-center justify-center rounded-full border-2 border-border text-[10px] font-black">
                      {o.id}
                    </span>
                    {o.text}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Source: Heart failure lecture · slide 28
            </p>
          </div>
          <div className="clay-card mt-3 bg-yellow-soft p-4 md:absolute md:-bottom-5 md:right-4 md:mt-0 md:max-w-[16rem]">
            <p className="flex items-center gap-2 font-display text-sm font-black">
              <span className="flex size-6 items-center justify-center rounded-lg bg-yellow text-foreground">
                <Layers3 size={14} />
              </span>
              {saving ? "Saved to flashcards" : "Save to flashcards"}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
              {saving
                ? "The question and answer are now in your deck."
                : "Keep a question for later review."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const WEEK = [
  { day: "M", done: true },
  { day: "T", done: true },
  { day: "W", done: false },
  { day: "T", done: true },
  { day: "F", done: true },
  { day: "S", done: false },
  { day: "S", done: false },
];

function ProgressSection() {
  return (
    <section id="progress" className="app-container scroll-mt-24">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Progress example */}
        <div className="clay-card order-2 bg-lavender-soft p-6 md:p-8 lg:order-1">
          <div className="clay-card space-y-4 bg-card p-5 md:p-6">
            <div className="flex items-center gap-3.5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-lavender-soft text-violet-700">
                <Award className="size-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display text-lg font-black">Level 4</p>
                  <p className="text-xs font-bold text-muted-foreground">320 / 500 XP</p>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full w-[64%] rounded-full progress-gradient" />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="flex items-center gap-2 text-sm font-extrabold">
                <Flame className="size-5 text-orange-500" aria-hidden /> 2-day streak
              </p>
              <ol className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Example study week">
                {WEEK.map((d, i) => (
                  <li key={i} className="flex flex-col items-center gap-1">
                    <span className="text-[11px] font-black text-muted-foreground">{d.day}</span>
                    <span
                      className={`flex h-7 w-full max-w-9 items-center justify-center rounded-full ${d.done ? "bg-primary text-primary-foreground" : "bg-card"}`}
                    >
                      {d.done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-yellow-soft p-3.5">
              <span className="text-2xl" aria-hidden>
                🩺
              </span>
              <p className="text-sm font-bold">Badge earned: Case Starter</p>
            </div>
          </div>
          <p className="mt-4 text-center text-xs font-semibold text-muted-foreground">
            Example data
          </p>
        </div>

        <div className="order-1 lg:order-2">
          <h2 className="font-display text-3xl font-black leading-tight md:text-4xl">
            Track your progress
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-soft md:text-lg">
            Earn XP for each case, OSCE station, exam, flashcard review and lab module you complete.
            Keep a daily streak, collect badges, and pick up unfinished work from your home page.
          </p>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="app-container">
      <div className="clay-card progress-gradient p-9 text-center md:p-14">
        <h2 className="font-display text-3xl font-black leading-tight text-foreground md:text-4xl">
          Ready to start?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-base font-semibold leading-relaxed text-foreground/80 md:text-lg">
          Create a free account to try cases, OSCE stations, the Exam Generator and flashcards.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="bg-card text-base text-foreground hover:bg-card">
            <Link to="/register">
              Create account <ArrowRight size={18} />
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
    </section>
  );
}

function Footer() {
  return (
    <footer className="app-container">
      <div className="flex flex-col items-center justify-between gap-6 border-t border-border/70 py-10 md:flex-row">
        <BrandLogo markClassName="size-9" wordmarkClassName="h-7.5" />
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs font-extrabold text-muted-foreground">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors hover:text-pink">
              {item.label}
            </a>
          ))}
          <Link to="/register" className="transition-colors hover:text-pink">
            Create account
          </Link>
        </nav>
      </div>
      <p className="pb-10 text-center text-xs leading-relaxed text-muted-foreground">
        © {new Date().getFullYear()} Jua. Jua is a learning aid. It does not replace clinical
        supervision, professional advice or validated guidelines.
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
        <HowItWorks />
        <ExamSection />
        <ProgressSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
