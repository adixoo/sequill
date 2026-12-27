import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { CLI_REPO } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CopyCommand } from "./copy-command";
import { Figure } from "./lazy";
import { ExternalLink, Tile } from "./tile";

/** One numbered step of the install-and-run guide. */
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <Tile
      as="li"
      tone="raised"
      className="col-span-2 flex flex-col gap-4 lg:col-span-6"
      data-reveal
    >
      <div className="flex items-baseline gap-3">
        <span aria-hidden className="ln-statement font-mono text-ink-soft">
          0{n}
        </span>
        <h3 className="ln-statement font-semibold">{title}</h3>
      </div>
      {children}
    </Tile>
  );
}

/** The button to the source and docs of sequill-cli. */
export function CliRepoLink() {
  return (
    <a
      href={CLI_REPO.url}
      rel="noreferrer"
      target="_blank"
      className="ln-press group inline-flex h-12 items-center gap-3 rounded-(--ln-radius) bg-gray-950 px-6 font-semibold text-gray-100 hover:bg-gray-800"
    >
      See sequill-cli on GitHub
      <Icon
        icon={ArrowRight02Icon}
        className="size-5 transition-transform duration-200 group-hover:translate-x-1"
      />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/**
 * The command-line app: a banner saying what it is, then two steps to
 * install it and start it, each command one click to copy.
 */
export function Cli() {
  return (
    <section id="cli" aria-labelledby="cli-title" className="scroll-mt-2 max-lg:pt-10">
      <div className="ln-board">
        <Tile
          tone="sky"
          className="col-span-2 flex min-h-[320px] flex-col justify-between gap-8 lg:col-span-8 lg:p-10"
          data-reveal
        >
          <div className="flex flex-col items-start gap-4">
            <span className="rounded-full bg-gray-950 px-3 py-1 text-sm font-semibold text-gray-100">
              New: sequill-cli
            </span>
            <h2 id="cli-title" className="ln-display">
              Also in your terminal
            </h2>
          </div>
          <div className="flex flex-col gap-x-8 gap-y-2 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-6">
              <p className="ln-statement max-w-[40ch] font-normal">
                One command runs the editor as a web page on your computer, and gives your AI agent
                JSON commands for the same databases as the desktop app.
              </p>
              <p>
                <CliRepoLink />
              </p>
            </div>
            <Figure
              name="terminal"
              className="w-full max-lg:mx-auto max-lg:max-w-96 lg:-my-6 lg:-mr-6 lg:w-[42%] lg:shrink-0"
            />
          </div>
        </Tile>
        <Tile
          tone="butter"
          className="col-span-2 flex flex-col justify-end gap-4 lg:col-span-4"
          data-reveal
        >
          <Figure name="format" className="mx-auto mb-auto w-3/4 max-lg:max-w-72" />
          <h3 className="ln-heading">Made for agents</h3>
          <p className="max-w-[40ch]">
            Every command prints one JSON value, and your open web page refreshes within a second of
            a change. Run <code className="font-mono text-[0.9em]">sequill-cli install-skill</code>{" "}
            to teach Claude Code every command.
          </p>
        </Tile>
      </div>

      <CliSteps className="mt-(--ln-gap)" />
      <AgentSetup className="mt-(--ln-gap)" />
    </section>
  );
}

/** The two steps to install and start sequill-cli, each command one click to copy. */
export function CliSteps({ className }: { className?: string }) {
  return (
    <ol aria-label="Install and run sequill-cli" className={cn("ln-board", className)}>
      <Step n={1} title="Install it">
        <p className="text-sm font-semibold">Windows, in PowerShell</p>
        <CopyCommand command={CLI_REPO.installWindows} label="the Windows install command" />
        <p className="text-sm font-semibold">macOS and Linux</p>
        <CopyCommand command={CLI_REPO.installUnix} label="the macOS and Linux install command" />
        <p className="text-sm text-ink-soft">
          Or download it from the{" "}
          <ExternalLink href={CLI_REPO.releasesUrl} className="text-ink">
            latest release
            <span className="sr-only"> (opens in a new tab)</span>
          </ExternalLink>
          .
        </p>
      </Step>
      <Step n={2} title="Start the app">
        <p>Run the web page in the background, then open it in your browser.</p>
        <CopyCommand command="sequill-cli start" label="the start command" />
        <CopyCommand command="sequill-cli ui" label="the open command" />
        <p className="text-sm text-ink-soft">
          It stays on your computer at 127.0.0.1 until you run{" "}
          <code className="font-mono">sequill-cli stop</code>.
        </p>
      </Step>
    </ol>
  );
}

/** What a visitor pastes into their AI agent to have it install and learn sequill-cli. */
const AGENT_PROMPT = `Install sequill-cli, the command-line app for my SequillDB SQLite databases.
On Windows, run this in PowerShell: ${CLI_REPO.installWindows}
On macOS or Linux, run: ${CLI_REPO.installUnix}
Then run "sequill-cli guide", read it, and use sequill-cli whenever I ask about my databases.
If you support skills, also run "sequill-cli install-skill" (add --dir with your skills folder if you aren't Claude Code).`;

/** The other way in: one prompt that has any AI agent install the CLI and learn its commands. */
export function AgentSetup({ className }: { className?: string }) {
  return (
    <div className={cn("ln-board", className)}>
      <Tile
        tone="rose"
        className="col-span-2 flex flex-col justify-between gap-6 lg:col-span-5 lg:p-10"
        data-reveal
      >
        <h3 className="ln-heading">Or let your AI agent set it up</h3>
        <div className="flex flex-col gap-4">
          <p className="max-w-[44ch]">
            Paste this into your agent. It installs sequill-cli, reads the manual and works in your
            databases from then on.
          </p>
          <p className="max-w-[44ch] font-semibold">
            Works with Claude Code, Codex, Cursor, Gemini CLI, Windsurf and any agent that can run
            commands.
          </p>
        </div>
      </Tile>
      <Tile
        tone="raised"
        className="col-span-2 flex flex-col justify-center lg:col-span-7 lg:p-10"
        data-reveal
      >
        <CopyCommand command={AGENT_PROMPT} label="the prompt for your AI agent" prompt />
      </Tile>
    </div>
  );
}
