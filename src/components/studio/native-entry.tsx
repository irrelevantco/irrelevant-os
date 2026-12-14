"use client";
import dynamic from "next/dynamic";
import { WorkspaceLoader } from "../ui/WorkspaceLoader";
export const NativeStudio = dynamic(
  () => import("./editor").then((m) => m.StudioEditor),
  { loading: () => <WorkspaceLoader /> },
);
