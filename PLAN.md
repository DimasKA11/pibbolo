# Pibbolo: project plan

*The name is invented. Web searches on 2026-12-29 found no game, app, toy or brand using it. Before any commercial launch, search the USPTO, EUIPO and your own country's trademark registers. Backup name: Tumblekip. All creatures and art must be original.*

## 1. What it does

A virtual pet fox that lives in your browser. You name it, feed it, play with it, clean it and put it to bed. It keeps living while the tab is closed, so what you find when you come back depends on how well you looked after it.

- **Player:** one person. The first version has no account and no server; login and cloud save are planned for later (section 8).
- **Goal:** raise the pet to adulthood. Good care and poor care lead to different adults.
- **Portfolio point:** real time passes while the game is closed, and the result is predictable and tested.

### Use cases

![Use case diagram: what the player does, including settings, and what the system clock does](design/use-cases.png)

- **Player:** the person who cares for the pet.
- **System (clock):** the game checks the computer's clock and changes the pet by itself, even for time when the game was closed.

Saving is not shown because it happens automatically.

## 2. Game design

### Core loop

Open the game → see what changed → care for the pet → leave → time passes → come back.

### Stats

All run from 0 to 100, and higher is better.

| Stat | Change per hour | Restored by |
|---|---|---|
| Fullness | −6 | Feed |
| Happiness | −5 | Play |
| Energy | −4 awake, +12.5 asleep | Sleep |
| Hygiene | −3 | Clean |
| Health | −1 for each stat at 0; +2 when all four are above 50 | Good care |

At 0 health the pet dies. Each time a stat falls to 0 counts as one **care mistake**.

### Actions

| Action | Effect | Refused when |
|---|---|---|
| Feed | Fullness +30, hygiene −5 | Fullness is 90 or more, or asleep |
| Play | Happiness +25, energy −5, fullness −5 | Energy is below 5, or asleep |
| Clean | Hygiene to 100 | Asleep |
| Sleep / Wake | Switches sleep on or off; wakes by itself at 100 energy | Never |

### Growth

| Stage | Starts at | Form |
|---|---|---|
| Baby | Birth | Baby |
| Child | 24 hours | Child |
| Adult | 72 hours | **Bright** with 3 or fewer care mistakes, otherwise **Scruffy** |

### Balance check

A 30-day simulation of these numbers, with full care at each visit:

| Play style | Result |
|---|---|
| Two visits a day, 12 hours apart | Healthy, 0 mistakes |
| 8 am and 10 pm | Healthy, 0 mistakes, but one stat gets close to 0 |
| One visit a day | Dies on day 12 |
| Never visited | Dies after about 49 hours |

### Look

The pet is a **retro pixel fox**. The style is 8-bit: chunky pixel outlines, flat colors and a warm sand background. `design/design.html` is the master design. It holds the real pixel art, colors and button styles, so the game reuses them instead of redrawing them.

![The fox at every stage and mood, the icons and the colors](design/characters.png)

- **Fonts:** Press Start 2P for titles and buttons, VT323 for text and numbers. Both are free under the SIL Open Font License.
- **Baby** is a small round fox, **Child** gains a body and tail, **Bright** wears a teal scarf, and **Scruffy** has dull, messy fur.

The fox shows the first mood that fits:

| Mood | When |
|---|---|
| Asleep | Sleeping |
| Needs care | Any stat is 20 or less |
| Happy | Happiness is 60 or more |
| Calm | Any other time |

### Movement

The fox bobs, and hops when it is fed, played with or cleaned. Movement is on by default, even if the device asks for less motion. The player can turn it off in Settings.

### Buttons

![Every button in every state](design/buttons.png)

- Every button has an icon and a word, and is at least 48 pixels tall.
- A refused button looks grey but can still be pressed. It then says why, for example "Mochi is too full to eat."
- Hatch is refused until the pet has a name. Sleep, Wake, New egg, Past pets, Settings, Cancel, Delete and Back always work.

### Bars, messages and name box

![Stat bars, messages and the name box](design/parts.png)

A stat at 20 or less turns red and gets a "!", so the warning doesn't depend on color alone.

### Screens

![New pet, Main, Goodbye, Past pets and Settings screens](design/screens.png)

