// The well-known events of a `buf build` JSON image of proto/common/events/v1, and the TypeScript and
// Markdown rendered from them. The rules follow sdk-android's tools/gen-track Catalog.kt, widened from
// Android to the two platforms React Native runs on.

type FieldType = 'string' | 'int' | 'double' | 'boolean' | 'duration'

interface CatalogField {
  readonly key: string
  readonly type: FieldType
  readonly required: boolean
  readonly pii: boolean
}

export interface CatalogEvent {
  readonly kind: string
  readonly comment: readonly string[]
  readonly fields: readonly CatalogField[]
}

export class CatalogError extends Error {}

/** The events the native SDKs track on their own, which `track()` does not type. */
const SDK_TRACKED: ReadonlySet<string> = new Set(['app_open', 'app_close', 'app_install', 'app_update', 'screen_view'])

const PACKAGE = 'common.events.v1'
const KIND = '[common.events.v1.kind]'
const PLATFORMS = '[common.events.v1.platforms]'
const PII = '[common.events.v1.pii]'
const FIELD_RULES = '[buf.validate.field]'
const RUNTIME_PLATFORMS = ['PLATFORM_IOS', 'PLATFORM_ANDROID']

// FileDescriptorProto.message_type, as numbered in a SourceCodeInfo path.
const MESSAGE_TYPE = 4

const SNAKE_CASE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/
const IDENTIFIER = /^[a-z][A-Za-z0-9]*$/

// A Map, not an object literal: the type comes from the image, and `constructor` must not resolve.
const SCALARS = new Map<string, FieldType>([
  ['TYPE_STRING', 'string'],
  ['TYPE_INT32', 'int'],
  ['TYPE_SINT32', 'int'],
  ['TYPE_SFIXED32', 'int'],
  ['TYPE_INT64', 'int'],
  ['TYPE_SINT64', 'int'],
  ['TYPE_SFIXED64', 'int'],
  ['TYPE_UINT32', 'int'],
  ['TYPE_FIXED32', 'int'],
  ['TYPE_DOUBLE', 'double'],
  ['TYPE_FLOAT', 'double'],
  ['TYPE_BOOL', 'boolean'],
])

type Json = { readonly [key: string]: unknown }

const asObject = (value: unknown): Json | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : undefined

const asArray = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : [])

const asString = (value: unknown): string => (typeof value === 'string' ? value : '')

/** The well-known events for iOS and Android in [image]: unannotated ones and those listing either. Sorted by kind. */
export const readEvents = (image: unknown): CatalogEvent[] => {
  const events = new Map<string, CatalogEvent>()
  for (const file of asArray(asObject(image)?.file)) {
    const descriptor = asObject(file)
    if (descriptor?.package !== PACKAGE) continue
    const comments = leadingComments(descriptor)
    asArray(descriptor.messageType).forEach((message, index) => {
      const event = readEvent(asObject(message) ?? {}, comments.get(`${MESSAGE_TYPE}.${index}`))
      if (event === undefined) return
      if (events.has(event.kind)) throw new CatalogError(`kind "${event.kind}" is declared twice`)
      events.set(event.kind, event)
    })
  }
  if (events.size === 0) throw new CatalogError('no well-known events in the image')
  return [...events.values()].sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0))
}

const readEvent = (message: Json, comment: string | undefined): CatalogEvent | undefined => {
  const name = asString(message.name)
  const options = asObject(message.options)
  const kind = asString(options?.[KIND])
  if (kind === '') return undefined
  const platforms = asArray(options?.[PLATFORMS]).map(asString)
  if (platforms.includes('PLATFORM_UNSPECIFIED')) {
    throw new CatalogError(`${name} lists PLATFORM_UNSPECIFIED in its platforms`)
  }
  if (platforms.length > 0 && !platforms.some(platform => RUNTIME_PLATFORMS.includes(platform))) return undefined
  if (!SNAKE_CASE.test(kind)) throw new CatalogError(`${name}: kind "${kind}" is not snake_case`)
  for (const key of ['nestedType', 'enumType', 'oneofDecl']) {
    if (asArray(message[key]).length > 0)
      throw new CatalogError(`${name}: nested types, enums and oneofs are not supported`)
  }
  const fields = asArray(message.field).map(field => readField(name, asObject(field) ?? {}))
  checkNames(kind, fields)
  return { kind, comment: comment === undefined ? [] : commentLines(comment), fields }
}

