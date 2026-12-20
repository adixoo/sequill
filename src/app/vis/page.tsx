import type { Metadata } from "next";
import { VisBoot } from "@/components/vis/vis-boot";

export const metadata: Metadata = {
  title: "Schema",
  description:
    "See a SQLite database as a diagram of its tables and foreign keys, then add tables, change columns and drag between columns to link them.",
};

export default function VisPage() {
  return <VisBoot />;
}
