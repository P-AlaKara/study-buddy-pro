import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Heart, Layers3, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/bottom-sheet";
import { CompactActionBar } from "@/components/compact-bars";
import { useActingStudent } from "@/components/study-app";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import { SuggestionPrompt } from "@/components/suggestion-prompt";
import { fetchDecks, type Deck } from "@/lib/flashcards";
import { deckEmoji, deckTint } from "@/lib/deck-colors";
import {
  getFlashcardsIndex,
  saveDeck as saveDeckFn,
  createDeck as createDeckFn,
} from "@/lib/flashcards.functions";
import { InlineError } from "@/components/errors/inline-error";
import { userMessage } from "@/lib/errors/classify";
import { logProblem } from "@/lib/log-problem";
import { handleError, notify } from "@/lib/notify";

export const Route = createFileRoute("/flashcards/")({
  // `?tab=mine` opens straight onto the student's own decks (home page shortcut).
  validateSearch: z.object({
    tab: z.enum(["official", "mine", "saved"]).optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "Flashcards | Jua" },
      {
        name: "description",
        content: "Official and personal flashcard decks with spaced repetition review.",
      },
      { property: "og:title", content: "Flashcards | Jua" },
      {
        property: "og:description",
        content: "Official and personal flashcard decks with spaced repetition review.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeckBrowser,
});

type Tab = "official" | "mine" | "saved";

function DeckBrowser() {
  const student = useActingStudent();
  const search = Route.useSearch();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [due, setDue] = useState(0);
  const [sugg, setSugg] = useState<{ id: string; front: string; back: string }[]>([]);
  const [tab, setTab] = useState<Tab>(search.tab ?? "official");
  const [creating, setCreating] = useState(false);
  // Phones and tablets create a deck in a bottom sheet instead of inline.
  const [createSheet, setCreateSheet] = useState(false);
  const [form, setForm] = useState({ title: "", subject: "", description: "" });
  const [loadError, setLoadError] = useState("");
  const compact = useCompactLayout();

  async function load() {
    try {
      const d = await fetchDecks();
      setDecks(d);
      setLoadError("");
      if (!student) return;
      const { counts, saved: savedIds, due: dueCount, suggestions } = await getFlashcardsIndex();
      setCounts(counts);
      setSaved(new Set(savedIds));
      setDue(dueCount);
      setSugg(suggestions);
    } catch (e) {
      logProblem("Flashcards: load decks", e);
      setLoadError(userMessage(e, "We couldn't load your decks."));
    }
  }
  useEffect(() => {
    load();
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleSave(id: string) {
    if (!student) return;
    const s = new Set(saved);
    const willSave = !s.has(id);
    if (willSave) s.add(id);
    else s.delete(id);
    setSaved(s);
    try {
      await saveDeckFn({ data: { deckId: id, save: willSave } });
    } catch (e) {
      // Undo the optimistic change so the heart reflects what was saved.
      setSaved((current) => {
        const next = new Set(current);
        if (willSave) next.delete(id);
        else next.add(id);
        return next;
      });
      handleError(e, {
        scope: "Flashcards: save deck",
        fallback: willSave ? "We couldn't save this deck." : "We couldn't remove this deck.",
      });
    }
  }
  async function create() {
    if (!student || form.title.trim().length < 2) return;
    try {
      await createDeckFn({
        data: {
          title: form.title.trim(),
          subject: form.subject.trim() || undefined,
          description: form.description.trim() || undefined,
        },
      });
    } catch (e) {
      handleError(e, {
        scope: "Flashcards: create deck",
        fallback: "We couldn't create the deck.",
      });
      return;
    }
    notify.success("Deck created.");
    setForm({ title: "", subject: "", description: "" });
    setCreating(false);
    setCreateSheet(false);
    setTab("mine");
    load();
  }

  function startCreating() {
    if (compact) setCreateSheet(true);
    else setCreating(true);
  }

  const shown = decks.filter((d) =>
    tab === "official"
      ? d.is_official
      : tab === "mine"
        ? d.owner_student_id === student?.id
        : saved.has(d.id),
  );

  return (
    <div className="space-y-6">
      {/* Hero (phones and tablets) */}
      <div className="clay-card overflow-hidden bg-gradient-to-br from-yellow-soft to-peach/50 p-5 sm:p-6 lg:hidden">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-[1.75rem] font-black leading-tight sm:text-3xl">
              Your deck library
            </h1>
            <p className="mt-2 text-sm text-ink-soft">
              Review due cards, build your own decks and browse official ones.
            </p>
          </div>
          <span
            className="grid size-[4.5rem] shrink-0 place-items-center rounded-[24px] bg-card/70 text-4xl shadow-[inset_0_2px_1px_var(--card)]"
            aria-hidden
          >
            🧠
          </span>
        </div>
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <Button variant="yellow" className="h-12 w-full" asChild>
            <Link to="/flashcards/review" search={{}}>
              <Layers3 /> Review now
            </Link>
          </Button>
          <Button variant="lavender" className="h-12 w-full" onClick={() => setTab("official")}>
            Browse official decks
          </Button>
        </div>
      </div>

      {/* Hero */}
      <div className="clay-card overflow-hidden bg-gradient-to-br from-yellow-soft to-peach/50 p-6 max-lg:hidden md:p-8">
        <div className="flex items-center justify-between gap-6">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-black md:text-5xl">Your deck library</h1>
            <p className="mt-3 max-w-xl text-sm text-ink-soft md:text-base">
              Review due cards, build your own decks and browse official ones.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="yellow" asChild>
                <Link to="/flashcards/review" search={{}}>
                  <Layers3 /> Review now
                </Link>
              </Button>
              <Button variant="lavender" onClick={() => setTab("official")}>
                Browse official decks
              </Button>
            </div>
          </div>
          <span className="hidden size-28 shrink-0 place-items-center rounded-[28px] bg-card/70 text-6xl shadow-[inset_0_2px_1px_var(--card)] md:grid">
            🧠
          </span>
        </div>
      </div>

      {due > 0 && (
        <div className="clay-card flex flex-wrap items-center justify-between gap-4 bg-yellow-soft p-5">
          <div className="flex items-center gap-4">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-card text-2xl shadow-[inset_0_2px_1px_var(--card)]">
              ⏰
            </span>
            <div>
              <p className="font-display text-xl font-black">
                {due} {due === 1 ? "card" : "cards"} due for review
              </p>
              <p className="text-sm text-ink-soft">
                About {Math.max(2, Math.ceil((due + 10) * 0.25))} min
              </p>
            </div>
          </div>
          <Button variant="yellow" size="lg" className="max-sm:w-full" asChild>
            <Link to="/flashcards/review" search={{}}>
              Start review →
            </Link>
          </Button>
        </div>
      )}

      {sugg.length > 0 && student && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2.5 font-display text-xl font-black md:text-2xl">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-yellow-soft text-xl shadow-[inset_0_2px_1px_var(--card)]">
              ✨
            </span>
            Suggested for you
          </h2>
          <p className="text-sm text-muted-foreground">
            Based on questions you missed in earlier practice.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {sugg.map((s) => (
              <SuggestionPrompt key={s.id} studentId={student.id} s={s} />
            ))}
          </div>
        </section>
      )}

      <div
        className="flex flex-wrap items-center gap-2 max-lg:-mx-4 max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:px-4 max-lg:py-1 max-lg:[scrollbar-width:none] md:max-lg:-mx-6 md:max-lg:px-6"
        role="group"
        aria-label="Deck lists"
      >
        {(["official", "mine", "saved"] as Tab[]).map((t) => (
          <Button
            key={t}
            variant={tab === t ? "yellow" : "secondary"}
            aria-pressed={tab === t}
            className="max-lg:h-10 max-lg:shrink-0 max-lg:px-4 max-lg:text-[13px]"
            onClick={() => setTab(t)}
          >
            {t === "official" ? "Official decks" : t === "mine" ? "My decks" : "Saved decks"}
          </Button>
        ))}
        <Button
          variant="yellow"
          className="ml-auto max-lg:hidden"
          onClick={() => setCreating(!creating)}
        >
          <Plus /> New deck
        </Button>
      </div>

      {creating && (
        <div className="clay-card space-y-3 bg-card p-5">
          <DeckFields form={form} setForm={setForm} />
          <Button variant="yellow" onClick={create} disabled={form.title.trim().length < 2}>
            Create deck
          </Button>
        </div>
      )}

      {loadError && !decks.length ? (
        <InlineError message={loadError} onRetry={() => void load()} />
      ) : shown.length ? (
        <div className="grid gap-4 max-lg:gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => (
            <div
              key={d.id}
              className="clay-card relative flex items-center gap-4 bg-card p-4 pr-5 max-lg:gap-3.5 max-lg:p-3.5 max-lg:pr-4"
            >
              <span
                className={`flex size-16 shrink-0 items-center justify-center rounded-3xl text-3xl shadow-[inset_0_2px_1px_var(--card)] max-lg:size-14 max-lg:rounded-[20px] max-lg:text-[1.7rem] ${deckTint(d.id)}`}
              >
                {deckEmoji(d)}
              </span>
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-[11px] font-extrabold text-ink-soft">
                  {d.subject}
                </span>
                <Link
                  to="/flashcards/$deckId"
                  params={{ deckId: d.id }}
                  className="mt-1.5 block truncate font-display text-lg font-black hover:underline max-lg:mt-1 max-lg:line-clamp-2 max-lg:whitespace-normal max-lg:text-base max-lg:leading-snug max-lg:after:absolute max-lg:after:inset-0 max-lg:after:rounded-[inherit]"
                >
                  {d.title}
                </Link>
                <div className="mt-1 flex items-center gap-3 text-xs font-bold text-ink-soft">
                  <span>{counts[d.id] ?? 0} cards</span>
                  {d.is_official && (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> Official
                    </span>
                  )}
                </div>
              </div>
              <button
                aria-label={saved.has(d.id) ? "Unsave deck" : "Save deck"}
                onClick={() => toggleSave(d.id)}
                className="clay-button relative flex size-9 shrink-0 items-center justify-center bg-card max-lg:size-11 max-lg:self-start"
              >
                <Heart className={`h-4 w-4 ${saved.has(d.id) ? "fill-pink text-pink" : ""}`} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyLibrary tab={tab} onCreate={startCreating} onBrowse={() => setTab("official")} />
      )}

      <CompactActionBar>
        <Button variant="yellow" className="h-12" onClick={() => setCreateSheet(true)}>
          <Plus /> New deck
        </Button>
      </CompactActionBar>
      <BottomSheet
        open={createSheet}
        onOpenChange={setCreateSheet}
        title="New deck"
        icon={
          <span className="grid size-9 place-items-center rounded-xl bg-yellow-soft">
            <Plus className="size-4" aria-hidden />
          </span>
        }
      >
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <DeckFields form={form} setForm={setForm} />
          <Button
            type="submit"
            variant="yellow"
            className="h-12 w-full"
            disabled={form.title.trim().length < 2}
          >
            Create deck
          </Button>
        </form>
      </BottomSheet>
    </div>
  );
}

type DeckForm = { title: string; subject: string; description: string };

function DeckFields({ form, setForm }: { form: DeckForm; setForm: (form: DeckForm) => void }) {
  return (
    <>
      <input
        className="w-full rounded-full bg-muted px-4 py-3 soft-inset"
        placeholder="Deck title"
        aria-label="Deck title"
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        maxLength={80}
      />
      <input
        className="w-full rounded-full bg-muted px-4 py-3 soft-inset"
        placeholder="Subject (e.g. Pharmacology)"
        aria-label="Subject"
        value={form.subject}
        onChange={(e) => setForm({ ...form, subject: e.target.value })}
        maxLength={40}
      />
      <textarea
        className="w-full rounded-2xl bg-muted px-4 py-3 soft-inset"
        placeholder="Short description"
        aria-label="Short description"
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        maxLength={300}
      />
    </>
  );
}

function EmptyLibrary({
  tab,
  onCreate,
  onBrowse,
}: {
  tab: Tab;
  onCreate: () => void;
  onBrowse: () => void;
}) {
  const copy =
    tab === "mine"
      ? {
          icon: "🗂️",
          title: "No personal decks yet",
          body: "Create a deck to organise your own flashcards, or save questions from the Exam Generator.",
          action: (
            <Button variant="yellow" onClick={onCreate}>
              <Plus /> New deck
            </Button>
          ),
        }
      : tab === "saved"
        ? {
            icon: "🔖",
            title: "No saved decks yet",
            body: "Tap the heart on an official deck to save it here.",
            action: (
              <Button variant="yellow" onClick={onBrowse}>
                Browse official decks →
              </Button>
            ),
          }
        : {
            icon: "📚",
            title: "No official decks yet",
            body: "Official decks will appear here as they're published.",
            action: null,
          };
  return (
    <div className="clay-card grid place-items-center bg-card px-6 py-14 text-center">
      <span className="flex size-20 items-center justify-center rounded-3xl bg-yellow-soft text-4xl shadow-[inset_0_2px_1px_var(--card)]">
        {copy.icon}
      </span>
      <h3 className="mt-5 font-display text-2xl font-black">{copy.title}</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{copy.body}</p>
      {copy.action && <div className="mt-5">{copy.action}</div>}
    </div>
  );
}
