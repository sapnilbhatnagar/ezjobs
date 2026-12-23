// Makes the top bar of the static guide pages work like the product's own (scripts/seo/guideHeader.ts
// writes it). It shares the saved choices with the app and loads none of the app's code.
const byId = (id: string) => document.getElementById(id);
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Keep the choice for this visit. */
  }
};
const label = (button: HTMLElement, text: string) => {
  button.title = text;
  button.setAttribute("aria-label", text);
};
// The order of the picture sheet in public/avatars, as in src/lib/avatars.tsx.
export const portraits = ["amber", "sage", "copper", "slate", "clay", "ochre"];

export function mountGuideHeader() {
  const root = document.documentElement;
  const theme = byId("guide-theme"), sound = byId("guide-sound"), colours = byId("guide-colours"), account = byId("guide-account");
  if (!theme || !sound || !colours || !account) return;
  const choices = [...colours.querySelectorAll<HTMLElement>("[data-palette]")];
  const paint = () => {
    const night = root.dataset.theme === "night";
    const saved = read(colours.dataset.key!);
    const chosen = choices.find((choice) => choice.dataset.palette === saved);
    // The page's own style already holds the default colour.
    if (chosen) root.style.cssText = chosen.dataset[night ? "night" : "day"]!;
    for (const choice of choices) if (chosen) choice.setAttribute("aria-pressed", String(choice === chosen));
    label(theme, night ? "Use light theme" : "Use dark theme");
    const on = !("muted" in root.dataset);
    label(sound, on ? "Mute interface sounds" : "Turn on interface sounds");
    sound.setAttribute("aria-pressed", String(on));
  };
  theme.addEventListener("click", () => {
    const night = root.dataset.theme !== "night";
    if (night) root.dataset.theme = "night";
    else delete root.dataset.theme;
    save(theme.dataset.key!, night ? "night" : "day");
    paint();
  });
  sound.addEventListener("click", () => {
    const mute = !("muted" in root.dataset);
    if (mute) root.dataset.muted = "";
    else delete root.dataset.muted;
    save("ezjobs.sound", mute ? "off" : "on");
    paint();
  });
  for (const choice of choices) choice.addEventListener("click", () => {
    save(colours.dataset.key!, choice.dataset.palette!);
    paint();
  });
  let user: { email?: string; user_metadata?: { avatar?: string } } | undefined;
  try {
    user = JSON.parse(read("ezjobs.auth") ?? "null")?.user;
  } catch {
    /* Shown as a guest. */
  }
  const pill = document.querySelector<HTMLElement>(".guide-avatar")!;
  const portrait = portraits.indexOf(user?.user_metadata?.avatar ?? read("ezjobs.avatar") ?? "");
  if (user?.email) account.querySelector("strong")!.textContent = user.email;
  if (portrait >= 0) {
    pill.textContent = "";
    pill.style.background = `url("/avatars/portraits.webp") ${(portrait % 3) * 50}% ${portrait > 2 ? 100 : 0}% / 300% 200%`;
  } else if (user?.email) pill.textContent = user.email[0]!.toUpperCase();
  paint();
}
