"use client";
import { Button } from "@/components/ui/button";
export function ReportControls() {
  return (
    <div className="audit-print-controls mb-6">
      <Button onClick={() => window.print()}>Print / save PDF</Button>
      <p className="mt-2 text-xs text-muted-foreground">
        Choose Save as PDF in your browser’s print options. This creates a
        report; it does not deliver it externally.
      </p>
    </div>
  );
}
