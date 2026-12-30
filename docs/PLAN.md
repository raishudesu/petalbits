# Petalbits plan

A cozy pixel-art browser game inspired by Stardew Valley: grow flowers, make bouquets, sell them at your own stall, and
give them to people. It builds on the bouquet and avatar editors of `petalbit`, a separate repo that stays unchanged.

## Decided on 2026-12-28

- Players walk around a top-down world.
- Growth runs on real time, also while the player is offline.
- Bought and gifted bouquets can be displayed or gifted, never resold.
- A gift can go to a player's mailbox, or to a link that people without an account can open.
- 10 daisy seeds a day are free, so a player without coins can always start again. The day changes at 00:00 UTC.
- Watering works once per planting.
- Development uses a local Supabase of its own. A hosted project follows before stalls open.

- Public names are two words from fixed lists, with a number when taken. Players choose once, when they open their stall.

## Core loop

Buy seeds, plant, water, harvest, make a bouquet, sell or gift it, level up, unlock the next seed.

## World

- **Farm:** starts with 6 plots. Coins buy more, up to 24.
- **Town square:** seed shop, flower buyer and other players' stalls.
- Watering cuts the remaining growth time by 25%, once per planting. Everybody has a watering can from the start.
  A growing plant gets water whatever the player holds. Holding the can only prevents planting by accident.
- Everybody also has a shovel. It digs up a growing plant after a confirmation, and the seed is lost. A ready plant is
  harvested instead.
- A small map stays on screen until the player hides it (button, or M). It is drawn from the maps the player walks on, and
  the avatar's head moves on it like a pin. Phones show only the place the player is in.
- Touch screens get a stick to walk and a Use button that does what E does. Tapping and holding the screen work too.
- New players see one tip at a time on the farm, chosen from what they have and what is growing. Tips stop at level 2.
- Short sounds, made in the browser, answer planting, watering, harvesting, coins, bouquets and new levels. A button mutes them.
- A button changes the weather: sunny, rain or snow. It is only for the eye, stays on the device, and never changes growth.
- No withering, no energy bar, no penalty for being away.

## Plants and levels

The maximum level is 10, when every seed is unlocked. The numbers were tuned with the
simulation in `src/shared/game/catalog.test.ts`: about 18 days to level 10 for a casual player (three 10-minute visits a
day) and 6 days for an active one (two hours a day). Real players have not tested them yet.

| Level | Unlocks | Seed cost | Grow time | Sells for |
|---|---|---|---|---|
| 1 | Daisy | 0 | 2 min | 5 |
| 1 | Baby's breath | 3 | 2.5 min | 10 |
| 1 | Fern | 4 | 3 min | 11 |
| 2 | Tulip | 10 | 5 min | 21 |
| 3 | Waxflower | 15 | 8 min | 31 |
| 4 | Sunflower | 25 | 15 min | 50 |
| 5 | Carnation | 35 | 25 min | 70 |
| 6 | Lavender | 45 | 40 min | 90 |
| 7 | Rose | 70 | 1 h | 130 |
| 7 | Eucalyptus | 60 | 1 h | 110 |
| 8 | Lily | 110 | 2 h | 200 |
| 9 | Hydrangea | 170 | 4 h | 300 |
| 10 | Peony | 250 | 8 h | 440 |

XP comes from harvesting, making bouquets, and a player's first sale each day. At the maximum level, coins still buy plots,
wraps, outfits and hats.

## Bouquets

- Pick, arrange and wrap, as in petalbit. Up to 10 blooms and 4 greenery, and at least 3 blooms.
- Each stem uses one from the inventory.
- A player keeps at most 24 bouquets.
- A bouquet stores its flowers and wrap only. The avatar of whoever shows or gives it holds it.

## Wardrobe

Some wraps, outfits, hats and glasses cost coins once, from 80 for round glasses to 5,000 for the crown. The prices are in
`src/shared/game/wardrobe.ts`. Hair, faces, colors, kraft paper, overalls and the dress are free. A gifted or bought bouquet
keeps its wrap, whoever holds it.

## Selling

- **Flower buyer (NPC):** always buys stems at list price, and bouquets at 1.5 times their stem value.
- **Stall:** 4 slots, open while the owner is offline. The price is 1 to 3 times the stem value, which limits coin transfers
  between accounts of the same person. A 5% fee slows inflation.
- Earnings wait at the stall until the owner collects them. The first stall sale of a day gives 50 XP.
- The town shows up to 8 random open stalls. Players find a friend's stall by name.

## Gifts

- The sender picks a background and one of 10 fixed greetings. The bouquet leaves the sender's collection.
- To a player name: the gift waits in the mailbox on the farm, at most 50 at a time. Opening it plays the reveal, and the
  bouquet joins the player's own. It can be given on, never sold.
- To a link: an unguessable public page plays the same reveal, without an account. The bouquet stays on that page. The
  mailbox lists the 20 newest links, so a lost one can be copied again.

## Technology

- Next.js, React and Tailwind for pages and menus. Phaser for the world: map, camera, collision and walking.
- Supabase for accounts and data. Players start as guests and can add an email later.
- Planting, harvesting, buying, selling and gifting are Postgres functions. The browser never writes coins, XP or timers.
- Tables: `profiles`, `plots`, `inventory`, `bouquets`, `gifts`, `items`, `wardrobe`, `coin_ledger`.
- Sign-in, gift links and the reveal can be ported from petalbit commit `9c0e052`.

## Build order

1. **Walkable farm:** map, small avatar, first tiles.
2. **Farming:** accounts, plots, seeds, inventory, NPC buyer, levels. The shop is a menu until the town exists.
3. **Bouquets:** port the bouquet and avatar editors, and connect them to the inventory and the small avatar. Step 6
   gave some of them a price.
4. **Stalls:** town square, listing, buying. Works on the local Supabase. Strangers can only trade once it is hosted.
5. **Gifts:** mailbox, gift links, reveal. Links work for people outside once the game is hosted.
6. **Polish:** phone controls, sound, tutorial, prices for wraps and clothes.

## Not in the first version

Live multiplayer, chat, seasons, fishing, mining, animals, crafting, trading stems between players, real money.
