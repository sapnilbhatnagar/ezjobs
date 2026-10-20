---
workflow: general-video
flow: automation
storyboard: no
message: "Find London roles on a map, then turn the right one into your next application"
destination: website-embed
aspect: 1920x1080
language: en
length: 24s
angle: product-flow
---

## Intent

Hero motion video for the EzJobs landing page. The EzJobs mascot travels across a stylised London map and pops out the companies hiring there and their roles, in the product's cluster design. Then the core flow: zoom in, roles pop up, filter the roles, prioritise one for application, and the role moves into the tracker with its next step. User request (19 October 2026): "make it amazing, landing page is what the users see first."

## Assets

- assets/google-sans-flex-latin.woff2 — the product's display/UI face.
- assets/{monzo,notion,linear,figma,stripe,deliveroo,datadog,spotify,anthropic,google}.svg — single-colour company marks already shipped by the product, tinted with each company's identity colour.

## Customizations

- Seamless loop: the final frame matches the first so `<video loop>` never jumps.
- Silent by design: the page autoplays muted, so there is no audio identity.

## Notes

- Product rules carry into the film: no arrows, chevrons, ticks or em dashes; the cursor is a round tap indicator, not an arrow pointer.
- Chrome is white glass; the teal fill (#00ccbc) with dark teal labels is the only action colour. Company logos keep their own colours.
- Roles and salaries shown are illustrative product UI, not claims about live openings.
- Decisions taken under the just-build-it signal: route general-video (custom loop, not a site capture), 24s, 16:9, no storyboard pause.
