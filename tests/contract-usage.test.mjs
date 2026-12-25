// 계약서 검토의 유료 AI 호출이 횟수 제한을 넘지 않는지 확인한다.
// 실행: node --test tests/contract-usage.test.mjs  (Node 24+, 추가 패키지 없음, 실제 AI 호출 없음)
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

const root = new URL('../', import.meta.url)

const db = { tables: {}, fail: null, user: null, aiCalls: 0, aiError: false }

function query(table) {
  const filters = []
  let inserted = null
  let counting = false
  const run = () => {
    const op = inserted ? 'insert' : counting ? 'count' : 'select'
    if (db.fail === `${op}:${table}`) return { data: null, count: null, error: { message: 'boom' } }
    const rows = (db.tables[table] ??= [])
    if (inserted) {
      rows.push({ created_at: new Date().toISOString(), ...inserted })
      return { data: { id: 'saved-1' }, error: null }
    }
    return { data: null, count: rows.filter(r => filters.every(f => f(r))).length, error: null }
  }
  const builder = {
    select: (_, opts) => { counting = !!opts?.count; return builder },
    insert: row => { inserted = row; return builder },
    single: () => builder,
    eq: (key, value) => { filters.push(r => r[key] === value); return builder },
    gte: (key, value) => { filters.push(r => r[key] >= value); return builder },
    // 실제 DB 처럼 비동기로 응답해야 병렬 요청이 겹친다.
    then: (resolve, reject) => new Promise(r => setImmediate(r)).then(run).then(resolve, reject),
  }
  return builder
}

globalThis.__db = db
globalThis.__fakeClient = {
  auth: { getUser: async () => ({ data: { user: db.user } }) },
  from: query,
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    const stub = code => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true })
    if (specifier === '@/lib/supabase/server') {
      return stub(`export const createClient = async () => globalThis.__fakeClient
        export const createServiceClient = () => globalThis.__fakeClient`)
    }
    if (specifier === '@anthropic-ai/sdk') {
      return stub(`export default class { messages = { create: async req => {
        globalThis.__db.aiCalls++
        if (globalThis.__db.aiError) throw new Error('overloaded')
        return { content: [{ type: 'tool_use', name: req.tool_choice.name, input: {} }] }
      } } }`)
    }
    if (specifier.startsWith('@/')) {
      return { url: new URL(`src/${specifier.slice(2)}.ts`, root).href, shortCircuit: true }
    }
    if (specifier === 'next/server') return nextResolve('next/server.js', context)
    return nextResolve(specifier, context)
  },
})

const { NextRequest } = await import('next/server')
const analyze = await import('../src/app/api/contract-review/route.ts')
const enrich = await import('../src/app/api/contract-review/enrich/route.ts')
const quiz = await import('../src/app/api/contract-review/quiz/route.ts')

const TEXT = 'This lease agreement is entered into by the lessor and the lessee for one year.'

const headers = { 'x-forwarded-for': '203.0.113.7' }
const followUp = (route, text = TEXT) => route.POST(new NextRequest('http://localhost/x', {
  method: 'POST',
  headers: { ...headers, 'content-type': 'application/json' },
  body: JSON.stringify({ text, docType: 'Lease' }),
}))
const upload = (name = 'lease.txt', type = 'text/plain') => {
  const form = new FormData()
  form.append('file', new File([TEXT], name, { type }))
  return analyze.POST(new NextRequest('http://localhost/x', { method: 'POST', headers, body: form }))
}

beforeEach(() => {
  Object.assign(db, { tables: {}, fail: null, user: null, aiCalls: 0, aiError: false })
})

for (const [name, route] of [['enrich', enrich], ['quiz', quiz]]) {
  test(`${name}: one analysis allows only a couple of AI calls`, async () => {
    assert.equal((await upload()).status, 200)
    db.aiCalls = 0

    const statuses = []
    for (let i = 0; i < 6; i++) statuses.push((await followUp(route)).status)

    assert.deepEqual(statuses, [200, 200, 429, 429, 429, 429])
    assert.equal(db.aiCalls, 2)
    assert.equal(db.tables.api_rate_limit.length, 2, 'rejected calls do not pile up')
  })

  test(`${name}: parallel requests cannot exceed the limit`, async () => {
    await upload()
    db.aiCalls = 0
    await Promise.all(Array.from({ length: 10 }, () => followUp(route)))
    assert.ok(db.aiCalls <= 2, `AI called ${db.aiCalls} times`)
  })

  test(`${name}: no AI call when usage cannot be counted or recorded`, async () => {
    await upload()
    db.aiCalls = 0
    for (const fail of ['count:api_rate_limit', 'insert:api_rate_limit']) {
      db.fail = fail
      assert.equal((await followUp(route)).status, 500, fail)
    }
    assert.equal(db.aiCalls, 0)
  })

  test(`${name}: requires an analysis and invalid input does not use quota`, async () => {
    assert.equal((await followUp(route)).status, 403)
    await upload()
    assert.equal((await followUp(route, 'short')).status, 400)
    assert.equal(db.tables.api_rate_limit, undefined)
  })
}

test('a new analysis grants new follow-up calls, per signed-in user', async () => {
  db.user = { id: 'user-1' }
  await upload()
  await followUp(quiz)
  await followUp(quiz)
  assert.equal((await followUp(quiz)).status, 429)
  await upload()
  assert.equal((await followUp(quiz)).status, 200)
})

test('analysis keeps the daily limit under parallel requests', async () => {
  await Promise.all(Array.from({ length: 10 }, () => upload()))
  assert.ok(db.aiCalls <= 3, `AI called ${db.aiCalls} times`)

  // 거절된 병렬 요청이 남긴 기록으로 후속 호출 한도가 부풀지 않아야 한다.
  db.aiCalls = 0
  for (let i = 0; i < 20; i++) await followUp(quiz)
  assert.ok(db.aiCalls <= 12, `AI called ${db.aiCalls} times`)
})

test('analysis: three a day, and failed AI calls count too', async () => {
  db.aiError = true
  const statuses = []
  for (let i = 0; i < 5; i++) statuses.push((await upload()).status)
  assert.deepEqual(statuses, [500, 500, 500, 429, 429])
  assert.equal(db.aiCalls, 3)
})

test('analysis: no AI call when usage cannot be counted or recorded', async () => {
  for (const fail of ['count:contract_review_log', 'insert:contract_review_log']) {
    db.fail = fail
    assert.equal((await upload()).status, 500, fail)
    const image = await upload('scan.png', 'image/png')
    assert.equal(image.status, 500, `image ${fail}`)
    assert.ok(!(await image.text()).includes('boom'), 'internal errors are not exposed')
  }
  assert.equal(db.aiCalls, 0)
})

test('analysis: an image that cannot be converted does not use quota', async () => {
  assert.equal((await upload('scan.heic', 'image/heic')).status, 422)
  assert.equal(db.tables.contract_review_log?.length ?? 0, 0)
})

test('analysis response still reports remaining quota', async () => {
  const body = await (await upload()).json()
  assert.equal(body.remaining, 2)
  assert.equal(body.limit, 3)
})