There are five screens: **New pet**, **Main**, **Goodbye**, **Past pets** and **Settings**. The main screen turns to night while the fox sleeps.

**Back on the New egg screen** returns to Goodbye. It is hidden for the very first egg, because there is nothing to go back to.

### Settings

Settings opens from New pet, Main and Goodbye. It has:

- **Animation: on / off.** It is on by default, even if the device asks for less motion. The choice is saved.
- **Delete all data.** It asks "Delete every pet? This can't be undone." first. Then it removes the living pet, past pets, settings and any damaged copy, in all open tabs, and shows a new egg.
- **About.** It shows the game's name and version, a short description, where the save is kept, and the font credits.

## 3. MVP

**In**

1. Name and hatch a pet
2. Five stats that change in real time
3. Four actions
4. Catch-up for time spent away
5. Three stages with two adult forms
6. Death, starting again, and a list of past pets
7. Automatic local save
8. Works on phone and desktop, and by keyboard
9. Settings: animation on or off, delete all data, and about

**Planned next:** login and cloud save (section 8).

**Later, only if wanted:** mini-games, coins and shop, sound, more species, save export and import.

**Out:** live multiplayer. Reminders while the game is closed also wait, because they need a server.

**The MVP is done when**

- Closing the tab for 8 hours gives the same pet as leaving it open for 8 hours.
- Refreshing never loses progress.
- A damaged save never crashes the game.
- It is live at a public link with a README.

## 4. Tech

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, checked with `vue-tsc` | Catches mistakes in stat and save data |
| UI | Vue 3, with `<script setup>` | Close to plain HTML, and each `.vue` file keeps its markup and logic together, so it is easy to maintain |
| Build | Vite | Standard, quick setup |
| Art | Original pixel fox as SVG, moved with CSS | Already drawn in `design/design.html`; no game engine needed |
| Tests | Vitest | Works with Vite as is |
| Database | Browser `localStorage` | See below |
| Hosting | GitHub Pages | Free for a public repository, and there is no server to run |

No Vue Router, Pinia, game engine or backend in the MVP.

### Why `localStorage`

The whole save is one small piece of JSON. `localStorage` writes immediately, so the save finishes even as the tab closes. IndexedDB, the browser's larger database, writes in the background and could miss that moment. It becomes worth using if saves grow to thousands of records.

### How time works

One function, `advance(pet, now)`, does all of it. It moves the pet forward in one-minute steps from `updatedAt` to `now`, stopping if the pet dies. The open game and the catch-up after time away both call it, so they cannot disagree.

```text
src/
  game.ts        rules: advance(), actions, forms
  game.test.ts   tests for the rules
  save.ts        load, check and write the save
  save.test.ts   tests for damaged and missing saves
  App.vue        the five screens
  Sprite.vue     fox, egg and icons
  style.css      colors, fonts and buttons
  fonts/         the two pixel fonts and their licenses
```

## 5. Data (MVP)

```mermaid
erDiagram
  SAVE ||--o{ PET : contains
  FORM ||--o{ PET : "current form of"
  FORM |o--o{ FORM : "evolves into"

  SAVE {
    int version "save format number"
    boolean animation "on unless turned off"
  }
  PET {
    uuid id PK
    string formId FK
    string name
    datetime bornAt
    datetime updatedAt "last simulated minute"
    datetime diedAt "empty while alive"
    float fullness
    float happiness
    float energy
    float hygiene
    float health
    boolean asleep
    int careMistakes
  }
  FORM {
    string id PK
    string evolvesFromId FK "empty for baby"
    string name
    string stage
    int minAgeHours
    int maxCareMistakes "empty means any"
  }
```

- **SAVE and PET** are stored in `localStorage` under one key, `pibbolo`.
- **`animation`** is the only setting. An old save without it counts as on, so the save `version` stays 1.
- **FORM** is fixed game data. It lives in the code and is never saved.
- `localStorage` has no tables or foreign keys, so the code enforces the rules below.

### Data rules

- At most one pet has an empty `diedAt`. The others are past pets.
- Times are stored in UTC.
- Stats stay between 0 and 100.
- `name` is 1 to 12 characters after trimming.
- When several forms fit, the pet takes the one with the lowest `maxCareMistakes` that it still meets.

