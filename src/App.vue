<!--
  The whole screen, with its five views: New pet, Main, Goodbye, Past pets and Settings.
  The rules live in game.ts and saving lives in save.ts: this file only shows the pet and passes on
  what the player presses.
-->
<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import {
  act,
  advance,
  daysLived,
  formOf,
  hatch,
  isLow,
  moodOf,
  nameProblem,
  refusal,
  type Action,
  type Pet,
} from './game'
import { version } from '../package.json'
import { deleteAll, load, onOtherTab, read, save } from './save'
import Sprite, { type Icon } from './Sprite.vue'

const pets = shallowRef<Pet[]>([]) // oldest first
const pet = computed(() => pets.value.at(-1)) // the newest: alive, or the one to say goodbye to
const pastPets = computed(() => pets.value.filter((p) => p.diedAt !== null).reverse()) // newest first
const wantsEgg = ref(false) // "New egg" was pressed on the Goodbye screen
const opened = ref<'past' | 'settings' | null>(null) // a screen on top of the others, closed with Back
const view = computed(() => {
  if (opened.value) return opened.value
  if (pet.value?.diedAt === null) return 'main'
  return pet.value && !wantsEgg.value ? 'goodbye' : 'egg'
})
const name = ref('')
const nameError = ref('')
const nameBox = useTemplateRef('nameBox')
const title = useTemplateRef('title')
const animation = ref(true) // the choice made in Settings
const asksDelete = ref(false) // "Delete all data" was pressed, and the game asks if the player is sure
let askedAt = 0 // when it asked
const safeButton = useTemplateRef('safeButton') // Cancel while it asks, "Delete all data" otherwise
const message = ref('')
const warns = ref(false) // the message is bad news, so its box turns pink
const hops = ref(0) // goes up by 1 each time the fox should hop
let saidAt = 0 // when the message appeared, so an old one can be cleared
const saveFailed = ref(false)

// Each stat with its label, icon, bar color, and how the pet feels when it is low.
const STATS = [
  ['fullness', 'Fullness', 'feed', 'var(--orange)', 'hungry'],
  ['happiness', 'Happiness', 'happy', 'var(--mustard)', 'bored'],
  ['energy', 'Energy', 'energy', 'var(--violet)', 'tired'],
  ['hygiene', 'Hygiene', 'clean', 'var(--sky)', 'dirty'],
  ['health', 'Health', 'heart', 'var(--teal)', 'unwell'],
] as const

// What the game says after each action.
const DONE: Record<Action, (pet: Pet) => string> = {
  feed: (p) => `${p.name} ate an apple. Yum!`,
  play: (p) => `${p.name} had fun!`,
  clean: (p) => `${p.name} is clean.`,
  sleep: (p) => (p.asleep ? `${p.name} fell asleep. Wakes up at 100 energy.` : `${p.name} woke up.`),
}

/** What the message box says when there is no news: how the pet feels, such as "Mochi is hungry and dirty." */
function feeling(p: Pet): string {
  const mood = moodOf(p)
  if (mood === 'asleep') return 'Zzz... Wakes up at 100 energy.'
  if (mood === 'happy') return `${p.name} is happy to see you!`
  if (mood === 'calm') return `${p.name} is doing fine.`
  const low = STATS.filter(([stat]) => isLow(p[stat])).map(([, , , , feels]) => feels)
  const last = low.pop()
  return `${p.name} is ${low.length ? `${low.join(', ')} and ` : ''}${last}.`
}

/** Shows a message to the player for a minute. Pass true as `warn` for bad news. */
function say(text: string, warn = false) {
  message.value = text
  warns.value = warn
  saidAt = Date.now()
}

/** Saves all pets and the animation choice, and turns the "isn't being saved" warning on or off. */
function store() {
  saveFailed.value = !save(pets.value, animation.value)
}

/**
 * The pets to go on with. Normally the saved ones, because another tab may have changed or deleted
 * them. It takes over the saved animation choice too. When saving fails or the save can't be read,
 * what is in memory is newer, so that is used.
 */
function latest(): Pet[] {
  const saved = read()
  if (saveFailed.value || saved.problem) return pets.value
  animation.value = saved.animation
  return saved.pets
}

