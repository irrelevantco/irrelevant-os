"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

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

function LoadingDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="liquid-screen" aria-label="Loading workspace">
      <LiquidMark />
      <span role="status" className="sr-only">
        Opening workspace…
      </span>
    </dialog>
  );
}

export function WorkspaceLoader() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 150);
    return () => clearTimeout(timer);
  }, []);
  return visible ? <LoadingDialog /> : null;
}
