import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual } from 'node:crypto'
const key = () => process.env.ANALYST_PASSWORD || ''
export function matches(value: string) {
  const password = key()
  return (
    password.length >= 16 &&
    Buffer.byteLength(value) === Buffer.byteLength(password) &&
    timingSafeEqual(Buffer.from(value), Buffer.from(password))
  )
}
export function signature(expiry: string) {
  return createHmac('sha256', key()).update(expiry).digest('hex')
}
export async function analyst() {
  const cookie = (await cookies()).get('research_access')?.value || ''
  const [expiry, token] = cookie.split('.')
  return (
    key().length >= 16 &&
    Number(expiry) > Date.now() &&
    token === signature(expiry)
  )
}
