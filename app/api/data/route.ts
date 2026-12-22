import { locate, readLocations } from '@/lib/locations'
import { read } from '@/lib/source'
import { project } from '@/lib/adapter'
import { analyst } from '@/lib/auth'
async function respond(force: boolean) {
  const { last, stale, problem } = await read(force)
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
  if (!last) return new Response('Source unavailable', { status: 503, headers })
  const data = project(last, await analyst())
  const locations =
    data.mode === 'Demo' ? {} : await readLocations().catch(() => ({}))
  for (const company of data.book.Companies) {
    company.location = locate(company.v, locations)
  }
  return Response.json({ ...data, stale, problem }, { headers })
}
export const GET = () => respond(false)
export const POST = () => respond(true)
