import Link from 'next/link'
export default function Login() {
  return (
    <main>
      <form
        className="panel mx-auto grid max-w-sm gap-4 p-6"
        action="/api/session"
        method="post"
      >
        <h1>Analyst access</h1>
        <input
          type="password"
          autoComplete="current-password"
          aria-label="Analyst password"
          placeholder="Analyst password"
          name="password"
          required
        />
        <button className="btn primary">Sign in</button>
        <Link href="/">Return to directory</Link>
      </form>
    </main>
  )
}
