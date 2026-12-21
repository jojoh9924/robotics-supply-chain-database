import { sourceError } from '../lib/sheets'
import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { load } from '../lib/source'
import { project } from '../lib/adapter'
import { tabs } from '../lib/schema'
if (existsSync('.env.local')) loadEnvFile('.env.local')
load()
  .then((data) => {
    console.log('Source', data.mode)
    const publicData = project(data)
    for (const t of tabs)
      console.log(t, data.book[t].length, publicData.book[t].length, 'visible')
    console.log(data.issues.length, 'issues', data.issues.slice(0, 6))
    if (data.issues.length) process.exitCode = 1
  })
  .catch((error) => {
    console.error(sourceError(error).message)
    process.exitCode = 1
  })
