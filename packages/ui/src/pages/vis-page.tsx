import { AppBoot } from "@sequill/ui/components/templates/app-boot.tsx";

const loadVisualizer = () => import("../features/vis/components/vis-shell").then((m) => m.default);

export function VisPage() {
  return <AppBoot load={loadVisualizer} name="the schema visualizer" />;
}
