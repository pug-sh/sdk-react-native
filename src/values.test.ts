import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from 'vitest'
import { encodeProperties, encodeTraits } from './values.js'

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

  test('passes the mark of a passive event through as it is', () => {
    expect(encodeProperties('sync_done', { $passive: true })).toEqual({ $passive: ['b', true] })
    expect(encodeProperties('payment_failed', { $passive: false })).toEqual({ $passive: ['b', false] })
  })

  test('passes $ keys through for native to drop', () => {
    expect(encodeProperties('k', { $x: 1 })).toEqual({ $x: ['i', 1] })
  })

  test('sends a duration as whole seconds and nanoseconds of one sign', () => {
    expect(
      encodeProperties('k', {
        big: { seconds: 12n, nanos: 500_000_000 },
        fraction: { seconds: 12.5 },
        nanos: { nanos: 1500 },
        negative: { seconds: -1.5 },
        carried: { seconds: 1n, nanos: -1 },
        rounded: { seconds: 0, nanos: 0.6 },
      }),
    ).toEqual({
      big: ['D', [12, 500_000_000]],
      fraction: ['D', [12, 500_000_000]],
      nanos: ['D', [0, 1500]],
      negative: ['D', [-1, -500_000_000]],
      carried: ['D', [0, 999_999_999]],
      rounded: ['D', [0, 1]],
    })
    expect(warnings()).toEqual([])
  })

  test("takes a protobuf-es Duration, as @pug-sh/browser's durationFromMs() makes", () => {
    const message = { $typeName: 'google.protobuf.Duration', seconds: 3n, nanos: 250_000_000 }
    expect(encodeProperties('k', { d: message } as never)).toEqual({ d: ['D', [3, 250_000_000]] })
  })

  test('sends an object that only looks like a duration as JSON text', () => {
    class Timer {
      seconds = 1
    }
    expect(
      encodeProperties('k', {
        extraKey: { seconds: 1, label: 'x' },
        textSeconds: { seconds: '1' },
        instance: new Timer(),
        empty: {},
      } as never),
    ).toEqual({
      extraKey: ['s', '{"seconds":1,"label":"x"}'],
      textSeconds: ['s', '{"seconds":"1"}'],
      instance: ['s', '{"seconds":1}'],
      empty: ['s', '{}'],
    })
  })

  test('drops a duration whose seconds or nanos is not finite', () => {
    expect(encodeProperties('k', { s: { seconds: Number.NaN }, n: { seconds: 1n, nanos: Infinity } })).toEqual({})
    expectWarning('"s"', "track('k')", 'seconds is not a finite number')
    expectWarning('"n"', "track('k')", 'nanos is not a finite number')
  })

  test('passes a duration beyond ±10,000 years through for native to judge', () => {
    expect(encodeProperties('k', { far: { seconds: 1e20 } })).toEqual({ far: ['D', [1e20, 0]] })
  })

  test('sends a well-known duration in milliseconds as a duration under its schema name', () => {
    expect(encodeProperties('video_play', { videoId: 'v1', positionMs: 1500 })).toEqual({
      videoId: ['s', 'v1'],
      position: ['D', [1, 500_000_000]],
    })
    expect(encodeProperties('video_seeked', { videoId: 'v1', fromPositionMs: 0.25, toPositionMs: -1500 })).toEqual({
      videoId: ['s', 'v1'],
      fromPosition: ['D', [0, 250_000]],
      toPosition: ['D', [-1, -500_000_000]],
    })
  })

  test('takes a well-known duration as a Duration under its schema name', () => {
    expect(encodeProperties('video_play', { videoId: 'v1', position: { seconds: 2n } })).toEqual({
      videoId: ['s', 'v1'],
      position: ['D', [2, 0]],
    })
  })

  test('sends a number under the schema name as it is, for native to warn about', () => {
    expect(encodeProperties('video_play', { videoId: 'v1', position: 2 } as never)).toEqual({
      videoId: ['s', 'v1'],
      position: ['i', 2],
    })
    expect(warnings()).toEqual([])
  })

  test('prefers <name>Ms to a Duration under the schema name, whatever the key order', () => {
    expect(encodeProperties('video_play', { position: { seconds: 2n }, videoId: 'v1', positionMs: 1500 })).toEqual({
      videoId: ['s', 'v1'],
      position: ['D', [1, 500_000_000]],
    })
    expectWarning('"position"', "track('video_play')", 'positionMs is set')
  })

  test('leaves out an unset duration under the schema name beside <name>Ms, without a warning', () => {
    expect(encodeProperties('video_play', { videoId: 'v1', positionMs: 1500, position: undefined })).toEqual({
      videoId: ['s', 'v1'],
      position: ['D', [1, 500_000_000]],
    })
    expect(encodeProperties('video_play', { position: null, videoId: 'v1', positionMs: 1500 } as never)).toEqual({
      videoId: ['s', 'v1'],
      position: ['D', [1, 500_000_000]],
    })
    expect(warnings()).toEqual([])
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
    ).toBe('{"plan":"pro","n":2,"at":"1970-01-01T00:00:00.000Z","big":"10","nested":{"x":null},"z":null}')
    expect(warnings()).toEqual([])
  })

  test('drops a top-level number that is not finite, as sdk-android does', () => {
    expect(encodeTraits({ top: Number.NaN, ok: 1 })).toBe('{"ok":1}')
    expect(warnings()).toEqual(['[Pug] Trait "top" was dropped: it is not a finite number'])
  })

  test('keeps an object shaped like a duration as JSON, as @pug-sh/browser does', () => {
    expect(encodeTraits({ wait: { seconds: 5, nanos: 0 } })).toBe('{"wait":{"seconds":5,"nanos":0}}')
  })

  test('drops what cannot be written as JSON, and functions', () => {
    const circular: { self?: unknown } = {}
    circular.self = circular
    expect(encodeTraits({ c: circular, f: () => 1, ok: true } as never)).toBe('{"ok":true}')
    expectWarning('Trait "c"', 'JSON')
    expectWarning('Trait "f"', 'function')
  })

  test('writes a lone surrogate as U+FFFD, since iOS rejects its escape and with it every trait', () => {
    const high = '😀'.slice(0, 1)
    const low = '😀'.slice(1)
    expect(encodeTraits({ plan: 'pro', name: high, [low]: { [high]: [low, '😀', '\\ud83d'] } })).toBe(
      '{"plan":"pro","name":"\ufffd","\ufffd":{"\ufffd":["\ufffd","😀","\\\\ud83d"]}}',
    )
  })
})
