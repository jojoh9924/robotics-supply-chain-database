import { NextResponse } from 'next/server'
import { matches, signature } from '@/lib/auth'
export async function POST(req: Request) {
  const form = await req.formData()
  const logout = form.has('logout')
  if (!logout && !matches(String(form.get('password'))))
    return new Response(
      'Analyst access unavailable. Check your password or server configuration.',
      { status: 403 },
    )
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: '/' },
  })
  const expires = Date.now() + 8 * 3600000
  response.cookies.set(
    'research_access',
    logout ? '' : expires + '.' + signature(String(expires)),
    {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.headers.get('x-forwarded-proto') === 'https',
      path: '/',
      maxAge: logout ? 0 : 28800,
    },
  )
  return response
}
