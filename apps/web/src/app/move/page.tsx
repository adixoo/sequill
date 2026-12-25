import type { Metadata } from "next";
import { MoveReceiver } from "@/components/common/move-receiver";

export const metadata: Metadata = {
  title: "Moving your databases",
  robots: { index: false },
};

export default function MovePage() {
  return <MoveReceiver />;
}