const readField = (message: string, field: Json): CatalogField => {
  const where = `${message}.${asString(field.name)}`
  if (field.label === 'LABEL_REPEATED') throw new CatalogError(`${where}: repeated and map fields are not supported`)
  const key = asString(field.jsonName)
  if (key === '') throw new CatalogError(`${where} has no jsonName`)
  const options = asObject(field.options)
  return {
    key,
    type: fieldType(where, field),
    required: asObject(options?.[FIELD_RULES])?.required === true,
    pii: options?.[PII] === true,
  }
}

const fieldType = (where: string, field: Json): FieldType => {
  const type = asString(field.type)
  const scalar = SCALARS.get(type)
  if (scalar !== undefined) return scalar
  const typeName = asString(field.typeName)
  if (type === 'TYPE_MESSAGE' && typeName === '.google.protobuf.Duration') return 'duration'
  throw new CatalogError(`${where}: ${type === 'TYPE_MESSAGE' ? typeName : type} fields are not supported`)
}

/** The name `track()` takes a field by: durations in milliseconds, as sdk-android's typed API. */
const propName = (field: CatalogField): string => (field.type === 'duration' ? `${field.key}Ms` : field.key)

// Generated code names each property bare, so a name must be an identifier and unique in its event. A
// duration takes two: `<key>Ms`, and its key for a Duration.
const checkNames = (kind: string, fields: readonly CatalogField[]): void => {
  const names = new Set<string>()
  for (const field of fields) {
    for (const name of field.type === 'duration' ? [propName(field), field.key] : [field.key]) {
      if (!IDENTIFIER.test(name) || names.has(name)) {
        throw new CatalogError(`${kind}.${field.key} makes the property name ${name}, which is not usable`)
      }
      names.add(name)
    }
  }
}

const leadingComments = (file: Json): Map<string, string> => {
  const comments = new Map<string, string>()
  for (const location of asArray(asObject(file.sourceCodeInfo)?.location)) {
    const path = asArray(asObject(location)?.path)
    const text = asObject(location)?.leadingComments
    if (path.length === 2 && typeof text === 'string') comments.set(path.join('.'), text)
  }
  return comments
}

const commentLines = (comment: string): string[] => {
  const lines = comment.split('\n').map(line => (line.startsWith(' ') ? line.slice(1) : line).trimEnd())
  while (lines[0] === '') lines.shift()
  while (lines.at(-1) === '') lines.pop()
  return lines
}

const HEADER = 'Generated by scripts/gen-events.ts from proto/common/events/v1. Do not edit: run `make protos`.'

const TS_TYPES: Record<FieldType, string> = {
  string: 'string',
  int: 'number',
  double: 'number',
  boolean: 'boolean',
  duration: 'number',
}

const DOC_TYPES: Record<FieldType, string> = {
  string: 'string',
  int: 'integer',
  double: 'number',
  boolean: 'boolean',
  duration: 'milliseconds',
}

// A comment closing inside TSDoc would end it early and leave the rest as code.
const escapeComment = (line: string): string => line.replaceAll('*/', '*\\/')

const block = (lines: readonly string[], indent: string): string[] =>
  lines.length === 0
    ? []
    : [`${indent}/**`, ...lines.map(line => (line === '' ? `${indent} *` : `${indent} * ${line}`)), `${indent} */`]

