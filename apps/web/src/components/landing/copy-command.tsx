"use client";

import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Fragment, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const COPIED_MS = 1800;

/**
 * Copies text to the clipboard and says so for a moment. `copy` resolves to
 * false when the browser refuses (an insecure page, or permission denied).
 */
function useCopy(): { copied: boolean; copy: (text: string) => Promise<boolean> } {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      return true;
    } catch {
      return false;
    }
  }

  return { copied, copy };
}

/**
 * One shell command in a dark well, with a button that copies it. With
 * `prompt`, the text is a message for an AI agent: no shell sign, and its line
 * breaks kept.
 */
export function CopyCommand({
  command,
  label,
  prompt = false,
}: {
  command: string;
  label: string;
  prompt?: boolean;
}) {
  const { copied, copy: copyText } = useCopy();
  const textRef = useRef<HTMLSpanElement>(null);

  async function copy(): Promise<void> {
    if (await copyText(command)) return;
    // Clipboard refused: select the command for Ctrl/Cmd+C instead.
    if (textRef.current) getSelection()?.selectAllChildren(textRef.current);
  }

  return (
    <div className="flex items-start gap-2 rounded-md bg-gray-950 py-1.5 pr-1.5 pl-4 text-gray-100">
      <code
        className={cn(
          "min-w-0 flex-1 py-2 font-mono text-sm leading-6 [overflow-wrap:anywhere]",
          prompt && "whitespace-pre-line",
        )}
      >
        {!prompt && (
          <span aria-hidden className="text-gray-500 select-none">
            ${" "}
          </span>
        )}
        {/* Long URLs wrap after a slash rather than mid-word. */}
        <span ref={textRef}>
          {command.split("/").map((part, i) => (
            <Fragment key={i}>
              {i > 0 && (
                <>
                  /<wbr />
                </>
              )}
              {part}
            </Fragment>
          ))}
        </span>
      </code>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? `Copied: ${label}` : `Copy ${label}`}
        className="ln-press inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-gray-300 hover:bg-gray-800 hover:text-gray-100"
      >
        <Icon icon={copied ? Tick02Icon : Copy01Icon} className="size-5" />
      </button>
    </div>
  );
}
