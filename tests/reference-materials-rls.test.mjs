// 저작권 참고자료 테이블이 브라우저 역할(anon/authenticated)에 닫혀 있는지 SQL 파일로 확인한다.
// 실행: node --test tests/reference-materials-rls.test.mjs  (파일만 읽는다. DB 에 접속하지 않는다)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const read = url => readFileSync(url, 'utf8').replace(/--.*$/gm, '')
const dir = new URL('../db/migrations/', import.meta.url)
const sources = {
  'db/migrations': readdirSync(dir).filter(f => f.endsWith('.sql')).sort().map(f => read(new URL(f, dir))).join('\n'),
  'docs/migration_reference_materials.sql': read(new URL('../docs/migration_reference_materials.sql', import.meta.url)),
}

for (const [name, sql] of Object.entries(sources)) {
  test(`${name}: reference_materials has RLS and no browser access`, () => {
    assert.match(sql, /ALTER\s+TABLE\s+(IF\s+EXISTS\s+)?(public\.)?reference_materials\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i)
    const revoke = sql.match(/REVOKE\s+ALL\s+ON\s+(TABLE\s+)?(public\.)?reference_materials\s+FROM\s+([^;']+)/i)
    assert.ok(revoke, 'table privileges are not revoked')
    for (const role of ['PUBLIC', 'anon', 'authenticated']) {
      assert.match(revoke[3], new RegExp(`\\b${role}\\b`, 'i'))
    }
    assert.doesNotMatch(sql, /CREATE\s+POLICY[^;]*\sON\s+(public\.)?reference_materials/i)
    // 나중 SQL 이 다시 여는 것도 막는다.
    assert.doesNotMatch(sql, /ALTER\s+TABLE\s+(IF\s+EXISTS\s+)?(public\.)?reference_materials\s+DISABLE\s+ROW\s+LEVEL\s+SECURITY/i)
    assert.doesNotMatch(sql, /GRANT\s[^;]*\sON\s+(TABLE\s+)?(public\.)?reference_materials\s+TO\s[^;]*\b(PUBLIC|anon|authenticated)\b/i)
  })
}
