import { NextResponse } from 'next/server'
import { LATEST_APK_URL } from '@/lib/android-app'

/**
 * Sends the visitor to the newest Android APK. Open to everyone: the point is
 * that people can install the app before they have an account.
 */
export function GET() {
  return NextResponse.redirect(LATEST_APK_URL, 302)
}
