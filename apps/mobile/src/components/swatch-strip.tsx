import { View, type ViewStyle } from 'react-native'
import { comboDisplayName } from '@wardrobe-whimsy/api-client'

/**
 * A combo drawn as equal-width bands of its colours, in order. The bands carry
 * no text, so the strip is labelled as a whole for screen readers.
 */
export function SwatchStrip({ hexes, style, className = '' }: { hexes: string[]; style?: ViewStyle; className?: string }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Colours: ${comboDisplayName(null, hexes)}`}
      className={`flex-row overflow-hidden ${className}`}
      style={style}
    >
      {hexes.map((hex, index) => (
        <View key={`${hex}-${index}`} className="flex-1" style={{ backgroundColor: hex }} />
      ))}
    </View>
  )
}
