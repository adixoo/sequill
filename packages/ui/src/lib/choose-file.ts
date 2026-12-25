/**
 * The browser's file picker, for apps that can't see where a file is (no path, so no editing in
 * place). Must be called straight from a click: browsers refuse to open the picker otherwise.
 */
export function chooseFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    const done = () => {
      input.remove();
      resolve(input.files?.[0] ?? null);
    };
    input.addEventListener("change", done, { once: true });
    // Fired by current browsers when the dialog is dismissed; where it isn't, nothing waits on it.
    input.addEventListener("cancel", done, { once: true });
    // In the page: some Safari versions don't report the choice of a detached input.
    input.hidden = true;
    document.body.append(input);
    input.click();
  });
}
