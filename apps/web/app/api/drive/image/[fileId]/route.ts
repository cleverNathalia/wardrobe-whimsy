import { servePhoto } from '@/lib/drive-photo'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ fileId: string }> }

/** One of the user's photos, at full size. Lists and grids use `./small`. */
export async function GET(_req: Request, { params }: RouteContext) {
  const { fileId } = await params
  return servePhoto(fileId, 'full')
}
