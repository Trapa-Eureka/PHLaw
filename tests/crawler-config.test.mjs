// 크롤러 설정 확인: 수동 실행 입력, 실행 인자, 의존성, 수집 연도.
// 실행: node --test tests/crawler-config.test.mjs  (Node 24+, python3 필요(PYTHON으로 지정 가능), npm ci 뒤에 실행, js-yaml은 devDependencies)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = p => readFileSync(join(root, p), 'utf8')

// patchright 설치 단계(#110)는 아직 crawler/crawl-workflow.patch에 있다.
// 아직 적용 전이면 임시 복사본에 적용해 검사하고, 이미 적용했으면 현재 파일을 검사한다.
// 둘 다 안 되면(패치가 낡음) 실패한다.
function loadPatchedWorkflow() {
  const file = '.github/workflows/crawl.yml'
  // 적용을 마치고 패치를 지웠으면 현재 파일이 곧 검사 대상이다.
  if (!existsSync(join(root, 'crawler/crawl-workflow.patch'))) return read(file)
  const dir = mkdtempSync(join(tmpdir(), 'crawl-wf-'))
  mkdirSync(join(dir, '.github/workflows'), { recursive: true })
  copyFileSync(join(root, file), join(dir, file))
  const patch = extra => spawnSync('patch', ['-p1', '--batch', '--fuzz=0', ...extra,
    '-i', join(root, 'crawler/crawl-workflow.patch')], { cwd: dir, encoding: 'utf8' })

  if (patch(['--forward', '--dry-run']).status === 0) {
    assert.equal(patch(['--forward']).status, 0)
    console.warn(`주의: ${file}에는 아직 패치가 적용되지 않았어요. 패치를 적용한 복사본을 검사해요.`)
    return readFileSync(join(dir, file), 'utf8')
  }
  const reverse = patch(['--reverse', '--dry-run'])
  assert.equal(reverse.status, 0, `crawler/crawl-workflow.patch가 ${file}과 맞지 않아요\n${reverse.stdout}`)
  return read(file)
}

// 입력 정의와 연도 전달(#95)은 실제 crawl.yml에 들어 있어야 한다.
const workflow = yaml.load(read('.github/workflows/crawl.yml'))
const patchedWorkflow = yaml.load(loadPatchedWorkflow())
const inputs = (workflow.on ?? workflow[true]).workflow_dispatch.inputs
const argsStep = workflow.jobs.crawl.steps.find(s => s.id === 'args')

function flags(env) {
  const out = join(mkdtempSync(join(tmpdir(), 'crawl-')), 'out')
  const r = spawnSync('bash', ['-eo', 'pipefail', '-c', argsStep.run], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_OUTPUT: out, EVENT: 'workflow_dispatch', CRON: '',
      MODE: 'full', CAT: 'all', YEAR_FROM: '', YEAR_TO: '', ...env },
  })
  if (r.status !== 0) return null
  return readFileSync(out, 'utf8').replace('flags=', '').trim().split(/\s+/).filter(Boolean)
}

test('choice 입력에는 options가 있다', () => {
  for (const [name, input] of Object.entries(inputs)) {
    if (input.type === 'choice') assert.ok(input.options?.includes(input.default), name)
    else assert.equal(input.options, undefined, name)
  }
})

test('입력값은 셸 코드에 직접 끼워 넣지 않는다', () => {
  assert.ok(!argsStep.run.includes('${{'))
  assert.deepEqual(argsStep.env, {
    EVENT: '${{ github.event_name }}',
    CRON: '${{ github.event.schedule }}',
    MODE: '${{ github.event.inputs.mode }}',
    CAT: '${{ github.event.inputs.category }}',
    YEAR_FROM: '${{ github.event.inputs.year_from }}',
    YEAR_TO: '${{ github.event.inputs.year_to }}',
  })
})

