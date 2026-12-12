// M446 s45 (12-12): offline companion of m9-heap-diff. Reads a saved .heapsnapshot (no browser) and prints the SHORTEST strong
// path from the GC root to: (1) every object with both a `buildings` and a `parts` property (a City), (2) every Array of 20k+
// elements held by a closure-context variable, (3) the big ArrayBuffers (>= 64 KB), grouped by the last hops of their path.
// That names the module that keeps what m9-heap-diff's retainer chains stopped short of (a chain that ends in a cycle).
//   tools/edesk-check.sh scripts/m9-heap-paths.mts [--file /tmp/m9-heap-diff/home.heapsnapshot]
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
if (!process.env.M9_PATHS_CHILD) {
  const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, M9_PATHS_CHILD: '1', NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --max-old-space-size=6000`.trim() } })
  process.exit(r.status ?? 1)
}
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const S = JSON.parse(readFileSync(flag('--file', '/tmp/m9-heap-diff/home.heapsnapshot'), 'utf8'))
const nf = S.snapshot.meta.node_fields as string[], ef = S.snapshot.meta.edge_fields as string[], NT = S.snapshot.meta.node_types[0] as string[], ET = S.snapshot.meta.edge_types[0] as string[]
const N = nf.length, EF = ef.length, iT = nf.indexOf('type'), iN = nf.indexOf('name'), iS = nf.indexOf('self_size'), iC = nf.indexOf('edge_count')
const eT = ef.indexOf('type'), eN = ef.indexOf('name_or_index'), eTo = ef.indexOf('to_node')
const nodes = S.nodes as number[], edges = S.edges as number[], str = S.strings as string[], nn = nodes.length / N
const first = new Int32Array(nn + 1); for (let i = 0; i < nn; i++) first[i + 1] = first[i] + nodes[i * N + iC] * EF
const nm = (i: number) => `${NT[nodes[i * N + iT]]}:${String(str[nodes[i * N + iN]]).replace(/\s+/g, ' ').slice(0, 70)}`
const en = (k: number) => { const t = ET[edges[k + eT]], v = edges[k + eN]; return `${t}:${t === 'element' || t === 'hidden' ? v : String(str[v]).slice(0, 40)}` }
const strong = (k: number) => { const t = ET[edges[k + eT]]; return t !== 'weak' && t !== 'shortcut' }
// BFS from the root (node 0) over strong edges: parent edge per node
const par = new Int32Array(nn).fill(-1), parE = new Int32Array(nn).fill(-1), seen = new Uint8Array(nn)
const q = new Int32Array(nn); let h = 0, t = 0; q[t++] = 0; seen[0] = 1
while (h < t) { const i = q[h++]; for (let e = first[i]; e < first[i + 1]; e += EF) { if (!strong(e)) continue; const to = edges[e + eTo] / N; if (seen[to]) continue; seen[to] = 1; par[to] = i; parE[to] = e; q[t++] = to } }
const path = (i: number) => { const out: string[] = []; for (let c = i, d = 0; par[c] >= 0 && d < 40; c = par[c], d++) out.push(`<-[${en(parE[c])}]- ${nm(par[c])}`); return out }
const props = (i: number) => { const m = new Map<string, number>(); for (let e = first[i]; e < first[i + 1]; e += EF) m.set(en(e), edges[e + eTo] / N); return m }
console.log(`snapshot: ${nn} nodes, ${t} reachable by strong edges`)
// 1 · Cities
let nc = 0
for (let i = 0; i < nn; i++) { if (NT[nodes[i * N + iT]] !== 'object') continue; const p = props(i); if (!p.has('property:buildings') || !p.has('property:parts')) continue
  const b = p.get('property:buildings')!, pa = p.get('property:parts')!
  console.log(`\nCITY ${nm(i)} buildings ${nodes[b * N + iC]} edges · parts ${nodes[pa * N + iC]} edges · seed ${p.has('property:seed') ? str[nodes[p.get('property:seed')! * N + iN]] : '?'}\n  ${path(i).join('\n  ')}`)
  if (++nc >= 6) break }
// 2 · big arrays held by a context variable
let na = 0
for (let i = 0; i < nn && na < 6; i++) { if (NT[nodes[i * N + iT]] !== 'context') continue
  for (let e = first[i]; e < first[i + 1]; e += EF) { if (ET[edges[e + eT]] !== 'context') continue; const to = edges[e + eTo] / N
    // an Array object -> its elements store
    let big = 0; for (let f = first[to]; f < first[to + 1]; f += EF) { const el = edges[f + eTo] / N; if (en(f) === 'internal:elements') big = nodes[el * N + iC] }
    if (big < 20000) continue
    console.log(`\nBIG ARRAY ${nm(to)} (${big} elements) in context var ${en(e)} of ${nm(i)}\n  sample element: ${(() => { for (let f = first[to]; f < first[to + 1]; f += EF) if (en(f) === 'internal:elements') { const el = edges[f + eTo] / N; const k = first[el]; return k < first[el + 1] ? nm(edges[k + eTo] / N) + ' props ' + [...props(edges[k + eTo] / N).keys()].slice(0, 12).join(',') : '' } return '' })()}\n  ${path(i).join('\n  ')}`)
    na++ } }
// 3 · big ArrayBuffers by path tail
const groups = new Map<string, { n: number; b: number; one: number }>()
for (let i = 0; i < nn; i++) { const s = nodes[i * N + iS]; if (s < 65536 || !String(str[nodes[i * N + iN]]).includes('JSArrayBufferData')) continue
  const p = path(i), key = p.slice(2, 9).join(' ').replace(/element:\d+/g, 'element:#').replace(/@\d+/g, '@#')
  const g = groups.get(key) ?? { n: 0, b: 0, one: i }; g.n++; g.b += s; groups.set(key, g) }
console.log('\nBIG ARRAYBUFFERS (>= 64 KB) by path:')
for (const [k, g] of [...groups.entries()].sort((a, b) => b[1].b - a[1].b).slice(0, 10)) console.log(`  ${(g.b / 1048576).toFixed(2)} MB x${g.n}  ${k}\n     full: ${path(g.one).slice(0, 14).join(' ')}`)
