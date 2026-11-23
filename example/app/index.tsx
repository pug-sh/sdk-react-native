import {
  flush,
  identify,
  optInTracking,
  optOutTracking,
  reset,
  type TrackingConsentState,
  track,
  useTrackingConsent,
} from '@pug-sh/react-native'
import { Link } from 'expo-router'
import { Button, ScrollView, StyleSheet, Text } from 'react-native'

const consentLine = (state: TrackingConsentState | undefined): string => {
  if (state === undefined) return 'Consent: not known yet'
  return `Consent: ${state.consent}${state.pending ? ', the user has not chosen' : ''}`
}

const Home = () => {
  const consent = useTrackingConsent()

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text>{consentLine(consent)}</Text>
      <Button
        title="Track a custom event"
        onPress={() => track('example_button_pressed', { screen: 'home', at: new Date() })}
      />
      <Button
        title="Track add_to_cart"
        onPress={() => track('add_to_cart', { productId: 'sku-1', price: 9.99, currency: 'USD', quantity: 2 })}
      />
      <Button
        title="Track video_play at 1.5 s"
        onPress={() => track('video_play', { videoId: 'v1', positionMs: 1500 })}
      />
      <Button title="Identify user-42" onPress={() => identify('user-42', { plan: 'pro' })} />
      <Button title="Reset" onPress={() => reset()} />
      <Button title="Flush" onPress={() => flush()} />
      <Button title="Opt in" onPress={() => optInTracking()} />
      <Button title="Opt out" onPress={() => optOutTracking()} />
      <Link href="/product" style={styles.link}>
        Open a product
      </Link>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 24 },
  link: { color: '#2563eb', paddingVertical: 8 },
})

export default Home
