# Daily Safari

A daily animal word game for the browser (working title "Animal Kingdom Rank"). Every day everyone gets the same **7 prompts**; past days are in the **archive**, and **unlimited** mode deals random safaris (3 free, then a CHF 2 unlock) ("Name a bird that can't fly"). You have **30 seconds** and **one answer** per prompt. The more obscure your animal, the more it scores. Missed answers are revealed only once the whole safari is finished.

- Static single-page app: Vite + vanilla TypeScript, with no backend and no runtime dependencies.
- Works offline after the first load: a generated service worker precaches every built file.
- 13,576 animals across 11 classes (1,585 hand-tagged plus 12,000 species and 873 named subspecies from Wikidata, with specific animals like Sichuan Takin kept separate from their generic name), 1,866 concrete prompts in 16 kinds, and spelling correction that recognises about 99% of a 483-entry misspelling corpus.
- Rarity comes from real-world obscurity (English Wikipedia page views). Only the single least-known answer to each prompt is Legendary.

All names, tiers, art, sound and code are original.

---

## Run, test, build

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit + data tests (Vitest)
npm run test:e2e     # end-to-end tests (Playwright, uses your installed Chrome)
npm run build        # regenerates data, type-checks, builds to dist/
npm run preview      # serve dist/ locally
```

`dist/` uses relative asset paths (`base: './'`), so you can deploy it as-is to GitHub Pages, Netlify, or any static host.

The e2e tests use `channel: 'chrome'`. Where Chrome isn't installed (for example in CI), run `npx playwright install chromium` and set `PW_CHANNEL=chromium`.

## Project layout

| Path | What lives there |
|---|---|
| `src/game/` | Rules engine (`engine.ts`, pure and serializable), tier and safari **config** (`config.ts`), prompt pools (`pool.ts`), RNG, localStorage helpers (daily results, streaks) |
| `src/validation/` | Normalizer, plural handling, SymSpell index, weighted Damerau distance, QWERTY map, phonetic keys, resolver, unknown-word log |
| `src/data/` | `animals.json`, `prompts.json`, `misspelling-index.json` (all generated), types, shared validators |
| `src/audio/` | Procedural music and sound effects (Web Audio, no audio files) |
| `src/ui/` | Screens (home, stop, stop result, final field log) and components |
| `src/theme/` | CSS variables and styles, tier icons, layered SVG jungle scenery |
| `scripts/` | Dataset generation, import pipeline, page-view fetch, tier assignment, prompt generation, index building, validation |
| `scripts/source/` | **Editorial source of truth** for animals (`*.txt`), the tag vocabulary, and prompt phrases |
| `data-sources/` | Import files and their license manifest, plus `wikipedia-pageviews.json` |
| `tests/` | `unit/`, `data/`, `e2e/`, and `fixtures/misspellings.json` |

## The Daily Safari

- `safariDate()` is the player's local calendar date; `pickSafariPrompts()` seeds the RNG with it, so everyone gets the same 7 prompts that day. The difficulty of each stop is set by `SAFARI_DIFFICULTY` (gentle start, tricky last stop), and every stop is a different kind of question (a place, an ocean, a weight, a letter rule, a continent…).
- **One final answer per stop.** The first animal you enter that fits the prompt is locked in and ends the stop. Everything else is a redo, not a miss: an animal that doesn't fit ("Gorilla doesn't fit this prompt. Try another."), unknown words, category words like "bird" or "fish" ("Too general"), and "Did you mean X or Y?" spellings waiting for your pick. You can keep trying until the 30 seconds run out.
- After each stop you see only what you locked in, then **Next stop**. The final **Field log** lists all 7 answers; tap a stop to see the rarest answers you could have given.
- Results, streak, best score and games played are saved on the device (`src/game/storage.ts`). Today's safari can be replayed only by clearing site data.

Round length, stop count and difficulty mix are in `src/game/config.ts` (`SAFARI_ROUNDS`, `SAFARI_SECONDS`, `SAFARI_DIFFICULTY`).

## Archive and Unlimited

- **Archive:** every day from `ARCHIVE_START` (in `src/game/config.ts`) to yesterday is playable from the home screen. An archive day uses the same seed as that day's daily safari, so it has the same prompts everyone had. Its score is saved for that date (`recordArchive()`), but it never counts towards streaks or the daily stats. A day you already played on the day shows its score.
- **Unlimited:** random safaris (7 prompts each, a fresh seed every time). The first `FREE_UNLIMITED` (3) are free; starting another one opens the paywall. An unfinished unlimited safari is resumed rather than counted again. Unlimited keeps its own played count and best score.
- Each game is saved under its own id (`safari:<date>` or `unlimited:<seed>`, see `gameId()`), so leaving today's safari to play an archive day loses nothing.

### The paywall

`PAYWALL` in `src/game/config.ts` holds the price label (`CHF 2`), the checkout link and an unlock code. Until `checkoutUrl` is set, the button reads "Payments coming soon".

To take payments without running a server, create a **Stripe Payment Link** for CHF 2 (or a link from another payment provider), set its success/redirect URL to your deployed game with `#unlocked=<unlockCode>` at the end (for example `https://example.com/safari/#unlocked=safari-unlimited`), and paste the payment link into `checkoutUrl`. When the player comes back, `checkUnlockReturn()` in `src/ui/app.ts` unlocks unlimited play on that device.

