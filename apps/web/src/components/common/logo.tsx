import { logoShapes } from "@sequill/ui/utils/logo.ts";

interface LogoProps {
  /** Rendered size in CSS pixels. */
  size: number;
  className?: string;
}

/** The SequillDB mark on its ground tile, drawn from the same shapes as the app icons. */
export function Logo({ size, className }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      width={size}
      height={size}
    >
      <rect width={size} height={size} rx="112" fill="#0a0a0b" />
      {logoShapes().map((shape) => (
        <path key={shape.d} {...shape} />
      ))}
    </svg>
  );
}
