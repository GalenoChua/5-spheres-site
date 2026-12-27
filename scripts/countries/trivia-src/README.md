# How trivia.mjs is made

Run on 22 December 2026. Each script takes a working folder, `W`, as its first argument.

1. Put three Wikipedia pages in `W/wiki/`, as raw wikitext
   (`https://en.wikipedia.org/w/index.php?title=<page>&action=raw`): `National_dish`,
   `National_sport`, `List_of_national_animals`. Fetch slowly: Wikipedia rate-limits.
2. `W/names.json`: `{ISO2: English name}` for the 195, from `data.js`.
   `W/codes.csv`: ISO2, ISO3, IOC and FIFA codes, from Wikidata (P297, P298, P984, P3441).
3. `python parse.py W/wiki W/names.json`, then `python pick.py W`: one food, one animal
   (the national animal, else the national bird) and one sport (official first) per country.
4. `python labels2.py W`: the names in Polish, Chinese, Indonesian and French, from Wikidata.
5. `python gen.py W ../trivia.mjs`, then `node build.mjs` in the folder above.

Corrections go in `gen.py`: `DROP` removes an item, `T` and `FIX` set a name. Every item
was read by a person before publishing. The other four languages are drafts for a native
speaker to check, as the rest of the game's translations are.

## Photos

6. `python photo_lookup.py W`: for each food and animal page, Wikipedia's free lead image
   (`page_image_free`) and the file's licence and author, into `W/images.json`.
   `python photo_fetch.py W`: downloads the 330px thumbnails not yet in
   `../trivia-images.json`. It is slow on purpose: Wikimedia answers fast fetching
   with 429 and a ten-minute pause.
7. `python pics.py W` keeps the photos already made, crops the new ones each to 4:3, saves 320x240 WebP in
   `tools-for-parents/countries/pics/`, and writes `../trivia-images.json`.
   `pics_skip.json` lists pages whose picture was wrong for a child's quiz or was not
   the named dish (a "cuisine" page). Every photo was looked at before it went in.
   Each photo shows its author and licence and links to its Commons page.
