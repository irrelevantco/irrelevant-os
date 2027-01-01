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
    <div className="ir-loading" role="status">
      <LiquidMark />
      <span className="sr-only">Loading workspace…</span>
    </div>
  );
}
