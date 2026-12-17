import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler'
import {
  BASE_ITEM_FRACTION,
  MAX_SCALE,
  MIN_SCALE,
  NUDGE_STEP,
  ROTATE_STEP,
  SCALE_STEP,
  STAGE_ASPECT_RATIO,
  clamp,
  itemAt,
  normalisePlacement,
  reorderLayer,
  type CollagePlacement,
  type OutfitItemWithClothingItem,
} from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'
import { Chip } from '@/components/form'
import { colours } from '@/lib/theme'

/** A tap of a button turns more than an arrow key on the website: fingers are slower than keys. */
const BUTTON_ROTATE_STEP = ROTATE_STEP * 3
const BUTTON_MOVE_STEP = NUDGE_STEP * 5

type GestureName = 'pan' | 'pinch' | 'rotation'

interface CollageEditorProps {
  items: OutfitItemWithClothingItem[]
  placements: CollagePlacement[]
  onChange: (placements: CollagePlacement[]) => void
}

/**
 * The collage editor for touch. One finger drags the item under it; two
 * fingers pinch and twist the selected item, wherever they are on the stage,
 * so a small item can still be resized. Buttons do the same in steps, and
 * change the layering.
 *
 * While a finger is down, the change is drawn from shared values on the UI
 * thread, not React state, so dragging stays smooth; it's written into the
 * placements once every finger is lifted.
 */
