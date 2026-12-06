// The single toast host for the app (mounted once in the root route).
//
// Placement: bottom-right on larger screens, lifted above the floating
// Feedback button so it never covers it, and clear of the centred composers
// and docks used by cases and OSCE stations. On phones those docks span the
// bottom edge, so toasts drop in from the top instead.
//
// Accessibility: sonner keeps one persistent polite live region, so screen
// readers announce each toast as it appears; every toast has a labelled close
// button and the stack is reachable with Alt+T.
import { useIsMobile } from "@/hooks/use-mobile";
import { Toaster } from "./ui/sonner";

export function AppToaster() {
  const isMobile = useIsMobile();
  return (
    <Toaster
      position={isMobile ? "top-center" : "bottom-right"}
      offset={{ bottom: 92, right: 24 }}
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 12px)", left: 12, right: 12 }}
      visibleToasts={3}
      gap={10}
      closeButton
      containerAriaLabel="Notifications"
      toastOptions={{
        closeButtonAriaLabel: "Dismiss notification",
        classNames: {
          toast:
            "!rounded-2xl !border !border-border !bg-card !font-sans !text-foreground !shadow-lg",
          title: "!text-sm !font-extrabold !leading-snug",
          description: "!text-xs !font-semibold !text-muted-foreground",
          actionButton:
            "!rounded-full !bg-primary !px-3 !text-xs !font-extrabold !text-primary-foreground",
          closeButton: "!border-border !bg-card !text-muted-foreground",
          error: "!border-rose-200 [&_[data-icon]]:!text-rose-600",
          warning: "!border-amber-200 [&_[data-icon]]:!text-amber-600",
          success: "!border-emerald-200 [&_[data-icon]]:!text-emerald-600",
          info: "!border-sky-200 [&_[data-icon]]:!text-sky-600",
        },
      }}
    />
  );
}
