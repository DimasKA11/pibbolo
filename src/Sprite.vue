<!--
  Draws all the pixel art: the fox, the egg, the icons and the day and night scenes.
  The art comes from design/design.html, the master design.

    <Sprite art="fox" form="child" mood="happy" :scale="6" />
    <Sprite art="feed" />

  Sprites are hidden from screen readers, so always say the same thing in words nearby.
-->
<script lang="ts">
import type { Mood } from './game'

// Each letter is one pixel and stands for a color. A dot is see-through.
const COLORS: Record<string, string> = {
  k: '#2b1b2e',
  o: '#e8743b',
  d: '#a8432a',
  w: '#fff1d0',
  p: '#f29c8f',
  t: '#2f9c8a',
  T: '#1f6f63',
  b: '#4aa3c4',
  B: '#c9ecf2',
  y: '#f2b632',
  Y: '#ffe27a',
  r: '#d1495b',
  g: '#4f9a4c',
  v: '#8e74c9',
  s: '#8a7d8c',
}
// The scruffy fox swaps these for duller colors.
const SCRUFFY: Record<string, string> = {
  o: '#b5774f',
  w: '#e6d5ad',
  d: '#7a4630',
}

// The left half of each fox. The right half is its mirror image.
const HALF = {
  baby: `..kk....
.kodkkkk
.koooooo
kooooooo
koookooo
koookooo
kwwwwwwk
kwpwwwww
.kwwwwww
..kkkkkk`,
  child: `..kk......
.kook.....
.kodkkkkkk
.koooooooo
kooooooooo
koookooooo
koookooooo
kwwwwwoowk
kwpwwwwwww
.kwwwwwwww
..kkkkkkkk
...kooowww
...koowwww
...kddkkkk`,
  adult: `..kk........
.kook.......
.koook......
.koddokkkkkk
.koddooooooo
.koooooooooo
kooooooooooo
koookkoooooo
koookkoooooo
kwwwwwoooooo
kwpwwwwwoowk
.kwwwwwwwwwk
..kwwwwwwwkw
...kkkkkkkkk
....koooowww
...koooowwww
...koooowwww
...kooookwww
...kdddkkkkk
....kkk.....`,
}
const TAIL = {
  child: `...kk.
..kwwk
.kowwk
koooook
kooook.
.kkkk..`,
  adult: `......kkk.
.....kwwwk
....kwwwwk
...koowwwk
..koooowok
.koooooook
koooooook.
kkkkkkkk..`,
}
// Where the left eye starts (row, column) and how wide it is.
const EYES = { baby: [4, 4, 1], child: [5, 4, 1], adult: [7, 4, 2] }

