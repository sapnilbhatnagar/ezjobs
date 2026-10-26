import { defaultPalette, workspacePalettes } from "./workspacePalettes";
const brand = workspacePalettes.find((p) => p.id === defaultPalette)!;

// Shared web interpretation of Apple materials and Material 3 Expressive.
export const surfaces = {
  canvas: "#fafaf8",
  paper: "#ffffff",
  subtle: "#f4f4f1",
  edge: "#e1e1dc",
  selectedEdge: "#bdbdb6",
  ink: "#242426",
  secondary: "#626260",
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
export const displayFont = `"Google Sans Flex", ${systemFont}`;
export const cssDesignTokens = {
  "--workspace-accent": brand.accent,
  "--workspace-fill": brand.fill,
  "--workspace-on": brand.on,
  "--workspace-ink": brand.ink,
  "--workspace-deep": brand.deep,
  "--workspace-soft": brand.soft,
  "--workspace-glow": brand.glow,
  "--workspace-edge": brand.edge,
  "--accent": actions.primary,
  "--accent-dark": actions.hover,
  "--canvas": surfaces.canvas,
  "--surface": surfaces.paper,
  "--surface-subtle": surfaces.subtle,
  "--tile-edge": surfaces.edge,
  "--tile-selected-edge": surfaces.selectedEdge,
  "--text-main": surfaces.ink,
  "--text-secondary": surfaces.secondary,
  "--font-display": displayFont,
  "--motion-fast": `${motion.fast.duration}ms`,
  "--motion-spatial-fast": motion.fast.ease,
  "--motion-default": `${motion.standard.duration}ms`,
  "--motion-spatial-default": motion.standard.ease,
  "--motion-effects": `${motion.effects.duration}ms`,
  "--motion-effects-ease": motion.effects.ease,
} as const;
