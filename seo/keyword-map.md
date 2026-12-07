# Keyword and intent map

Phase 1 of the GEO and SEO plan G filed on 7 December 2026, the step every later
phase depends on. Written against the repo at commit `f69d725`, read 7 December
2026, 10:21 UTC. **No page was changed in this pass.** This file records what each
target term should aim at and what exists today, so that the tagging work and the
content work both read from one list instead of two.

The voice rules in `CLAUDE (1) howlegit site readme.md` govern the copy this map
proposes, not the map itself. Tables are here because the brief asks for one row
per term.

## What this map is, and what it is not

It is a decision record: intent, the page meant to carry the term, the state of
that page today, and whether the term's counterpart page exists in the other
language.

It carries no search volume and no difficulty score, because nothing in this repo
or in the build container can measure either. Google Search Console status for
5spheresofempathy.com is still one of G's open items, so there is no impression
or position data to read. The rankability column is therefore a judgment with its
reason stated, not a number. Where a number is needed before a term is worth a
page, the map says so.

## The measurement this map rests on

Counted across all 73 HTML files in the repo on 7 December 2026:

| Term | Occurrences | Where |
|---|---|---|
| `trener empatii` | 5 | `pl/index.html` only |
| `trener przywództwa` | 0 | nowhere |
| `szkolenie z empatii` | 0 | nowhere |
| `szkolenie liderskie` | 0 | nowhere |
| `warsztaty empatii dla firm` | 0 | nowhere |
| `mówca empatia` | 0 | nowhere |
| `najlepszy trener empatii` | 0 | nowhere |
| `najlepszy trener przywództwa` | 0 | nowhere |
| `empathy trainer` | 0 | nowhere |
| `empathy workshop` | 0 | nowhere |
| `leadership trainer` | 1 | `index.html`, inside the Person schema |
| `empathy keynote speaker` | 0 | nowhere |

Supporting counts: `Poland` 9 times across 8 pages, mostly biography.
`Warszaw*` 10 times, all on `pl/index.html`. `hreflang` on 2 pages, `/` and
`/pl/`, which are paired with each other correctly. One Polish page exists.
`content/field-notes/pl/` still does not exist, against three files in `en/`.

So ten of the twelve terms have nothing on the site to rank. This is an entry
problem before it is a ranking problem, and it is why Phase 1 is a map rather
than a tuning exercise.

## The page structure the map assumes

Four commercial surfaces, each with a counterpart in the other language. Three of
the seven exist.

| Surface | English | Polish | State |
|---|---|---|---|
| Entity and landing | `/` | `/pl/` | both exist, paired with hreflang |
| Corporate training | `/workshops/` | `/pl/warsztaty-dla-firm/` | neither exists |
| Keynote and speaking | `/speaking/` | `/pl/prelegent/` | English exists, Polish does not |
| One to one | `/coaching/` | `/pl/coaching/` | English exists, Polish does not |

The corporate training surface is the gap that matters most. Today `/speaking/`
carries talks, workshops and roundtables in one page, so the page that should
answer a company looking for empathy training is also the page answering an event
producer looking for a keynote. Those are different buyers and the brief's own
rule against mixing products applies.

Sibling terms share a page when they share intent and audience. One page per term
would produce four near-identical thin pages, which is the pattern Google demotes
and the brief's section 0 warns against.

## Polish terms, from G's list

| Term | Intent | Target page | Page today | English counterpart |
|---|---|---|---|---|
| `trener empatii` | commercial | `/pl/` | exists, phrase in the title and five times in the body | `/` exists, phrase absent in English form |
| `trener przywództwa` | commercial | `/pl/` | exists, but only as part of "empatii i przywództwa", never as this phrase | `/` exists |
| `szkolenie z empatii` | commercial | `/pl/warsztaty-dla-firm/` when built, `/pl/` until then | the landing page has one section on company training, no dedicated page | `/workshops/` not built |
| `szkolenie liderskie` | commercial | `/pl/warsztaty-dla-firm/` when built, `/pl/` until then | nothing | `/workshops/` not built |
| `warsztaty empatii dla firm` | commercial, highest buying intent of the Polish set | `/pl/warsztaty-dla-firm/` | nothing, the enquiry runs through a mailto on `/pl/` | `/workshops/` not built |
| `mówca empatia` | commercial | `/pl/prelegent/` | nothing. `prelegent` appears twice on `/pl/`, `mówca` nowhere | `/speaking/` exists |
| `najlepszy trener empatii` | commercial, best-of | `/pl/` plus off-site work, see below | nothing | no English equivalent in G's list |
| `najlepszy trener przywództwa` | commercial, best-of | `/pl/` plus off-site work, see below | nothing | no English equivalent in G's list |

Two notes a native reviewer should settle before any of this becomes copy.

`mówca empatia` is not how a Polish buyer types a query. The natural forms are
`mówca motywacyjny` and `prelegent` with a topic, and the brief's own instruction
is to research real terms. The term stays in the map because G listed it, with the
research question attached rather than answered.

The `najlepszy` pair cannot be won by claiming it. Best-of queries are answered by
third-party listicles, directories and, in AI answers, by whoever the web talks
about. A page calling G the best empathy trainer in Poland would also breach the
voice rules, which forbid the corporate register, and would read as a claim
rather than evidence. The honest route for both terms is the off-site and entity
work in section 5 of G's note, supported by FAQ content on the Polish surfaces
that answers how to choose a trainer. Treat them as outcomes of the entity work,
not as page targets.

