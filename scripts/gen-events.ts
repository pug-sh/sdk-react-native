// bun scripts/gen-events.ts <image.json> <out.ts> <out.md>: the typed events of a `buf build` image
// of proto/common/events/v1 (see `make typed-events`).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { CatalogError, readEvents, renderDoc, renderTypes } from './events-catalog.js'

const [imagePath, typesPath, docPath] = process.argv.slice(2)
if (imagePath === undefined || typesPath === undefined || docPath === undefined) {
  console.error('usage: bun scripts/gen-events.ts <image.json> <out.ts> <out.md>')
  process.exit(2)
}

try {
  const events = readEvents(JSON.parse(readFileSync(imagePath, 'utf8')))
  mkdirSync(dirname(typesPath), { recursive: true })
  writeFileSync(typesPath, renderTypes(events))
  writeFileSync(docPath, renderDoc(events))
} catch (error) {
  if (!(error instanceof CatalogError)) throw error
  console.error(`gen-events: ${error.message}`)
  process.exit(1)
}
