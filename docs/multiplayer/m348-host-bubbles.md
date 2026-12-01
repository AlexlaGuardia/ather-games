# M348: host bubbles (each chord member runs the Wilds zones they stand in)

Alex 12-01 ~00:xx picked **Valheim-style zone ownership** over a server realm: "the chord adopts the host world as their own
... the game should treat them as if they were host and get rid of that radius to host deal."

Shape (Alex's): node-grid zones; the member standing in a zone OWNS it (first in wins, one owner per zone); the owner runs
that zone's spawns, champion and Hollows and broadcasts them on the party relay; when the owner leaves, the zone hands to a
remaining member with the fight carried over; outcomes (node cleared, champion down, drops) go into the ONE shared world
state. Kills: radius-to-host, one champion per party, the 450 m node list.

s1 (this doc, world-M348s1): the audit, the plan, and the pure ownership core `src/app/shimmer/open/shared/zone-owner.ts`
(+ `zone-owner.test.ts`, 23 asserts, 5 mutations all red). **Nothing is wired into the live fight yet.**

## The two roles after M348

| Role | Who | Owns | Code today |
|---|---|---|---|
| **World host** | the party starter (`party-host.ts` `partyHost`: lobby order, then the heard host, then lowest id) | the ONE ledger: clean/grey nodes, season infection, lost places | `use-guest-wilds.tsx` sends `wilds.ledger`; guests draw it (`guest-wilds.ts`) |
| **Zone owner** (new) | whoever stands in the zone (`zone-owner.ts` `stepOwners`) | that zone's live fight: Hollows, strays, champion, crawler merge, drops | today ALL of this is the one host's (`fight-share.ts`) |

The world host stays exactly as it is. What moves is the FIGHT: today one keeper simulates everything within its radius; after
M348 every member simulates the zones they own and mirrors the zones others own.

## The zone (zone-owner.ts)

- A zone = one node subsection: `ZONE_M = TILE_M / SUB = 200 m`, continent coords `gi = floor((x + 500) / 200)`, which is the
  same cell as a node's `gi = tx * SUB + i` (page.tsx `rawNodes`). So each node lives in exactly one zone and the zone id
  `"gi,gj"` names it; the test checks this on tile seams.
- **First in wins:** an owner keeps its zone while within `ZONE_MARGIN = 30 m` past the edge (no flapping when someone walks a
  seam). An owner can hold more than one zone (the one it stands in plus one it is lingering at the edge of).
- **Same instant:** an unowned zone with several of us in it goes to the best RANK: lobby order (longest-standing first), then
  the seatless by id. Every client computes the same book from the same roster, whatever order it lists us in.
- **Handover:** owner past the margin (`why: 'left'`) or off the roster (`'gone'`) -> the best-ranked member still IN the zone,
  or nobody (`to: null`, the zone empties and its fight goes home as a solo walk-away does today). A member in another zone
  never inherits it: that is the radius-to-host, gone.
- **Two books disagree** (both claimed within the ~100 ms position lag): `settleClaims` on the owners' heard claims; the
  better rank keeps it, the other YIELDS (a handover record, so the loser's fight goes to the winner). Claims from someone not
  here, or past the margin of the zone they name, are ignored.
- The module returns handover records; carrying the fight is the layer's job (s3).

## Audit: every host-only / host-radius gate, and what it becomes

Files: `shared/fight-share.ts`, `shared/party-host.ts`, `ather/combat.ts`, `ather/champion.ts`, `ather/combat-layer.tsx`,
`ather/guest-wilds.ts` + `use-guest-wilds.tsx`, `ather/page.tsx`.

| # | Gate (where) | What it does today | Under zone ownership |
|---|---|---|---|
| 1 | `fight-share.ts` `hostOf` / `party-host.ts` `partyHost`; layer L725-729 `N.host`, `C.remote = !N.host` | ONE fight host per party; everyone else's whole sim is `remote` | `partyHost` stays = WORLD host (ledger). Fight authority becomes per zone: `remote` stops being one flag per sim and becomes per Hollow / per champion (`ownerAt(owners, h.x, h.z) !== me`) |
| 2 | `encodeSnap` `SNAP_R = 90` + `mates` spots (fight-share L39) | host sends Hollows within 90 m of itself or any mate | each owner sends the Hollows in ITS zones (no radius). One snap per owner per tick, tagged with its zone ids (= its claim, feeds `settleClaims`) |
| 3 | `applySnap` (fight-share L57) | REPLACES the guest's whole Hollow list with the host's | upsert only the rows of the sender's zones; drop only rows of the sender's zones that are missing; never touch my own zones' Hollows |
| 4 | layer L596-601 message filter `m.from === N.hostId` | snap / kill / hurt believed only from THE host | believed from the owner of the zone the row is in (`owners[zone] === m.from`) |
| 5 | `HIT_KIND` addressed to `N.hostId` (layer L741) | a guest's rounds go to the one host | each hit goes to the OWNER of the target's zone (batch per owner). Hits on my own zone's Hollows apply locally like solo |
| 6 | `applyNetHit` / `champNetHit` + `HitBudget` (layer L748) | host applies guests' hits, champion hits budget-capped by `thereAt` | the zone owner does the same for its zones only; budget unchanged |
| 7 | `KILL_KIND` + `newDrops` (layer L868) | host broadcasts every new drop; guests lay their own copy | owner broadcasts drops from its zones; everyone else lays a copy (each keeper own drop, Alex 11-19, unchanged) |
| 8 | `HURT_KIND` (#1651, combat.ts L806/869/908 `c.others`) | host's Hollows hunt the nearest party member | owner's Hollows hunt the nearest member (unchanged: `c.others` = all members, not just those in the zone); hurt addressed to who it reached |
| 9 | `c.champ` single (combat.ts L222) + `nodeToWake` (fight-share L174, layer L774) | ONE champion per party, raised by the host's sim for any settled mate at a node | each owner raises the champion of the nodes in ITS zones (`nodeToWake(nodes in my zones, me only)`); `c.champ` becomes a map by node (or one local champ + mirrored remote champs). Two mates at two nodes = two champions at once. Kills "1 champion per party" |
| 10 | `applyChamp` + `CHAMP_SEEN_R = 130` (fight-share L130) | a guest draws the host's champion only within 130 m, else clears it | draw each owner's champion by zone; the 130 m becomes a draw distance only (never decides who fights) |
| 11 | `offFight` (fight-share L182, layer L898/942) | a host > 130 m from a mate's fight gets no bar / rise / break | GONE: a member only ever simulates fights in zones it stands in; the bar shows the champion of the zone I am in |
| 12 | `champ.down` + `thereAt` + `believeDown` + `DOWN_AGAIN` (layer L752-766, L889-892) | host's kill tells each keeper THERE; they write their own save | same message from the zone OWNER; believe it from the owner of the node's zone. Plus (new) the owner reports the clear to the WORLD host (`zone.outcome`), who writes the ledger and re-sends `wilds.ledger` |
| 13 | `champ.hand` + `takeHand` + `HAND_MS` (layer L767, fight-share L152) | the original host back: the interim host hands the fight back as bar + hp | becomes THE zone handover: on every `stepOwners` handover the old owner sends `zone.hand` {zone, champ bar/hp, Hollow rows}; the new owner seeds from it (or from the last snap it held, if the old owner is gone) |
| 14 | `settledMates` + `MATE_SETTLE_MS` (fight-share L188, layer L770) | a mate counts 3 s after joining the Wilds roster | keep: `stepOwners` takes only settled members (an arrival's first synced spot can be the old zone, prod 12-01) |
| 15 | `populate(... mates)` (combat.ts L420, layer L779-786) | host tops up strays round itself AND each mate | each owner tops up only inside its zones (spots = me). Drop the `mates` arg |
| 16 | `stepPacks`, `mergeCrawlers`, crumbles `!c.remote` (combat.ts L727/733/841) | only the host runs pack AI, crawler merge, crumbles | per zone owner: run for Hollows in my zones only |
| 17 | page.tsx L835 `nearNodes` / L849 `fightNodes` 450 m box round MY spot | the host's node list covers 450 m: a mate further out has no nodes in the host's sim | GONE for the fight: each member's nodes come from its own spot (the box already follows each client's own position); the host never needs a mate's nodes |
| 18 | page.tsx L827 `nodes` from `guest.ledger.clean` | a guest plays by the world host's clean/grey | keep (one world state). Plus the s3 `zone.outcome` write path so a non-host's clear reaches the ledger |
| 19 | `use-infections` `guest` / `host` flags; `guestInfection` | the world host's infection | keep (world state) |
| 20 | layer L855 `SF` spirit fight `!net.current.share` | spirits fight only alone | open: could run in my own zones once Hollows there are mine. Not in M348 scope; listed |
| 21 | `combat-casts.ts runCast` (no `remote` check) | a guest's cast mutates its local copy of the host's Hollows, which the next snap overwrites | casts on Hollows of a zone I do not own must go to its owner (like hits) or be visual only. s4 |
| 22 | `wakeChampion` + `spent` / `probeSpent` (layer L774) | the host's own spent set decides what may rise | the owner reads `spent` from the world ledger (clean nodes) + its own pending downs; a node cleared by another owner reads clean via the ledger before rising |

Server (`/root/shimmer-server/main.py`, not this repo, assets-M356 is on the lobby files): relay cap 2048 bytes, 20 msgs/s per
player (burst 30). One snap per owner at 10 Hz + hits at 10 Hz fits; NO server change is needed for M348.

## Slice plan

- **s1 (done):** this audit + `zone-owner.ts` (pure) + tests. Nothing live.
- **s2: the book, live but inert, behind `?bubbles=1` (off by default).** The layer runs `stepOwners` every frame on the settled
  roster, adds the owner's zone list to its snap (`z: string[]`), runs `settleClaims` on what it hears, and exposes
  `__bubbles.owners()` to checks. Combat unchanged. Check: two pages in one party at far nodes, both books agree on two owners;
  walk one across a seam, one handover, no flapping.
- **s3: per-zone authority, flag on.** Gates 1-7, 15, 16: `remote` per Hollow, snap/apply per zone, hits routed to the zone
  owner, drops from every owner, strays only in my zones, handover carries the Hollow rows (`zone.hand`). Check: two mates
  1 km apart each fight their own Hollows at full rate; the owner leaves mid-fight and the other inherits the same Hollow ids.
  **Shipped (world-M348s3, 6cd11737):** `shared/zone-fight.ts`. A Hollow's runner = the owner of its HOME zone (where it rose,
  carried in the row), not of where it stands, so a chase across a seam never flips it. `h.by` = its runner (unset = me);
  `Combat.bubbles` makes `remoteH` per Hollow (the champion keeps `c.remote`, the world host's, until s4). Wire: `zone.snap` 10 Hz =
  the Hollows I run (+ the champion row from the world host), `zone.hand` addressed to the new owner on a handover (live rows; a
  hand-over's hp is kept if lower), `fight.hit` addressed to each Hollow's runner (batched 0.15 s), `fight.kill` from every owner
  (a laid copy is marked seen, never re-told). Ids: each client mints from its own base (`idBase`). Known: a cast on a Hollow I do
  not run is visual only (gate 21, s4); with two pages the runner closing leaves the other ALONE, so its sim goes solo and keeps
  the Hollows (the book's take-over is the 3+ case, unit-tested only).
- **s4: champions per zone, flag on.** Gates 9-13, 21, 22: `c.champ` by node; owner raises, fights, tells `champ.down`; new
  `zone.outcome` to the world host, who clears the node in the ONE ledger and re-sends it. Check: two mates at two grey
  nodes 600 m apart raise two champions at once; both kills land in the world ledger and in each THERE keeper's save once.
  m156-champ-check legs a1/a2/b rewritten (their meaning changes: "host 145 m off" no longer matters).
  **Shipped (world-M348s4, 098e5750):** `shared/zone-champ.ts`. `ch.by` = the champion's runner (unset = me); `champRemote` replaces
  `c.remote` for the champion under bubbles. The owner of a grey node's zone raises it (`wakeInMyZones`; a mate at a node of my zone
  counts; never a node whose champion someone runs). Each runner sends its champion on `zone.snap` (`c`); a page draws its own, else the
  one of the zone it stands in, else the nearest within CHAMP_SEEN_R (ONE drawn champion a page). Handover: the book moves the zone ->
  the runner sends `zone.hand` {c} (repeated once) and draws it; the new owner takes it as it stood (bar, hp, phase, spot); a runner
  gone is replaced from its last word (CHAMP_TAKE_MS 12 s); a live runner that has not handed is waited for. Hits on the champion go
  to its runner. Outcome: the runner's own kill (not a believed fall), when it is not the world host, sends `zone.outcome` {n,k} to the
  world host (+ DOWN_AGAIN repeats); `takeOutcome` takes each node once (OUT_MEMO_MS 60 s) and the page writes it (`zone-clear` event,
  clearAt on the spread, only if not clean already), so the re-sent ledger carries it. Gate 21: a cast's damage on a Hollow another
  owner runs is queued as a net hit to its runner (statuses stay a local look). Not in s4: settlement infection (`infectionRef.down`)
  from a mate's outcome; a page owning two zones runs one champion at a time; offFight / CHAMP_SEEN_R as a gate stay for s5.
- **s5: retire the old paths, flag default on.** Drop `SNAP_R`, `offFight`, `CHAMP_SEEN_R` as a fight gate, `populate mates`,
  `nodeToWake mates`, the 450 m fight-node dependency on the host; `wilds-merge.test` + `party-spawn.test` + `champ-share.test`
  asserts move to per-zone meanings (named in that slice's report). Prod: m156 + new m348 check on the EliteDesk.
  **s5 PREP shipped (world-M348s5), default still OFF (hub: the flip waits for Alex to play `?bubbles=1` with a friend):**
  - The switch: `shared/zone-owner.ts` `export const BUBBLES_DEFAULT = false`. **The flip is that one line -> `true`.** `?bubbles=1` /
    `?bubbles=0` force it either way per page (so after the flip `?bubbles=0` is the escape hatch, and m156-champ-check's flag-off legs
    must load with `?bubbles=0`).
  - Retired under bubbles (GUARDED, not deleted; flag off they run exactly as before): `encodeSnap` (SNAP_R round the host + mates)
    returns nothing under `c.bubbles`; `offFight` is always false under bubbles; `populate`'s `mates` (strays round each mate) are
    ignored under bubbles (the layer passes none either); the 130 m CHAMP_SEEN_R is only a DRAW distance under bubbles (stepChamps);
    `nodeToWake`'s mates are only mates in MY zones (wakeInMyZones). The 450 m node box (page.tsx nearNodes/fightNodes) needs no guard:
    under bubbles nothing reads a mate's nodes from my box (each member wakes only the nodes of zones it owns, which are round itself).
  - s4 gaps closed: a mate's kill of a SETTLEMENT'S infection (`infect:*`) told the world host lands in its infection (`outcomeOf` ->
    use-infection `down`), not the spread's ledger. The repeated `zone.hand` / a gone runner's last word never re-raises a champion
    that went home or that I took already: `Tomb` (node -> when, CHAMP_TAKE_MS) in stepChamps; a hand BACK to me is a new word
    (handing clears it). zone-champ.test 43/0, 10 mutations red (applied). Check leg 5 in m348-champs-check.
  - NOT closed: a member owning two zones runs ONE champion at a time (the other's waits until it ends). Two at once needs combat.ts to
    sim several champions (`c.champ` is single in champion.ts / the rounds loop / ChampionBody / the HUD bar), CHAMP_ID hits carrying
    the node, and `zone.snap` carrying a list: its own slice (s6).
- **s6: several champions per page (flag on only; world-M348s6, ee9f2bcc).** `Combat.champs` holds the champions beside `c.champ`
  (unset with the flag off, so that path is the old one: m156-champ-check --alone is the control). `wakeBeside` raises a node's
  champion beside those up (layer: one per frame, at most 4 on a page, never a node already up); the rounds loop and `stepCombat`
  walk all of them; `dropChamp` / `addChamp` keep `c.champ` set while any is up (the next moves up when it leaves). A champion hit
  under bubbles carries its node (`netHits[].n`, wire row `[CHAMP_ID, dmg, node]`), goes to THAT champion's runner, and the runner
  applies it to the one named (`champNetHit(..., one)`). `zone.snap` carries `cs` (every champion I run; `c` stays the first);
  `hearChamp` keeps all of a runner's rows (two hands from one runner both kept). `stepChamps` hands each champion whose zone left me,
  takes each word over, and draws EVERY runner's champion within CHAMP_SEEN_R (s4's "one drawn champion a page" is gone). HUD: the
  bar of the nearest. ChampionBody / Tells draw slots 1-3 only when the book is on. Tomb gains `runs` (all I run; `ran` = the first).
  zone-champ.test 67/0 (24 new), 10 mutations red (applied). Check: m348-champs-check leg 6 (fresh party; `--only6`).
  Still single: `N.shown` / `believeDown` (a drawn champion's fall believed by a non-runner) follow `c.champ` only (casts never hurt a
  champion: only rounds do, and those walk them all); the old one-host path's take-back hand (`encodeHand`) is flag-off only.

## Open questions (default picked, building on it)

1. **Zone size** = the node subsection, 200 m. Picked because a zone then holds at most one node, so "who owns the node" and
   "who owns the zone" are the same question. A champion's leash can cross a seam: the champion belongs to its NODE's zone
   wherever it chases. Alex may want bigger bubbles (e.g. a whole 1 km tile) for fewer handovers; `ZONE_M` is one constant.
2. **Fight mid-handover:** the new owner carries on from the old owner's `zone.hand` (bar + hp + Hollow rows), else from the
   last snap it holds; never a reset to full. Nobody left in the zone = it empties like a solo walk-away (champion goes home,
   its broken bars kept as `dormant`, as today).
3. **Who writes the world state:** stays the party starter (world host). A zone owner that is not the world host REPORTS
   (`zone.outcome`); the world host writes. If the world host leaves the Wilds, `partyHost` already picks the next; an
   outcome sent while nobody hosts is re-sent (like `DOWN_AGAIN`).
4. **Rank vs first-in on a tie:** first in wins whenever one client saw it first; a true same-instant claim goes to rank
   (lobby order). Alex may notice "the leader always wins a race": it only ever decides sub-second ties.
