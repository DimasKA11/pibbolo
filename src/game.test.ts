// Tests for every rule in game.ts. Run them with: npm test
import { describe, expect, it } from 'vitest'
import { act, advance, daysLived, formOf, hatch, isLow, moodOf, nameProblem, refusal, type Action, type Pet } from './game'

const START = Date.UTC(2027, 0, 1)
const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** A healthy pet born at START. Pass only what should differ: pet({ energy: 4 }) */
const pet = (changes: Partial<Pet> = {}): Pet => ({
  id: 'test',
  formId: 'baby',
  name: 'Mochi',
  bornAt: START,
  updatedAt: START,
  diedAt: null,
  fullness: 100,
  happiness: 100,
  energy: 100,
  hygiene: 100,
  health: 100,
  asleep: false,
  careMistakes: 0,
  ...changes,
})
/** That pet after some hours with no care: after(2, { asleep: true }) */
const after = (hours: number, changes: Partial<Pet> = {}) => advance(pet(changes), START + hours * HOUR)

describe('hatching', () => {
  it('makes a healthy baby with the trimmed name', () => {
    expect(hatch('  Mochi ', 'test', START)).toEqual(pet())
  })

  it('accepts names of 1 to 12 characters', () => {
    for (const name of ['M', 'Twelve chars', '  Twelve chars  ', '\u{1F98A}'.repeat(12)]) expect(nameProblem(name)).toBeNull()
  })

  it('refuses an empty name or more than 12 characters', () => {
    for (const name of ['', '   ']) expect(nameProblem(name)).toBe('Give your pet a name first.')
    expect(nameProblem('Thirteen char')).toBe('Use 12 characters or fewer.')
    expect(() => hatch(' ', 'test', START)).toThrow('Give your pet a name first.')
  })
})

describe('time', () => {
  it('lowers each stat at its own speed while awake', () => {
    const p = after(1)
    expect(p.fullness).toBeCloseTo(94)
    expect(p.happiness).toBeCloseTo(95)
    expect(p.energy).toBeCloseTo(96)
    expect(p.hygiene).toBeCloseTo(97)
  })

  it('restores energy while asleep, and the other stats still fall', () => {
    const p = after(2, { asleep: true, energy: 50 })
    expect(p.energy).toBeCloseTo(75)
    expect(p.fullness).toBeCloseTo(88)
    expect(p.asleep).toBe(true)
  })

  it('wakes the pet by itself at 100 energy', () => {
    const p = after(2, { asleep: true, energy: 87.5 })
    expect(p.asleep).toBe(false)
    expect(p.energy).toBeCloseTo(96, 0)
  })

  it('gives the same pet for 8 hours away as for 8 hours open', () => {
    const start = pet({ fullness: 30, energy: 20, asleep: true })
    const away = advance(start, START + 8 * HOUR)
    let open = start
    // Every 7 seconds, so most calls land between two whole minutes.
    for (let now = START; now < START + 8 * HOUR; now += 7_000) open = advance(open, now)
    open = advance(open, START + 8 * HOUR)
    expect(open).toEqual(away)
    expect(away.careMistakes).toBe(1)
  })

  it('counts whole minutes only and keeps the rest for later', () => {
    expect(advance(pet(), START + MINUTE - 1)).toEqual(pet())
    expect(advance(pet(), START + 2.5 * MINUTE).updatedAt).toBe(START + 2 * MINUTE)
  })

  it('treats a clock moved backwards as no time passed, then carries on', () => {
    const p = advance(pet(), START - 5 * HOUR)
    expect(p).toEqual(pet({ updatedAt: START - 5 * HOUR, bornAt: START - 5 * HOUR }))
    expect(advance(p, START - 4 * HOUR).fullness).toBeCloseTo(94)
  })

  it('does not change the pet it was given', () => {
    const p = pet()
    advance(p, START + HOUR)
    act(p, 'play')
    expect(p).toEqual(pet())
  })
})

