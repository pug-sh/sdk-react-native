import { track } from '@pug-sh/react-native'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'

const Product = () => {
  useEffect(() => {
    track('product_viewed', { productId: 'sku-1', productName: 'Trail shoes', price: 89, currency: 'USD' })
  }, [])

  return (
    <View style={styles.container}>
      <Text>Trail shoes</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { padding: 24 },
})

export default Product
