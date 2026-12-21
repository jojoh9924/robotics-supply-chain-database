import { read } from '@/lib/source'
import { project } from '@/lib/adapter'
import { analyst } from '@/lib/auth'
async function respond(force: boolean) {
  const { last, stale, problem } = await read(force)
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
  if (!last) return new Response('Source unavailable', { status: 503, headers })
  return Response.json(
    { ...project(last, await analyst()), stale, problem },
    { headers },
  )
}
export const GET = () => respond(false)
export const POST = () => respond(true)
