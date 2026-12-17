import { Suspense } from "react";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";

/** Suspense boundary for useSearchParams inside AnalyticsProvider. */
export function AnalyticsShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AnalyticsProvider>{children}</AnalyticsProvider>
    </Suspense>
  );
}
