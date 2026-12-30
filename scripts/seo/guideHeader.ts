// The product's top bar for the static guide pages: the same places, order and controls as
// src/components/ProductControls.tsx, as plain HTML. src/guideHeader.ts makes the controls work.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Menu, Moon, Palette as PaletteIcon, Sun, UserRound, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { PRICING } from "../../src/lib/accessRules.ts";
import { nightColour } from "../../src/lib/nightColours.ts";
import { PALETTE_KEY, defaultPalette, workspacePalettes } from "../../src/lib/workspacePalettes.ts";
import { themeKey } from "../../shared/theme.ts";

const icon = (Icon: LucideIcon, size = 16, name?: string) => renderToStaticMarkup(createElement(Icon, { size, className: name, "aria-hidden": true }));
type Page = [href: string, name: string, current?: boolean];
const tabs: Page[] = [["/map", "Job Maps"], ["/?list=1", "Job List"], ["/tracker", "Job Tracker"], ["/auto-apply", "Auto Apply"], ["/jobs", "Directory"]];
const pages: Page[] = [["/guides", "Guides", true], ["/about", "About"], ["/pricing", "Pricing"]];
const link = ([href, name, current]: Page) => `<a href="${href}"${current ? ' aria-current="page"' : ""}>${name}</a>`;
const links = (list: Page[]) => list.map(link).join("");

type Palette = (typeof workspacePalettes)[number];
const colours = (p: Palette) => `--workspace-fill:${p.fill};--workspace-on:${p.on};--workspace-soft:${p.soft};--workspace-ink:${p.ink}`;
const night = (p: Palette) => `--workspace-fill:${p.fill};--workspace-on:${p.on};--workspace-soft:${nightColour(p.soft, "surface")};--workspace-ink:${nightColour(p.ink, "text")}`;
const choices = workspacePalettes.map((p) =>
  `<button type="button" data-palette="${p.id}" data-day="${colours(p)}" data-night="${night(p)}" aria-pressed="${p.id === defaultPalette}"><i style="background:${p.fill}"></i>${p.name}</button>`).join("");

/** Before the first paint: a signed-in reader never sees Sign in, and a muted one sees the muted mark. */
export const guideHeaderState = `<script>try{var d=document.documentElement.dataset;if(localStorage.getItem("ezjobs.auth"))d.member="";if(localStorage.getItem("ezjobs.sound")==="off")d.muted=""}catch{}</script>`;

export const guideHeader = `<header class="guide-nav"><a class="guide-brand" href="/" aria-label="EzJobs home"><img src="/ezjobs-mark.svg?v=gold-2" width="22" height="22" alt=""><span>EzJobs</span></a>`
  + `<nav class="guide-tabs" aria-label="Product navigation">${links(tabs)}</nav>`
  + `<nav class="guide-links" aria-label="More pages">${links(pages)}<a class="guide-unlock" href="/pricing">Unlock all roles from £${PRICING[0].price.toFixed(2)}</a></nav>`
  + `<div class="guide-tools">`
  + `<button type="button" popovertarget="guide-colours" aria-label="Choose workspace colour" title="Workspace colours">${icon(PaletteIcon)}</button>`
  + `<button type="button" id="guide-theme" data-key="${themeKey}" aria-label="Use dark theme" title="Use dark theme">${icon(Moon, 16, "is-day")}${icon(Sun, 16, "is-night")}</button>`
  + `<button type="button" id="guide-sound" aria-label="Mute interface sounds" title="Mute interface sounds" aria-pressed="true">${icon(Volume2, 16, "is-on")}${icon(VolumeX, 16, "is-off")}</button>`
  + `<a class="guide-sign" href="/login">Sign in</a>`
  + `<button type="button" class="guide-avatar" popovertarget="guide-account" aria-label="Open your account">${icon(UserRound, 18)}</button>`
  + `<button type="button" class="guide-more" popovertarget="guide-pages" aria-label="More navigation">${icon(Menu)}</button></div>`
  + `<div popover id="guide-colours" class="guide-panel" role="dialog" aria-label="Workspace colours" data-key="${PALETTE_KEY}"><strong>Make it yours</strong><div class="guide-swatches">${choices}</div></div>`
  + `<div popover id="guide-account" class="guide-panel" role="dialog" aria-label="Your account"><strong>Guest</strong>`
  + `<div class="guide-guest"><a class="guide-panel-main" href="/login?mode=signup">Create an account</a><a href="/login">Log in</a><a href="/pricing">See passes</a></div>`
  + `<div class="guide-member"><a href="/#account">Plan and account</a></div><a href="/privacy">Privacy and cookies</a></div>`
  + `<nav popover id="guide-pages" class="guide-panel" aria-label="All pages">${links([...tabs, ...pages])}</nav></header>`;
