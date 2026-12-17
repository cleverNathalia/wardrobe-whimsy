'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import type { ClothingItem } from '@/lib/wardrobe-types'
import { ClothingItemUpdateSchema, type ClothingItemUpdate, CATEGORIES, ITEM_SEASONS, OCCASIONS } from '@wardrobe-whimsy/api-client'
import { PhotoSourceSelector } from './photo-source-selector'
import { ColourField } from './colour-field'
import { SeasonPicker } from './season-picker'
import { resolvePendingPhoto, toastUploadError, type PendingPhoto } from '@/lib/pending-photo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CategoryIcon } from '@/lib/category-icons'

interface EditItemFormProps {
  /** Which wardrobe this item belongs to — every item endpoint is scoped by it. */
  wardrobeId: string
  item: ClothingItem
  googlePhotosEnabled?: boolean
}

export function EditItemForm({ wardrobeId, item, googlePhotosEnabled = false }: EditItemFormProps) {
  const router = useRouter()
  const [photo, setPhoto] = useState<PendingPhoto | null>(null)
  const [deleting, setDeleting] = useState(false)

  const form = useForm<ClothingItemUpdate>({
    resolver: zodResolver(ClothingItemUpdateSchema),
    defaultValues: {
      name: item.name,
      category: item.category,
      subcategory: item.subcategory ?? '',
      colour: item.colour ?? '',
      seasons: ITEM_SEASONS.filter((season) => item.seasons.includes(season)),
      occasion: item.occasion ?? '',
      brand: item.brand ?? '',
      size: item.size ?? '',
      notes: item.notes ?? '',
      isFavourite: item.isFavourite,
    },
  })

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = form

  const onSubmit = async (data: ClothingItemUpdate) => {
    const payload: ClothingItemUpdate = { ...data, status: 'ACTIVE' }

    // Only uploaded if the photo was actually changed, and only now rather
    // than when it was chosen — so cancelling leaves nothing behind.
    if (photo) {
      try {
        payload.imageFileId = (await resolvePendingPhoto(photo, wardrobeId)).imageFileId
      } catch (err) {
        toastUploadError(err)
        return
      }
    }

    const res = await fetch(`/api/clothing-items/${item.id}?wardrobeId=${wardrobeId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      toast.error('Failed to save changes. Please try again.')
      return
    }

    toast.success('Changes saved!')
    router.push('/wardrobe')
    router.refresh()
  }

  const handleDelete = async () => {
    if (!confirm('Delete this item? This cannot be undone.')) return
    setDeleting(true)
    const res = await fetch(`/api/clothing-items/${item.id}?wardrobeId=${wardrobeId}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      toast.error('Failed to delete item.')
      setDeleting(false)
      return
    }
    toast.success('Item deleted.')
    router.push('/wardrobe')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 max-w-2xl">
      <div className="space-y-3">
        <h2 className="font-serif text-lg font-medium">Photo</h2>
        <PhotoSourceSelector
          wardrobeId={wardrobeId}
          googlePhotosEnabled={googlePhotosEnabled}
          existingImageUrl={item.imageUrl}
          photoDescription={item.name}
          onChange={(pending, source) => {
            setPhoto(pending)
            if (pending) setValue('imageSource', source)
          }}
        />
      </div>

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
            <Label htmlFor="brand">Brand</Label>
            <Input id="brand" {...register('brand')} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-item-form-category">Category *</Label>
            <Select defaultValue={item.category} onValueChange={(v) => setValue('category', v)}>
              <SelectTrigger id="edit-item-form-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    <span className="flex items-center gap-2">
                      <CategoryIcon category={c} className="h-4 w-4 shrink-0" />
                      {c}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="subcategory">Subcategory</Label>
            <Input id="subcategory" {...register('subcategory')} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ColourField defaultValue={item.colour} onChange={(colour) => setValue('colour', colour)} />
          <div className="space-y-1.5">
            <Label htmlFor="size">Size</Label>
            <Input id="size" {...register('size')} />
          </div>
        </div>

        <SeasonPicker defaultValue={item.seasons} onChange={(seasons) => setValue('seasons', seasons)} />

        <div className="space-y-1.5">
          <Label htmlFor="edit-item-form-occasion">Occasion</Label>
          <Select defaultValue={item.occasion ?? ''} onValueChange={(v) => setValue('occasion', v)}>
            <SelectTrigger id="edit-item-form-occasion">
              <SelectValue placeholder="Any occasion" />
            </SelectTrigger>
            <SelectContent>
              {OCCASIONS.map((o) => (
                <SelectItem key={o} value={o}>{o}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" {...register('notes')} />
        </div>
      </div>

      <div className="flex gap-3 pt-2 flex-wrap">
        <Button type="submit" loading={isSubmitting}>Save changes</Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button
          type="button"
          variant="destructive"
          loading={deleting}
          onClick={handleDelete}
          className="ml-auto"
        >
          Delete item
        </Button>
      </div>
    </form>
  )
}
