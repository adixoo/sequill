import { useMediaQuery } from "@sequill/ui/hooks/use-media-query.ts";

/** Whether the screen is narrower than Tailwind's `md`. */
export const useIsMobile = (): boolean => useMediaQuery("(max-width: 767px)");
