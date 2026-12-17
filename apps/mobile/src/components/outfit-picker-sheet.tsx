import { FlatList, Modal, Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { OutfitWithItems } from '@wardrobe-whimsy/api-client'
import { Collage } from '@/components/collage'
import { colours } from '@/lib/theme'

interface OutfitPickerSheetProps {
  visible: boolean
  outfits: OutfitWithItems[]
  selectedId: string | null
  onClose: () => void
  /** Null for "No outfit". */
  onPick: (outfitId: string | null) => void
}

/** A sheet of outfit collages to link a look to, with "No outfit" first. */
export function OutfitPickerSheet({ visible, outfits, selectedId, onClose, onPick }: OutfitPickerSheetProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
          <Text accessibilityRole="header" className="font-serif text-2xl text-foreground">Outfit</Text>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={12}>
            <Text className="font-sans-medium text-sm text-muted-foreground">Close</Text>
          </Pressable>
        </View>
        <FlatList
          data={outfits}
          keyExtractor={(outfit) => outfit.id}
          numColumns={2}
          columnWrapperClassName="gap-3"
          contentContainerClassName="gap-3 p-4"
          ListHeaderComponent={
            <Pressable
              onPress={() => onPick(null)}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedId === null }}
              className={`min-h-12 flex-row items-center justify-between rounded-lg border px-4 active:opacity-80 ${
                selectedId === null ? 'border-primary bg-card' : 'border-border bg-card'
              }`}
            >
              <Text className="font-sans text-base text-foreground">No outfit</Text>
              {selectedId === null && <Text style={{ color: colours.primary }}>✓</Text>}
            </Pressable>
          }
          ListEmptyComponent={
            <Text className="font-sans text-sm text-muted-foreground">
              No outfits yet. A look is fine without one.
            </Text>
          }
          renderItem={({ item }) => {
            const selected = item.id === selectedId
            return (
              <Pressable
                onPress={() => onPick(item.id)}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                accessibilityState={{ selected }}
                className={`flex-1 overflow-hidden rounded-xl border bg-card active:opacity-80 ${
                  selected ? 'border-2 border-primary' : 'border-border'
                }`}
              >
                <View className="overflow-hidden bg-muted">
                  <Collage items={item.items} />
                </View>
                <Text numberOfLines={1} className="p-2 font-sans-medium text-sm text-foreground">
                  {selected ? '✓ ' : ''}
                  {item.name}
                </Text>
              </Pressable>
            )
          }}
        />
      </SafeAreaView>
    </Modal>
  )
}