/** Goes back to how the game is before the first pet. Use it after all data was deleted. */
function startOver() {
  pets.value = []
  animation.value = true
  wantsEgg.value = false
  opened.value = null
  asksDelete.value = false
  name.value = ''
  nameError.value = ''
  message.value = ''
  hops.value = 0
}

/**
 * Brings the pet up to the present and says so if it died, grew or woke up. Does nothing before
 * the first egg hatches. It normally doesn't save: the last save plus the time since then always
 * gives this same pet.
 */
function tick() {
  if (message.value && Date.now() - saidAt > 60_000) message.value = ''
  const all = latest()
  const before = all.at(-1)
  if (!before) {
    if (pets.value.length) startOver() // another tab deleted them
    return
  }
  const now = advance(before, Date.now())
  const seen = pet.value?.id === before.id ? pet.value : before // what the player saw last
  pets.value = [...all.slice(0, -1), now]
  if (now.diedAt === null) wantsEgg.value = false

  if (now.diedAt !== seen.diedAt) say(`${now.name} has died.`, true)
  else if (now.formId !== seen.formId) say(`${now.name} grew into a ${formOf(now).name} fox!`)
  else if (seen.asleep && !now.asleep) say(`${now.name} woke up.`)
  // A death must last, and so must the new time after the clock was moved backwards.
  if (now.diedAt !== before.diedAt || now.updatedAt < before.updatedAt) store()
}

/** Hatches a pet with the typed name, or says what is wrong with the name. */
function hatchPet() {
  tick()
  if (pet.value?.diedAt === null) return // another tab hatched one first
  nameError.value = nameProblem(name.value) ?? ''
  if (nameError.value) return nameBox.value?.focus()
  const baby = hatch(name.value, crypto.randomUUID(), Date.now())
  pets.value = [...pets.value, baby]
  store()
  wantsEgg.value = false
  name.value = ''
  hops.value = 0
  say(`${baby.name} is happy to see you!`)
}

/** Opens a screen, or goes back to the one before. Clears the message, which belonged to the old one. */
function show(screen: 'egg' | 'past' | 'settings' | 'back') {
  if (screen === 'egg') wantsEgg.value = true
  else if (screen !== 'back') opened.value = screen
  else if (opened.value) opened.value = null
  else wantsEgg.value = false // from a new egg back to Goodbye
  asksDelete.value = false
  message.value = ''
  nameError.value = ''
  hops.value = 0 // or the fox would hop again when its screen comes back
}

/** Turns the fox's movement on or off, and saves the choice. */
function toggleAnimation() {
  const choice = !animation.value // before tick(), which may take over another tab's choice
  tick()
  animation.value = choice
  store()
}

/**
 * Shows the delete question, or takes it away again with false. The button that was pressed
 * disappears, so the focus moves to the safe one.
 */
async function askDelete(ask: boolean) {
  asksDelete.value = ask
  askedAt = performance.now()
  await nextTick()
  safeButton.value?.focus()
}

/** Deletes every pet and setting, here and in other open tabs, and shows a new egg. */
function deleteEverything() {
  // Delete appears where "Delete all data" was, so the second half of a double-click must not count.
  if (performance.now() - askedAt < 500) return
  saveFailed.value = !deleteAll()
  startOver()
}

/** Does what a button says and saves, or explains why the pet refuses. */
function press(action: Action) {
  tick()
  if (!pet.value) return
  const refused = refusal(pet.value, action)
  if (refused) return say(refused, true)
  const next = act(pet.value, action)
  pets.value = [...pets.value.slice(0, -1), next]
  store()
  if (action !== 'sleep') hops.value++
  say(DONE[action](next))
}

/**
 * A stat as a whole number, rounded up so 0 only shows when it is really empty.
 * The tiny subtraction stops 52.0000000001, a normal decimal leftover, from showing as 53.
 */
const shown = (value: number) => Math.max(0, Math.ceil(value - 1e-6))

/** How long a pet lived, in words: "1 day" or "12 days". */
const lived = (p: Pet) => `${daysLived(p)} ${daysLived(p) === 1 ? 'day' : 'days'}`

