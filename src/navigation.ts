import { log } from './log.js'
import { screen } from './pug.js'
import type { NavigationRefLike } from './types.js'

const isNavigationRef = (ref: unknown): ref is NavigationRefLike =>
  typeof ref === 'object' &&
  ref !== null &&
  typeof (ref as NavigationRefLike).addListener === 'function' &&
  typeof (ref as NavigationRefLike).getCurrentRoute === 'function' &&
  typeof (ref as NavigationRefLike).isReady === 'function'

/**
 * Reports the focused route of a React Navigation container as the current screen, now if the container
 * is ready and on every change: `createNavigationContainerRef()` or `useNavigationContainerRef()` from
 * `@react-navigation/native`, or Expo Router's `useNavigationContainerRef()`. The route's name is the
 * screen's, such as `Product` or, with Expo Router, `products/[id]`. Returns the function that stops it.
 *
 * Every change is reported, a repeated name included: the native SDKs skip a screen that is already the
 * current one, and only they know about the screens the app named itself with `screen()`.
 *
 * `@react-navigation/native` reports a change after the new screen's effects have run, so an event that
 * screen tracks in `useEffect` as it mounts carries the previous screen. A screen that tracks one can
 * name itself first with `screen(route.name)` in `useLayoutEffect`.
 */
export const trackNavigation = (ref: NavigationRefLike): (() => void) => {
  if (!isNavigationRef(ref)) {
    log.warn('trackNavigation() needs a navigation container ref')
    return () => {}
  }
  const report = (): void => {
    try {
      const name = ref.getCurrentRoute()?.name
      if (typeof name === 'string' && name !== '') screen(name)
    } catch (error) {
      log.error('Screen tracking failed', error)
    }
  }
  const removers: (() => void)[] = []
  try {
    removers.push(ref.addListener('ready', report))
    removers.push(ref.addListener('state', report))
    if (ref.isReady()) report()
  } catch (error) {
    log.error('Screen tracking failed', error)
  }
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    for (const remove of removers) {
      try {
        if (typeof remove === 'function') remove()
      } catch (error) {
        log.error('Screen tracking failed', error)
      }
    }
  }
}
