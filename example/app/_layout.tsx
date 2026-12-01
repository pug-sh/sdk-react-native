import { init, screen } from '@pug-sh/react-native'
import { Stack, useSegments } from 'expo-router'
import { useLayoutEffect } from 'react'

const projectId = process.env.EXPO_PUBLIC_PUG_PROJECT_ID
const apiKey = process.env.EXPO_PUBLIC_PUG_API_KEY
const endpoint = process.env.EXPO_PUBLIC_PUG_ENDPOINT
// Without a project, the example only logs what it would send.
const configured = Boolean(projectId && apiKey)

// At module scope, so it runs before the first render. Fast Refresh runs it again, which the native SDK
// ignores with a warning. The logger shows the native SDKs' messages in the Metro console.
init(projectId || 'example-project', {
  apiKey: apiKey || 'pub_example',
  debug: true,
  dryRun: !configured,
  logger: console,
  ...(endpoint ? { endpoint } : {}),
})

const Layout = () => {
  // Expo Router names a route relative to its layout, so screens are named from their segments, which are
  // unique: `/` and `/product` here. A layout effect runs before the new screen's effects, so the
  // `product_viewed` that product.tsx tracks as it mounts carries `/product` rather than `/`.
  const name = `/${useSegments().join('/')}`
  useLayoutEffect(() => screen(name), [name])
  return <Stack />
}

export default Layout
