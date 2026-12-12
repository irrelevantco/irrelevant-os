"use client";
import { useFormStatus } from "react-dom";
import { Brand } from "@/components/brand";
export function WorkspaceProcessing({
  label = "Saving your company workspace…",
  detail = "Applying your chosen tools and preferences.",
}: {
  label?: string;
  detail?: string;
}) {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <div role="status" aria-live="polite" className="setup-processing">
      <div className="space-y-5 rounded-3xl border border-primary/30 bg-card p-8 text-center">
        <Brand />
        <h2 className="text-xl font-semibold">{label}</h2>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
