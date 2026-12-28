# Petalbit asset spec

Source of truth for every sprite. The renderer and the art both follow this file.

## Global rules

- Scene canvas is 160x200 logical pixels. The app upscales it by whole numbers with nearest-neighbor.
- PNG, RGBA. Alpha is only 0 or 255: no anti-aliasing, blur or gradients.
- Style: 8-bit console game sprites (NES era). Cute, chunky, flat and bold.
- Art pixels are 2x2 scene pixels, aligned to even coordinates. The scene is really an 80x100 picture, and a 24x24 flower
  is a 12x12 drawing. Every sprite follows this grid, so pixel sizes never mix.
- Each flower, filler, greenery, wrap and ribbon uses at most 4 colors, outline included (glasses and hats: 5). Shade with flat blocks: one base,
  one shadow, one small highlight. No soft ramps, no dithering noise.
- Outlines are 1 art pixel, near-black (`#1c1420` or similar), never pure black. Light comes from the top left.
- All colors come from one shared palette of at most 24 colors, plus the recolor keys below. Saturated and clear, like a
  console palette: reds, pinks, yellow, violet, blue, leaf green, cream.
- Sprites are never rotated or scaled at runtime. Horizontal flip is allowed.
- Published sprite IDs are permanent. Never rename or remove one.

## Sprites (first set)

| Type | Size | IDs |
|---|---|---|
| Main flower heads | 24x24 | rose, tulip, sunflower, daisy, peony, lily, hydrangea, carnation |
| Fillers | 16x16 | babys-breath, lavender, waxflower |
| Greenery | 24x32 | eucalyptus, fern |
| Wraps | 160x200, `back` and `front` layers | kraft, pink-paper |
| Ribbon | 160x200 | bow |
| Avatar | 160x200 layers | see below |

Flowers are heads only: the wrap hides the stems. Each flower must be recognizable by silhouette at 1x.

## Avatar

One front-facing chibi pose holding a bouquet at chest height. The face stays fully visible above the bouquet.
All avatar layers are full-canvas, so they align at 0,0 with no offsets.

- `body`: head, torso, legs, without hands
- `hands`: hands and forearms gripping the wrap, drawn in front of it
- `face`: happy, shy, wink
- `hair-back` and `hair-front`: bob, long, short, curly
- `glasses` (optional): round, square, sunglasses, hearts. Centered on the eyes
- `hat` (optional): beanie, straw-hat, cap, flower-crown, cat-ears, crown. Must fit every hair style and never cover the face
- `outfit` and `outfit-sleeves`: overalls, dress, sweater (sleeves draw in front of the wrap)

## Recolor keys

Recolorable layers use these exact colors, in the order light, mid, dark, outline. The renderer swaps them.

- Skin: `#ff0001 #cc0001 #990001 #660001`
- Hair: `#00ff01 #00cc01 #009901 #006601`
- Outfit: `#0001ff #0001cc #000199 #000166`

## Layer order, back to front

hair-back, body, outfit, face, glasses, hair-front, hat, wrap back, greenery, fillers and flowers, wrap front, ribbon, outfit-sleeves, hands

## Files

- `public/sprites/<type>/<id>[-<layer>].png`
- `public/sprites/manifest.json`: ID, type, display name, file paths and size of each sprite; recolor ramps (at least 5 skin, 6 hair, 6 outfit); bouquet slots as center x,y in scene pixels, sorted back to front. Slot centers are even numbers, to stay on the art-pixel grid
- `tools/sprites/`: Python and Pillow generator that rebuilds everything deterministically, plus a validator