test('연도 입력이 실행 인자로 전달된다', () => {
  assert.deepEqual(flags({ CAT: 'juris-only', YEAR_FROM: '1996', YEAR_TO: '2010' }),
    ['--juris-only', '--year-from=1996', '--year-to=2010'])
  // update 모드의 건수 제한은 역사 수집에 걸지 않는다.
  assert.deepEqual(flags({ MODE: 'update', CAT: 'ra-only', YEAR_FROM: '2006', YEAR_TO: '2006' }),
    ['--ra-only', '--year-from=2006', '--year-to=2006'])
  for (const [CAT, only] of [['all', []], ['eo-only', ['--eo-only']], ['admin-only', ['--admin-only']]]) {
    assert.deepEqual(flags({ MODE: 'update', CAT, YEAR_FROM: '2006', YEAR_TO: '2008' }),
      [...only, '--year-from=2006', '--year-to=2008'], CAT)
  }
})

test('만들어진 인자는 크롤러 실행 단계로 넘어간다', () => {
  assert.ok(workflow.jobs.crawl.steps.some(s =>
    s.run === 'python run_all.py ${{ steps.args.outputs.flags }}'))
})

test('연도 입력이 없으면 기존 인자 그대로다', () => {
  assert.deepEqual(flags({ MODE: 'update' }), ['--update'])
  assert.deepEqual(flags({ MODE: 'test', CAT: 'eo-only' }), ['--test', '--eo-only'])
  assert.deepEqual(flags({ EVENT: 'schedule', CRON: '0 2 * * *' }), ['--update'])
  assert.deepEqual(flags({ EVENT: 'schedule', CRON: '0 3 * * 0' }), [])
  // 전용 잡이 따로 있는 스케줄은 메인 잡이 건너뛴다.
  for (const CRON of ['0 4 * * 1', '0 5 1 * *', '0 4 * * 3']) {
    assert.deepEqual(flags({ EVENT: 'schedule', CRON }), ['--skip'], CRON)
  }
})

test('잘못된 연도 입력은 실패한다', () => {
  const bad = [
    { YEAR_FROM: '1996' },
    { YEAR_TO: '2010' },
    { YEAR_FROM: '2010', YEAR_TO: '1996' },
    { YEAR_FROM: '96', YEAR_TO: '2010' },
    { YEAR_FROM: '1996; echo x', YEAR_TO: '2010' },
    // run_all.py는 0을 '연도 없음'으로 본다.
    { YEAR_FROM: '0000', YEAR_TO: '2010' },
    ...['juris-lawphil', 'lgu-only', 'targeted', 'chanrobles']
      .map(CAT => ({ YEAR_FROM: '1996', YEAR_TO: '2010', CAT })),
    { YEAR_FROM: '1996', YEAR_TO: '2010', MODE: 'test' },
  ]
  for (const env of bad) assert.equal(flags(env), null, JSON.stringify(env))
})

test('patchright를 버전 고정으로 설치하고 브라우저도 받는다', () => {
  assert.match(read('crawler/requirements.txt'), /^patchright==\d+\.\d+\.\d+$/m)
  // 옛 playwright 고정 버전은 patchright와 의존성이 충돌한다.
  assert.doesNotMatch(read('crawler/requirements.txt'), /^playwright==/m)
  const install = 'python -m patchright install --with-deps chromium'
  assert.ok(patchedWorkflow.jobs.crawl.steps.some(s => s.run === install))
  assert.match(read('crawler/Dockerfile'), new RegExp(`^RUN ${install}$`, 'm'))
})

function runPython(script) {
  // PATH의 python3가 이 CPU에서 안 돌 수 있어, 실제로 실행되는 것을 고른다.
  const python = [process.env.PYTHON, 'python3', '/usr/bin/python3']
    .find(p => p && spawnSync(p, ['-V']).status === 0)
  assert.ok(python, 'python3를 찾지 못했어요')
  execFileSync(python, ['-B', script], { cwd: root, stdio: 'pipe' })
}

test('수집 연도는 현재 연도를 따른다', () => {
  runPython('tests/crawler_years.py')
})

test('스파이더는 정한 범위에서 멈추고 최신부터 받는다', () => {
  runPython('tests/crawler_spiders.py')
})

test('브라우저가 없으면 한 번만 설치하고 다시 띄운다', () => {
  runPython('tests/crawler_browser.py')
})