describe('health, mistakes and death', () => {
  it('loses 1 health an hour for each stat at 0', () => {
    expect(after(1, { fullness: 0 }).health).toBeCloseTo(99)
    expect(after(1, { fullness: 0, happiness: 0, hygiene: 0 }).health).toBeCloseTo(97)
  })

  it('gains 2 health an hour only when all four stats are above 50', () => {
    expect(after(1, { health: 40 }).health).toBeCloseTo(42)
    expect(after(1, { health: 40, hygiene: 50 }).health).toBe(40)
    // One minute takes 50.05 to exactly 50, which is not above 50.
    expect(after(1 / 60, { health: 40, hygiene: 50.05 }).health).toBe(40)
  })

  it('keeps stats and health between 0 and 100', () => {
    const p = after(30, { health: 99.99 })
    for (const value of [p.fullness, p.happiness, p.energy, p.hygiene, p.health]) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(100)
    }
    expect(after(1, { health: 99.99 }).health).toBe(100)
  })

  it('counts one mistake each time a stat falls to 0, not for staying there', () => {
    const empty = after(5, { fullness: 1 })
    expect(empty.fullness).toBe(0)
    expect(empty.careMistakes).toBe(1)
    const again = advance(act(empty, 'feed'), START + 11 * HOUR)
    expect(again.fullness).toBe(0)
    expect(again.careMistakes).toBe(2)
  })

  it('counts a mistake when an action empties a stat', () => {
    expect(act(pet({ fullness: 3 }), 'play').careMistakes).toBe(1)
    expect(act(pet({ fullness: 50, hygiene: 3 }), 'feed').careMistakes).toBe(1)
  })

  it('dies at 0 health, and then nothing changes any more', () => {
    const p = after(3, { fullness: 0, health: 1 })
    expect(p.health).toBe(0)
    expect(p.diedAt).toBe(p.updatedAt)
    expect(Math.abs(p.diedAt! - (START + HOUR))).toBeLessThanOrEqual(MINUTE)
    expect(advance(p, START + 100 * HOUR)).toBe(p)
    for (const action of ['feed', 'play', 'clean', 'sleep'] as Action[]) {
      expect(refusal(p, action)).toBe('Mochi has died.')
      expect(act(p, action)).toBe(p)
    }
  })
})

describe('growing up', () => {
  /** A pet that turns this many hours old in one minute, with stats high enough to stay healthy. */
  const almost = (hours: number, changes: Partial<Pet> = {}) => pet({ bornAt: START + MINUTE - hours * HOUR, ...changes })
  /** The form of a pet after some minutes. */
  const formAfter = (p: Pet, minutes: number) => advance(p, START + minutes * MINUTE).formId

  it('becomes a Child at 24 hours, not before', () => {
    expect(formAfter(almost(24, { bornAt: START + 2 * MINUTE - 24 * HOUR }), 1)).toBe('baby')
    expect(formAfter(almost(24), 1)).toBe('child')
  })

  it('becomes an adult at 72 hours, not before', () => {
    expect(formAfter(almost(72, { formId: 'child', bornAt: START + 2 * MINUTE - 72 * HOUR }), 1)).toBe('child')
    expect(formAfter(almost(72, { formId: 'child' }), 1)).toBe('bright')
  })

  it('grows into Bright with 3 care mistakes and Scruffy with 4', () => {
    expect(formAfter(almost(72, { formId: 'child', careMistakes: 3 }), 1)).toBe('bright')
    expect(formAfter(almost(72, { formId: 'child', careMistakes: 4 }), 1)).toBe('scruffy')
  })

  it('counts a mistake made in the very minute it grows up', () => {
    expect(formAfter(almost(72, { formId: 'child', careMistakes: 3, fullness: 0.05 }), 1)).toBe('scruffy')
  })

  it('stays the same adult, whatever happens later', () => {
    const p = pet({ formId: 'bright', careMistakes: 9, bornAt: START - 100 * HOUR })
    expect(formAfter(p, 60)).toBe('bright')
  })

  it('does not grow in the minute it dies', () => {
    const p = advance(almost(72, { formId: 'child', fullness: 0, health: 0.01 }), START + MINUTE)
    expect(p.diedAt).not.toBeNull()
    expect(p.formId).toBe('child')
  })

  it('keeps its age and still grows after the clock was moved backwards', () => {
    const p = advance(after(23), START - 1000 * HOUR)
    expect(p.formId).toBe('baby')
    expect(advance(p, START - 999 * HOUR).formId).toBe('child')
  })

  it('counts full days lived, and stops counting at death', () => {
    expect(daysLived(after(23.9))).toBe(0)
    expect(daysLived(after(24))).toBe(1)
    expect(daysLived(after(1000))).toBe(2)
  })

  it('looks up the form', () => {
    expect(formOf(pet({ formId: 'scruffy' }))).toMatchObject({ name: 'Scruffy', stage: 'Adult' })
  })
})

