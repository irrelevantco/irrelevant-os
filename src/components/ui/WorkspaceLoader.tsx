"use client";
import Image from "next/image";

export function LiquidMark() {
  return (
    <div className="liquid-mark" aria-hidden="true">
      <Image
        unoptimized
        priority
        src="/brand-ir.svg"
        width={96}
        height={96}
        alt=""
      />
    </div>
  );
}

export function WorkspaceLoader() {
  return (
    <div role="status" className="space-y-4 p-6 text-sm">
      Loading workspace…
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-16 rounded-xl bg-secondary motion-safe:animate-pulse"
          aria-hidden="true"
        />
      ))}
    </div>
  );
}
