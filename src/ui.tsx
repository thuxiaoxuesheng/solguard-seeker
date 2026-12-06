import type { PropsWithChildren } from 'react'
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'

export const color = {
  bg: '#101416',
  card: '#181F22',
  raised: '#20292C',
  line: '#2C393C',
  ink: '#EFF7F2',
  sub: '#A6B8B2',
  mint: '#A4F7CA',
  amber: '#FBD18A',
  red: '#FFA3A3',
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  header: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 15, flexDirection: 'row', alignItems: 'center', gap: 11, borderBottomWidth: 1, borderColor: color.line },
  mark: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: color.mint },
  markText: { color: color.bg, fontWeight: '900', fontSize: 20 },
  brand: { color: color.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.5, flex: 1 },
  body: { paddingHorizontal: 22, paddingTop: 23, paddingBottom: 24, gap: 14 },
  label: { color: color.sub, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  largeTitle: { color: color.ink, fontSize: 36, fontWeight: '800', letterSpacing: -1.4, lineHeight: 41 },
  title: { color: color.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  paragraph: { color: color.sub, fontSize: 14, lineHeight: 21 },
  small: { color: color.sub, fontSize: 12, lineHeight: 18 },
  mono: { color: color.ink, fontFamily: 'monospace', fontSize: 12, lineHeight: 19 },
  error: { color: color.red, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: color.card, borderColor: color.line, borderWidth: 1, borderRadius: 16, padding: 15, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  divider: { height: 1, backgroundColor: color.line },
  tag: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: color.raised, alignSelf: 'flex-start' },
  tagText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.35, color: color.mint },
  primary: { backgroundColor: color.mint, borderRadius: 11, minHeight: 47, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  secondary: { backgroundColor: color.raised, borderColor: color.line, borderWidth: 1, borderRadius: 10, minHeight: 41, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  primaryText: { color: color.bg, fontWeight: '800', fontSize: 14 },
  secondaryText: { color: color.ink, fontWeight: '700', fontSize: 13 },
  tabs: { backgroundColor: color.card, borderTopWidth: 1, borderColor: color.line, paddingHorizontal: 13, paddingVertical: 7, flexDirection: 'row', gap: 7 },
  tab: { flex: 1, borderRadius: 10, justifyContent: 'center', alignItems: 'center', minHeight: 43 },
  tabText: { fontWeight: '800', fontSize: 13 },
  amount: { color: color.ink, fontWeight: '800', fontSize: 20, letterSpacing: -0.65 },
  attribution: { color: color.mint, fontSize: 12, lineHeight: 21, textDecorationLine: 'underline' },
})

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function Tag({ text, tint = color.mint }: { text: string; tint?: string }) {
  return <View style={styles.tag}><Text style={[styles.tagText, { color: tint }]}>{text}</Text></View>
}

export function Button({
  text, onPress, disabled = false, secondary = false, testID,
}: { text: string; onPress: () => void; disabled?: boolean; secondary?: boolean; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} testID={testID}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [secondary ? styles.secondary : styles.primary, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      <Text style={secondary ? styles.secondaryText : styles.primaryText}>{text}</Text>
    </Pressable>
  )
}

export function Attribution() {
  return (
    <Text accessibilityRole="link" style={styles.attribution} onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}>
      Powered by CoinGecko API
    </Text>
  )
}

export function dollars(n: number | null, compact = false) {
  if (n == null) return '—'
  if (compact) return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2,
  }).format(n)
  return n > 0 && n < 0.000001 ? '$' + n.toExponential(2) : new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: n >= 1 ? 2 : 8,
  }).format(n)
}

export function percent(n: number | null) {
  return n == null ? '—' : `${n > 0 ? '+' : ''}${n.toFixed(2)}%`
}

export function observed(value: string | null) {
  if (!value) return 'Observation time unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Observation time unavailable' : date.toUTCString().slice(5, 25) + ' UTC'
}
