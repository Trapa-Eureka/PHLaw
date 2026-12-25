// DB 환경변수가 없는 빌드(예: Vercel Preview)에서도 sitemap과 주제 페이지 생성이 죽지 않는지 확인한다.
// 실행: node --test tests/sitemap-build.test.mjs  (Node 24+, 추가 패키지 없음)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import ts from 'typescript'

const root = new URL('../', import.meta.url)

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/server') {
      // 실제 supabase-js처럼 URL이 없으면 던진다.
      const stub = `export const createServiceClient = () => {
          if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('supabaseUrl is required.')
          const builder = new Proxy({}, {
            get: (_, prop) => prop === 'then'
              ? resolve => resolve({ data: [{ id: 'x1', updated_at: null }], error: null })
              : () => builder,
          })
          return { from: () => builder }
        }`
      return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true }
    }
    if (specifier === '@/lib/embed') {
      const stub = 'export const embedQuery = async () => [0]'
      return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true }
    }
    if (specifier.startsWith('@/')) {
      return { url: new URL(`src/${specifier.slice(2)}.ts`, root).href, shortCircuit: true }
    }
    if (specifier === 'next/link' || specifier === 'next/navigation') return nextResolve(`${specifier}.js`, context)
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (!url.endsWith('.tsx')) return nextLoad(url, context)
    const source = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    }).outputText
    return { format: 'module', source, shortCircuit: true }
  },
})

const { default: sitemap } = await import('../src/app/sitemap.ts')

test('sitemap returns the home page when the database is not configured', async () => {
  delete process.env.VERCEL_ENV
  delete process.env.NEXT_PUBLIC_SUPABASE_URL
  delete process.env.SUPABASE_SERVICE_ROLE_KEY

  const routes = await sitemap()

  assert.equal(routes.length, 1)
})

test('sitemap skips the database when only the service key is missing', async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://db.invalid'
  delete process.env.SUPABASE_SERVICE_ROLE_KEY

  assert.equal((await sitemap()).length, 1)
})

test('a production deploy without database settings still fails', async () => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL
  process.env.VERCEL_ENV = 'production'

  await assert.rejects(sitemap(), /supabaseUrl is required/)
  delete process.env.VERCEL_ENV
})

test('sitemap lists documents when the database is configured', async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://db.invalid'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'dummy'

  const urls = (await sitemap()).map(r => new URL(r.url).pathname)

  assert.deepEqual(urls, ['/', '/law/x1', '/case/x1', '/issuance/x1', '/ordinance/x1'])
})

test('topic pages still render when the database is not configured', async () => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL
  const { default: TopicPage, generateStaticParams } = await import('../src/app/topic/[slug]/page.tsx')

  for (const params of await generateStaticParams()) {
    assert.ok(await TopicPage({ params: Promise.resolve(params) }), params.slug)
  }
})
