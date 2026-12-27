import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { getImageProps } from "next/image";
import Link from "next/link";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { type PictureFile, pictureSrcSet } from "./pictures";

export type TileTone =
  "surface" | "raised" | "inverse" | "mint" | "sky" | "peach" | "butter" | "rose" | "picture";

type TileProps<T extends ElementType> = {
  as?: T;
  tone?: TileTone;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "className" | "children">;

/** One filled tile of the landing board (see landing.css). */
export function Tile<T extends ElementType = "div">({
  as,
  tone = "surface",
  className,
  children,
  ...rest
}: TileProps<T>) {
  const Tag: ElementType = as ?? "div";
  return (
    <Tag className={cn("ln-tile", className)} data-tone={tone} {...rest}>
      {children}
    </Tag>
  );
}

/** A filled tile that is one link, its label beside an arrow that nudges on hover. */
export function LinkTile({
  href,
  tone,
  className,
  children,
}: {
  href: string;
  tone?: TileTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tile
      as={Link}
      href={href}
      tone={tone}
      className={cn(
        "ln-press group flex h-full min-h-16 items-center justify-between gap-3 py-3 font-semibold",
        className,
      )}
    >
      {children}
      <Icon
        icon={ArrowRight02Icon}
        aria-hidden
        className="size-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
      />
    </Tile>
  );
}

/** An underlined link to another site, opened in a new tab. */
export function ExternalLink({ className, ...props }: ComponentPropsWithoutRef<"a">) {
  return (
    <a
      rel="noreferrer"
      target="_blank"
      className={cn("font-semibold underline underline-offset-4", className)}
      {...props}
    />
  );
}

interface ShotProps {
  /** File in public/landing, captured from the real app by scripts/capture-landing.ts. */
  src: PictureFile;
  alt: string;
  /** CSS object-position, to choose the crop. */
  position?: string;
  /** A picture for screens under the desktop board (1024px), e.g. the phone layout. */
  phoneSrc?: PictureFile;
  /** Enlarges the picture around `position`, for a closer crop in a small tile. */
  zoom?: number;
  /**
   * How wide the picture is drawn: the wider of its tile and its tile's height
   * times 1.6 (the screenshots' shape), times `zoom`. With it, each screen
   * downloads the smallest copy that is sharp; without it, the full picture.
   */
  sizes?: string;
  /** Above the fold: load eagerly, at high priority (not preloaded: phone and desktop differ). */
  eager?: boolean;
  className?: string;
}

const EAGER = { loading: "eager", fetchPriority: "high" } as const;

/** A screenshot of the app that covers its tile. */
export function Shot({
  src,
  phoneSrc,
  alt,
  position = "left top",
  zoom,
  sizes,
  eager,
  className,
}: ShotProps) {
  const { props } = getImageProps({
    src: `/landing/${src}`,
    alt,
    fill: true,
    unoptimized: true,
    ...(eager && EAGER),
  });
  // Art direction: with phoneSrc, each screen downloads only its own file. On
  // phones the board is one tile wide, so the phone picture spans the screen.
  return (
    <picture>
      {phoneSrc && (
        <source media="(max-width: 1023px)" srcSet={pictureSrcSet(phoneSrc)} sizes="100vw" />
      )}
      <img
        {...props}
        {...(sizes && { srcSet: pictureSrcSet(src), sizes })}
        alt={alt}
        className={cn("object-cover", className)}
        style={{
          ...props.style,
          objectPosition: position,
          ...(zoom && { transform: `scale(${zoom})`, transformOrigin: position }),
        }}
      />
    </picture>
  );
}
