// The ground the map is drawn on.
//
// Reported as "the existing map u are using is a bit low quality". It was
// Esri's World Street Map on every screen, with no way to change it. That map
// is built for driving: salmon carriageways, a green route shield every other
// block, a beige ground. On a screen whose content is a scatter of company
// pins it is noise competing with the thing the reader came for, and at London
// zoom the shields outnumber the pins several times over.
//
// Four grounds now, because "better" is not one answer. Dark is the default
// since 2026-09-23, when the owner asked for the module in the product's dark
// theme: Esri's Dark Gray Canvas is a cartographic map drawn dark on purpose,
// with its place names as a separate layer, which is a different thing from
// the street map graded to near-black that was tried and reverted on
// 2026-09-04 because you could no longer tell Soho from Southwark. On this
// ground you can, and the violet pins are the brightest thing on it. Clean is
// the light data map: muted streets, real place names, nothing shouting.
// Detailed is the old ground, kept because someone working out which side of
// a road an office sits on genuinely wants it. Satellite is for looking at the
// actual building.
//
// EVERY PROVIDER HERE WAS VERIFIED BY LOOKING AT A TILE. That is not a figure
// of speech and it is not optional. Two keyless providers fail by returning a
// perfectly valid image: CARTO's rastertiles answer 200 with "API KEY
// REQUIRED" printed diagonally across the map, and tile.openstreetmap.org
// answers 200 with an "Access blocked" notice. A curl status check passes for
// both. Fetch a tile, open it, look at it.
//
// Esri's ArcGIS Online basemaps need no key at this endpoint and no
// registration. They take {z}/{y}/{x}, which is not the order everything else
// in the world uses; reversing it yields tiles that load and show the wrong
// piece of the planet.
//
// Pure, and imported by a client component: nothing here may read the
// environment or reach a server module.

const ESRI = "https://services.arcgisonline.com/ArcGIS/rest/services";

export type BasemapId = "dark" | "clean" | "detailed" | "satellite";

export interface Basemap {
  id: BasemapId;
  /** What the control says. */
  label: string;
  /** One line, for the control's title attribute. */
  blurb: string;
  /** Tile template. {z}/{y}/{x}, Esri's order. */
  url: string;
  /** Place names drawn over the ground, for a ground whose labels ship as a
   *  separate layer. Same order as `url`. */
  labels?: string;
  attribution: string;
  /** How much colour to leave in the ground.
   *
   *  The module's accent has to stay the most saturated thing on screen or a
   *  hiring pin stops being findable, so a colourful ground is graded down.
   *  Imagery is exempt: a desaturated aerial photograph is just a worse
   *  photograph, and it has no colour competing with a pin anyway. */
  saturate: number;
  /** Whether a marker label needs a scrim to stay readable on this ground. */
  dark: boolean;
  /** Deepest level this service publishes. Asking past it returns nothing. */
  maxZoom: number;
  /** Whether to draw one zoom level deeper and scale to half on a high-density
   *  screen.
   *
   *  These services publish 256px tiles and no @2x variant, so this is the only
   *  way to get a crisp map on a retina display. It is also only ever right for
   *  imagery. A cartographic ground has its label sizes DESIGNED for the zoom
   *  they are drawn at, and overzooming renders zoom 14's labels at half size
   *  on a zoom 13 view: twice the density at half the point size, which is a
   *  sharper map that is harder to read. Tried on the clean ground on
   *  2026-09-15 and it was visibly worse, so it stays where there is no
   *  lettering to shrink. */
  overzoom: boolean;
}

export const BASEMAPS: readonly Basemap[] = [
  {
    id: "dark",
    label: "Dark",
    blurb:
      "A dark map with place names, in the product's own theme. The pins are the brightest thing on it.",
    url: `${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    attribution: "Esri, HERE, Garmin, OpenStreetMap contributors",
    // Already grey: there is no colour in it to compete with a pin.
    saturate: 1,
    dark: true,
    // Esri publishes this canvas to level 16. Level 17 answers 200 with a
    // blank placeholder, so the map draws 16 and scales it past that.
    maxZoom: 16,
    overzoom: false,
  },
  {
    id: "clean",
    label: "Clean",
    blurb: "Muted streets and place names. The pins are the content.",
    labels: `${ESRI}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    url: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    attribution: "Esri, HERE, Garmin, OpenStreetMap contributors",
    // Barely graded: this ground is already quiet, and taking more out of it
    // starts to lose the parks and water that tell you where you are.
    saturate: 0.85,
    dark: false,
    maxZoom: 16,
    overzoom: false,
  },
  {
    id: "detailed",
    label: "Streets",
    blurb: "Every road named and classified. Good for pinning down an address.",
    url: `${ESRI}/World_Street_Map/MapServer/tile/{z}/{y}/{x}`,
    attribution: "Esri, HERE, Garmin, OpenStreetMap contributors",
    saturate: 0.62,
    dark: false,
    maxZoom: 17,
    overzoom: false,
  },
  {
    id: "satellite",
    label: "Satellite",
    blurb: "Aerial imagery. See the building.",
    url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
    attribution: "Esri, Maxar, Earthstar Geographics",
    saturate: 1,
    dark: true,
    maxZoom: 17,
    // Nothing on an aerial photograph is lettered, so there is no label size to
    // ruin and a doubled pixel density is pure gain.
    overzoom: true,
  },
] as const;

export const DEFAULT_BASEMAP: BasemapId = "clean";

export const BASEMAP_KEY = "ezjobs.geo.basemap";

const BY_ID = new Map(BASEMAPS.map((b) => [b.id, b]));

export function isBasemap(value: unknown): value is BasemapId {
  return typeof value === "string" && BY_ID.has(value as BasemapId);
}

/** Coerce a stored or user-supplied id onto a real basemap. A map that draws
 *  nothing because a preference went stale is the worst outcome here. */
export function basemapFor(value: unknown): Basemap {
  return (
    (isBasemap(value) ? BY_ID.get(value) : undefined) ??
    BY_ID.get(DEFAULT_BASEMAP)!
  );
}

function fill(template: string, z: number, x: number, y: number): string {
  return template
    .replace("{z}", String(z))
    .replace("{y}", String(y))
    .replace("{x}", String(x));
}

export function tileTemplate(
  basemap: Basemap,
  z: number,
  x: number,
  y: number,
): string {
  return fill(basemap.url, z, x, y);
}

/** The label pass for a tile, when this ground has one. */
export function labelTemplate(
  basemap: Basemap,
  z: number,
  x: number,
  y: number,
): string | null {
  return basemap.labels ? fill(basemap.labels, z, x, y) : null;
}
