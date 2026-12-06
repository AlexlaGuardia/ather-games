// Run any puppeteer check with arcade POSTs blocked (see scripts/lib/no-arcade-post.mts), where a --import preload
// is not possible (tools/edesk-check.sh runs `npx tsx <script> args`):
//   tools/edesk-check.sh scripts/no-post-run.mts scripts/<check>.mts [check args...]
//   npx tsx scripts/no-post-run.mts scripts/<check>.mts [check args...]
import './lib/no-arcade-post.mts'
import { resolve } from 'path'
import { pathToFileURL } from 'url'
const target = process.argv[2]
if (!target) { console.error('usage: npx tsx scripts/no-post-run.mts scripts/<check>.mts [args...]'); process.exit(2) }
process.argv.splice(2, 1)
await import(pathToFileURL(resolve(target)).href)
