import { AppBoot } from "@sequill/ui/components/templates/app-boot.tsx";

const loadEditor = () =>
  import("../features/editor/components/editor-shell").then((m) => m.default);

export function EditorPage() {
  return <AppBoot load={loadEditor} name="the editor" />;
}
