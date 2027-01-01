# Petalbits plan

A cozy pixel-art browser game inspired by Stardew Valley: grow flowers, make bouquets, sell them at your own stall, and
save them as pictures. It builds on the bouquet and avatar editors of `petalbit`, a separate repo that stays unchanged.

## Decided on 2026-12-28

- Players walk around a top-down world.
- Growth runs on real time, also while the game is closed.
- Bought bouquets are kept, never resold.
- 10 daisy seeds a day are free, so a player without coins can always start again. The day changes at 00:00 UTC.
- Watering works once per planting.

## Decided on 2026-12-30

These replace the earlier plan for accounts, trading between players, and gifts.

- The game is single player and works offline. It runs in Docker, on the player's own computer.
- There are no accounts and no player names. The farm is saved in the browser.
  Players can export it to a file and import it in another browser, which replaces the farm there.
- The sellers in town are NPCs with random bouquets. NPC customers buy from the player's stall.
- Players save a bouquet as a PNG with the watermark "MADE WITH PETALBITS", instead of sending a gift or a link.

## Core loop

Buy seeds, plant, water, harvest, make a bouquet, sell it or save its picture, level up, unlock the next seed.

## World

- **Farm:** starts with 6 plots. Coins buy more, up to 24.
- **Town square:** seed shop, flower buyer, the player's stall and NPC sellers.
- Watering cuts the remaining growth time by 25%, once per planting. Everybody has a watering can from the start.
  A growing plant gets water whatever the player holds. Holding the can only prevents planting by accident.
- Everybody also has a shovel. It digs up a growing plant after a confirmation, and the seed is lost. A ready plant is
  harvested instead.
- A small map stays on screen until the player hides it (button, or M). It is drawn from the maps the player walks on, and
  the avatar's head moves on it like a pin. Phones show only the place the player is in.
- Touch screens get a stick to walk and a Use button that does what E does. Tapping and holding the screen work too.
- New players first get a guide in six steps: walking, their look, growing, bouquets and coins. A button opens it again until
  they have seen the last step. Then the guide and its button are gone for good.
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

XP comes from harvesting, making bouquets, and the first stall sale each day. At the maximum level, coins still buy plots,
wraps, outfits and hats.

## Bouquets

- Pick, arrange and wrap, as in petalbit. Up to 10 blooms and 4 greenery, and at least 3 blooms.
- Each stem uses one from the inventory.
- A player keeps at most 24 bouquets.
- A bouquet stores its flowers and wrap only. The player's avatar holds it.

## Wardrobe

Some wraps, outfits, hats and glasses cost coins once, from 80 for round glasses to 5,000 for the crown. The prices are in
`src/shared/game/wardrobe.ts`. Hair, faces, colors, kraft paper, overalls and the dress are free. A bought bouquet
keeps its wrap.

## Selling

- **Flower buyer (NPC):** always buys stems at list price, and bouquets at 1.5 times their stem value.
- **The player's stall:** 4 slots. The price is 1 to 3 times the stem value. An NPC customer buys the bouquet after a wait
  that grows with the price: 5 minutes at the lowest price, 45 minutes at the highest. The wait also runs while the game is
  closed. A 5% fee applies.
- Earnings wait at the stall until the player collects them. The first stall sale of a day gives 50 XP.
- **Stalls in town:** 8 NPC sellers with random names and looks. Each has 1 to 4 random bouquets, at 1 to 3 times the stem
  value. Every visit to town brings new ones.

## Pictures

- The player picks a background and saves the bouquet, held by their avatar, as a 1280x1600 PNG. The watermark is only in
  the file.
- The bouquet stays in the collection. The player can also throw a bouquet away, to make room.

## Technology

- Next.js, React and Tailwind for pages and menus. Phaser for the world: map, camera, collision and walking.
- Next.js exports a static site, and nginx serves it in Docker. The browser asks no other host for anything.
- The save is one JSON string in localStorage. Players can change it, which hurts nobody in a single player game.

## Build order

1. **Walkable farm:** map, small avatar, first tiles.
2. **Farming:** plots, seeds, inventory, NPC buyer, levels.
3. **Bouquets:** port the bouquet and avatar editors, and connect them to the inventory and the small avatar.
4. **Stalls:** town square, listing, buying.
5. **Gifts:** mailbox, gift links, reveal. Step 7 removed them.
6. **Polish:** phone controls, sound, tutorial, prices for wraps and clothes.
7. **Offline:** save in the browser, NPC sellers and customers, pictures instead of gifts, Docker.

## Not in the first version

Multiplayer, chat, seasons, fishing, mining, animals, crafting, real money.