/** The form in words for past pets: "Child", or "Bright fox" for an adult. */
const formName = (p: Pet) => formOf(p).name + (formOf(p).stage === 'Adult' ? ' fox' : '')

/** The four buttons: action, look (its icon and color) and label. The last one changes between Sleep and Wake. */
const buttons = (p: Pet): [Action, Icon, string][] => [
  ['feed', 'feed', 'Feed'],
  ['play', 'play', 'Play'],
  ['clean', 'clean', 'Clean'],
  p.asleep ? ['sleep', 'wake', 'Wake'] : ['sleep', 'sleep', 'Sleep'],
]

// Start: load the save and catch up on the time away.
const { problem } = load()
if (problem === 'damaged') say('Your save was damaged, so you start with a new egg.', true)
saveFailed.value = problem === 'blocked'
tick()

// A new screen removes the button that had the focus, so move the focus to the new screen's title.
watch(view, async () => {
  await nextTick()
  title.value?.focus()
})

// Checks every second. A browser may slow this in a background tab, and advance() catches up.
const timer = setInterval(tick, 1000)
const stopListening = onOtherTab((deleted) => (deleted ? startOver() : tick()))
onUnmounted(() => {
  clearInterval(timer)
  stopListening()
})
</script>

<template>
  <main class="box phone" :class="{ still: !animation }">
    <div v-if="view === 'past'" class="view">
      <div class="top">
        <button type="button" class="btn" @click="show('back')"><Sprite art="back" />Back</button>
        <h1 ref="title" tabindex="-1">Past pets</h1>
      </div>
      <ul v-if="pastPets.length">
        <li v-for="p in pastPets" :key="p.id" class="box card">
          <Sprite art="fox" :form="p.formId" :scale="p.formId === 'baby' ? 3 : 2.5" />
          <div>
            <h2>{{ p.name }}</h2>
            <p>{{ formName(p) }}</p>
            <p>Lived {{ lived(p) }}</p>
          </div>
        </li>
      </ul>
      <p v-else class="box say">No past pets yet.</p>
    </div>

    <div v-else-if="view === 'settings'" class="view">
      <div class="top">
        <button type="button" class="btn" @click="show('back')"><Sprite art="back" />Back</button>
        <h1 ref="title" tabindex="-1">Settings</h1>
      </div>
      <button type="button" class="btn wide" :class="{ go: animation }" :aria-pressed="animation" @click="toggleAnimation">
        <Sprite art="energy" />Animation: {{ animation ? 'on' : 'off' }}
      </button>
      <div class="box about">
        <h2>About Pibbolo</h2>
        <p>Version {{ version }}</p>
        <p>A virtual pet fox that keeps living while you are away.</p>
        <p>Your pets are saved in this browser only.</p>
        <p>Fonts: Press Start 2P and VT323, under the SIL Open Font License.</p>
      </div>
      <div class="end">
        <template v-if="asksDelete">
          <p id="question" class="box say warn">Delete every pet? This can't be undone.</p>
          <div class="acts">
            <button ref="safeButton" type="button" class="btn" aria-describedby="question" @click="askDelete(false)">
              <Sprite art="back" />Cancel
            </button>
            <button type="button" class="btn del" @click="deleteEverything"><Sprite art="trash" />Delete</button>
          </div>
        </template>
        <button v-else ref="safeButton" type="button" class="btn del wide" @click="askDelete(true)">
          <Sprite art="trash" />Delete all data
        </button>
      </div>
    </div>

    <form v-else-if="view === 'egg'" class="view" @submit.prevent="hatchPet">
      <div class="top">
        <button v-if="pet" type="button" class="btn" @click="show('back')"><Sprite art="back" />Back</button>
        <h1 ref="title" tabindex="-1">A new egg!</h1>
      </div>
      <div class="box scene">
        <Sprite art="day" :scale="4" />
        <div class="pet"><Sprite class="idle" art="egg" :scale="11" /></div>
      </div>
      <p v-if="message" class="box say warn">{{ message }}</p>
      <label for="name">What's its name?</label>
      <input
        id="name"
        ref="nameBox"
        v-model="name"
        autocomplete="off"
        aria-describedby="hint"
        :aria-invalid="nameError !== ''"
        @input="nameError = ''"
      />
      <p id="hint" :class="{ err: nameError }">{{ nameError || '1 to 12 characters' }}</p>
      <!-- aria-disabled looks refused but can still be pressed, so the game can say why. -->
      <button class="btn go wide" :aria-disabled="nameProblem(name) !== null"><Sprite art="egg" />Hatch</button>
      <div class="end">
        <p class="box say">Your pet is saved in this browser only. Clearing browser data deletes it.</p>
        <button type="button" class="btn wide" @click="show('settings')"><Sprite art="gear" />Settings</button>
      </div>
    </form>

    <div v-else-if="pet && view === 'goodbye'" class="view">
      <div class="top"><h1 ref="title" tabindex="-1">Goodbye, {{ pet.name }}</h1></div>
      <div class="box scene">
        <Sprite art="night" :scale="4" />
        <div class="pet"><Sprite art="fox" :form="pet.formId" mood="asleep" :scale="6" /></div>
      </div>
      <p class="box say">
        {{ pet.name }} lived {{ lived(pet)
        }}{{ formOf(pet).stage === 'Adult' ? ` and grew into a ${formName(pet)}` : '' }}.
      </p>
      <p class="box say">Thank you for looking after {{ pet.name }}.</p>
      <div class="end">
        <button type="button" class="btn go wide" @click="show('egg')"><Sprite art="egg" />New egg</button>
        <button type="button" class="btn wide" @click="show('past')"><Sprite art="paw" />Past pets</button>
        <button type="button" class="btn wide" @click="show('settings')"><Sprite art="gear" />Settings</button>
      </div>
    </div>

    <div v-else-if="pet" class="view">
      <div class="top">
        <h1 ref="title" tabindex="-1">{{ pet.name }}</h1>
        <p>{{ formOf(pet).name }}, day {{ daysLived(pet) + 1 }}</p>
      </div>
      <div class="box scene">
        <Sprite :art="pet.asleep ? 'night' : 'day'" :scale="4" />
        <!-- A new key draws the fox again, which restarts the hop. -->
        <div :key="hops" class="pet" :class="{ hop: hops }">
          <Sprite
            class="idle"
            :class="{ slow: pet.asleep }"
            art="fox"
            :form="pet.formId"
            :mood="moodOf(pet)"
            :scale="6"
          />
        </div>
      </div>
      <p class="box say" :class="{ warn: message ? warns : moodOf(pet) === 'sad' }">{{ message || feeling(pet) }}</p>
      <ul>
        <li v-for="[stat, label, icon, color] in STATS" :key="stat" class="stat" :class="{ low: isLow(pet[stat]) }">
          <Sprite :art="icon" />
          <span>{{ label }}</span>
          <span class="bar" :style="{ '--c': isLow(pet[stat]) ? '#ff8f86' : color }" aria-hidden="true">
            <i v-for="n in 10" :key="n" :class="{ on: n <= Math.ceil(shown(pet[stat]) / 10) }"></i>
          </span>
          <span class="value">{{ shown(pet[stat]) }}<template v-if="isLow(pet[stat])">!<span class="sr-only"> low</span></template></span>
        </li>
      </ul>
      <div class="acts">
        <button
          v-for="[action, look, label] in buttons(pet)"
          :key="action"
          type="button"
          class="btn"
          :class="look"
          :aria-disabled="refusal(pet, action) !== null"
          @click="press(action)"
        >
          <Sprite :art="look" />{{ label }}
        </button>
      </div>
      <div class="end">
        <button type="button" class="btn wide" @click="show('past')"><Sprite art="paw" />Past pets</button>
        <button type="button" class="btn wide" @click="show('settings')"><Sprite art="gear" />Settings</button>
      </div>
    </div>

    <!-- These two stay on the page all the time, so screen readers notice when their text changes. -->
    <p class="sr-only" role="status">{{ message || nameError }}</p>
    <div role="status"><p v-if="saveFailed" class="box say warn unsaved">Progress isn't being saved.</p></div>
  </main>
</template>

<style src="./style.css"></style>