const ICON = {
  feed: `......gg....
.....g......
..kkkgkkk...
.krrrgrrrk..
krwrrrrrrrk.
krwrrrrrrrk.
krrrrrrrrrk.
krrrrrrrrrk.
.krrrrrrrk..
.krrrrrrrk..
..kkrrrkk...
....kkk.....`,
  play: `...kkkkkk...
..kbbwwrrk..
.kbbbwwrrrk.
kbbbbwwrrrrk
kbbbbwwrrrrk
kwwwwyywwwwk
kwwwwyywwwwk
krrrrwwbbbbk
krrrrwwbbbbk
.krrrwwbbbk.
..krrwwbbk..
...kkkkkk...`,
  clean: `.....kk.....
.....kk.....
....kbbk....
....kbbk....
...kbbbbk...
..kbBbbbbk..
..kbBbbbbk..
.kbBbbbbbbk.
.kbBbbbbbbk.
.kbbbbbbbbk.
..kbbbbbbk..
...kkkkkk...`,
  sleep: `....kkkk....
..kkYYk.....
.kYYYk......
.kYYk.......
kYYYk.......
kYYYk......k
kYYYYk....kk
kYYYYYkkkkYk
.kYYYYYYYYk.
.kYYYYYYYYk.
..kkYYYYkk..
....kkkk....`,
  wake: `.....kk.....
.k...kk...k.
..k......k..
....kkkk....
...kyyyyk...
kk.kyYyyk.kk
kk.kyyyyk.kk
...kyyyyk...
....kkkk....
..k......k..
.k...kk...k.
.....kk.....`,
  egg: `....kkkk....
...kwwwwk...
..kwwwowwk..
..kwwooowk..
.kwwwwowwwk.
.kwwwwwwwwk.
kwoowwwwwwwk
kwoowwwwoowk
kwwwwwwwoowk
.kwwwwwwwwk.
..kkwwwwkk..
....kkkk....`,
  paw: `............
...kk..kk...
...kk..kk...
.kk......kk.
.kk......kk.
.kk......kk.
....kkkk....
...kkkkkk...
..kkkkkkkk..
..kkkkkkkk..
...kk..kk...
............`,
  gear: `............
.....kk.....
..kk.kk.kk..
..kkkkkkkk..
...kkkkkk...
.kkkk..kkkk.
.kkkk..kkkk.
...kkkkkk...
..kkkkkkkk..
..kk.kk.kk..
.....kk.....
............`,
  trash: `....kkkk....
....k..k....
.kkkkkkkkkk.
.krrrrrrrrk.
.kkkkkkkkkk.
..krwrrwrk..
..krwrrwrk..
..krwrrwrk..
..krwrrwrk..
..krrrrrrk..
..kkkkkkkk..
............`,
  back: `............
.....kk.....
....kkk.....
...kkkk.....
..kkkkkkkkk.
.kkkkkkkkkk.
.kkkkkkkkkk.
..kkkkkkkkk.
...kkkk.....
....kkk.....
.....kk.....
............`,
  heart: `............
..kkk..kkk..
.krrrkkrrrk.
krwrrrrrrrrk
krwrrrrrrrrk
krrrrrrrrrrk
.krrrrrrrrk.
..krrrrrrk..
...krrrrk...
....krrk....
.....kk.....
............`,
  happy: `...kkkkkk...
..kyyyyyyk..
.kyyyyyyyyk.
kyykyyyykyyk
kyykyyyykyyk
kyyyyyyyyyyk
kyykyyyykyyk
kyyykkkkyyyk
.kyyyyyyyyk.
..kyyyyyyk..
...kkkkkk...
............`,
  energy: `......kkkk..
.....kyyk...
....kyyk....
...kyyk.....
..kyyykkkk..
.kyyyyyyk...
.kkkkyyk....
...kyyk.....
..kyyk......
..kyk.......
..kk........
............`,
}

export type Icon = keyof typeof ICON

/** A picture: its size in pixels, and its shapes as [color, SVG path], drawn in order. */
interface Picture {
  width: number
  height: number
  shapes: [string, string][]
}

/** Turns a drawing made of letters into rows of single letters that can be changed. */
const parse = (map: string) => map.split('\n').map((row) => [...row])

