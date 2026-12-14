# Step 11 palette: Indigo, Violet and Teal on Midnight

Builds on the Step 10 system; layout and type are unchanged.

- **Brand gradient** indigo #4f46e5 → #6d4aed → violet #8b5cf6 (`bg-brand`, `btn-brand`). Used for primary buttons, the logo, step badges, the "New" pill and progress lines.
- **Headline accent** `text-brand`: indigo → violet → teal gradient text on the key phrase only.
- **Secondary** teal (teal-500/600) for "live", success and check marks. Amber stays for warnings and "changed" values.
- **Midnight** #0b1020 with indigo/violet/teal glows (`.midnight`) for the product tour band and the final CTA, giving the page a light, dark, light rhythm.
- **Mist** (`.mist`): a faint indigo-tinted wash for alternating sections (AI assistants, FAQ).
- **Hero aurora** (`.aurora`): three soft radial lights behind the hero.
- Example cards: one hue each (indigo-violet, sky-teal, violet-fuchsia, teal-emerald) on the top bar and icon chip; Play buttons stay neutral.
- Dark neutrals are deeper navy (zinc-950 #080c17, 900 #111829).

# Flow design system (Step 10: professional)

Rahul rejected the expressive directions (transit map, chalkboard, notebook, level map) and asked for
something professional with strong UI/UX. Current system:

- **Type:** Inter (UI and headings, semibold, tight tracking), JetBrains Mono for code.
- **Colour:** neutral slate greys (Tailwind `zinc` remapped), one accent: indigo `#444CE7` (`indigo-600`).
  White page, `zinc-50` alternate sections, soft yellow highlight only for the "why" sentence.
- **Surfaces:** 1px hairline borders, 12-16px radius, soft layered shadows. No hard offset shadows.
- **Current step marker:** white dot with an accent ring and halo. Travelled = accent, ahead = grey.
- **Landing flow:** hero (what it is + live demo) → topics strip → How it works (3 steps) → Product tour
  (annotated player screenshot) → Try it → AI assistants (MCP in plain words + animated chat) → Examples →
  FAQ → final call to action.
- **Motion:** only where it explains something (hero demo, tour, chat), paused off screen, and replaced by
  the finished state under "reduce motion".

---

Earlier direction, kept for reference:

# Flow design system: "wayfinding for ideas"

Built with the frontend-design skill. Subject: a tool that turns code, repos and topics into
a walkthrough you play stop by stop. Audience: developers and students stuck on a hard idea.
Primary job of the landing page: get someone to paste something and press Explain.

## Concept
A walkthrough is a route through an idea. Flow borrows the visual language of transit maps
and road signage: thick coloured lines, round stops, one bright "you are here" marker, and a
signage typeface. It comes from the product's own metaphor (steps through a flow), not from
a generic dev-tool kit.

## Colour
| Name | Light | Dark | Role |
|---|---|---|---|
| Paper | #F5F7F8 | #0E151D | page background (cool, not cream) |
| Ink | #16202B | #E6ECF2 | text, the primary button |
| Route blue | #1450F0 | #5B8CFF | lines you have travelled, links, active parts |
| Signal yellow | #FFC531 | #FFC531 | "you are here": the current stop, the why-sentence |
| Junction green | #0E9F6E | #34D399 | correct answers, responses |
| Rail grey | #C3CAD2 | #36404C | lines not travelled yet, hairlines |

Implementation: Tailwind's `zinc` and `indigo` scales are remapped in `globals.css` to the
slate "ink/rail" scale and the route-blue scale, so every existing class follows the system.

## Type
One family: **Overpass** (open-source descendant of Highway Gothic, the US road-sign face) for
all text, **Overpass Mono** for code and live state. Scale: 12 / 14 / 16 / 18 / 24 / 36 / 60.
Headlines heavy (800) with tight tracking; body 16-17px at 1.55.

## Layout
Left-aligned throughout. Landing order: hero (headline + live route demo) → Explain box →
"How a walkthrough works" drawn as a real route with three stops (it is a sequence) →
examples as four lines → what you can do (plain two-column list) → use with AI → footer.

## Principles
- Spend boldness once: the hero route demo (6px lines, round stops, yellow marker).
  Everything else is quiet: hairlines, few shadows, radius by role (stops round, panels 12px).
- Lines mean progress. Blue = travelled, grey = still ahead, yellow = where you are, in both
  the landing demo and the viewer's step timeline.
- No caps eyebrows, no arrows appended to buttons, no decorative numbering, no gradient washes.

## Review against the brief (what changed)
- First instinct was a blueprint grid with indigo accents. That is the default dev-tool look,
  so it became the transit-map idea, which comes from "steps through a flow".
- The "problem" card row was cut: three identical cards that restated the headline.
- The indigo SaaS kit (one radius, soft shadow on every card) was replaced by hairline panels.
