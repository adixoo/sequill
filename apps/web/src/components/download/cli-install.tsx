import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { AgentSetup, CliSteps } from "@/components/landing/cli";
import { Tile } from "@/components/landing/tile";
import { Icon } from "@/components/ui/icon";
import { CLI_REPO } from "@/lib/constants";

/** The command-line app on the download page: what it is, then how to install and run it. */
export function CliInstall() {
  return (
    <section id="cli" aria-labelledby="cli-title" className="scroll-mt-2">
      <div className="ln-board">
        <Tile
          tone="sky"
          className="col-span-2 flex flex-col gap-6 lg:col-span-12 lg:flex-row lg:items-end lg:justify-between lg:gap-12 lg:p-10"
          data-reveal
        >
          <h2 id="cli-title" className="ln-heading">
            Or use the command line
          </h2>
          <div className="flex max-w-[44ch] flex-col items-start gap-5">
            <p className="ln-statement font-normal">
              sequill-cli runs the editor as a web page on your computer and gives your AI agent
              JSON commands, on the same databases as the desktop app.
            </p>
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
          </div>
        </Tile>
      </div>
      <CliSteps className="mt-(--ln-gap)" />
      <AgentSetup className="mt-(--ln-gap)" />
    </section>
  );
}
