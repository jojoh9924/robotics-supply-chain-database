import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const { dependencies, devDependencies } = JSON.parse(
  readFileSync('package.json', 'utf8'),
)
const missing = Object.keys({ ...dependencies, ...devDependencies }).filter(
  (name) => !existsSync(`node_modules/${name}/package.json`),
)

if (missing.length) {
  console.log('Installing missing project dependencies', missing.join(', '))
  // Use npm's current CLI on Windows and Unix. Keep the checked-in lockfile intact.
  const result = spawnSync(
    process.execPath,
    [
      process.env.npm_execpath,
      'install',
      '--include=dev',
      '--no-save',
      '--no-audit',
      '--no-fund',
    ],
    { stdio: 'inherit' },
  )
  if (result.status !== 0) {
    console.error(
      'Dependency installation failed. Run npm ci before restarting.',
    )
    process.exit(result.status ?? 1)
  }
}
