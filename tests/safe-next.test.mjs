// 로그인 뒤 이동할 next 값은 사이트 내부 경로만 허용한다.
// 실행: node --test tests/safe-next.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { safeNextPath } from '../src/lib/safeNext.ts'

test('keeps internal paths', () => {
  for (const path of [
    '/', '/account', '/ask/history/abc-123', '/search?q=a%20b&page=2#top',
    '/forms/lease/preview?data=%7B%22a%22%3A%221%22%7D',
  ]) assert.equal(safeNextPath(path), path)
})

test('rejects anything that can leave the site', () => {
  for (const value of [
    null, undefined, '', 'account', 'https://evil.example', 'javascript:alert(1)', ' /account',
    '//evil.example', '/\\evil.example', '\\\\evil.example', '/\t/evil.example', '/\n/evil.example',
    '/..//evil.example', '/.//evil.example', '/%2e%2e//evil.example', '//[', '///',
  ]) assert.equal(safeNextPath(value), '/', JSON.stringify(value))
})

test('every read of the next parameter goes through safeNextPath', () => {
  const src = new URL('../src/', import.meta.url)
  let reads = 0
  for (const file of readdirSync(src, { recursive: true }).filter(f => /\.tsx?$/.test(f))) {
    const code = readFileSync(new URL(file, src), 'utf8')
    const all = code.match(/\.get\(\s*['"]next['"]\s*\)/g) ?? []
    const safe = code.match(/safeNextPath\(\s*searchParams\.get\(\s*['"]next['"]\s*\)\s*\)/g) ?? []
    assert.equal(safe.length, all.length, `${file} reads next without safeNextPath`)
    reads += all.length
  }
  assert.ok(reads >= 3)
})

test('auth callback redirects only inside the site', async () => {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === '@/lib/supabase/server') {
        const stub = 'export const createClient = async () => ({ auth: { exchangeCodeForSession: async () => ({ error: null }) } })'
        return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true }
      }
      if (specifier.startsWith('@/')) {
        return { url: new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, shortCircuit: true }
      }
      if (specifier === 'next/server') return nextResolve('next/server.js', context)
      return nextResolve(specifier, context)
    },
  })
  const { GET } = await import('../src/app/auth/callback/route.ts')
  const { NextRequest } = await import('next/server.js')
  const location = async next => {
    const url = `https://ph.example/auth/callback?code=x&next=${encodeURIComponent(next)}`
    return (await GET(new NextRequest(url))).headers.get('location')
  }
  assert.equal(await location('/account?tab=1'), 'https://ph.example/account?tab=1')
  for (const bad of ['//evil.example', '/\\evil.example', '@evil.example', '//[']) {
    assert.equal(await location(bad), 'https://ph.example/', bad)
  }
})
