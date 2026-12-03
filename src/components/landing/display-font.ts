import { Bebas_Neue } from "next/font/google";

// Bebas Neue ships one weight (400); Latin subset only: the one file the headings need.
const bebasNeue = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--font-display" });

/**
 * Declares --font-display (Bebas Neue) for the landing-styled pages; put it on
 * the page's `.ln` root. landing.css sets it on .ln-name, .ln-display and
 * .ln-heading. Only the variable, not the font's className, which would also pin
 * font-weight to 400.
 */
export const displayFontVariable = bebasNeue.variable;
