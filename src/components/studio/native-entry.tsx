"use client";
import dynamic from "next/dynamic";
import { StudioSkeleton } from "./motion/skeleton";
export const NativeStudio = dynamic(
  () => import("./editor").then((m) => m.StudioEditor),
  { loading: () => <StudioSkeleton layout="editor" /> },
);
