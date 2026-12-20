import type { Metadata } from "next";
import { EditorBoot } from "@/components/app/editor-boot";

export const metadata: Metadata = {
  title: "Editor",
  description:
    "Browse, edit and query a SQLite database in your browser. The file stays on this device, and the editor works offline after one visit.",
};

export default function EditorPage() {
  return <EditorBoot />;
}
