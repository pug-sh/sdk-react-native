import {
  flush,
  getTrackingConsent,
  identify,
  isConsentPending,
  optInTracking,
  optOutTracking,
  reset,
  track,
  whenConsentReady,
} from '@pug-sh/react-native'
import { Link } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Button, ScrollView, StyleSheet, Text } from 'react-native'

const consentLine = (): string => {
  const consent = getTrackingConsent()
  if (consent === null) return 'Consent: not known yet'
  return `Consent: ${consent}${isConsentPending() ? ', the user has not chosen' : ''}`
}

const Home = () => {
  const [consent, setConsent] = useState(consentLine)
  const refresh = useCallback(() => setConsent(consentLine()), [])
  useEffect(() => whenConsentReady(refresh), [refresh])

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text>{consent}</Text>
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
      <Button
        title="Opt in"
        onPress={() => {
          optInTracking()
          refresh()
        }}
      />
      <Button
        title="Opt out"
        onPress={() => {
          optOutTracking()
          refresh()
        }}
      />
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
