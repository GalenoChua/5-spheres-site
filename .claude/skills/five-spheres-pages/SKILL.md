---
name: five-spheres-pages
description: Build or redesign a page on 5spheresofempathy.com. Use for any new page, any page rebuild, and above all for functional pages (buy, pass, redeem, forms, booking, anything a reader uses rather than reads). Sets the look (minimal, clean, animated only on change), the copy (labels, not sentences), the parts kit in /ui.css, and the checks to run before a PR.
---

# Building 5 Spheres pages

G's brief, 18 Dec 2026: **minimal, functional, animated, clean.** The first pass-page
mockup was rejected as "too poetic". That is the failure this skill exists to prevent:
pages that talk to the reader when they should just show them where they stand and
what to press.

## First decide which kind of page it is

| Kind | Examples | Rule |
|---|---|---|
| **Tool page** | /buy/, /my-pass/, /redeem/, forms, booking, results | Use `/ui.css`. Everything in this file applies in full. |
| **Content page** | /coaching/, /skilldrills/, event pages, the book | Keep `styles.css` and the README voice rules. Prose is right there. Borrow the motion and QA rules from here, not the terse copy. |

If a page is both (a sales page with a checkout), the top half is content and the part
where the reader acts is a tool. /buy/ is the model.

## Copy on tool pages

1. **Labels, not sentences.** "Booked", "1 drill to book", "Tue 12 Jan, 12:00". If a line
   would start with "I'll", "You can", "This is", "Here you", cut it or make it a label.
2. **State first.** The title says where the reader stands: "1 skill drill to book",
   "Booked", "Payment received", "Code not found". No greetings, no "Hi Galeno".