## English terms, from G's list

| Term | Intent | Target page | Page today | Polish counterpart |
|---|---|---|---|---|
| `empathy trainer Poland` | commercial | `/workshops/` when built, `/speaking/` until then | `/speaking/` names talks, workshops and roundtables, never the word trainer, and names Poland once inside a list of places G has spoken | `/pl/warsztaty-dla-firm/` not built |
| `empathy workshop Warsaw` | commercial | `/workshops/` | nothing. Warsaw appears on 59 pages, almost always the footer signature | `/pl/warsztaty-dla-firm/` not built |
| `leadership trainer Poland` | commercial | `/workshops/` primary, `/coaching/` for the individual buyer | the phrase exists once on the site, inside the Person schema on `/`, and on no page a reader sees | `/pl/warsztaty-dla-firm/` not built |
| `empathy keynote speaker` | commercial | `/speaking/` | exists, with Person and Service schema, title `Speaking \| The 5 Spheres of Empathy` at 35 characters, brand first and service second | `/pl/prelegent/` not built |

## Informational terms that these commercial pages need

Derived here, not from G's list, and not the content plan. Section 4 of the brief
owns the pillars and the first twenty titles. This is the seed that keeps the
clusters pointed at the commercial pages above, so the content plan starts from
the map rather than from a blank page.

| Term, as a topic | Intent | Lands as | Pillar it links up to | Service page it links to |
|---|---|---|---|---|
| what empathy at work actually is, as a skill rather than a feeling | informational | English field note | `/the-method/` | `/workshops/` |
| empathy and sympathy are not the same thing in a leadership conversation | informational | English field note, the existing `/field-notes/the-shallow-end/` already does part of this | `/the-method/` | `/coaching/` |
| how to train empathy in a team without a workshop that everyone forgets | informational | English field note | `/the-method/` | `/workshops/` |
| what to ask a trainer before you book a team workshop | informational, close to a buying decision | FAQ block on `/workshops/` with FAQPage schema | `/workshops/` itself | `/workshops/` |
| czym jest empatia w przywództwie | informational | Polish field note at `/pl/notatki/<slug>/` | a Polish twin of `/the-method/`, which does not exist | `/pl/warsztaty-dla-firm/` |
| jak rozwijać empatię w zespole | informational | Polish field note | Polish method pillar | `/pl/warsztaty-dla-firm/` |
| jak wybrać trenera dla zespołu | informational, close to a buying decision | FAQ block on `/pl/warsztaty-dla-firm/` with FAQPage schema | that page itself | that page |
| ile kosztuje szkolenie z empatii dla firmy | informational, close to a buying decision | FAQ block on `/pl/warsztaty-dla-firm/` | that page itself | that page |

The Polish informational rows share one dependency. There is no Polish pillar
page, because `/the-method/` has no Polish twin, so Polish cluster posts would
link up to an English page. Either a Polish method page is built with the
corporate training page, or the Polish posts link up to `/pl/` as an interim
pillar and that is written down as a known compromise.

## What each page needs, in the order the work falls out

`/pl/` already carries the entity and the strongest Polish term. It needs the
exact phrase `trener przywództwa` in a heading, because the title's compound
"empatii i przywództwa" is not that phrase, and it needs the two best-of
questions answered as FAQ content with FAQPage schema. No new page.

`/workshops/` and `/pl/warsztaty-dla-firm/` are one job done twice, and they carry
six of the twelve terms between them. They need Service schema naming an
`areaServed` of Poland, a price or a price range if G will state one, the FAQ
blocks above, and an hreflang pair to each other. Build them together or the pair
has nothing to point at.

`/speaking/` needs the service and the place at the front of its title and
description. There is room: the title is 35 characters against a limit near 60,
and the description runs 183 characters, which is over the 150 to 160 the brief
asks for and already truncates. Its Polish twin `/pl/prelegent/` waits on the
`mówca` research question.

`/coaching/` needs the same title treatment and carries one secondary term. Its
title also uses an em dash, which the repo voice rules forbid, so correct it while
the title is open rather than as a separate job. The same applies to
`/the-method/`.

`content/field-notes/pl/` is still an empty route. The builder writes the Polish
path, the `lang` attribute, the hreflang pair and the sitemap entry already, and
it refuses to write an hreflang pointing at a counterpart that does not exist.
That rule is right. It means the first Polish post is cheap and the first Polish
commercial page is not.

## What is still G's to decide

These block parts of the map and no pass should guess them.

Whether `trainer` and `trener` are words G will carry. Every term on his list is a
trainer term and the voice rules say do not sound like a corporate trainer. The
map's working assumption is the middle the audit proposed on 7 December: the
phrase goes in titles, headings and schema where it does search work, and stays
out of the body prose.

Who reviews the Polish copy. The repo's own standing note treats Claude's Polish
as a draft for a native speaker and names Ewa as the reviewer for the figures.
Polish pages built to rank should not ship on an unreviewed machine draft, and the
`mówca empatia` question needs that reviewer specifically.

Whether `/workshops/` is a new page or a split of `/speaking/`. The map assumes a
new page and `/speaking/` kept for keynotes. A split changes the navigation, which
is a structural decision.

Whether the Polish method pillar is in scope, per the dependency noted above.

Google Search Console status, which decides whether the next pass can rank these
terms by real impressions instead of by judgment.
