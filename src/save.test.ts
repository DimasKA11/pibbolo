// Tests for good, missing, damaged, blocked and deleted saves. Run them with: npm test
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, advance, hatch, type Pet } from './game'
import { deleteAll, load, onOtherTab, read, save } from './save'

const START = Date.UTC(2027, 0, 1)
const HOUR = 60 * 60_000
const pet = hatch('Mochi', 'test', START)

let stored: Map<string, string>

/** A stand-in for the browser's storage. Pass functions to replace, such as a setItem that throws. */
function useStorage(changes = {}) {
  stored = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
    ...changes,
  })
}

/** Throws like a browser does when storage is blocked or full. */
const fail = () => {
  throw new Error('QuotaExceededError')
}

beforeEach(() => useStorage())
afterEach(() => vi.unstubAllGlobals())

describe('good and missing saves', () => {
  it('starts empty when there is no save', () => {
    expect(load()).toEqual({ pets: [], animation: true, problem: null })
  })

  it('gives back exactly the pets that were saved', () => {
    const dead: Pet = { ...advance(pet, START + 100 * HOUR), id: 'old' }
    expect(dead.diedAt).not.toBeNull()
    const pets = [dead, act(advance(pet, START + 5 * HOUR), 'play')]
    expect(save(pets, true)).toBe(true)
    expect(load()).toEqual({ pets, animation: true, problem: null })
  })

  it('gives the same pet after 8 hours closed as after 8 hours open', () => {
    save([pet], true)
    const closed = advance(load().pets[0], START + 8 * HOUR)
    let open = pet
    for (let now = START; now <= START + 8 * HOUR; now += 10_000) open = advance(open, now)
    expect(closed).toEqual(open)
  })
})

describe('animation choice', () => {
  it('is remembered, also before the first pet', () => {
    save([], false)
    expect(load()).toEqual({ pets: [], animation: false, problem: null })
    save([pet], true)
    expect(load().animation).toBe(true)
  })

  it.each([
    ['an older save without it', {}],
    ['a value that is not true or false', { animation: 'no' }],
  ])('is on, and the pet is kept, for %s', (_, extra) => {
    stored.set('pibbolo', JSON.stringify({ version: 1, pets: [pet], ...extra }))
    expect(load()).toEqual({ pets: [pet], animation: true, problem: null })
  })
})

describe('deleting all data', () => {
  it('removes the save and the damaged copy, and nothing of other sites', () => {
    save([pet], false)
    stored.set('pibbolo-damaged', 'oops')
    stored.set('something-else', 'keep')
    expect(deleteAll()).toBe(true)
    expect([...stored]).toEqual([['something-else', 'keep']])
    expect(load()).toEqual({ pets: [], animation: true, problem: null })
  })

  it('says so when storage is blocked', () => {
    useStorage({ removeItem: fail })
    expect(deleteAll()).toBe(false)
  })
})

describe('damaged saves', () => {
  /** A save that is fine except for these changes to its pet. */
  const withPet = (changes: object) => JSON.stringify({ version: 1, pets: [{ ...pet, ...changes }] })

  it.each([
    ['cut off', '{"version":1,"pets":[{"id"'],
    ['empty text', ''],
    ['null', 'null'],
    ['a list', '[]'],
    ['no version', JSON.stringify({ pets: [pet] })],
    ['an unknown version', JSON.stringify({ version: 2, pets: [pet] })],
    ['no pets list', JSON.stringify({ version: 1 })],
    ['a pet that is null', JSON.stringify({ version: 1, pets: [null] })],
    ['two living pets', JSON.stringify({ version: 1, pets: [pet, { ...pet, id: 'other' }] })],
    ['a living pet before a dead one', JSON.stringify({ version: 1, pets: [pet, { ...pet, id: 'other', diedAt: START }] })],
    ['two pets with one id', JSON.stringify({ version: 1, pets: [{ ...pet, diedAt: START }, pet] })],
    ['no id', withPet({ id: undefined })],
    ['no form', withPet({ formId: undefined })],
    ['a form the game does not know', withPet({ formId: 'dragon' })],
    ['a name that is a number', withPet({ name: 5 })],
    ['a name that is too long', withPet({ name: 'Thirteen char' })],
    ['no birth time', withPet({ bornAt: null })],
    ['a time that is text', withPet({ updatedAt: '2027-01-01' })],
    ['a missing death time', withPet({ diedAt: undefined })],
    ['a missing stat', withPet({ fullness: undefined })],
    ['a stat that is text', withPet({ energy: '50' })],
    ['a stat above 100', withPet({ hygiene: 101 })],
    ['a stat below 0', withPet({ happiness: -1 })],
    ['health that is null', withPet({ health: null })],
    ['asleep that is text', withPet({ asleep: 'no' })],
    ['half a care mistake', withPet({ careMistakes: 0.5 })],
    ['negative care mistakes', withPet({ careMistakes: -1 })],
  ])('keeps a copy and starts fresh: %s', (_, text) => {
    stored.set('pibbolo', text)
    expect(load()).toEqual({ pets: [], animation: true, problem: 'damaged' })
    expect([...stored]).toEqual([['pibbolo-damaged', text]])
    expect(load()).toEqual({ pets: [], animation: true, problem: null })
  })

  it('changes nothing when only reading', () => {
    stored.set('pibbolo', 'oops')
    expect(read()).toEqual({ pets: [], animation: true, problem: 'damaged' })
    expect([...stored]).toEqual([['pibbolo', 'oops']])
  })

  it('leaves the damaged save in place when there is no room for a copy', () => {
    useStorage({ setItem: fail })
    stored.set('pibbolo', 'oops')
    expect(load()).toEqual({ pets: [], animation: true, problem: 'damaged' })
    expect(stored.get('pibbolo')).toBe('oops')
  })
})

describe('blocked or full storage', () => {
  it('says so instead of crashing', () => {
    useStorage({ getItem: fail, setItem: fail })
    expect(load()).toEqual({ pets: [], animation: true, problem: 'blocked' })
    expect(save([pet], true)).toBe(false)
  })
})

describe('two tabs', () => {
  it('reacts only to the pibbolo key, and stops when asked', () => {
    vi.stubGlobal('window', new EventTarget())
    const react = vi.fn()
    /** Sends what the browser sends when another tab changes a key. */
    const changed = (key: string, newValue: string | null = '{}') =>
      window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }))
    const stop = onOtherTab(react)
    changed('pibbolo-damaged')
    expect(react).not.toHaveBeenCalled()
    changed('pibbolo')
    expect(react).toHaveBeenLastCalledWith(false)
    changed('pibbolo', null) // deleted
    expect(react).toHaveBeenLastCalledWith(true)
    stop()
    changed('pibbolo')
    expect(react).toHaveBeenCalledTimes(2)
  })
})
