import { servePhoto } from '@/lib/drive-photo'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ fileId: string }> }

/**
 * The small version of one of the user's photos, for lists, grids, cards and
 * collages. A path rather than `?size=small`, because next/image matches query
 * strings exactly. `smallPhotoUrl()` builds it.
 */
export async function GET(_req: Request, { params }: RouteContext) {
  const { fileId } = await params
  return servePhoto(fileId, 'small')
}
