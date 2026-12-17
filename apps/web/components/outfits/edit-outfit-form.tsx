'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { SEASONS, OCCASIONS } from '@wardrobe-whimsy/api-client'
import type { OutfitWithItems } from '@/lib/wardrobe-types'
import type { ClothingItem } from '@/lib/wardrobe-types'
import { saveOutfitPictureQuietly } from '@/lib/outfit-picture'
import { ItemPickerGrid } from './item-picker-grid'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const MetaSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  occasion: z.string().optional(),
  season: z.string().optional(),
  notes: z.string().max(500).optional(),
})
type Meta = z.infer<typeof MetaSchema>

interface EditOutfitFormProps {
  /** Which wardrobe this outfit belongs to — every outfit endpoint is scoped by it. */
  wardrobeId: string
  outfit: OutfitWithItems
  wardrobeItems: ClothingItem[]
}

export function EditOutfitForm({ wardrobeId, outfit, wardrobeItems }: EditOutfitFormProps) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState<string[]>(outfit.items.map((i) => i.clothingItemId))
  const [deleting, setDeleting] = useState(false)

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<Meta>({
    resolver: zodResolver(MetaSchema),
    defaultValues: {
      name: outfit.name,
      occasion: outfit.occasion ?? '',
      season: outfit.season ?? '',
      notes: outfit.notes ?? '',
    },
  })

  const onSubmit = async (data: Meta) => {
    const res = await fetch(`/api/outfits/${outfit.id}?wardrobeId=${wardrobeId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, itemIds: selectedIds, tags: outfit.tags }),
    })

    if (!res.ok) {
      toast.error('Failed to save changes.')
      return
    }

    // Items or the name may have changed, and both show in the Drive picture.
    await saveOutfitPictureQuietly(outfit.id, wardrobeId)

    toast.success('Outfit saved!')
    router.push('/outfits')
    router.refresh()
  }

  const handleDelete = async () => {
    if (!confirm('Delete this outfit? This cannot be undone.')) return
    setDeleting(true)
    const res = await fetch(`/api/outfits/${outfit.id}?wardrobeId=${wardrobeId}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      toast.error('Failed to delete outfit.')
      setDeleting(false)
      return
    }
    toast.success('Outfit deleted.')
    router.push('/outfits')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 max-w-3xl">
      <div className="space-y-5">
        <h2 className="font-serif text-lg font-medium">Details</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name *</Label>
            <Input id="name" {...register('name')} aria-required aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} />
            {errors.name && (
              <p id="name-error" role="alert" className="text-xs text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-outfit-form-occasion">Occasion</Label>
            <Select defaultValue={outfit.occasion ?? ''} onValueChange={(v) => setValue('occasion', v)}>
              <SelectTrigger id="edit-outfit-form-occasion"><SelectValue placeholder="Any occasion" /></SelectTrigger>
              <SelectContent>
                {OCCASIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-outfit-form-season">Season</Label>
            <Select defaultValue={outfit.season ?? ''} onValueChange={(v) => setValue('season', v)}>
              <SelectTrigger id="edit-outfit-form-season"><SelectValue placeholder="Any season" /></SelectTrigger>
              <SelectContent>
                {SEASONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...register('notes')} />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-medium">Items</h2>
          <span className="text-sm text-muted-foreground">{selectedIds.length} selected</span>
        </div>
        <ItemPickerGrid
          items={wardrobeItems}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
        />
      </div>

      <div className="flex gap-3 pt-2 flex-wrap">
        <Button type="submit" loading={isSubmitting}>Save changes</Button>
        {/* Not router.back(): arriving here from the collage editor or a
            refresh would otherwise send Cancel somewhere unrelated. Saving
            lands on the gallery, so cancelling should too. */}
        <Button type="button" variant="outline" onClick={() => router.push('/outfits')}>Cancel</Button>
        <Button type="button" variant="destructive" loading={deleting} onClick={handleDelete} className="ml-auto">
          Delete outfit
        </Button>
      </div>
    </form>
  )
}