describe('moods', () => {
  it('is asleep first, even when it needs care', () => {
    expect(moodOf(pet({ asleep: true, fullness: 0 }))).toBe('asleep')
  })

  it.each(['fullness', 'happiness', 'energy', 'hygiene', 'health'])('needs care when %s is 20 or less', (stat) => {
    expect(moodOf(pet({ [stat]: 20 }))).toBe('sad')
    expect(moodOf(pet({ [stat]: 20.1 }))).not.toBe('sad')
  })

  it('is happy from 60 happiness, and calm below that', () => {
    expect(moodOf(pet({ happiness: 60 }))).toBe('happy')
    expect(moodOf(pet({ happiness: 59.9 }))).toBe('calm')
  })

  it('treats a decimal leftover just above 20 as 20', () => {
    expect(isLow(20.0000000001)).toBe(true)
  })
})

describe('actions', () => {
  it('feeds: fullness +30, hygiene -5', () => {
    expect(act(pet({ fullness: 40 }), 'feed')).toEqual(pet({ fullness: 70, hygiene: 95 }))
    expect(act(pet({ fullness: 89 }), 'feed').fullness).toBe(100)
  })

  it('refuses food at 90 fullness or more', () => {
    const p = pet({ fullness: 90 })
    expect(refusal(p, 'feed')).toBe('Mochi is too full to eat.')
    expect(act(p, 'feed')).toBe(p)
    expect(refusal(pet({ fullness: 89.9 }), 'feed')).toBeNull()
  })

  it('plays: happiness +25, energy -5, fullness -5', () => {
    expect(act(pet({ happiness: 50 }), 'play')).toEqual(pet({ happiness: 75, energy: 95, fullness: 95 }))
  })

  it('refuses play below 5 energy', () => {
    const p = pet({ energy: 4.9 })
    expect(refusal(p, 'play')).toBe('Mochi is too tired to play.')
    expect(act(p, 'play')).toBe(p)
    expect(refusal(pet({ energy: 5 }), 'play')).toBeNull()
  })

  it('cleans: hygiene to 100', () => {
    expect(act(pet({ hygiene: 12 }), 'clean')).toEqual(pet())
  })

  it('switches sleep on and off, and never refuses it', () => {
    const asleep = act(pet({ energy: 0 }), 'sleep')
    expect(asleep.asleep).toBe(true)
    expect(refusal(asleep, 'sleep')).toBeNull()
    expect(act(asleep, 'sleep').asleep).toBe(false)
  })

  it('refuses food, play and cleaning while asleep', () => {
    const p = pet({ asleep: true, fullness: 10, hygiene: 10 })
    for (const action of ['feed', 'play', 'clean'] as Action[]) {
      expect(refusal(p, action)).toBe('Mochi is asleep.')
      expect(act(p, action)).toBe(p)
    }
  })
})

describe('balance check from PLAN.md', () => {
  /** Gives full care at each visit, then sleep before the last gap of the day. `gaps` are the hours between visits. */
  function live(gaps: number[], days: number) {
    let p = pet()
    let now = START
    for (let day = 0; day < days; day++) {
      gaps.forEach((hours, i) => {
        if (p.asleep) p = act(p, 'sleep')
        while (p.happiness <= 75 && !refusal(p, 'play')) p = act(p, 'play')
        while (!refusal(p, 'feed')) p = act(p, 'feed')
        p = act(p, 'clean')
        if (i === gaps.length - 1) p = act(p, 'sleep')
        now += hours * HOUR
        p = advance(p, now)
      })
    }
    return p
  }

  it.each([
    ['two visits 12 hours apart', [12, 12]],
    ['8 am and 10 pm', [14, 10]],
  ])('%s: healthy after 30 days with 0 mistakes', (_, gaps) => {
    const p = live(gaps, 30)
    expect(p.diedAt).toBeNull()
    expect(p.careMistakes).toBe(0)
    expect(p.health).toBe(100)
    expect(p.formId).toBe('bright')
  })

  it('one visit a day: dies on day 12', () => {
    const p = live([24], 30)
    expect(Math.ceil((p.diedAt! - START) / (24 * HOUR))).toBe(12)
    expect(p.formId).toBe('scruffy')
  })

  it('never visited: dies after about 49 hours', () => {
    expect((after(100).diedAt! - START) / HOUR).toBeCloseTo(48.75, 0)
  })
})
