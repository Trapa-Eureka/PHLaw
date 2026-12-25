// 다른 사용자가 입력한 검색어(search_log)가 공개 응답에 실리지 않는지 확인한다.
// 실행: node --test tests/search-privacy.test.mjs  (Node 24+, 추가 패키지 없음)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'

const root = new URL('../', import.meta.url)
const SECRET_QUERY = 'juan dela cruz annulment'

const tables = {
  search_log: [{ query: SECRET_QUERY, created_at: new Date().toISOString() }],
  laws: [{ id: 'law-1', title: 'Family Code', republic_act_no: null }],
}
const touched = []

globalThis.__fakeClient = {
  auth: { getUser: async () => ({ data: { user: null } }) },
  from(table) {
    touched.push(table)
    const result = { data: tables[table] ?? [], count: 0, error: null }
    const builder = new Proxy({}, {
      get: (_, prop) =>
        prop === 'then'
          ? (resolve, reject) => Promise.resolve(result).then(resolve, reject)
          : () => builder,
    })
    return builder
  },
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/server') {
      const stub = `export const createClient = async () => globalThis.__fakeClient
        export const createServiceClient = () => globalThis.__fakeClient`
      return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true }
    }
    if (specifier.startsWith('@/')) {
      return { url: new URL(`src/${specifier.slice(2)}.ts`, root).href, shortCircuit: true }
    }
    if (specifier === 'next/server') return nextResolve('next/server.js', context)
    return nextResolve(specifier, context)
  },
})

const { NextRequest } = await import('next/server')
const autocomplete = await import('../src/app/api/autocomplete/route.ts')
const trending = await import('../src/app/api/trending/route.ts')

const request = path => new NextRequest(`http://localhost${path}`)

test('autocomplete returns documents but never other users\' search terms', async () => {
  touched.length = 0
  const res = await autocomplete.GET(request('/api/autocomplete?q=an'))
  const body = await res.json()

  assert.equal(res.status, 200)
  assert.ok(body.suggestions.some(s => s.href === '/law/law-1'), 'document suggestions still work')
  assert.ok(!JSON.stringify(body).includes(SECRET_QUERY))
  assert.ok(!touched.includes('search_log'))
})

test('trending does not publish search terms', async () => {
  touched.length = 0
  const res = await trending.GET(request('/api/trending'))
  const body = await res.json()

  assert.equal(res.status, 200)
  assert.deepEqual(body, { trending: [] })
  assert.ok(!touched.includes('search_log'))
})

test('no application code reads search_log', () => {
  const src = new URL('src/', root)
  const offenders = readdirSync(src, { recursive: true })
    .filter(file => /\.tsx?$/.test(file))
    .filter(file => /from\(\s*['"`]search_log['"`]\s*\)(?!\s*\.insert\b)/.test(readFileSync(new URL(file, src), 'utf8')))

  assert.deepEqual(offenders, [])
})
