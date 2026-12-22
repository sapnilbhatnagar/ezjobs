import { themed, type ColourJob } from "./nightColours";
import { defaultPalette, workspacePalettes } from "./workspacePalettes";
const brand = workspacePalettes.find((p) => p.id === defaultPalette)!;

// Shared web interpretation of Apple materials and Material 3 Expressive.
export const surfaces = {
  canvas: "#efe7da",
  paper: "#ffffff",
  subtle: "#efe7da",
  edge: "#d6c8b6",
  selectedEdge: "#998263",
  ink: "#292a24",
  secondary: "#655f54",
} as const;
export const actions = { primary: brand.ink, hover: brand.deep, on: brand.on } as const;
export const motion = {
  // Custom fast spring, tuned from the supplied Material motion-theming example.
  press: { stiffness: 3000, damping: 1 },
  release: { stiffness: 1400, damping: 0.6 },
  // Official web conversion curves from Material 3's motion specs.
  fast: { duration: 350, ease: "cubic-bezier(.42,1.67,.21,.9)" },
  standard: { duration: 500, ease: "cubic-bezier(.38,1.21,.22,1)" },
  slow: { duration: 650, ease: "cubic-bezier(.39,1.29,.35,.98)" },
  effects: { duration: 150, ease: "cubic-bezier(.31,.94,.34,1)" },
} as const;
export const systemFont =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
export const displayFont = `AdminSans, ${systemFont}`;
export const cssDesignTokens = (night: boolean) => {
  const at = (colour: string, job: ColourJob) => themed(night, colour, job);
  return {
  "--workspace-accent": brand.accent,
  "--workspace-fill": brand.fill,
  "--workspace-on": brand.on,
  "--workspace-ink": at(brand.ink, "text"),
  "--workspace-deep": at(brand.deep, "text"),
  "--workspace-soft": at(brand.soft, "surface"),
  "--workspace-glow": brand.glow,
  "--workspace-edge": at(brand.edge, "line"),
  "--accent": at(actions.primary, "text"),
  "--accent-dark": at(actions.hover, "text"),
  "--canvas": "var(--folio-bg)",
  "--surface": at(surfaces.paper, "surface"),
  "--surface-subtle": "var(--folio-bg)",
  "--tile-edge": at(surfaces.edge, "line"),
  "--tile-selected-edge": at(surfaces.selectedEdge, "line"),
  "--text-main": at(surfaces.ink, "text"),
  "--text-secondary": at(surfaces.secondary, "text"),
  "--font-display": displayFont,
  "--motion-fast": `${motion.fast.duration}ms`,
  "--motion-spatial-fast": motion.fast.ease,
  "--motion-default": `${motion.standard.duration}ms`,
  "--motion-spatial-default": motion.standard.ease,
  "--motion-effects": `${motion.effects.duration}ms`,
  "--motion-effects-ease": motion.effects.ease,
  };
};
