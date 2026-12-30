// The game rules: hatching, how time changes a pet, growing up, and what each action does.
// No browser or Vue code here, and the clock is never read: callers pass the time in.
// Every function returns a new pet and leaves the one it was given unchanged,
// except the two small helpers marked "edits the pet".
// The numbers come from section 2 of PLAN.md. Change them there first.

export type Stat = 'fullness' | 'happiness' | 'energy' | 'hygiene'
/** How the fox looks. 'sad' means it needs care. */
export type Mood = 'asleep' | 'sad' | 'happy' | 'calm'
export type Action = 'feed' | 'play' | 'clean' | 'sleep' // 'sleep' also wakes

/** One pet, alive or dead. All stats and health run from 0 to 100, and higher is better. */
export interface Pet extends Record<Stat, number> {
  id: string
  formId: string
  name: string
  // Times are UTC, in milliseconds since 1970.
  bornAt: number
  updatedAt: number // the last minute that was worked out
  diedAt: number | null // null while alive
  health: number
  asleep: boolean
  careMistakes: number
}

/** One shape a pet can grow into. Fixed game data, never saved. */
export interface Form {
  id: string
  name: string
  stage: 'Baby' | 'Child' | 'Adult'
  evolvesFromId: string | null // null for the first form
  minAgeHours: number
  maxCareMistakes: number | null // null means any number
}

export const FORMS: Form[] = [
  { id: 'baby', name: 'Baby', stage: 'Baby', evolvesFromId: null, minAgeHours: 0, maxCareMistakes: null },
  { id: 'child', name: 'Child', stage: 'Child', evolvesFromId: 'baby', minAgeHours: 24, maxCareMistakes: null },
  { id: 'bright', name: 'Bright', stage: 'Adult', evolvesFromId: 'child', minAgeHours: 72, maxCareMistakes: 3 },
  { id: 'scruffy', name: 'Scruffy', stage: 'Adult', evolvesFromId: 'child', minAgeHours: 72, maxCareMistakes: null },
]

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const STATS: Stat[] = ['fullness', 'happiness', 'energy', 'hygiene']
const PER_HOUR: Record<Stat, number> = { fullness: -6, happiness: -5, energy: -4, hygiene: -3 }
const ENERGY_PER_HOUR_ASLEEP = 12.5

/** Keeps a value between 0 and 100. */
const clamp = (value: number) => Math.min(100, Math.max(0, value))

/** Adds `amount` to one stat and counts a care mistake if it falls to 0. Edits the pet: pass a copy. */
function change(pet: Pet, stat: Stat, amount: number) {
  const before = pet[stat]
  pet[stat] = clamp(before + amount)
  if (before > 0 && pet[stat] === 0) pet.careMistakes++
}

/**
 * Gives the pet its next form once it is old enough. When several forms fit, it takes the one
 * that allows the fewest care mistakes. Edits the pet: pass a copy.
 */
function grow(pet: Pet) {
  const limit = (form: Form) => form.maxCareMistakes ?? Infinity
  const [next] = FORMS.filter(
    (form) =>
      form.evolvesFromId === pet.formId &&
      pet.updatedAt - pet.bornAt >= form.minAgeHours * HOUR &&
      pet.careMistakes <= limit(form),
  ).sort((a, b) => limit(a) - limit(b))
  if (next) pet.formId = next.id
}

/** Lives one minute: stats, waking up, health, then death or growing up. Edits the pet: pass a copy. */
function liveOneMinute(pet: Pet) {
  pet.updatedAt += MINUTE
  for (const stat of STATS) {
    const perHour = stat === 'energy' && pet.asleep ? ENERGY_PER_HOUR_ASLEEP : PER_HOUR[stat]
    change(pet, stat, perHour / 60)
  }
  if (pet.energy === 100) pet.asleep = false

  const empty = STATS.filter((stat) => pet[stat] === 0).length
  const healthy = STATS.every((stat) => pet[stat] > 50)
  pet.health = clamp(pet.health + (healthy ? 2 : -empty) / 60)
  if (pet.health === 0) pet.diedAt = pet.updatedAt
  else grow(pet)
}

