import { Check, Clock3, MessageCircleMore } from "lucide-react";
import type { OsceState } from "../engine.js";
import { getAvailableCards } from "../engine.js";
import type { OsceCard, OsceCategory, OsceMode, OsceStation } from "../schema.js";

function useQuestionCards(game: OsceState, station: OsceStation, category: OsceCategory) {
  const availableCards = getAvailableCards(game, station);
  const availableIds = new Set(availableCards.map((card) => card.id));
  const usedIds = new Set([
    ...game.completedActions.map((action) => action.cardId),
    ...game.interactions.flatMap((interaction) =>
      interaction.source === "free_form" ? interaction.matchedCardIds : [],
    ),
  ]);
  const curveballPending = game.curveball.status === "pending";
  const cards = curveballPending
    ? availableCards
    : (game.cardOrder[category] ?? [])
        .map((id) => station.cards.find((card) => card.id === id))
        .filter((card): card is OsceCard => Boolean(card))
        .filter((card) => availableIds.has(card.id) || usedIds.has(card.id));
  return { availableIds, usedIds, curveballPending, cards };
}

export function QuestionMenu({
  game,
  station,
  mode,
  category,
  onCategoryChange,
  onChoose,
  pendingCardId,
  compact = false,
  showHeading = true,
}: {
  game: OsceState;
  station: OsceStation;
  mode: OsceMode;
  category: OsceCategory;
  onCategoryChange: (category: OsceCategory) => void;
  onChoose: (card: OsceCard) => void;
  pendingCardId: string | null;
  compact?: boolean;
  showHeading?: boolean;
}) {
  const { curveballPending } = useQuestionCards(game, station, category);

  return (
    <section
      className={showHeading && !compact ? "clay-card bg-card p-4 md:p-5" : ""}
      aria-label="Question menu"
    >
      {showHeading && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-pink">
              <MessageCircleMore className="size-4" aria-hidden="true" /> What will you say or do?
            </p>
            {curveballPending && (
              <p className="mt-1 text-sm font-bold text-muted-foreground">
                The patient is waiting for your answer.
              </p>
            )}
          </div>
        </div>
      )}

      {curveballPending && !showHeading && <CurveballNotice />}

      {!curveballPending && (
        <QuestionCategoryTabs
          station={station}
          category={category}
          onCategoryChange={onCategoryChange}
          className="mt-4 flex gap-2 overflow-x-auto pb-2"
        />
      )}

      <QuestionCards
        game={game}
        station={station}
        mode={mode}
        category={category}
        onChoose={onChoose}
        pendingCardId={pendingCardId}
        compact={compact}
      />
    </section>
  );
}

export function CurveballNotice() {
  return (
    <p className="mt-2 rounded-2xl bg-yellow-soft px-3 py-2 text-xs font-black">
      The patient has asked you a direct question — choose how to respond.
    </p>
  );
}

/** The section tabs (Opening, Presenting complaint, …): one scrollable row. */
export function QuestionCategoryTabs({
  station,
  category,
  onCategoryChange,
  className,
}: {
  station: OsceStation;
  category: OsceCategory;
  onCategoryChange: (category: OsceCategory) => void;
  className: string;
}) {
  return (
    <div className={className} role="tablist" aria-label="Question categories">
      {station.categories.map(({ id: item, label }) => (
        <button
          key={item}
          type="button"
          role="tab"
          aria-selected={category === item}
          onClick={() => onCategoryChange(item)}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
            category === item
              ? "bg-foreground text-background shadow-md"
              : "bg-muted text-muted-foreground hover:bg-pink-soft hover:text-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * The prompt cards for the current section (or the curveball replies). In the
 * compact layout (`compact`) they stack as full-width rows.
 */
export function QuestionCards({
  game,
  station,
  mode,
  category,
  onChoose,
  pendingCardId,
  compact = false,
}: {
  game: OsceState;
  station: OsceStation;
  mode: OsceMode;
  category: OsceCategory;
  onChoose: (card: OsceCard) => void;
  pendingCardId: string | null;
  compact?: boolean;
}) {
  const { availableIds, usedIds, cards } = useQuestionCards(game, station, category);
  return (
    <>
      <div
        className={
          compact
            ? "osce-prompt-list grid gap-2.5"
            : "mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
        }
      >
        {cards.map((card) => {
          const used = usedIds.has(card.id) && !card.repeatable;
          const available = availableIds.has(card.id);
          const busy = pendingCardId !== null;
          const meta = (
            <span
              className={`flex flex-wrap items-center gap-2 text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground ${compact ? "mt-1.5" : "mt-3"}`}
            >
              <span className="inline-flex items-center gap-1">
                <Clock3 className="size-3" aria-hidden="true" /> ~{card.timeCostSec}s
              </span>
              {mode === "learn" && card.qualityTag && (
                <span className="rounded-full bg-card px-2 py-1 text-foreground">
                  {card.qualityTag}
                </span>
              )}
              {used && (
                <span className="inline-flex items-center gap-1">
                  <Check className="size-3" aria-hidden="true" /> Used
                </span>
              )}
            </span>
          );
          const typing = pendingCardId === card.id && (
            <span
              className={compact ? "flex gap-1 self-center" : "absolute right-3 top-3 flex gap-1"}
              aria-label="Patient is answering"
            >
              {[0, 1, 2].map((index) => (
                <span
                  key={index}
                  className="case-typing-dot size-1.5 rounded-full bg-pink"
                  style={{ animationDelay: `${index * 140}ms` }}
                />
              ))}
            </span>
          );
          if (compact) {
            return (
              <button
                key={card.id}
                type="button"
                disabled={!available || busy}
                onClick={() => onChoose(card)}
                className={`osce-question-card osce-prompt-card flex w-full items-start gap-3 rounded-[20px] border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                  used
                    ? "osce-card-used border-transparent bg-muted text-muted-foreground"
                    : "border-white/80 bg-pink-soft text-foreground shadow-sm active:scale-[0.99]"
                } disabled:cursor-not-allowed`}
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-2xl ${used ? "bg-card/70 text-muted-foreground" : "bg-card text-pink shadow-sm"}`}
                  aria-hidden="true"
                >
                  {used ? (
                    <Check className="size-4" />
                  ) : (
                    <MessageCircleMore className="size-[1.1rem]" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold leading-snug">{card.label}</span>
                  {meta}
                </span>
                {typing}
              </button>
            );
          }
          return (
            <button
              key={card.id}
              type="button"
              disabled={!available || busy}
              onClick={() => onChoose(card)}
              className={`osce-question-card relative min-h-24 rounded-[20px] border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                used
                  ? "osce-card-used border-transparent bg-muted text-muted-foreground"
                  : "border-white/80 bg-pink-soft text-foreground shadow-sm hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.99]"
              } disabled:cursor-not-allowed disabled:hover:translate-y-0`}
            >
              <span className="block pr-12 text-sm font-black leading-snug">{card.label}</span>
              {meta}
              {typing}
            </button>
          );
        })}
      </div>

      {!cards.length && (
        <div
          className={`rounded-2xl bg-muted p-5 text-center text-sm font-bold text-muted-foreground ${compact ? "" : "mt-3"}`}
        >
          No options are currently available in this category.
        </div>
      )}
    </>
  );
}