/** The SVG path of a rectangle. */
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h-${w}z`

/** Draws layers of letters, each at its own place. Later layers cover earlier ones. */
function draw(layers: { rows: string[][]; x: number; y: number }[], colors = COLORS): Picture {
  const pixels = new Map<string, string>()
  let width = 0
  let height = 0
  for (const layer of layers) {
    layer.rows.forEach((row, y) => {
      row.forEach((letter, x) => {
        if (letter !== '.') pixels.set(rect(layer.x + x, layer.y + y, 1, 1), colors[letter])
      })
      width = Math.max(width, layer.x + row.length)
    })
    height = Math.max(height, layer.y + layer.rows.length)
  }
  // One path per color keeps the page small.
  const paths = new Map<string, string>()
  for (const [path, color] of pixels) paths.set(color, (paths.get(color) ?? '') + path)
  return { width, height, shapes: [...paths] }
}

/** Draws a fox in one of its forms (an id from FORMS in game.ts) and moods. */
function fox(form: string, mood: Mood): Picture {
  const kind = form === 'baby' || form === 'child' ? form : 'adult'
  const half = parse(HALF[kind])
  const [row, col, wide] = EYES[kind]

  if (mood === 'asleep') {
    // Closed eyes: a flat line under where the eyes were.
    for (let i = 0; i < wide; i++) half[row][col + i] = 'o'
    for (let i = -1; i < wide; i++) half[row + 1][col + i] = 'k'
  } else if (mood === 'happy') {
    // Smiling eyes: little arches.
    for (let i = 0; i < wide; i++) half[row + 1][col + i] = 'o'
    half[row + 1][col - 1] = 'k'
    half[row + 1][col + wide] = 'k'
  } else if (mood === 'sad') {
    // Worried brows and a tear.
    half[row - 1][col - 1] = 'k'
    for (let i = 0; i < wide; i++) half[row][col + i] = i ? 'k' : 'o'
    half[row + 2][col] = 'b'
  }
  if (form === 'bright') {
    // The teal scarf.
    half[13] = [...'...kTTTTTTTT']
    half[14] = [...'....kttttttt']
  }

  const rows = half.map((r) => [...r, ...[...r].reverse()])
  /** Changes single pixels after mirroring, for details on one side only. */
  const dot = (letter: string, ...places: [number, number][]) => places.forEach(([r, c]) => (rows[r][c] = letter))
  if (form === 'bright') dot('t', [15, 14], [15, 15], [16, 14], [16, 15], [17, 15]) // end of the scarf
  if (form === 'scruffy') {
    dot('k', [2, 9], [2, 11], [1, 10], [2, 14], [1, 2], [1, 3]) // messy hair and a bent ear
    dot('o', [2, 10])
    dot('.', [0, 2], [0, 3])
    dot('d', [5, 15], [5, 17], [6, 16], [15, 5], [16, 6], [9, 20]) // dirt
  }

  const layers = [{ rows, x: 0, y: 0 }]
  if (kind === 'child') layers.unshift({ rows: parse(TAIL.child), x: 15, y: 8 })
  if (kind === 'adult') layers.unshift({ rows: parse(TAIL.adult), x: 18, y: 11 })
  return draw(layers, form === 'scruffy' ? { ...COLORS, ...SCRUFFY } : COLORS)
}

/** Draws the sky and hills, by day or by night. */
function scene(night: boolean): Picture {
  const [skyTop, skyLow, hills, grass] = night
    ? ['#2d2a5a', '#3b3772', '#2f5a5e', '#28494f']
    : ['#a9dbe0', '#c8ebe6', '#8cc46f', '#6fae5a']
  const shapes: [string, string][] = [
    [skyTop, rect(0, 0, 80, 54)],
    [skyLow, rect(0, 20, 80, 34)],
  ]
  const yellow = '#ffe27a'
  if (night) {
    // A full moon with a bite of sky taken out, then the stars.
    shapes.push([yellow, rect(62, 4, 6, 12) + rect(59, 7, 12, 6) + rect(60, 5, 10, 10)])
    shapes.push([skyTop, rect(57, 3, 8, 9) + rect(59, 3, 8, 7)])
    const stars = [[8, 6], [20, 12], [34, 5], [46, 14], [72, 20], [14, 22]]
    shapes.push(['#fff1d0', stars.map(([x, y]) => rect(x, y, 1, 1)).join('')])
  } else {
    // The sun, then two clouds.
    shapes.push([yellow, rect(60, 5, 10, 10) + rect(62, 3, 6, 14) + rect(58, 7, 14, 6)])
    shapes.push(['#fff', rect(8, 9, 14, 4) + rect(11, 6, 7, 3) + rect(38, 14, 12, 3) + rect(41, 12, 5, 2)])
  }
  shapes.push([hills, [1, 3, 4, 3, 1, 0, 2, 4, 3, 1].map((up, i) => rect(i * 8, 34 - up, 8, 20)).join('')])
  const blades = [4, 15, 60, 70, 76].map((x, i) => rect(x, 41 + (i % 2), 1, 3) + rect(x + 2, 41, 1, 3))
  shapes.push([grass, rect(0, 43, 80, 11) + blades.join('')])
  return { width: 80, height: 54, shapes }
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    art: 'fox' | 'day' | 'night' | Icon
    form?: string // for the fox
    mood?: Mood // for the fox
    scale?: number // screen pixels for each art pixel
  }>(),
  { form: 'baby', mood: 'calm', scale: 2 },
)

const picture = computed(() => {
  if (props.art === 'fox') return fox(props.form, props.mood)
  if (props.art === 'day' || props.art === 'night') return scene(props.art === 'night')
  return draw([{ rows: parse(ICON[props.art]), x: 0, y: 0 }])
})
</script>

<template>
  <svg
    :width="picture.width * scale"
    :height="picture.height * scale"
    :viewBox="`0 0 ${picture.width} ${picture.height}`"
    aria-hidden="true"
  >
    <path v-for="([color, path], i) in picture.shapes" :key="i" :fill="color" :d="path" />
  </svg>
</template>