const fieldDoc = (field: CatalogField, indent: string): string[] => {
  const notes = [
    ...(field.type === 'duration'
      ? [`Milliseconds, sent as \`${field.key}\`, which the server stores in seconds.`]
      : []),
    ...(field.pii ? ['Personal data, as the event schema marks it.'] : []),
  ]
  return notes.length === 1 ? [`${indent}/** ${notes[0]} */`] : block(notes, indent)
}

/** src/generated/well-known-events.ts, formatted as biome would format it (biome skips src/generated). */
export const renderTypes = (events: readonly CatalogEvent[]): string => {
  const typed = events.filter(event => !SDK_TRACKED.has(event.kind))
  const hasDurations = typed.some(event => event.fields.some(field => field.type === 'duration'))
  const lines = [
    `// ${HEADER}`,
    '',
    ...(hasDurations ? ["import type { Duration } from '../types.js'", ''] : []),
    '/**',
    ' * The properties of each well-known event that `track()` types, by kind. The events the SDK tracks',
    ' * itself are not here: `track()` takes them as custom events.',
    ' */',
    'export interface WellKnownEventPropsMap {',
  ]
  for (const event of typed) {
    lines.push(...block(event.comment.map(escapeComment), '  '))
    if (event.fields.length === 0) {
      lines.push(`  ${event.kind}: {}`)
      continue
    }
    lines.push(`  ${event.kind}: {`)
    for (const field of event.fields) {
      lines.push(...fieldDoc(field, '    '))
      const type = TS_TYPES[field.type]
      lines.push(field.required ? `    ${propName(field)}: ${type}` : `    ${propName(field)}?: ${type} | undefined`)
      // Declared, so the schema's own name takes a Duration rather than passing as an extra that sends a
      // bare number.
      if (field.type === 'duration') {
        lines.push(
          `    /** As a \`Duration\`, in place of \`${propName(field)}\`. */`,
          `    ${field.key}?: Duration | undefined`,
        )
      }
    }
    lines.push('  }')
  }
  lines.push(
    '}',
    '',
    '/**',
    ' * The duration properties of each well-known event, by kind: `track()` takes `<name>Ms` in milliseconds',
    ' * and sends `<name>` as a duration, which the server stores in seconds.',
    ' */',
    'export const DURATION_FIELDS: { readonly [kind: string]: readonly string[] | undefined } = {',
  )
  for (const event of typed) {
    const keys = event.fields.filter(field => field.type === 'duration').map(field => `'${field.key}'`)
    if (keys.length > 0) lines.push(`  ${event.kind}: [${keys.join(', ')}],`)
  }
  lines.push('}', '')
  return lines.join('\n')
}

const docField = (field: CatalogField): string =>
  `\`${propName(field)}\`${field.required ? '\\*' : ''} ${DOC_TYPES[field.type]}${field.pii ? ' (personal data)' : ''}`

const sentenceList = (items: readonly string[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`

/** WELL_KNOWN_EVENTS.md. */
export const renderDoc = (events: readonly CatalogEvent[]): string => {
  const typed = events.filter(event => !SDK_TRACKED.has(event.kind))
  const tracked = [...SDK_TRACKED].sort().map(kind => `\`${kind}\``)
  return [
    `<!-- ${HEADER} -->`,
    '',
    '# Well-known events',
    '',
    `\`track()\` types the properties of these ${typed.length} events: pass one of these kinds and your editor`,
    'completes and checks its properties. Any other kind is a custom event with untyped properties. The types',
    'exist at compile time only: values are sent as given, and the server does not enforce the schemas.',
    '`name`\\* is required. A duration is taken in milliseconds as `<name>Ms`, or as a `Duration` under its own',
    'name, and sent as a duration, which the server stores in seconds.',
    '',
    '| Event | Properties |',
    '| --- | --- |',
    ...typed.map(
      event => `| \`${event.kind}\` | ${event.fields.length === 0 ? 'none' : event.fields.map(docField).join(' · ')} |`,
    ),
    '',
    `The SDK tracks ${sentenceList(tracked)} itself, so \`track()\` does not type them.`,
    '',
  ].join('\n')
}
