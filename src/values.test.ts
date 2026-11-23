import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from 'vitest'
import { durationText, encodeProperties, encodeTraits } from './values.js'

let warn: MockInstance<typeof console.warn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

const warnings = (): string[] => warn.mock.calls.map(call => String(call[0]))

/** One warning names all of [fragments]: the key, the call and the reason. */
const expectWarning = (...fragments: string[]): void => {
  expect(warnings()).toContainEqual(expect.stringMatching(new RegExp(fragments.map(escape).join('.*'))))
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

describe('encodeProperties', () => {
  test('tags strings, booleans, integers and decimals', () => {
    expect(encodeProperties('k', { s: 'a', b: true, i: 42, n: -7, d: 1.5 })).toEqual({
      s: ['s', 'a'],
      b: ['b', true],
      i: ['i', 42],
      n: ['i', -7],
      d: ['d', 1.5],
    })
    expect(warnings()).toEqual([])
  })

  test('sends a number beyond the safe integers, and non-finite ones, as decimals for native to judge', () => {
    const out = encodeProperties('k', { max: Number.MAX_SAFE_INTEGER, over: 2 ** 53, nan: Number.NaN, inf: Infinity })
    expect(out.max).toEqual(['i', 9007199254740991])
    expect(out.over).toEqual(['d', 9007199254740992])
    expect(out.nan?.[0]).toBe('d')
    expect(Number.isNaN(out.nan?.[1])).toBe(true)
    expect(out.inf).toEqual(['d', Infinity])
  })

  test('sends a bigint as its digits, so none are lost to a double', () => {
    expect(encodeProperties('k', { a: 10n, b: 2n ** 70n, c: -5n })).toEqual({
      a: ['I', '10'],
      b: ['I', '1180591620717411303424'],
      c: ['I', '-5'],
    })
  })

  test('sends a Date as epoch milliseconds and drops an invalid one', () => {
    expect(encodeProperties('k', { at: new Date(1732300000000) })).toEqual({ at: ['t', 1732300000000] })
    expect(encodeProperties('k', { at: new Date(Number.NaN) })).toEqual({})
    expectWarning('"at"', "track('k')", 'invalid Date')
  })

  test('sends objects and arrays as JSON text, dates and bigints included', () => {
    expect(
      encodeProperties('k', { o: { a: 1, b: [true, null], d: new Date(0), n: 10n }, l: [1, 'x'] } as never),
    ).toEqual({
      o: ['s', '{"a":1,"b":[true,null],"d":"1970-01-01T00:00:00.000Z","n":"10"}'],
      l: ['s', '[1,"x"]'],
    })
  })

  test('drops an object that cannot be written as JSON', () => {
    const circular: { self?: unknown } = {}
    circular.self = circular
    const broken = {
      toJSON: () => {
        throw new Error('no')
      },
    }
    expect(encodeProperties('k', { o: circular, p: broken, ok: 1 } as never)).toEqual({ ok: ['i', 1] })
    expectWarning('"o"', "track('k')", 'JSON')
    expectWarning('"p"', "track('k')", 'JSON')
  })

  test('leaves out null and undefined without a warning', () => {
    expect(encodeProperties('k', { u: undefined, z: null })).toEqual({})
    expect(warnings()).toEqual([])
  })

  test('drops functions and symbols with a warning', () => {
    expect(encodeProperties('k', { f: () => 1, y: Symbol('s') } as never)).toEqual({})
    expectWarning('"f"', "track('k')", 'function')
    expectWarning('"y"', "track('k')", 'symbol')
  })

  test('drops a property whose getter throws and keeps the rest', () => {
    const props: Record<string, unknown> = { ok: 'yes' }
    Object.defineProperty(props, 'bad', {
      enumerable: true,
      get: () => {
        throw new Error('getter')
      },
    })
    expect(encodeProperties('k', props as never)).toEqual({ ok: ['s', 'yes'] })
    expectWarning('"bad"', "track('k')", 'threw')
  })

  test('sends nothing when the properties cannot be listed', () => {
    const props = new Proxy(
      {},
      {
        ownKeys: () => {
          throw new Error('keys')
        },
      },
    )
    expect(encodeProperties('k', props)).toEqual({})
    expectWarning("track('k')", 'could not be read')
  })

  test('passes $ keys through for native to drop', () => {
    expect(encodeProperties('k', { $x: 1 })).toEqual({ $x: ['i', 1] })
  })

  test('sends a well-known duration in milliseconds as seconds text under its schema name', () => {
    expect(encodeProperties('video_play', { videoId: 'v1', positionMs: 1500 })).toEqual({
      videoId: ['s', 'v1'],
      position: ['s', '1.5s'],
    })
  })

  test("drops an extra named like the event's own duration, whatever the key order", () => {
    expect(encodeProperties('video_play', { position: 2, videoId: 'v1', positionMs: 1500 })).toEqual({
      videoId: ['s', 'v1'],
      position: ['s', '1.5s'],
    })
    expectWarning('"position"', "track('video_play')", 'own position')
  })

  test('drops a duration that is not a finite number of milliseconds', () => {
    expect(encodeProperties('video_play', { videoId: 'v1', positionMs: '1500' } as never)).toEqual({
      videoId: ['s', 'v1'],
    })
    expect(encodeProperties('video_seeked', { videoId: 'v1', toPositionMs: Number.NaN })).toEqual({
      videoId: ['s', 'v1'],
    })
    expectWarning('"positionMs"', "track('video_play')", 'milliseconds')
    expectWarning('"toPositionMs"', "track('video_seeked')", 'milliseconds')
  })

  test('keeps a custom event key ending in Ms as it is', () => {
    expect(encodeProperties('custom', { positionMs: 1500 })).toEqual({ positionMs: ['i', 1500] })
  })
})

describe('encodeTraits', () => {
  test('writes traits as JSON values, as sdk-android does', () => {
    expect(
      encodeTraits({ plan: 'pro', n: 2, at: new Date(0), big: 10n, nested: { x: Number.NaN }, u: undefined, z: null }),
    ).toEqual({ plan: 'pro', n: 2, at: '1970-01-01T00:00:00.000Z', big: '10', nested: { x: null }, z: null })
    expect(warnings()).toEqual([])
  })

  test('drops a top-level number that is not finite, as sdk-android does', () => {
    expect(encodeTraits({ top: Number.NaN, ok: 1 })).toEqual({ ok: 1 })
    expect(warnings()).toEqual(['[Pug] Trait "top" was dropped: it is not a finite number'])
  })

  test('drops what cannot be written as JSON, and functions', () => {
    const circular: { self?: unknown } = {}
    circular.self = circular
    expect(encodeTraits({ c: circular, f: () => 1, ok: true } as never)).toEqual({ ok: true })
    expectWarning('Trait "c"', 'JSON')
    expectWarning('Trait "f"', 'function')
  })
})

test.each([
  [1500, '1.5s'],
  [1500.4, '1.5s'],
  [0, '0s'],
  [-0.4, '0s'],
  [-1500, '-1.5s'],
  [61000, '61s'],
  [1, '0.001s'],
  [1234, '1.234s'],
  [1230, '1.23s'],
])('durationText(%s) is %s', (millis, text) => {
  expect(durationText(millis)).toBe(text)
})
