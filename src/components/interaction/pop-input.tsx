"use client";
import { useId, useRef, useState, type ComponentProps } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
const segment = (value: string) =>
  Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value),
    (x) => x.segment,
  );
type Glyph = { id: string; text: string; pop: boolean };
/** Opt-in composer only. Native input owns selection, caret, keyboard, undo and accessibility. */
export function PopInput({
  value,
  onValue,
  expressive = false,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: string;
  onValue: (value: string) => void;
  expressive?: boolean;
}) {
  const id = useId();
  const serial = useRef(0);
  const glyphRow = useRef<HTMLSpanElement>(null);
  const [typed, setTyped] = useState<{ value: string; glyphs: Glyph[] }>({
    value: "",
    glyphs: [],
  });
  const [composing, setComposing] = useState(false);
  const reduce = useReducedMotion();
  const enabled =
    expressive && !reduce && !composing && !/[\u0590-\u08ff]/.test(value);
  const glyphs =
    typed.value === value
      ? typed.glyphs
      : segment(value).map((text, i) => ({
          id: `static-${i}-${text}`,
          text,
          pop: false,
        }));
  function align(input: HTMLInputElement) {
    if (glyphRow.current)
      glyphRow.current.style.transform = `translateX(${-input.scrollLeft}px)`;
  }
  return (
    <span className={`ir-pop-field ${enabled ? "ir-pop-enabled" : ""}`}>
      <input
        {...props}
        type="text"
        value={value}
        onCompositionStart={(e) => {
          setComposing(true);
          props.onCompositionStart?.(e);
        }}
        onCompositionEnd={(e) => {
          setComposing(false);
          props.onCompositionEnd?.(e);
        }}
        onScroll={(e) => {
          align(e.currentTarget);
          props.onScroll?.(e);
        }}
        onChange={(e) => {
          const next = e.currentTarget.value;
          const before = segment(value),
            after = segment(next);
          let left = 0,
            right = 0;
          while (
            left < Math.min(before.length, after.length) &&
            before[left] === after[left]
          )
            left++;
          while (
            right < Math.min(before.length - left, after.length - left) &&
            before[before.length - 1 - right] ===
              after[after.length - 1 - right]
          )
            right++;
          const native = e.nativeEvent as InputEvent;
          const pop =
            enabled &&
            native.inputType === "insertText" &&
            !native.isComposing &&
            after.length - left - right === 1;
          const current =
            typed.value === value
              ? typed.glyphs
              : before.map((text, i) => ({
                  id: `old-${i}-${text}`,
                  text,
                  pop: false,
                }));
          setTyped({
            value: next,
            glyphs: [
              ...current.slice(0, left).map((x) => ({ ...x, pop: false })),
              ...after.slice(left, after.length - right).map((text) => ({
                id: `${id}-${++serial.current}`,
                text,
                pop,
              })),
              ...current
                .slice(before.length - right)
                .map((x) => ({ ...x, pop: false })),
            ],
          });
          onValue(next);
          align(e.currentTarget);
        }}
      />
      {enabled && (
        <span className="ir-glyph-window" aria-hidden="true">
          <span ref={glyphRow} className="ir-glyph-row">
            {glyphs.map((g) => (
              <motion.span
                key={g.id}
                initial={g.pop ? { opacity: 0, scale: 0.2, y: 2 } : false}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.34, 1.56, 0.64, 1] }}
              >
                {g.text}
              </motion.span>
            ))}
          </span>
        </span>
      )}
    </span>
  );
}