export function CollageEditor({ items, placements, onChange }: CollageEditorProps) {
  const [area, setArea] = useState({ width: 0, height: 0 })
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // The largest 3:4 stage that fits the space.
  const width = Math.min(area.width, area.height * STAGE_ASPECT_RATIO)
  const height = width / STAGE_ASPECT_RATIO

  const itemsById = useMemo(() => new Map(items.map((item) => [item.clothingItemId, item])), [items])

  // The change in progress. Kept in refs for the maths, mirrored to shared values for drawing.
  const activeId = useSharedValue<string | null>(null)
  const translateX = useSharedValue(0)
  const translateY = useSharedValue(0)
  const scaleBy = useSharedValue(1)
  const rotateBy = useSharedValue(0)
  const live = useRef({ id: null as string | null, dragging: false, dx: 0, dy: 0, scale: 1, rotation: 0 })
  const running = useRef(new Set<GestureName>())
  const resetAfterCommit = useRef(false)

  // The gesture callbacks read the latest of these, whenever they were made.
  const latest = useRef({ placements, selectedId, width, height, onChange })
  useLayoutEffect(() => {
    latest.current = { placements, selectedId, width, height, onChange }
  })

  // Once the committed placements are drawn, the in-progress change is cleared.
  useLayoutEffect(() => {
    if (!resetAfterCommit.current) return
    resetAfterCommit.current = false
    activeId.set(null)
    translateX.set(0)
    translateY.set(0)
    scaleBy.set(1)
    rotateBy.set(0)
  }, [placements, activeId, translateX, translateY, scaleBy, rotateBy])

  const select = (id: string | null) => {
    latest.current.selectedId = id
    setSelectedId(id)
  }

  const hit = (x: number, y: number) => {
    const { placements: current, width: w, height: h } = latest.current
    return w > 0 ? itemAt(current, x / w, y / h) : null
  }

  const start = (name: GestureName) => {
    if (running.current.size === 0) {
      live.current = { ...live.current, id: latest.current.selectedId, dx: 0, dy: 0, scale: 1, rotation: 0 }
      activeId.set(live.current.id)
    }
    running.current.add(name)
  }

  const finish = (name: GestureName) => {
    if (!running.current.delete(name) || running.current.size > 0) return

    const { placements: current, width: w, height: h, onChange: change } = latest.current
    const { id, dx, dy, scale, rotation } = live.current
    const placement = current.find((entry) => entry.clothingItemId === id)
    const moved = dx !== 0 || dy !== 0 || scale !== 1 || rotation !== 0
    if (!placement || !moved || w === 0) {
      activeId.set(null)
      return
    }

    resetAfterCommit.current = true
    change(
      current.map((entry) =>
        entry === placement
          ? normalisePlacement({
              ...placement,
              positionX: placement.positionX + dx / w,
              positionY: placement.positionY + dy / h,
              scale: placement.scale * scale,
              rotation: placement.rotation + rotation,
            })
          : entry
      )
    )
  }

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 4,
    onBegin: (event) => {
      // The item under the finger is picked up and selected. On an empty
      // spot nothing moves, but the selection stays for a two-finger pinch.
      const under = running.current.size === 0 ? hit(event.x, event.y) : null
      if (under) select(under)
      live.current.dragging = under !== null
    },
    onActivate: () => start('pan'),
    onUpdate: (event) => {
      if (!live.current.dragging || live.current.id === null) return
      live.current.dx = event.translationX
      live.current.dy = event.translationY
      translateX.set(event.translationX)
      translateY.set(event.translationY)
    },
    onFinalize: () => finish('pan'),
  })

  const pinch = usePinchGesture({
    runOnJS: true,
    onActivate: () => start('pinch'),
    onUpdate: (event) => {
      const placement = latest.current.placements.find((entry) => entry.clothingItemId === live.current.id)
      if (!placement) return
      // Held to the limits as it's drawn, not only when saved.
      const scale = clamp(placement.scale * event.scale, MIN_SCALE, MAX_SCALE) / placement.scale
      live.current.scale = scale
      scaleBy.set(scale)
    },
    onFinalize: () => finish('pinch'),
  })

  const rotation = useRotationGesture({
    runOnJS: true,
    onActivate: () => start('rotation'),
    onUpdate: (event) => {
      if (live.current.id === null) return
      const degrees = (event.rotation * 180) / Math.PI
      live.current.rotation = degrees
      rotateBy.set(degrees)
    },
    onFinalize: () => finish('rotation'),
  })

  // A tap selects what's under it, or clears the selection on an empty spot.
  const tap = useTapGesture({
    runOnJS: true,
    onDeactivate: (event) => {
      if (!event.canceled) select(hit(event.x, event.y))
    },
  })

  const manipulate = useSimultaneousGestures(pan, pinch, rotation)
  const gesture = useCompetingGestures(manipulate, tap)

  const selected = placements.find((placement) => placement.clothingItemId === selectedId) ?? null
  const selectedName = selectedId ? itemsById.get(selectedId)?.clothingItem.name : undefined

  const adjust = (patch: (placement: CollagePlacement) => Partial<CollagePlacement>) => {
    if (!selected) return
    onChange(
      placements.map((placement) =>
        placement === selected ? normalisePlacement({ ...placement, ...patch(placement) }) : placement
      )
    )
  }

  const status =
    selected && selectedName
      ? `${selectedName}: ${Math.round(selected.positionX * 100)}% across, ${Math.round(selected.positionY * 100)}% down, ${Math.round(selected.scale * 100)}% size, ${Math.round(selected.rotation)}°, layer ${selected.zIndex + 1} of ${placements.length}`
      : 'Drag an item to move it. Tap one to select it, then pinch and twist with two fingers, or use the buttons.'

  // Each button press changes what's on screen with nothing to feel or hear,
  // so the new position is spoken. Android does this through the live region
  // on the status text below; iOS needs telling.
  useEffect(() => {
    if (Platform.OS === 'ios' && selected) AccessibilityInfo.announceForAccessibility(status)
  }, [status, selected])

  return (
    <View className="flex-1 gap-3">
      <View
        className="flex-1 items-center justify-center"
        onLayout={(event) => setArea({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      >
        {width > 0 && (
          <GestureDetector gesture={gesture}>
            <View
              style={{ width, height }}
              className="overflow-hidden rounded-xl border border-border bg-muted"
              // One element for screen readers: the items can't be found by touch
              // without sight, so they're chosen with the buttons below instead.
              accessible
              accessibilityLabel={`Collage of ${placements.length} item${placements.length === 1 ? '' : 's'}. Choose one with the item buttons below to arrange it.`}
            >
              {[...placements]
                .sort((a, b) => a.zIndex - b.zIndex)
                .map((placement) => {
                  const item = itemsById.get(placement.clothingItemId)
                  if (!item) return null
                  return (
                    <EditableItem
                      key={placement.clothingItemId}
                      placement={placement}
                      imagePath={item.clothingItem.imageUrl}
                      stageWidth={width}
                      stageHeight={height}
                      selected={placement.clothingItemId === selectedId}
                      live={{ activeId, translateX, translateY, scaleBy, rotateBy }}
                    />
                  )
                })}
            </View>
          </GestureDetector>
        )}
      </View>

      <View className="gap-2 px-4">
        <Text accessibilityLiveRegion="polite" className="text-center font-sans text-xs text-muted-foreground">
          {status}
        </Text>

        {/* Choosing an item without tapping its spot on the stage: needed by screen
            reader and switch users, and handy when items overlap. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {[...placements]
            .sort((a, b) => b.zIndex - a.zIndex)
            .map((placement) => (
              <Chip
                key={placement.clothingItemId}
                label={itemsById.get(placement.clothingItemId)?.clothingItem.name ?? 'Item'}
                selected={placement.clothingItemId === selectedId}
                onPress={() => select(placement.clothingItemId)}
              />
            ))}
        </ScrollView>

        <View className={`flex-row gap-2 ${selected ? '' : 'opacity-40'}`}>
          <ToolButton
            label="←"
            a11y="Move left"
            disabled={!selected}
            onPress={() => adjust((p) => ({ positionX: clamp(p.positionX - BUTTON_MOVE_STEP, 0, 1) }))}
          />
          <ToolButton
            label="↑"
            a11y="Move up"
            disabled={!selected}
            onPress={() => adjust((p) => ({ positionY: clamp(p.positionY - BUTTON_MOVE_STEP, 0, 1) }))}
          />
          <ToolButton
            label="↓"
            a11y="Move down"
            disabled={!selected}
            onPress={() => adjust((p) => ({ positionY: clamp(p.positionY + BUTTON_MOVE_STEP, 0, 1) }))}
          />
          <ToolButton
            label="→"
            a11y="Move right"
            disabled={!selected}
            onPress={() => adjust((p) => ({ positionX: clamp(p.positionX + BUTTON_MOVE_STEP, 0, 1) }))}
          />
        </View>
        <View className={`flex-row gap-2 ${selected ? '' : 'opacity-40'}`}>
          <ToolButton
            label="Smaller"
            disabled={!selected}
            onPress={() => adjust((p) => ({ scale: p.scale - SCALE_STEP }))}
          />
          <ToolButton
            label="Bigger"
            disabled={!selected}
            onPress={() => adjust((p) => ({ scale: p.scale + SCALE_STEP }))}
          />
          <ToolButton
            label="⟲"
            a11y="Rotate left"
            disabled={!selected}
            onPress={() => adjust((p) => ({ rotation: p.rotation - BUTTON_ROTATE_STEP }))}
          />
          <ToolButton
            label="⟳"
            a11y="Rotate right"
            disabled={!selected}
            onPress={() => adjust((p) => ({ rotation: p.rotation + BUTTON_ROTATE_STEP }))}
          />
        </View>
        <View className={`flex-row gap-2 ${selected ? '' : 'opacity-40'}`}>
          <ToolButton
            label="Send back"
            disabled={!selected}
            onPress={() => selectedId && onChange(reorderLayer(placements, selectedId, 'backward'))}
          />
          <ToolButton
            label="Bring forward"
            disabled={!selected}
            onPress={() => selectedId && onChange(reorderLayer(placements, selectedId, 'forward'))}
          />
        </View>
      </View>
    </View>
  )
}

interface LiveChange {
  activeId: SharedValue<string | null>
  translateX: SharedValue<number>
  translateY: SharedValue<number>
  scaleBy: SharedValue<number>
  rotateBy: SharedValue<number>
}

interface EditableItemProps {
  placement: CollagePlacement
  imagePath: string
  stageWidth: number
  stageHeight: number
  selected: boolean
  live: LiveChange
}

/** One item, drawn as saved plus any change a finger is making to it right now. */
function EditableItem({ placement, imagePath, stageWidth, stageHeight, selected, live }: EditableItemProps) {
  const size = stageWidth * BASE_ITEM_FRACTION
  const { clothingItemId, rotation, scale } = placement
  const { activeId, translateX, translateY, scaleBy, rotateBy } = live

  const animatedStyle = useAnimatedStyle(() => {
    const active = activeId.get() === clothingItemId
    return {
      // Moved first, then turned and scaled round its own centre, as on the website.
      transform: [
        { translateX: active ? translateX.get() : 0 },
        { translateY: active ? translateY.get() : 0 },
        { rotate: `${rotation + (active ? rotateBy.get() : 0)}deg` },
        { scale: scale * (active ? scaleBy.get() : 1) },
      ],
    }
  })

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: placement.positionX * stageWidth - size / 2,
          top: placement.positionY * stageHeight - size / 2,
          width: size,
          height: size,
          zIndex: placement.zIndex,
        },
        animatedStyle,
      ]}
    >
      <AuthedImage size="small" path={imagePath} contentFit="contain" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
      {selected && (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            borderWidth: 2 / scale,
            borderColor: colours.primary,
            borderStyle: 'dashed',
            borderRadius: 4,
          }}
        />
      )}
    </Animated.View>
  )
}

function ToolButton({
  label,
  a11y,
  onPress,
  disabled,
}: {
  label: string
  a11y?: string
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled }}
      className="min-h-11 flex-1 items-center justify-center rounded-lg border border-border bg-card px-2 active:opacity-80"
    >
      <Text className="font-sans-medium text-sm text-foreground">{label}</Text>
    </Pressable>
  )
}
