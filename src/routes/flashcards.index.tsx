import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Heart, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, SectionHeader } from "@/components/page-header";
import { useActingStudent } from "@/components/study-app";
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
  const [form, setForm] = useState({ title: "", subject: "", description: "" });
  const [loadError, setLoadError] = useState("");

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
    setTab("mine");
    load();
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
      <PageHeader
        title="Flashcards"
        description="Study official decks, make your own, and review cards when they're due."
      />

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
          <Button variant="yellow" size="lg" asChild>
            <Link to="/flashcards/review" search={{}}>
              Start review
            </Link>
          </Button>
        </div>
      )}

      {sugg.length > 0 && student && (
        <section className="space-y-3">
          <SectionHeader
            title="Suggested cards"
            description="Cards suggested from questions you answered incorrectly. Add the ones you want."
          />
          <div className="grid gap-3 md:grid-cols-2">
            {sugg.map((s) => (
              <SuggestionPrompt key={s.id} studentId={student.id} s={s} />
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex flex-wrap gap-1 rounded-full bg-muted p-1"
          role="group"
          aria-label="Decks"
        >
          {(["official", "mine", "saved"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-9 rounded-full px-4 text-sm font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${tab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t === "official" ? "Official" : t === "mine" ? "My decks" : "Saved"}
            </button>
          ))}
        </div>
        <Button variant="yellow" className="ml-auto" onClick={() => setCreating(!creating)}>
          <Plus /> New deck
        </Button>
      </div>

      {creating && (
        <div className="clay-card space-y-3 bg-card p-5">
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
            aria-label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            maxLength={300}
          />
          <Button variant="yellow" onClick={create} disabled={form.title.trim().length < 2}>
            Create deck
          </Button>
        </div>
      )}

      {loadError && !decks.length ? (
        <InlineError message={loadError} onRetry={() => void load()} />
      ) : shown.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => (
            <div key={d.id} className="clay-card flex items-center gap-4 bg-card p-4 pr-5">
              <span
                className={`flex size-16 shrink-0 items-center justify-center rounded-3xl text-3xl shadow-[inset_0_2px_1px_var(--card)] ${deckTint(d.id)}`}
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
                  className="mt-1.5 block truncate font-display text-lg font-black hover:underline"
                >
                  {d.title}
                </Link>
                <div className="mt-1 flex items-center gap-3 text-xs font-bold text-ink-soft">
                  <span>{counts[d.id] ?? 0} cards</span>
                  {d.is_official && tab !== "official" && (
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> Official
                    </span>
                  )}
                </div>
              </div>
              <button
                aria-label={saved.has(d.id) ? "Unsave deck" : "Save deck"}
                onClick={() => toggleSave(d.id)}
                className="clay-button flex size-9 shrink-0 items-center justify-center bg-card"
              >
                <Heart className={`h-4 w-4 ${saved.has(d.id) ? "fill-pink text-pink" : ""}`} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyLibrary
          tab={tab}
          onCreate={() => setCreating(true)}
          onBrowse={() => setTab("official")}
        />
      )}
    </div>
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
          title: "No decks yet",
          body: "Create a deck, or save questions to one from the Exam Generator.",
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
                Browse official decks
              </Button>
            ),
          }
        : {
            icon: "📚",
            title: "No official decks yet",
            body: "Official decks will appear here when they're published.",
            action: null,
          };
  return (
    <EmptyState icon={copy.icon} title={copy.title} description={copy.body} action={copy.action} />
  );
}
