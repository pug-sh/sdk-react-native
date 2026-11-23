import { afterEach, expect, test, vi } from 'vitest'
import { log } from './log.js'

afterEach(() => {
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
