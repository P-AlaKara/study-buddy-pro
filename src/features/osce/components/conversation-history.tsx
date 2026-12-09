// On-demand transcript. The active consultation never shows a scrolling chat;
// the full history opens in a dismissible side panel instead.
import { useEffect, useRef } from "react";
import { History, Lightbulb } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { TranscriptEntry } from "./transcript.js";

export function ConversationHistoryButton({
  count,
  onOpen,
  compact = false,
}: {
  count: number;
  onOpen: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`clay-button inline-flex items-center gap-1.5 bg-card font-black text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint ${
        compact ? "px-3 py-2 text-[11px]" : "px-4 py-2.5 text-xs"
      }`}
      aria-haspopup="dialog"
    >
      <History className="size-4" aria-hidden="true" />
      Conversation history
      {count > 0 && (
        <span className="rounded-full bg-mint-soft px-1.5 py-0.5 text-[10px] text-emerald-800">
          {count}
        </span>
      )}
    </button>
  );
}

export function ConversationHistorySheet({
  open,
  onOpenChange,
  entries,
  speakerName,
  responderLabel = "Patient",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: TranscriptEntry[];
  speakerName: string;
  responderLabel?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-[92vw] flex-col gap-0 border-0 bg-card p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border/60 p-5 text-left">
          <SheetTitle className="font-black">Conversation history</SheetTitle>
          <SheetDescription className="text-xs font-bold">
            Your consultation with {speakerName}. Close this panel to return to the station.
          </SheetDescription>
        </SheetHeader>
        <TranscriptList
          open={open}
          entries={entries}
          responderLabel={responderLabel}
          className="flex-1 space-y-3 overflow-y-auto p-5"
        />
      </SheetContent>
    </Sheet>
  );
}

/** The consultation transcript, scrolled to the latest exchange on open. */
export function TranscriptList({
  open,
  entries,
  responderLabel = "Patient",
  className,
}: {
  open: boolean;
  entries: TranscriptEntry[];
  responderLabel?: string;
  className: string;
}) {
  const endRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end" });
  }, [open, entries.length]);

  return (
    <ol className={className} aria-label="Consultation transcript">
      {!entries.length && (
        <li className="rounded-2xl bg-muted p-4 text-center text-sm font-bold text-muted-foreground">
          Nothing has been said yet.
        </li>
      )}
      {entries.map((entry) =>
        entry.kind === "note" ? (
          <li
            key={entry.id}
            className="flex gap-2 rounded-2xl bg-yellow-soft p-3 text-xs font-bold"
          >
            <Lightbulb className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
            {entry.noteText}
          </li>
        ) : (
          <li key={entry.id} className="space-y-2">
            {entry.studentText && (
              <div className="ml-8 rounded-[18px] rounded-br-md bg-pink-soft p-3">
                <p className="text-[9px] font-black uppercase tracking-wider text-rose-800">
                  You{entry.sourceLabel ? ` · ${entry.sourceLabel}` : ""}
                </p>
                <p className="mt-1 text-sm font-bold leading-relaxed">{entry.studentText}</p>
              </div>
            )}
            {(entry.responseText || entry.pending) && (
              <div className="mr-8 rounded-[18px] rounded-bl-md bg-muted p-3">
                <p className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
                  {responderLabel}
                </p>
                <p className="mt-1 text-sm font-semibold leading-relaxed text-foreground/85">
                  {entry.pending ? "…" : entry.responseText}
                </p>
              </div>
            )}
          </li>
        ),
      )}
      <li ref={endRef} aria-hidden="true" />
    </ol>
  );
}