/** What is wrong with a name, as a message for the player, or null when it is fine. */
export function nameProblem(name: string): string | null {
  const length = [...name.trim()].length // counts an emoji as one character
  if (length === 0) return 'Give your pet a name first.'
  if (length > 12) return 'Use 12 characters or fewer.'
  return null
}

/**
 * Makes a new baby pet with full stats. Check `nameProblem(name)` first: a bad name throws an error.
 * `id` must be a new random UUID.
 *
 *   const pet = hatch('Mochi', crypto.randomUUID(), Date.now())
 */
export function hatch(name: string, id: string, now: number): Pet {
  const problem = nameProblem(name)
  if (problem) throw new Error(problem)
  return {
    id,
    formId: 'baby',
    name: name.trim(),
    bornAt: now,
    updatedAt: now,
    diedAt: null,
    fullness: 100,
    happiness: 100,
    energy: 100,
    hygiene: 100,
    health: 100,
    asleep: false,
    careMistakes: 0,
  }
}

/**
 * The form of a pet, with its name and stage.
 *
 *   formOf(pet).name // 'Bright'
 */
export const formOf = (pet: Pet): Form => FORMS.find((form) => form.id === pet.formId)!

/**
 * How many full days the pet has lived, or did live if it has died.
 *
 *   daysLived(pet) // 0 on its first day
 */
export const daysLived = (pet: Pet): number => Math.floor((pet.updatedAt - pet.bornAt) / (24 * HOUR))

/**
 * True when a stat is so low that the pet needs care: 20 or less.
 * The tiny addition is for decimal leftovers, such as 20.0000000001.
 */
export const isLow = (value: number): boolean => value <= 20 + 1e-6

/**
 * The mood to show: the first one that fits.
 *
 *   moodOf(pet) // 'happy'
 */
export function moodOf(pet: Pet): Mood {
  if (pet.asleep) return 'asleep'
  if (isLow(pet.health) || STATS.some((stat) => isLow(pet[stat]))) return 'sad'
  return pet.happiness >= 60 ? 'happy' : 'calm'
}

/**
 * Moves the pet forward to `now` in whole minutes. The live game and the catch-up both use this.
 *
 *   pet = advance(pet, Date.now())
 */
export function advance(pet: Pet, now: number): Pet {
  if (pet.diedAt !== null) return pet
  // The clock was moved backwards: no time passed, and the pet carries on from the new time.
  // The birth time moves along with it, so the pet keeps its age.
  if (now < pet.updatedAt) return { ...pet, updatedAt: now, bornAt: pet.bornAt + now - pet.updatedAt }
  const next = { ...pet }
  while (next.diedAt === null && next.updatedAt + MINUTE <= now) liveOneMinute(next)
  return next
}

/**
 * Why the action is refused, as a message for the player, or null when it is allowed.
 *
 *   refusal(pet, 'feed') // 'Mochi is too full to eat.'
 */
export function refusal(pet: Pet, action: Action): string | null {
  if (pet.diedAt !== null) return `${pet.name} has died.`
  if (action === 'sleep') return null
  if (pet.asleep) return `${pet.name} is asleep.`
  if (action === 'feed' && pet.fullness >= 90) return `${pet.name} is too full to eat.`
  if (action === 'play' && pet.energy < 5) return `${pet.name} is too tired to play.`
  return null
}

/**
 * Does the action. A refused action returns the pet unchanged.
 * Call `advance` first, so the action applies to the pet as it is now.
 *
 *   pet = act(advance(pet, Date.now()), 'feed')
 */
export function act(pet: Pet, action: Action): Pet {
  if (refusal(pet, action)) return pet
  const next = { ...pet }
  switch (action) {
    case 'feed':
      change(next, 'fullness', 30)
      change(next, 'hygiene', -5)
      break
    case 'play':
      change(next, 'happiness', 25)
      change(next, 'energy', -5)
      change(next, 'fullness', -5)
      break
    case 'clean':
      next.hygiene = 100
      break
    case 'sleep':
      next.asleep = !next.asleep
      break
  }
  return next
}