**Limitations of the serverless unlock:** the unlock is stored in the browser, so it doesn't follow the player to another device, it's lost if they clear site data, and anyone who learns the return link can unlock for free. For real protection you need a small server: verify the payment with the provider (e.g. a Stripe webhook or a Checkout Session lookup), issue a signed licence key, and have the game check that key. The game code only needs `checkUnlockReturn()` swapped for that check.

## Analytics

Visitor counts use [GoatCounter](https://www.goatcounter.com) (no cookies, no
personal data). Set `ANALYTICS.goatcounter` in `src/game/config.ts` to your
site code (the `xyz` in `xyz.goatcounter.com`); empty turns it off. Nothing is
counted on localhost. Besides page views it counts these events
(`src/analytics.ts`): `safari-start-*` / `safari-finish-*` (daily, archive,
unlimited), `result-shared`, `result-copied`, `paywall-shown`,
`paywall-checkout`, `unlimited-unlocked`.

**Traits and continents for every animal.** Hand tags only cover famous
animals, so `derive-tags` fills in what follows from an animal's class and
group (birds have feathers and wings and fly unless flightless, mammals have
fur except whales and a few bare ones, bovids have hooves and horns, owls eat
other animals, and so on). Animals with no hand-tagged continent get one from
their Wikipedia article and the place they're endemic to; hand-tagged animals
get an extra continent only when two separate sentences name it. "Native to…" and range sentences, and the opening "an African parrot", also place untagged animals (at half weight, so they never widen hand tags alone); a continent mentioned only in passing is dropped. Animals with
no diet get one from what their article says they feed on (`scripts/diet-text.ts`).
`npm run data:regions` writes `data-sources/wikipedia-regions.json` and
`wikipedia-diets.json` from the text cached by `data:habitats`. Introduced and
invasive ranges are ignored, and pure sea animals stay off land continents.
"Eats other animals" also accepts fish- and insect-eaters.
Behaviours an article states outright ("mainly nocturnal", "a strong swimmer",
"is migratory", "hibernates") are added too (`scripts/trait-text.ts`, written to
`wikipedia-traits.json` by the same command); negated sentences ("does not
hibernate", "non-venomous") and sentences about other animals are skipped.

**Extra names.** `scripts/source/aliases.ts` adds names players type for
animals already in the list (dog and cat breeds, "black panther", "joey"), and
`scripts/source/families.txt` adds family names like flycatcher and shrike.

**Legendary facts.** After each stop the Legendary answer comes with a short
Wikipedia blurb and a link (CC BY-SA). `npm run data:facts` writes
`src/data/facts.json` from the article text cached by `npm run data:habitats`;
re-run it when animals or prompts change, and commit the result (the build
server has no cache).

**Player reports.** When an answer is rejected, players can tap "It does fit"
or "It's a real animal". These arrive as events too:
`report-fits/<prompt id>/<animal id>` (an animal they think fits the prompt) and
`report-missing/<typed name>` (a name not in the list; plain words only). Check
them in the dashboard now and then and fix the most-reported ones in the data.

## Tiers

Rarity is decided **per prompt**, so every prompt has the same balance. When a stop is scored, `src/game/tiers.ts` ranks that prompt's valid answers from most to least known (popularity, below) and slices them into a pyramid:

| Tier | Name | Points | Share of a prompt's answers |
|---|---|---|---|
| 1 | Trailside | 5 | the top 4%, at least 3 and at most 10: the answers everyone thinks of |
| 2 | Undergrowth | 30 | the next 8% (at least 3, at most 150) |
| 3 | Canopy | 55 | the next 30% |
| 4 | Deep Jungle | 85 | everything else: the long tail, usually the majority |
| 5 | Legendary | 100 | the single least-known answer (two only in a near-exact tie in a prompt with 80+ answers) |

So for "Name a mammal native to Africa" (135 answers) the split is 5 / 11 / 39 / 79 / 1; for "Name an animal found in the Indian Ocean" (288) it is 10 / 23 / 85 / 168 / 2. Lion is Trailside there, but in a deep-sea prompt the few Trailside answers are things like the giant squid.

A specific animal always lands in a rarer tier than its generic name in the same prompt (Sumatran Tiger above tiger), taking a slot in that tier so the counts stay intact. Deep Jungle is the floor, so there the two can tie.

**Where it's configured:** `TIERS` (names, points, colours, icons) and `PROMPT_TIER_SHARES`, `LEGENDARY_SECOND_MIN_POOL`, `LEGENDARY_TIE` in `src/game/config.ts`. Icons live in `src/theme/icons.ts`.

**The final field log** shows, for every stop, the tier counts as filter chips (All · Legendary · Deep Jungle · Canopy · Undergrowth · Trailside), a search box, and every valid answer, rarest first.

**Popularity** (`scripts/assign-tiers.ts`, part of `npm run data`):
1. `npm run data:pageviews` fetches each animal's average daily English Wikipedia page views (last 60 days) into `data-sources/wikipedia-pageviews.json`. It tries the plain name first, then `Name (bird)` / `Name (animal)` when the plain title is a disambiguation page. Fix wrong matches in `TITLE_OVERRIDES` in `scripts/fetch-pageviews.ts`. The saved file keeps builds offline; refresh it now and then.
2. Page views become a 0–100 percentile on a log scale, blended 75/25 with the percentile of the editorial popularity. Animals with no page-view data use the editorial percentile alone.
3. **Generic beats specific:** a specific animal split off a generic one always ends up at least 8 popularity points below its parent.
4. The script also stores a global `tier` (1–4, by `TIER_SHARES`) on each animal. The game only uses it as a fallback; `npm run data:tiers` prints it as a quick sanity check of who is well known.

**Specific animals** (`scripts/split-variants.ts`): an alias that is a qualified form of the animal's name ("bengal tiger" on Tiger, "red fox" on Fox) becomes its own animal *if* it has its own English Wikipedia article, different from the generic animal's. `npm run data:variants` refreshes that lookup into `data-sources/wikipedia-variants.json`. Synonyms that redirect to the same article ("duck billed platypus") stay aliases. Children inherit class, habitats and tags; place words in the name narrow regions (Asian Elephant is not from Africa) and ocean words narrow oceans (Atlantic Blue Crab). Nicknames that look like variants ("woody woodpecker", "worker bee") are listed in `NOT_VARIANTS` in `scripts/variants.ts`.

## Adding animals, aliases and tiers

Edit the pipe-separated files in `scripts/source/` (one file per group of classes):

```
# Name | class | habitats | tag tokens | tier | popularity | aliases
Snow Leopard|mam|mountain,alpine|spots carnivore casia large fur solitary endangered gray|3|42|snow leopards,ounce,panthera uncia,snow leperd
```

- **class**: `mam bird rep amph fish ins arach moll crus minv inv`
- **habitats** and **tag tokens**: the short tokens in `scripts/source/vocabulary.ts`. For example, `carnivore` expands to `diet:carnivore`, `nam` to `region:north-america`, and `cannotfly` to `trait:cannot-fly`. Add new tokens there first.
- Some tags are derived automatically. Birds get `feathers/beak/wings` (plus `flies` unless `cannotfly`), fish get `fins/swims`, arachnids get `eight-legs`, and fish-eaters and insect-eaters also count as `carnivore`.
- `scripts/derive-tags.ts` adds two more after the split: **weight** (`mass:over-70kg`, `mass:over-1t`) from the hand-checked lists in `scripts/source/mass.ts` (the `size:` tokens are relative to an animal's group, so they are never used as real weights), and **oceans** (`ocean:atlantic|pacific|indian|arctic|southern`) for sea animals, from their habitats and regions.
- **tier** (1–4) and **popularity** (0–100) are editorial estimates. `assign-tiers.ts` overwrites both from page views (see Tiers), so popularity mostly matters for animals Wikipedia can't match.
- **aliases**: alternate names, scientific names, and known common misspellings. Plurals are handled automatically.

Then run:

```bash
npm run data        # generate -> import -> split specific animals -> derive tags -> assign tiers -> prompts -> index -> validate
npm run data:tiers  # show what landed in each tier
```

`npm run data:validate` fails on any of these: duplicate ids, alias collisions between animals (including spacing variants), a stored tier outside 1–4, an empty tier, fewer than 400 animals, fewer than 150 prompts, or any prompt whose pool is below its `minPool`.

The JSON record shape in `src/data/animals.json`:

```json
{ "id": "snow-leopard", "name": "Snow Leopard", "aliases": ["snow leopards", "ounce", "panthera uncia", "snow leperd"],
  "class": "mammal", "habitats": ["alpine", "mountain"], "tags": ["diet:carnivore", "feature:spots", "region:central-asia", "..."],
  "tier": 3, "popularity": 61 }
```

## Adding prompts

Prompts are **generated** by `scripts/generate-prompts.ts` from *components*: a set of tags plus how it reads. Each component belongs to a group (the prompt's *family*), and a prompt is one component, an allowed pair (`PAIRS`) or an allowed triple (`TRIPLES`), with a class or animal group as the subject ("Name a critically endangered frog native to South America").

| Group (family) | Examples |
|---|---|
| group | an owl; a parrot, macaw or cockatoo; a bird of prey; a bat; a marsupial; a viper or rattlesnake; a gecko; a frog or toad; a shark; a beetle; an octopus, squid or cuttlefish… (about 90, `scripts/source/groups.ts`) |
| status | is critically endangered; is classed as Vulnerable by the IUCN; went extinct in modern times |
| endemic | found only in Madagascar / New Zealand / the Philippines / Borneo… |
| place | from the Amazon rainforest, the African savanna, the Himalayas, the Great Barrier Reef, the deep sea, a city or town |
| ocean | found in the Atlantic / Pacific / Indian / Arctic / Southern Ocean |
| continent | native to Africa, native to Australia or New Zealand |
| weight | heavier than an adult human (over 70 kg), weighs more than a car (over 1 tonne), small enough to sit in the palm of your hand |
| kind | a kind of shark, a kind of gecko (only for group names that are themselves well-known animals) |
| letters | whose name starts with B, ends in L, has exactly 5 letters, contains the letter K, has a double letter… (no "three or more words": those names are almost all obscure species) |
| wordplay | whose name contains a colour, whose name hides another animal, with "fish" in its name that isn't actually a fish |
| diet, feature, behavior, trait, color | eats fish, with a pouch, lives in herds, is endangered, is mostly white (only in combinations, never on their own) |

**One or two broad ideas per prompt**, like "a bird native to Africa" or "a kind of deer": a few obvious answers, then a long tail of niche ones. Narrow filters (only found in one country, a letter or name rule, an IUCN status) appear on their own or with a class, never stacked ("found only in India and ends in R" left almost nothing anyone could think of). There are no three-part prompts. A pair must cut its smaller part to 85% or less (`NARROWING`), so "a mammal with fur" isn't just "a mammal" again. "A kind of deer" is dropped when "a deer" covers most of the same animals.

Vague tags (relative sizes, "famously fast", "impressive claws"…) are never used, and pairs that add nothing ("found in the Pacific Ocean that swims") are skipped.

**Every prompt needs at least 100 answers** (`MIN_PROMPT_POOL`, `MIN_KIND_POOL`) and must actually rank into a proper pyramid (at least 3 Trailside and 3 Undergrowth answers). Each component's matching animals are computed once and combinations are intersections, so generating the bank from 13,000+ animals takes about 20 seconds. Prompts with identical pools are deduplicated, and a continent prompt must be at least half animals explicitly tagged with that continent. Worldwide land animals count for every continent, but worldwide *sea* animals, domestic animals and pets don't (a deep-sea crab or a house cat isn't "native to Europe"). A forest prompt also accepts rainforest animals.

**Every prompt must be knowable:** at least 3 answers with popularity 90+ (roughly the 750 best-known animals) and 15 with 80+ (about 1,750), so a prompt can't pass on pool size alone when almost nobody could name an answer (`FAMOUS_POPULARITY`, `MIN_FAMOUS`, `KNOWN_POPULARITY`, `MIN_KNOWN`). Difficulty follows the number of well-known answers (25+ easy, 12–24 medium, 3–11 hard) and `minPool` is recorded and re-checked by validation. Each prompt in `prompts.json` has `id`, `text`, `tags`, `minPool`, `difficulty` (1–3) and `family`.

To add a new kind of question, add components in the generator (and a phrase in `scripts/source/prompt-phrases.ts` for plain tags). Tag forms supported by `src/game/pool.ts`: `letter:q`, `name:kind-shark`, `name:ends-a`, `name:letters-5`, `name:double-letter`, `name:same-ends`, `name:multiword`, `name:contains-fish`, `name:has-color`, `name:contains-animal`, `!tag` for negation and `a|b` for either.

## How spelling correction works

The code is in `src/validation/`, and every tuning constant is in `src/validation/config.ts`. Each typed answer is resolved in this order, stopping at the first confident result:

0. **Category words** (`GENERIC_WORDS` in `src/validation/config.ts`: bird, fish, insect, bug, reptile, mammal, animal…) and their plurals get *"Too general. Name a specific kind of bird."* and never score. An exact animal name always wins over this list, so `snake` and `spider` still count.
1. **Normalize** (`normalize.ts`): lowercase, strip accents, treat hyphens, underscores and slashes as spaces, drop punctuation, collapse spaces. Plurals are handled by trying singular candidates of the last word (`wolves→wolf`, `mice→mouse`, `foxes→fox`, `butterflies→butterfly`, `octopi→octopus`). The input as typed is always tried first, so `ibis` and `octopus` stay intact. The same normalizer builds the dataset index.
2. **Exact match** against every name and alias, with and without spaces (`sea lion` = `sealion` = `sea-lion`). An exact match always wins, so `bat` is never corrected to `cat`, and known misspelling aliases beat generic correction.
3. **Correction**, for inputs of 4 or more letters:
   - **Candidates** come from a SymSpell-style symmetric-delete index (`symspell.ts`, built from `animals.json` at first use in about 0.2 s), plus a **phonetic** index (`phonetic.ts`, a Metaphone-style encoder in which `pengwin`/`penguin` and `fezant`/`pheasant` share a key).
   - **Length thresholds**: 1–3 letters exact only, 4–5 letters 1 edit, 6–11 letters 2 edits, 12+ letters 3 edits. Phonetic matches may go 2 edits further.
   - **No random guesses**: inputs of 4–6 letters only get cheap corrections (neighbouring key, vowel swap, transposition, doubled letter, or one missing/extra letter), and a correction may only change the first letter if it is a neighbouring key or a sound-alike consonant (`koyote`, `jiraffe`). So `word` is not turned into *worm*, and `bird` is never turned into *jird* (a gerbil).
   - **Scoring** uses a weighted Damerau–Levenshtein distance (`distance.ts`). Some edits cost less than a normal substitution: QWERTY-neighbour substitutions (`mobkey`), vowel swaps, transpositions (`elpehant`), doubled or dropped double letters (`girafe`), and spaces. A phonetic match gets a further bonus.
   - A correction is also rejected when its cost per letter exceeds `MAX_COST_PER_LETTER`. This stops ordinary words from becoming rare animals (`banana` would otherwise become *jacana* for 20 points).
4. **Decision**:
   - One clear winner: shown as *"Did you mean elephant? Counted as Elephant ✓"*.
   - Two or more candidates within `AMBIGUITY_MARGIN`: no points yet. The player sees *"Did you mean bear or wild boar?"* with buttons, and points are awarded only after they pick.
   - Nothing within threshold: unknown.

**Unknown words** score 0, don't use up the stop's answer, and are logged on the device (`akr:unverified` in localStorage) with a count, first and last seen time, and the prompt they were typed for. `getUnverified()` in `src/validation/unverified.ts` reads the log; frequent ones become aliases.

**Corpus:** `tests/fixtures/misspellings.json` has 483 entries covering every class. It includes transpositions, doubled and dropped letters, keyboard slips, phonetic spellings, multi-word variants, plurals, short-word traps, category words, first-letter swaps and two-candidate cases. Current results: 99.1% (432/436) accuracy on expected matches and zero false matches. `tests/unit/corpus.test.ts` requires at least 90% accuracy and zero false matches.

`npm run data:index` writes `src/data/misspelling-index.json`, a review file listing phonetic groups and pairs of animals whose names are one edit apart. Those pairs are where "Did you mean X or Y?" prompts come from.

## Autocomplete

Suggestions come **only from your Field Journal**: animals this device has logged in earlier safaris. Autocomplete therefore never reveals an animal you haven't named before; it just saves typing on long names you already know, and never hints at whether an animal fits the prompt.

## Game state

All game state is one plain, JSON-serializable `GameState` object (`src/game/engine.ts`). Every rule is a pure function that takes a state and returns a new one (`createSafari`, `startRound`, `submitResolution`, `chooseOption`, `endRound`, `nextRound`). The state is saved to localStorage after every change, so a refreshed tab continues where you left off (for that day only). The same functions could run on a server later, for example to rank answers by what other players actually chose.

## Phase 2: importing openly licensed data

`scripts/import-sources.ts` merges extra animals into `animals.json`; `npm run data` runs it right after the editorial generation step. Sources are listed in `data-sources/manifest.json` with their `license` (sources without one are skipped) and processed in order.

### Wikidata species and subspecies (the bulk of the game)

`npm run data:wikidata` (network, about an hour the first time) runs three scripts:

1. `scripts/fetch-wikidata.ts` finds every **IUCN-assessed species** (a real living or recently extinct species) in each class: mammals, birds, reptiles, amphibians, ray-finned and cartilaginous fish, insects, arachnids, molluscs, crustaceans, cnidarians and echinoderms. Very large groups that time out on the public endpoint are split into sub-groups automatically, and the list of species is cached in `.cache/`. It keeps species with an **English Wikipedia article** and an **English common name**: the English label, or the Wikipedia title when the label is just the scientific name (that is how "Takin" is found). "Endemic to" places become continent tags; Madagascar gets its own tag.
2. `scripts/rank-wikidata.ts` keeps the **12,000 best-known** species (`MAX_SPECIES`), ranked by how many Wikipedia language editions cover them, so the game stays small and fast in the browser.
3. `scripts/fetch-subspecies.ts` adds **named subspecies** of those species that have their own English Wikipedia article (Sichuan Takin, Bengal Tiger, Sumatran Elephant…). Each is linked to its species (`parentId`), so it always scores more than the generic name, and inherits class, habitats and tags. Regions are inherited only when the species lives in a single region; place words in the name ("Sumatran", "Iberian") pin a region.

Then `npm run data:pageviews -- --missing` fetches page views for the new animals (using their exact Wikipedia titles), and `npm run data` rebuilds everything.

Import options per source (in the manifest): `sourceTag` (stored as `animal.source`; bulk animals are spell-corrected more conservatively, see below), `scientificNameAlias` (off for Wikidata, so Latin names aren't answers), `titleCase` and `inferFromName` (fill regions and habitats from words like "African", "Desert", "Reef").

Every record is validated and **deduplicated** against existing names, aliases, run-together forms and scientific names; editorial records win and keep their tags. Alternate names in non-Latin scripts are dropped.

**What imported species can answer:** class prompts ("Name a reptile"), name prompts (letters, "a kind of gecko"), continents (from "endemic to") and, for subspecies, whatever their species answers. Wikidata has no usable habitat, diet or feature data, so those prompts still come from the editorial animals.

**Spelling at scale** (`BULK_INDEX_DEPTH`, `ALIAS_INDEX_DEPTH` in `src/validation/config.ts`): imported species are corrected by at most one edit and never by sound, so thousands of obscure names can't swallow ordinary typos; alternate names of every animal are corrected by one edit (many are already misspellings); only main names of hand-tagged animals get the full depth. The index for all 13,576 animals builds in about 0.25 s (about 1 s on a slow phone), in the background when the browser is idle after the home screen appears.

**Groups, IUCN status and endemic places** come from `npm run data:enrich` (`scripts/fetch-enrich.ts`, about 5 minutes): it fetches each species' ancestors one taxonomic level at a time, its IUCN category and its "endemic to" places, and `scripts/derive-tags.ts` turns them into `group:`, `status:` and `endemic:` tags. Hand-tagged animals without a Wikidata link are placed in groups by name words ("Barn Owl" → owl).

**Habitats** come from three places, added together: the hand-tagged lists, Wikipedia article text, and `scripts/source/habitat-extra.ts` (animals people really see in cities, such as badgers and foxes). `npm run data:habitats` (`scripts/fetch-habitats.ts`, about 35 minutes because Wikipedia rate-limits anonymous tools) fetches every article as wikitext, 50 at a time, and `scripts/habitat-text.ts` reads the sentences about where the animal lives ("Its natural habitats are subtropical moist lowland forests and rivers"), skipping sentences about threats ("habitat loss to urban development") and national parks. The result is committed as `data-sources/wikipedia-habitats.json`; the text is cached in `.cache/`, so `npx tsx scripts/fetch-habitats.ts --mine` re-reads it offline. Sea habitats from text only count for water animals (a camel near the Red Sea isn't a sea animal).

### Other sources

The `native` adapter takes records like `{ name, class, scientificName?, aliases?, habitats?, tags?, tier?, popularity?, wikidata?, parentWikidata? }`; the `wikidata-sparql` adapter takes raw SPARQL JSON with `?itemLabel ?taxonName ?classLabel ?altLabels`. `npm run data:import -- --dry-run` reports what would change without writing anything.

| Source file | License | Notes |
|---|---|---|
| `scripts/source/*.txt` | Project-authored | Editorial dataset: tags, habitats, regions, aliases and misspellings |
| `data-sources/wikidata-species.json`, `wikidata-subspecies.json` | CC0-1.0 (Wikidata) | Species and subspecies names, classes, continents |
| `data-sources/wikipedia-pageviews.json`, `wikipedia-variants.json` | Page-view counts and article titles from the Wikimedia API | Used only to rank how well known each animal is and to decide which specific names are separate animals |
| `data-sources/project-supplement.json` | CC0-1.0 (project-authored) | Example source used to exercise the pipeline |

## Audio

`src/audio/audio.ts` synthesises everything with the Web Audio API:
- A gentle generative pentatonic loop (bass, pad, marimba plucks, and a shaker during rounds).
- Effects for locked-in answers (rarer tiers get longer, brighter arpeggios), unknown or too-general words, "did you mean", the last-5-seconds tick, time up, and the final fanfare.

The sound toggle on every screen is remembered across visits.

## Accessibility

- Tier badges combine an icon and a name.
- Feedback is announced through a polite live region.
- Every control is keyboard reachable with visible focus. The round flow needs only the keyboard: Enter to start, type, Enter to lock in, arrow keys and Tab for suggestions.
- `prefers-reduced-motion` disables animations.
