import { afterEach, expect, test, vi } from 'vitest'
import { log, setLogger } from './log.js'

afterEach(() => {
  setLogger(undefined)
  vi.restoreAllMocks()
})

test('prefixes warnings', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  log.warn('hello')
  expect(warn.mock.calls).toEqual([['[Pug] hello']])
})

test('prefixes errors and passes the cause only when there is one', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const cause = new Error('boom')
  log.error('failed', cause)
  log.error('also failed')
  expect(error.mock.calls).toEqual([['[Pug] failed', cause], ['[Pug] also failed']])
})

test('survives a console that throws', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {
    throw new Error('no console here')
  })
  vi.spyOn(console, 'error').mockImplementation(() => {
    throw new Error('no console here')
  })
  expect(() => log.warn('x')).not.toThrow()
  expect(() => log.error('x', new Error('y'))).not.toThrow()
})

test('sends debug messages to console.debug, and a warning its cause', () => {
  const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  log.debug('d')
  log.warn('w', 'timeout')
  expect(debug.mock.calls).toEqual([['[Pug] d']])
  expect(warn.mock.calls).toEqual([['[Pug] w', 'timeout']])
})

test('sends everything to a logger once one is set, unprefixed, and to the console again without', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const logger = { debug: vi.fn(), warn: vi.fn(), error: vi.fn() }
  const cause = new Error('boom')
  setLogger(logger)
  log.debug('d')
  log.warn('w')
  log.error('e', cause)
  setLogger(undefined)
  log.warn('back')
  expect(logger.debug.mock.calls).toEqual([['d']])
  expect(logger.warn.mock.calls).toEqual([['w']])
  expect(logger.error.mock.calls).toEqual([['e', cause]])
  expect(warn.mock.calls).toEqual([['[Pug] back']])
})

test('reports a logger that throws once per logger set', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const failing = () => {
    throw new Error('down')
  }
  setLogger({ debug: failing, warn: failing, error: failing })
  log.warn('a')
  log.error('b')
  setLogger({ debug: failing, warn: failing, error: failing })
  log.warn('c')
  expect(warn.mock.calls.map(call => call[0])).toEqual([
    expect.stringMatching(/logger threw on "a"/),
    expect.stringMatching(/logger threw on "c"/),
  ])
})

test('calls a class logger with itself as this', () => {
  class Lines {
    readonly lines: string[] = []
    debug(message: string) {
      this.lines.push(`debug ${message}`)
    }
    warn(message: string, error?: unknown) {
      this.lines.push(`warn ${message} ${String(error)}`)
    }
    error(message: string, error?: unknown) {
      this.lines.push(`error ${message} ${String(error)}`)
    }
  }
  const logger = new Lines()
  setLogger(logger)
  log.debug('d')
  log.warn('w')
  log.error('e', 'cause')
  expect(logger.lines).toEqual(['debug d', 'warn w undefined', 'error e cause'])
})
