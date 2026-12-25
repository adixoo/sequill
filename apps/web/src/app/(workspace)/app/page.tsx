import type { Metadata } from "next";
import { canonical } from "@/lib/site-url";

export const metadata: Metadata = {
  alternates: canonical("/app"),
  title: "Editor",
  description:
    "Browse, edit and query a SQLite database in your browser. The file stays on this device, and the editor works offline after one visit.",
};

/** Shown by `WorkspaceApp` in the layout. */
export default function EditorPage() {
  return null;
}
