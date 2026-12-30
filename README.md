# Pibbolo

A virtual pet fox that lives in your browser. You name it, feed it, play with it, clean it and put it to bed. Time keeps passing while you are away.

The game is finished, but it isn't online yet. To play, [run it on your computer](#run-it).

![Three screens of the game: a new egg, a happy young fox, and a grown fox asleep at night](screenshot.png)

Made with Vue 3, TypeScript and Vite, with no server and no game engine. All the pixel art is original.

## Run it

You need [Node.js](https://nodejs.org) 24, or 22.12 or newer in the 22 series. In this folder, run:

```bash
npm install
npm run dev
```

Then open the address it prints, usually <http://localhost:5173>.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the game and updates it as you edit |
| `npm test` | Runs the tests |
| `npm run check` | Looks for type mistakes |
| `npm run build` | Checks types, then builds the site into `dist/` |

The development address only works fully on the same computer, not on a phone: over a plain `http` address, browsers don't give the game the random ids it needs to hatch a pet.

## How to play

1. Type a name of 1 to 12 characters and press **Hatch**.
2. Watch the five stats. They fall slowly, by 3 to 6 points an hour. Health falls when another stat is empty.
   A stat at 20 or less turns red with a "!", and the fox looks sad.
3. Use the buttons:

| Button | What it does | Refused when |
|---|---|---|
| Feed | Fullness +30, hygiene −5 | Fullness is 90 or more |
| Play | Happiness +25, energy −5, fullness −5 | Energy is below 5 |
| Clean | Hygiene to 100 | |
| Sleep / Wake | Energy rises while asleep. Wakes by itself at 100 | Never |

A sleeping pet refuses everything except **Wake**. A grey button can still be pressed, and the game tells you why it was refused. At 0 health the pet dies.

### Growing up

| Form | When |
|---|---|
| Baby | From the start |
| Child | At 24 hours |
| Bright | At 72 hours, with 3 or fewer care mistakes |
| Scruffy | At 72 hours, with 4 or more care mistakes |

A care mistake is counted each time a stat falls to 0. An adult keeps its form for life.

### When a pet dies

The Goodbye screen shows how long it lived. Press **New egg** to start again, or **Back** there to return. **Past pets** lists every pet that has died, newest first.

### Settings

Open **Settings** from the New pet, Main or Goodbye screen.

- **Animation: on / off** stops the fox from moving. It is on at first, even if your device asks for less motion.
- **Delete all data** asks first, then removes every pet, your settings and any damaged save, in all open tabs. It can't be undone.
- **About** shows the version, where the save is kept, and the font credits.

## What each file does

| File | What it does |
|---|---|
| `src/game.ts` | All the game rules, with no browser or Vue code |
| `src/game.test.ts` | A test for every rule |
| `src/save.ts` | Loads, checks, writes and deletes the save. The only file that touches browser storage |
| `src/save.test.ts` | Tests for good, missing, damaged, blocked and deleted saves |
| `src/App.vue` | What you see: the New pet, Main, Goodbye, Past pets and Settings screens |
| `src/Sprite.vue` | Draws the fox, egg, icons and scenes from letters: each letter is one pixel |
| `src/style.css` | Colors, buttons, bars, layout and movement |
| `src/fonts/` | The two pixel fonts and their licenses |
| `src/main.ts` | Starts the site |
| `index.html` | The page the game is placed in |
| `public/licenses/` | Copies of the font licenses, published together with the fonts |
| `.github/workflows/deploy.yml` | Tests, builds and publishes the site |
| `vite.config.ts`, `tsconfig.json`, `package.json` | Settings for the build, types and packages |
| `PLAN.md` | The full plan, and the master copy of every decision |
| `design/` | The pixel art, colors, buttons and screens |

## Use the game rules in code

Each function returns a new pet and never changes the one you pass in. Times are in milliseconds, as `Date.now()` gives them.

```ts
import { act, advance, hatch, refusal } from './game'

const now = Date.now()
let pet = hatch('Mochi', crypto.randomUUID(), now)

pet = advance(pet, now + 5 * 60 * 60 * 1000) // 5 hours later: fullness is about 70
refusal(pet, 'feed') // null, so feeding is allowed
pet = act(pet, 'feed') // fullness is 100, hygiene is about 80
refusal(pet, 'feed') // 'Mochi is too full to eat.'
```

| Function | Use it to |
|---|---|
| `nameProblem(name)` | Check a name. Gives a message, or `null` if the name is fine |
| `hatch(name, id, now)` | Make a new pet. A bad name throws an error |
| `advance(pet, now)` | Bring the pet up to a time |
| `refusal(pet, action)` | Ask if an action is refused. Gives a message, or `null` if it is allowed |
| `formOf(pet)` | Get the pet's form, with its `name` and `stage` |
| `moodOf(pet)` | Get the mood to show: `'asleep'`, `'sad'`, `'happy'` or `'calm'` |
| `isLow(value)` | Check if a stat is 20 or less |
| `daysLived(pet)` | Count the full days a pet has lived |
| `act(pet, action)` | Do `'feed'`, `'play'`, `'clean'` or `'sleep'`. `'sleep'` also wakes |

## How saving works

The game saves by itself when a pet hatches, after every action, when a pet dies, and when you change a setting. There is no save button.

- **Where:** in this browser only, in `localStorage` under the key `pibbolo`. Clearing browser data deletes the pet.
- **Past pets** are kept in the same save. Only the last pet in the list can be alive.
- **Animation** is kept there too. A save without it counts as on.
- **Damaged save:** it is moved to the key `pibbolo-damaged`, and the game starts with a new egg.
- **Storage blocked or full:** you can keep playing, and the game says "Progress isn't being saved."
- **Two tabs:** both show the same pet. Each tab reads the save before it does anything, so an old tab can't undo what you did in a new one. Deleting all data in one tab shows a new egg in the others.

| Function in `src/save.ts` | Use it to |
|---|---|
| `load()` | Read the save when the game starts. Gives `{ pets, animation, problem }` |
| `read()` | Read it again while playing, without changing anything |
| `save(pets, animation)` | Write the save. Gives `false` if that failed |
| `deleteAll()` | Delete the save and any damaged copy. Gives `false` if storage is blocked |
| `onOtherTab(react)` | Run a function when another tab saves or deletes. It gets `true` if the save was deleted. Gives back a function that stops it |

## How time works

`advance()` moves the pet forward one minute at a time. The open game calls it every second and after every button press, and it works out any minutes that were missed. So 8 hours in one go gives exactly the same pet as 8 hours minute by minute.

That is also how the pet lives while the game is closed: when you come back, the game loads the last save and works out the time since then.

## How it is published

Publishing starts by hand. On the repository's **Actions** tab, choose **Publish**, then **Run workflow**. It runs the tests and the type check, builds the site and puts it on GitHub Pages. If anything fails, nothing is published.

The first time, set **Settings → Pages → Source** to **GitHub Actions**.

## Look and accessibility

- The art, colors and buttons come from `design/design.html`. To draw a sprite: `<Sprite art="fox" form="child" mood="happy" :scale="6" />`.
- The whole game works with only a keyboard, and the focus moves to the title of each new screen.
- The fox moves unless **Animation** is turned off in Settings. The device's "reduce motion" setting is not used.

## Font licenses

[Press Start 2P](src/fonts/press-start-2p-LICENSE.txt) and [VT323](src/fonts/vt323-LICENSE.txt) are free fonts under the SIL Open Font License 1.1.
