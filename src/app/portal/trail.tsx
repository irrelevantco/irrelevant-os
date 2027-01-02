"use client";
import { createContext, useContext, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { commandURL, cardIndex } from "@/lib/neon/command";

type Trail = {
  org: string;
  last: number | null;
  scroll: number[];
  open: Set<string>;
  dates: Map<string, string>;
};
const Context = createContext<{ current: Trail | null } | null>(null);
export function TrailProvider({ children }: { children: ReactNode }) {
  const ref = useRef<Trail | null>(null);
  return <Context.Provider value={ref}>{children}</Context.Provider>;
}
export function useTrail() {
  const ref = useContext(Context);
  if (!ref) throw Error("Missing portal layout");
  return ref;
}
export function BackToCommand({ org, card }: { org: string; card?: string }) {
  const trail = useTrail();
  const router = useRouter();
  return (
    <Link
      className="command-back"
      href={commandURL(cardIndex(card))}
      onClick={(e) => {
        if (
          !card &&
          trail.current?.org === org &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.shiftKey
        ) {
          e.preventDefault();
          router.push(commandURL(trail.current.last));
        }
      }}
    >
      {" "}
      <ArrowLeft size={17} />
      Back to Command
    </Link>
  );
}