## 6. Risks

| Risk | Handling |
|---|---|
| Player clears browser data | The pet is lost. The game warns about this on the New pet screen. Cloud save fixes it in V2 |
| Player deletes their data by mistake | The game asks first, and says it can't be undone |
| Movement makes a player dizzy | It is small, and can be turned off in Settings |
| Save is damaged | Keep a copy under a second key, then start fresh |
| Storage is blocked or full | Keep playing and show "Progress isn't being saved" |
| Game open in two tabs | Each tab picks up the other's save through the browser's `storage` event |
| Clock moved backwards | Treat it as no time passed |
| Clock moved forwards | Allowed. It is a solo game, so cheating hurts nobody |

## 7. Build order

1. **Rules:** `game.ts` with tests, no screen yet
2. **Playable:** stats, buttons and a placeholder pet
3. **Saving:** load, catch-up, damaged saves, two tabs
4. **Life:** growth, death, past pets
5. **Looks:** sprites, animation, phone layout, accessibility
6. **Settings:** animation, delete all data, about, and Back on the New egg screen
7. **Launch:** README, GitHub Pages

## 8. Later: login and cloud save

Not part of the MVP. This section exists so the MVP doesn't block it.

### Stages

| Version | Adds | Needs |
|---|---|---|
| V1 (MVP) | Everything in section 3 | Browser only |
| V2 | Login, cloud save, the same pet on several devices | Hosted database and login |
| V3, if wanted | Reminders, visiting friends' pets, leaderboards | Server code as well |

### What V1 does now to prepare

These cost almost nothing today and avoid a rewrite later.

1. Pet ids are random UUIDs, so pets from different devices never clash.
2. Times are stored in UTC, so changing time zone doesn't age the pet.
3. The save has a `version`, so old saves can be upgraded.
4. Only `save.ts` touches storage.
5. `game.ts` uses no browser or Vue features, so a server could run the same rules.

V1 has no login code, unused cloud settings or empty "sync" functions.

### V2 tech

| Part | Choice | Why |
|---|---|---|
| Database | Postgres, hosted by Supabase | Real tables and foreign keys that match the ERD |
| Login | Supabase Auth, email link or Google | No passwords for us to store |
| Security | Row-level security | The database itself only lets players reach their own pets |
| Website | Stays on GitHub Pages | The browser talks to Supabase directly |

Check Supabase's free plan before starting V2. Free projects are reported to pause after about a week without use.

### V2 data

```mermaid
erDiagram
  USER ||--o{ PET : owns
  FORM ||--o{ PET : "current form of"
  FORM |o--o{ FORM : "evolves into"

  USER {
    uuid id PK "managed by Supabase Auth"
    string email
  }
  PET {
    uuid id PK
    uuid userId FK "new in V2"
    int revision "new in V2, +1 on each cloud save"
    int saveVersion "moved here from SAVE"
    string formId FK
    string name
    datetime bornAt
    datetime updatedAt
    datetime diedAt "empty while alive"
    float fullness
    float happiness
    float energy
    float hygiene
    float health
    boolean asleep
    int careMistakes
  }
  FORM {
    string id PK "still lives in the code"
    string evolvesFromId FK
  }
```

A unique index on `userId` where `diedAt` is empty limits each player to one living pet. Deleting an account deletes its pets.

### How sync works

- **The local save stays.** The game loads from the device first, then syncs, so it still works offline or if the cloud is down.
- **Playing without an account stays possible.** Login is an extra.
- **First login:** past pets from the device are uploaded. If the device and the cloud each have a living pet, the player picks which one to keep.
- **Settings stay on each device.** The animation choice is not synced.
- **Two devices:** a cloud save must name the `revision` it started from. If the cloud has moved on, the player picks which copy to keep, so nothing is silently overwritten.

### Why it scales

The server never has to run the pets. It stores each pet's last state and time, and `advance()` works out the rest when the player returns. A pet nobody opens costs only one stored row. The game syncs after actions and when the player leaves, not every minute.

### New duties in V2

- Storing emails means a privacy notice and a "delete my account" button.
- Players can edit their own saves. That is harmless in a solo game, but leaderboards or trading in V3 would need the server to check every action.
