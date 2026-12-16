import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import QRCode from 'qrcode'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ANDROID_PAGE_PATH, APK_DOWNLOAD_PATH, APK_SIZE_LABEL } from '@/lib/android-app'

export const metadata: Metadata = {
  title: 'Get the Android app · Wardrobe Whimsy',
  description: 'Download Wardrobe Whimsy for Android and install it on your phone.',
}

/**
 * A QR code for this page, so someone reading it on a computer can open it on
 * their phone. Built from the address the page was asked for, so it's right on
 * a preview deployment and keeps working when the site moves to a new domain.
 */
async function pageQrCode(): Promise<string> {
  const requestHeaders = await headers()
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? 'localhost:3000'
  const protocol = requestHeaders.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')

  return QRCode.toString(`${protocol}://${host}${ANDROID_PAGE_PATH}`, {
    type: 'svg',
    margin: 1,
    color: { dark: '#2F2723', light: '#FFFFFF' },
  })
}

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
        {number}
      </span>
      <div className="pt-0.5 text-muted-foreground leading-relaxed">{children}</div>
    </li>
  )
}

export default async function AndroidPage() {
  const qrSvg = await pageQrCode()

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-10 bg-background/86 backdrop-blur border-b border-border">
        <div className="max-w-[var(--container-max)] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-1 select-none">
            <span className="font-serif text-lg font-medium text-primary">Wardrobe</span>
            <span className="font-serif text-lg font-medium text-foreground">Whimsy</span>
          </Link>
          <Button variant="outline" size="sm" asChild>
            <Link href="/">Back to home</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-16 space-y-12">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-serif text-4xl font-medium text-foreground mb-3">Get the Android app</h1>
            <p className="text-muted-foreground leading-relaxed">
              Wardrobe Whimsy isn&apos;t on Google Play yet, so you install it straight from here. It&apos;s
              the same wardrobe as the website: sign in with the same account and everything is there.
            </p>
            <div className="mt-6 flex flex-col gap-2 items-start">
              <Button size="lg" iconLeft={<Download size={18} />} asChild>
                {/* A plain link: the download is a redirect, not a page. */}
                <a href={APK_DOWNLOAD_PATH}>Download for Android</a>
              </Button>
              <p className="text-xs text-muted-foreground">
                The file is {APK_SIZE_LABEL}, so Wi-Fi is best.
              </p>
            </div>
          </div>

          {/* Only useful on a computer: a phone is already where it needs to be. */}
          <div className="hidden sm:flex flex-col items-center gap-2 shrink-0">
            <div
              className="size-36 rounded-lg border border-border bg-white p-1 [&>svg]:size-full"
              role="img"
              aria-label="QR code for this page"
              // Generated on the server from our own address, not user input.
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <p className="max-w-36 text-center text-xs text-muted-foreground">
              On a computer? Scan this with your phone&apos;s camera.
            </p>
          </div>
        </div>

        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-medium text-foreground">Installing it</h2>
          <ol className="space-y-4">
            <Step number={1}>
              Tap <strong className="text-foreground">Download for Android</strong> on your phone. If it
              warns that the file might be harmful, tap <strong className="text-foreground">Download anyway</strong>.
            </Step>
            <Step number={2}>Open the downloaded file, from the notification or your Downloads folder.</Step>
            <Step number={3}>
              If your phone asks, allow your browser to install apps, then go back. You only need to do
              this once.
            </Step>
            <Step number={4}>
              Tap <strong className="text-foreground">Install</strong>. If Google Play Protect says it
              doesn&apos;t recognise the app, tap <strong className="text-foreground">More details</strong>,
              then <strong className="text-foreground">Install anyway</strong>.
            </Step>
            <Step number={5}>Open Wardrobe Whimsy and sign in.</Step>
          </ol>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Android shows these warnings for every app that doesn&apos;t come from Google Play. They
            don&apos;t mean anything is wrong with this one.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-medium text-foreground">Getting a new version</h2>
          <p className="text-muted-foreground leading-relaxed">
            The app doesn&apos;t update itself yet. When there&apos;s a new version, download and install it
            the same way. It installs over the old one, and you stay signed in.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-medium text-foreground">On an iPhone?</h2>
          <p className="text-muted-foreground leading-relaxed">
            There&apos;s no iPhone app yet, but the website works on iPhone.{' '}
            <Link href="/sign-in" className="text-primary underline-offset-4 hover:underline">
              Sign in here
            </Link>
            .
          </p>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        <span>© {new Date().getFullYear()} Wardrobe Whimsy</span>
        <span className="mx-2">·</span>
        <Link href="/tos" className="hover:text-foreground transition-colors">
          Terms &amp; Privacy
        </Link>
      </footer>
    </div>
  )
}
