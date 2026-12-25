import type { Metadata } from "next";
import { canonical } from "@/lib/site-url";

export const metadata: Metadata = {
  alternates: canonical("/vis"),
  title: "Schema",
  description:
    "See a SQLite database as a diagram of its tables and foreign keys, then add tables, change columns and drag between columns to link them.",
};

/** Shown by `WorkspaceApp` in the layout. */
export default function VisPage() {
  return null;
}
