"use client";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { MotionConfig, AnimatePresence } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import { StudioToast, type ToastNotice } from "./toast";
const BootContext = createContext<{
  ready: boolean;
  animateShell: boolean;
  finish: (animate?: boolean) => void;
}>({
  ready: false,
  animateShell: true,
  finish: () => {},
});
const NoticeContext = createContext<
  (text: string, tone?: "success" | "error", announce?: boolean) => void
>(() => {});
export function StudioMotionProvider({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [animateShell, setAnimateShell] = useState(true);
  const [notices, setNotices] = useState<ToastNotice[]>([]);
  const finish = useCallback((animate = true) => {
    setAnimateShell(animate);
    setReady(true);
  }, []);
  const dismiss = useCallback(
    (id: string) => setNotices((n) => n.filter((x) => x.id !== id)),
    [],
  );
  const notify = useCallback(
    (text: string, tone: "success" | "error" = "success", announce = true) =>
      setNotices((n) => [
        { id: crypto.randomUUID(), text, tone, announce },
        ...n.slice(0, 2),
      ]),
    [],
  );
  return (
    <MotionConfig reducedMotion={reduce ? "always" : "never"}>
      <BootContext.Provider value={{ ready, animateShell, finish }}>
        <NoticeContext.Provider value={notify}>
          {children}
          <div className="studio-toasts" aria-label="Workspace notifications">
            <AnimatePresence>
              {notices.map((n) => (
                <StudioToast key={n.id} notice={n} onDismiss={dismiss} />
              ))}
            </AnimatePresence>
          </div>
        </NoticeContext.Provider>
      </BootContext.Provider>
    </MotionConfig>
  );
}
export const useStudioBoot = () => useContext(BootContext);
export const useStudioNotice = () => useContext(NoticeContext);
