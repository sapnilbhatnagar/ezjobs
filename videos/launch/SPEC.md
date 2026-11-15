# SPEC: EzJobs launch film, "Walk the map"

GOAL:    A job seeker thinks "I can see who is hiring near me, and keep track of it", and opens ezjobs.company.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps.
TIME:    42 s x 30 = 1260 frames. Music 116 BPM: a beat is 15.5 frames, a bar 2.069 s. Bars used:
         8.30 arrival, 14.51 the lift (the company opens), 20.72 Top pick, 26.92 the drop on Applied,
         29.0 voices, 35.2 second city, 38.0 the final hit (the mark).
LOOK:    The product is the look. Ground: the real map (light, #f5f5f7 land) and white panels; space
         around the globe is the only dark. Ink #1d1d1f; accent #22d3ee on one word or control per shot.
         Display: Google Sans Flex 640, 76 px (7% of height), -3% tracking; small lines 34 px 520.
         Titles sit on solid white plates with 28 px radius (the product's own capsule), shadow
         0 18px 50px rgba(29,29,31,.18); over the globe they are white type with no plate.
         No grain, no vignette, no glow.
OBJECTS: The real product screens (recorded, never redrawn). The character: a round charcoal body,
         two big white eyes with charcoal pupils, a cyan nose, holding a white map pin with a
         briefcase; 190 px tall, contact shadow 0.25 opacity. Message bubbles for the quotes: cyan
         fill, charcoal text, a tail, the person's name beneath. The mark: the map-and-eyes tile.
MOTION:  Enter expo.out 0.5 s; camera power2.inOut; exits power3.in at 55% of the entrance.
         Character hops: 0.42 s per hop, squash 0.82 on landing, eyes lead the body by 3 frames.
         Titles: per word, blur 8 px to 0 and opacity in 4 frames, 2 frames apart; then dead still.
SHOTS:   0-8.3    globe turns, then dives to London (real map). "Your next job" / "is on this map."
         8.3-9.6  the city arrives with its chrome. "Every company hiring. Pinned where it works."
         9.6-14.5 the map walks in closer; the character hops across to a group and opens it.
         14.5-18.6 it taps a company: the camera comes down to the street, roles fan out. "Tap a company. See its newest roles."
         18.6-22.8 punch in on the sheet; Top pick lands on the bar. "Make the good ones Top picks."
         22.8-29.0 the tracker rises; the card is carried to Applied. "Track every application."
         29.0-35.2 four early users, one bubble per beat pair. "Early users say"
         34.8-38.0 the quotes whip away; the character taps Manchester in the city menu. "London. Manchester. More cities on the way."
         38.0-42.0 the character leaps, an iris opens from it, it lands as the mark's face on the hit; "ezjobs." wipes in; "Explore free at ezjobs.company".
BANNED:  (after review) a character standing on a title or on the result it just made; blank map frames mid-dive.
         dark void with floating UI; glow, particles; mesh gradients; glass cards; everything fading
         and sliding up; text that moves while read; three cards in a row; docked logo; invented UI;
         invented numbers or quotes; arrows, chevrons, ticks and em dashes (product rule).
QA:      t=1.5 title readable over the globe; t=8.6 the product chrome is in; t=15.5 roles beside the pin;
         t=21 the Top pick is filled; t=27.5 the card sits in Applied; t=32 quotes readable at phone
         width; t=40 the mark, name and address centred and still.

## Second cut (16 November 2026): 1.2x and a graphics layer

TIME:    35 s x 30 = 1050 frames. Everything above is played 1.2x faster: divide its seconds by 1.2.
         Music at 139 BPM: a bar is 1.724 s. Arrival 6.92, the lift 12.09, Top pick 17.27, voices 24.17,
         second city 29.3, the final hit 31.67. Clip starts are frame-aligned in index.html.
ADDED:   fx.html, authored in film seconds. 3.75 to 6.8 the live count on a white plate, bottom left
         (numerals 176 px, counting 1.55 s, power2.out, then still); a cyan ring (140 px, 0.5 s) on each of
         the six taps; 17.56 to 19.05 the licence card outlined in cyan with the rest dimmed 30% and the
         plate "Visa sponsors, badged." where the Top pick title stood.
SOUND:   pop on things that land (count, group, Top pick, drop, each message; three pitches in rotation),
         click on the guide's taps, a short whoosh on the camera coming down, the tracker rising and the
         whip to Manchester, one long whoosh under the dive, a riser into a bass impact on the mark.
         Each peak one frame after its picture. Music 0.71, effects 0.27 to 0.67.
BANNED:  italics (founder, 16 November); the count and spotlight must never cover the Top pick button or
         the licence wording.
