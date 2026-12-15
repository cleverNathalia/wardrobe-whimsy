import { useState } from 'react'
import { View } from 'react-native'
import {
  BASE_ITEM_FRACTION,
  STAGE_ASPECT,
  layoutFor,
  type OutfitItemWithClothingItem,
} from '@wardrobe-whimsy/api-client'
import { AuthedImage } from './authed-image'

/** "3 / 4" as a number React Native's aspectRatio takes. */
const [stageWidth, stageHeight] = STAGE_ASPECT.split('/').map(Number)
const ASPECT = stageWidth / stageHeight

/**
 * An outfit's collage, read-only, exactly as arranged on the website.
 *
 * Positions are fractions of the stage and go through the same `layoutFor`
 * as the website's cover, so both draw an outfit identically. React Native
 * can't centre with a percentage translate, so the stage is measured and the
 * positions worked out in pixels.
 */
export function Collage({ items }: { items: OutfitItemWithClothingItem[] }) {
  const [width, setWidth] = useState(0)
  const height = width / ASPECT
  const size = width * BASE_ITEM_FRACTION
  const itemsById = new Map(items.map((item) => [item.clothingItemId, item]))

  return (
    <View
      style={{ aspectRatio: ASPECT, width: '100%' }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityLabel={`Collage of ${items.length} ${items.length === 1 ? 'item' : 'items'}`}
    >
      {width > 0 &&
        layoutFor(items).map((placement) => {
          const item = itemsById.get(placement.clothingItemId)
          if (!item) return null

          return (
            <View
              key={placement.clothingItemId}
              style={{
                position: 'absolute',
                left: placement.positionX * width - size / 2,
                top: placement.positionY * height - size / 2,
                width: size,
                height: size,
                zIndex: placement.zIndex,
                // Rotate and scale round the item's centre, as on the website.
                transform: [{ rotate: `${placement.rotation}deg` }, { scale: placement.scale }],
              }}
            >
              <AuthedImage size="small"
                path={item.clothingItem.imageUrl}
                contentFit="contain"
                style={{ flex: 1 }}
                accessibilityIgnoresInvertColors
              />
            </View>
          )
        })}
    </View>
  )
}
