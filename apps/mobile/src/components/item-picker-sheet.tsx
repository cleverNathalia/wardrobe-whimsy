import { FlatList, Modal, Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { ClothingItem } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'

interface ItemPickerSheetProps {
  visible: boolean
  title: string
  items: ClothingItem[]
  emptyText: string
  onClose: () => void
  onPick: (item: ClothingItem) => void
}

/** A sheet of item photos to pick one from, e.g. to add an item to a trip on its own. */
export function ItemPickerSheet({ visible, title, items, emptyText, onClose, onPick }: ItemPickerSheetProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
          <Text accessibilityRole="header" className="font-serif text-2xl text-foreground">{title}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={12}>
            <Text className="font-sans-medium text-sm text-muted-foreground">Close</Text>
          </Pressable>
        </View>
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          numColumns={3}
          columnWrapperClassName="gap-2"
          contentContainerClassName="gap-2 p-4"
          ListEmptyComponent={<Text className="font-sans text-sm text-muted-foreground">{emptyText}</Text>}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onPick(item)}
              accessibilityRole="button"
              accessibilityLabel={item.name}
              style={{ width: '32%' }}
              className="overflow-hidden rounded-lg border border-border bg-card active:opacity-80"
            >
              <View className="aspect-square bg-muted">
                <AuthedImage size="small" path={item.imageUrl} contentFit="cover" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
              </View>
              <Text numberOfLines={1} className="px-1.5 py-1 font-sans text-xs text-foreground">
                {item.name}
              </Text>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  )
}