3. **One line of help at most per panel**, and only when the reader would otherwise be
   stuck. Never explain what the page already shows (G's voice ruling, 18 Dec 2026).
4. **Buttons are verb + object**: "Book 12 Jan", "Copy link", "Use code". Never "Submit",
   "Continue", "Click here".
5. **Numbers and dates over words.** Dates as `Tue 12 Jan`, times in the reader's own zone
   with the published zone underneath in grey (`12:00 your time` / `18:00 ICT`).
6. **Hide zeros.** A stat or row with nothing in it is not shown. "0 coaching sessions"
   on a drill pass is noise.
7. Still true from the README: no em dashes, no buzzwords, no performative warmth.

Before and after, from the pass page:

| Rejected | Use |
|---|---|
| "Hi Galeno, your skill drill is ready to book" | "1 skill drill to book" |
| "A gift, worth one place on a live skill drill." | pill: `Gift` |
| "I'll email the calendar invite and the video link to you before the day." | row: `Invite` / `By email, before the day` |
| "This link is the only way back here, so save it now." | label `Your link` + `Copy link` button |
| "Can't make this date? Message me and I'll tell you the next one." | quiet button `Other dates` (opens WhatsApp) |

## Layout on tool pages

- Load `/styles.css`, then `/ui.css`. Keep the site nav and footer. **No dark hero band**:
  the title sits on the paper background inside `.ui`.
- One column, `max-width: 640px`. On a phone everything stacks and buttons go full width
  (ui.css does this).
- **Order:** title and pill → the one primary panel (`.ui-panel.primary`) holding the next
  action → Balance → the one offer (`.ui-offer`, finished states only) → `details.ui-more` for history.
- **One primary button per screen.** Everything else is `.ui-btn.quiet` or `.ui-link`.
- Containers are `.ui-panel` only. Hairline border, 12px radius, no shadow.
- Scan data goes in `.ui-rows` (label left, value right), not in sentences.
- Colours come from the tokens in `styles.css` (`--ink`, `--paper`, `--paper-warm`,
  `--ember`, `--line`, `--muted`) plus `--ok` in ui.css. Ember is for focus and hover only,
  not for text on paper: it fails contrast.

## Balance: always visible on a pass or account page

Every page that holds something for the reader shows a **Balance** panel, in
`.ui-rows`, straight after the primary panel. One row per thing they hold:

| Row | Shows |
|---|---|
| `Skill drills` | number left to book, 0 included once they have held one |
| `Coaching sessions` | number left, same rule. Hide a type they have never held |
| `Booked` | count of upcoming bookings, each one linked to its date |
| `Gift code` | the code and its value left, only on a gift pass |
| `Monthly place` | `Renews 1 Feb` or `Ends 31 Jan`, only on a coaching month |

If every count is 0, show one row, `Nothing left to book`, and let the offer below do
the work.

## Upsell: one offer, after the job is done

Every tool page that ends in a finished state (booked, paid, redeemed) carries **one**
offer, in `.ui-offer`, below the balance. Never more than one, never above the primary
action, never on the confirm step, never while something is loading.

- The offer's button is outlined (`.ui-offer .ui-btn`), never filled: the page already has its one primary button.
- The offer is a **named product with its price** from `_catalog.mjs`, and a button that
  opens `/buy/?p=<product id>` with that product already chosen.
- Copy is the product line from the /buy/ cards, cut to a label. No "Why not…", no "You
  might also like".
- Pick it by what the reader holds now, the next step up:

| Reader holds | Offer |
|---|---|
| A drill (bought or gifted), booked | `Coaching, one month`, €600 a month, `coaching_month` |
| A drill, still to book | none yet. Booking comes first |
| A single coaching session | `Coaching, one month`, `coaching_month` |
| A coaching month | `Gift a skill drill`, €50, `gift_drill` |
| A gift card with value left | none. The primary action is to use it |

Prices are never typed into a page. Read them from the catalog response, as /buy/ does.

## Motion

Animate **a change of state**, never decoration.

| When | Use | Time |
|---|---|---|
| Page content arrives | `.ui-in` on each panel (staggered 40ms) | 240ms |
| Waiting on the server | `.ui-skel` in the shape of what is coming | until loaded |
| Button working | `aria-busy="true"` on the button (spinner, disabled) | until done |
| Something is done | `.ui-done` tick that draws itself | 360ms |
| Small confirmation ("Link copied") | `.ui-toast.show`, remove after 2s | 240ms |
| An action that cannot be undone | `.ui-confirm`: first tap sets `data-step="ask"`, second tap commits | 240ms |

No parallax, no scroll-triggered reveals, nothing that loops except a spinner or
skeleton. `prefers-reduced-motion` is handled in ui.css; do not override it.

Booking a place, paying, redeeming a code and cancelling are **always** `.ui-confirm`.
G pressed Book on a test pass by accident on 18 Dec, which is why.

## Skeleton to start from

```html
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/ui.css">
...site nav...
<main class="ui">
  <span class="ui-pill">Gift</span>
  <h1 class="ui-title">1 skill drill to book</h1>
  <p class="ui-meta">Pass 6Y3N-TEE8-FWFZ</p>

  <section class="ui-panel primary ui-in">
    <div class="ui-event"><h2>Letting Someone Go</h2>
      <div class="ui-when">Tue 12 Jan, 12:00 to 14:00 your time</div>
      <div class="ui-sub">18:00 to 20:00 ICT · 2 hours · live online</div></div>
    <div class="ui-confirm ui-actions">
      <button class="ui-btn" data-ask>Book 12 Jan</button>
      <div class="ui-confirm-ask"><button class="ui-btn">Confirm</button><button class="ui-btn quiet" data-cancel>Cancel</button></div>
    </div>
  </section>
  ...
  <details class="ui-more"><summary>History</summary>...</details>
</main>
<div class="ui-toast" role="status" aria-live="polite"></div>
```

## Checks before the PR

Run all of them and report the numbers, not "looks good":

1. **Screenshots** at 1280 and 390 wide, every state the page has (loading, empty, ready,
   done, error). Send them to G.
2. **axe-core**: zero violations.
3. **Keyboard**: every action reachable by Tab, focus ring visible, confirm step usable.
4. **Reduced motion** on: nothing moves, nothing is hidden.
5. **Copy check** on visible text: no em dashes, no sentence starting "I'll"/"You can"/
   "This is" on a tool page, no line explaining what the page shows, every button verb +
   object.
6. Times shown in the reader's zone are computed from `startsUtc`, never hard-coded.

## Working rules (unchanged)

Branch, PR, preview, screenshots. G merges, and merging deploys. Nothing on a page sends
an email or publishes anything without G's go. Prices only from
`netlify/functions/_catalog.mjs`. Placeholder and flag anything missing; do not invent.
