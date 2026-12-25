// 크롤러가 저장하는 데이터 확인.
// 실행: node --test tests/crawler-data.test.mjs  (Node 24+, python3과 beautifulsoup4 필요. PYTHON으로 지정 가능)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { toStringList } from '../src/lib/string-list.ts'

test('PDF 실패 보존, 항목별 source_url, amended_by 배열', () => {
  const script = fileURLToPath(new URL('./crawler_data.py', import.meta.url))
  const r = spawnSync(process.env.PYTHON ?? 'python3', [script], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr || String(r.error))
})

test('상세 화면은 amended_by가 어떤 모양으로 저장돼 있어도 배열로 읽는다', () => {
  assert.deepEqual(toStringList(['RA 1', 'RA 2']), ['RA 1', 'RA 2'])
  assert.deepEqual(toStringList('RA 1'), ['RA 1'])
  assert.deepEqual(toStringList('["RA 1"]'), ['RA 1'])
  assert.deepEqual(toStringList('[as amended] RA 1'), ['[as amended] RA 1'])
  for (const empty of [null, undefined, '', '  ', [], [null, '']]) assert.deepEqual(toStringList(empty), [])
})
