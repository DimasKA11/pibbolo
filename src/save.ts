// Loads, checks and writes the save. This is the only file that touches browser storage.
// The save is one piece of JSON under the key "pibbolo": { version: 1, animation: true, pets: [...] }
// Pets are listed oldest first. Only the last one can be alive: the others are past pets.

import { FORMS, nameProblem, type Pet } from './game'

const KEY = 'pibbolo'
const DAMAGED_KEY = 'pibbolo-damaged'
const VERSION = 1

/** What was found in storage. `problem` is null when all is well, also when there is no save yet. */
export interface Loaded {
  pets: Pet[]
  animation: boolean
  problem: 'damaged' | 'blocked' | null
}

/** True when a value from storage is a complete pet that the game rules can use. */
function isPet(value: unknown): value is Pet {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  const isStat = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 100
  return (
    typeof p.id === 'string' &&
    FORMS.some((form) => form.id === p.formId) &&
    typeof p.name === 'string' &&
    nameProblem(p.name) === null &&
    Number.isFinite(p.bornAt) &&
    Number.isFinite(p.updatedAt) &&
    (p.diedAt === null || Number.isFinite(p.diedAt)) &&
    [p.fullness, p.happiness, p.energy, p.hygiene, p.health].every(isStat) &&
    typeof p.asleep === 'boolean' &&
    Number.isInteger(p.careMistakes) &&
    (p.careMistakes as number) >= 0
  )
}

/** Turns saved text into pets and the animation choice, or null when the pets can't be used. */
function parse(text: string): Omit<Loaded, 'problem'> | null {
  try {
    const save = JSON.parse(text)
    if (save?.version !== VERSION || !Array.isArray(save.pets) || !save.pets.every(isPet)) return null
    const pets: Pet[] = save.pets
    const pastPetsAreDead = pets.slice(0, -1).every((pet) => pet.diedAt !== null)
    const idsDiffer = new Set(pets.map((pet) => pet.id)).size === pets.length
    if (!pastPetsAreDead || !idsDiffer) return null
    // Only a clear "off" counts: an older save has no choice yet, and a bad one shouldn't cost a pet.
    return { pets, animation: save.animation !== false }
  } catch {
    return null // not JSON
  }
}

/**
 * Reads the save and changes nothing. Use it while playing, to see what another tab saved.
 *
 *   const { pets, animation, problem } = read()
 */
export function read(): Loaded {
  try {
    const text = localStorage.getItem(KEY)
    if (text === null) return { pets: [], animation: true, problem: null }
    const found = parse(text)
    return found ? { ...found, problem: null } : { pets: [], animation: true, problem: 'damaged' }
  } catch {
    return { pets: [], animation: true, problem: 'blocked' }
  }
}

/**
 * Reads the save when the game starts. A damaged save is first copied to "pibbolo-damaged",
 * so it isn't lost when the next save replaces it.
 */
export function load(): Loaded {
  const loaded = read()
  if (loaded.problem === 'damaged') {
    try {
      localStorage.setItem(DAMAGED_KEY, localStorage.getItem(KEY)!)
      localStorage.removeItem(KEY) // only reached once the copy is safe
    } catch {
      // No room for a copy: the damaged save stays where it is until the next save.
    }
  }
  return loaded
}

/**
 * Writes the save. Returns false when storage is blocked or full, so the game can warn the player.
 *
 *   if (!save([...pastPets, pet], animation)) showWarning()
 */
export function save(pets: Pet[], animation: boolean): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, animation, pets }))
    return true
  } catch {
    return false
  }
}

/**
 * Deletes everything the game has stored, including the copy of a damaged save. This can't be undone.
 * Returns false when storage is blocked.
 *
 *   if (playerIsSure) deleteAll()
 */
export function deleteAll(): boolean {
  try {
    localStorage.removeItem(DAMAGED_KEY)
    localStorage.removeItem(KEY)
    return true
  } catch {
    return false
  }
}

/**
 * Calls `react` each time another tab saves or deletes the save. Returns a function that stops listening.
 *
 *   const stop = onOtherTab((deleted) => (deleted ? showNewEgg() : showLatestPet()))
 */
export function onOtherTab(react: (deleted: boolean) => void): () => void {
  const listen = (event: StorageEvent) => {
    if (event.key === KEY) react(event.newValue === null)
  }
  window.addEventListener('storage', listen)
  return () => window.removeEventListener('storage', listen)
}
