import Link from 'next/link'
import { Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ANDROID_PAGE_PATH } from '@/lib/android-app'

/** Points signed-in website users at the Android app. */
export function AndroidAppCard() {
  return (
    <section className="max-w-2xl space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
          <Smartphone size={18} className="text-muted-foreground" />
        </div>
        <div>
          <h2 className="font-serif text-xl font-medium text-foreground">Android app</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use your wardrobe on your phone, with the camera for adding items. Sign in with this same
            account.
          </p>
        </div>
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link href={ANDROID_PAGE_PATH}>Get the Android app</Link>
      </Button>
    </section>
  )
}
