import { describe, expect, test } from 'vitest'
import { CatalogError, readEvents, renderDoc, renderTypes } from './events-catalog.js'

type Json = Record<string, unknown>

const field = (jsonName: string, type: string, extra: Json = {}): Json => ({
  name: jsonName,
  jsonName,
  label: 'LABEL_OPTIONAL',
  type,
  ...extra,
})

const required = { options: { '[buf.validate.field]': { required: true } } }
const duration = { typeName: '.google.protobuf.Duration' }

const message = (
  name: string,
  kind: string | undefined,
  { platforms, fields = [], extra = {} }: { platforms?: string[]; fields?: Json[]; extra?: Json } = {},
): Json => ({
  name,
  field: fields,
  ...(kind === undefined
    ? {}
    : {
        options: {
          '[common.events.v1.kind]': kind,
          ...(platforms === undefined ? {} : { '[common.events.v1.platforms]': platforms }),
        },
      }),
  ...extra,
})

const image = (...messageType: Json[]): Json => ({
  file: [{ name: 'common/events/v1/test_events.proto', package: 'common.events.v1', messageType }],
})

describe('readEvents', () => {
  test('keeps unannotated, iOS and Android events and drops web-only ones, sorted by kind', () => {
    const img = image(
      message('C', 'c_event', { platforms: ['PLATFORM_ANDROID', 'PLATFORM_WEB'] }),
      message('W', 'web_event', { platforms: ['PLATFORM_WEB'] }),
      message('A', 'a_event'),
      message('B', 'b_event', { platforms: ['PLATFORM_IOS'] }),
    )
    expect(readEvents(img).map(e => e.kind)).toEqual(['a_event', 'b_event', 'c_event'])
  })

  test('ignores other packages and messages without a kind', () => {
    const img = image(message('Plain', undefined), message('A', 'a_event'))
    ;(img.file as Json[]).push({ package: 'sdk.events.v1', messageType: [message('Other', 'other_event')] })
    expect(readEvents(img).map(e => e.kind)).toEqual(['a_event'])
  })

  test('maps field types, required and pii', () => {
    const img = image(
      message('A', 'a_event', {
        fields: [
          field('productId', 'TYPE_STRING', required),
          field('count', 'TYPE_INT64'),
          field('small', 'TYPE_UINT32'),
          field('ratio', 'TYPE_FLOAT'),
          field('price', 'TYPE_DOUBLE'),
          field('ok', 'TYPE_BOOL'),
          field('position', 'TYPE_MESSAGE', duration),
          field('email', 'TYPE_STRING', { options: { '[common.events.v1.pii]': true } }),
        ],
      }),
    )
    expect(readEvents(img)[0]?.fields).toEqual([
      { key: 'productId', type: 'string', required: true, pii: false },
      { key: 'count', type: 'int', required: false, pii: false },
      { key: 'small', type: 'int', required: false, pii: false },
      { key: 'ratio', type: 'double', required: false, pii: false },
      { key: 'price', type: 'double', required: false, pii: false },
      { key: 'ok', type: 'boolean', required: false, pii: false },
      { key: 'position', type: 'duration', required: false, pii: false },
      { key: 'email', type: 'string', required: false, pii: true },
    ])
  })

  test('reads the leading comment of an event', () => {
    const img = image(message('A', 'a_event'))
    ;(img.file as Json[])[0] = {
      ...(img.file as Json[])[0],
      sourceCodeInfo: { location: [{ path: [4, 0], leadingComments: '\n Adds a thing.\n Twice.\n\n' }] },
    }
    expect(readEvents(img)[0]?.comment).toEqual(['Adds a thing.', 'Twice.'])
  })

  test.each<[string, Json]>([
    ['PLATFORM_UNSPECIFIED', image(message('A', 'a_event', { platforms: ['PLATFORM_UNSPECIFIED'] }))],
    [
      'a repeated field',
      image(message('A', 'a_event', { fields: [field('ids', 'TYPE_STRING', { label: 'LABEL_REPEATED' })] })),
    ],
    [
      'a Timestamp field',
      image(
        message('A', 'a_event', { fields: [field('at', 'TYPE_MESSAGE', { typeName: '.google.protobuf.Timestamp' })] }),
      ),
    ],
    ['a TYPE_UINT64 field', image(message('A', 'a_event', { fields: [field('big', 'TYPE_UINT64')] }))],
    ['the kind AddToCart', image(message('A', 'AddToCart'))],
    ['a duplicate kind', image(message('A', 'a_event'), message('B', 'a_event'))],
    ['a nested type', image(message('A', 'a_event', { extra: { nestedType: [{ name: 'Inner' }] } }))],
    [
      'a duration named like another field',
      image(
        message('A', 'a_event', {
          fields: [field('position', 'TYPE_MESSAGE', duration), field('positionMs', 'TYPE_INT64')],
        }),
      ),
    ],
    [
      'a duration named like the milliseconds of another',
      image(
        message('A', 'a_event', {
          fields: [field('position', 'TYPE_MESSAGE', duration), field('positionMs', 'TYPE_MESSAGE', duration)],
        }),
      ),
    ],
    ['an image without events', image()],
  ])('throws CatalogError on %s', (_name, img) => {
    expect(() => readEvents(img)).toThrow(CatalogError)
  })
})

const videoPlay = {
  kind: 'video_play',
  comment: ['Plays a video.'],
  fields: [
    { key: 'videoId', type: 'string', required: true, pii: false },
    { key: 'position', type: 'duration', required: false, pii: false },
  ],
} as const

describe('renderTypes', () => {
  test('renders typed members, durations in milliseconds and no SDK-tracked kinds', () => {
    const out = renderTypes([
      { kind: 'app_open', comment: [], fields: [] },
      { kind: 'signup', comment: [], fields: [] },
      videoPlay,
    ])
    expect(out).toContain(
      '  /**\n   * Plays a video.\n   */\n  video_play: {\n    videoId: string\n' +
        '    /** Milliseconds, sent as `position`, which the server stores in seconds. */\n' +
        '    positionMs?: number | undefined\n' +
        '    /** As a `Duration`, in place of `positionMs`. */\n' +
        '    position?: Duration | undefined\n  }',
    )
    expect(out).toContain("\nimport type { Duration } from '../types.js'\n")
    expect(out).toContain('  signup: {}\n')
    expect(out).toContain("  video_play: ['position'],")
    expect(out).not.toMatch(/^\s+app_open: /m)
  })

  test('marks personal data', () => {
    const out = renderTypes([
      { kind: 'file_uploaded', comment: [], fields: [{ key: 'fileName', type: 'string', required: false, pii: true }] },
    ])
    expect(out).toContain(
      '    /** Personal data, as the event schema marks it. */\n    fileName?: string | undefined\n',
    )
    expect(out).not.toContain('import')
  })

  test('writes a closing comment marker in a proto comment safely', () => {
    const out = renderTypes([{ kind: 'a_event', comment: ['Ends early */ here.'], fields: [] }])
    expect(out).toContain('   * Ends early *\\/ here.\n')
    expect(out).not.toContain('early */')
  })
})

describe('renderDoc', () => {
  test('documents an event, with required properties starred and durations in milliseconds', () => {
    const doc = renderDoc([{ kind: 'signup', comment: [], fields: [] }, videoPlay])
    expect(doc).toContain('| `video_play` | `videoId`\\* string · `positionMs` milliseconds |\n')
    expect(doc).toContain('| `signup` | none |\n')
  })
})
