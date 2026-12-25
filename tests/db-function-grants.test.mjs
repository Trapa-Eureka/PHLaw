// SECURITY DEFINER 함수를 브라우저 역할(anon/authenticated)에서 회수하는 SQL 이 있는지 확인한다.
// 실행: node --test tests/db-function-grants.test.mjs  (파일만 읽는다. DB 에 접속하지 않는다)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const dir = new URL('../db/migrations/', import.meta.url)
const sql = readdirSync(dir)
  .filter(file => file.endsWith('.sql'))
  .sort()
  .map(file => readFileSync(new URL(file, dir), 'utf8').replace(/--.*$/gm, ''))
  .join('\n')

test('every SECURITY DEFINER function is revoked from anon and authenticated', () => {
  const functions = [...sql.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([\w.]+)\s*\(([\s\S]*?)\$\$/gi)]
    .filter(match => /SECURITY\s+DEFINER/i.test(match[2]))
    .map(match => match[1])
  assert.ok(functions.length > 0)

  const revokes = [...sql.matchAll(/REVOKE\s+(?:ALL|EXECUTE)\s+ON\s+FUNCTION\s+([\w.]+)[^;]*?\sFROM\s+([^;]+);/gi)]
  for (const name of functions) {
    const roles = revokes.filter(match => match[1] === name).map(match => match[2]).join(',')
    for (const role of ['PUBLIC', 'anon', 'authenticated']) {
      assert.match(roles, new RegExp(`\\b${role}\\b`, 'i'), `${name} is still executable by ${role}`)
    }
  }
})
