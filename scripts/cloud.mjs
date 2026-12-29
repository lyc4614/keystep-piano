import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { newAccount } from '../cloud/auth.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const command = process.argv[2]
if (!['init', 'deploy', 'check', 'account', 'dev'].includes(command))
  throw Error('Use init, deploy, check, account or dev')
const local = command === 'dev' || command === 'check'
const name = 'keystep-piano'
const config = 'wrangler.local.json'
function wrangler(args, options = {}) {
  const out = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], {
    encoding: 'utf8',
    windowsHide: true,
    stdio: 'inherit',
    env: {
      ...process.env,
      WRANGLER_LOG_PATH: '.cloud/logs/',
      WRANGLER_SEND_METRICS: 'false',
      WRANGLER_HIDE_BANNER: 'true',
    },
    ...options,
  })
  if (out.error) throw out.error
  if (out.status !== 0) process.exit(out.status || 1)
  return out.stdout
}

const id = local
  ? '00000000-0000-4000-8000-000000000088'
  : JSON.parse(wrangler(['d1', 'list', '--json'], { stdio: ['ignore', 'pipe', 'inherit'] })).find(
      (db) => db.name === name
    )?.uuid
if (!id) throw Error('请先创建独立的 keystep-piano D1 数据库。')
writeFileSync(
  config,
  JSON.stringify(
    {
      name,
      main: 'cloud/worker.mjs',
      compatibility_date: '2026-06-01',
      compatibility_flags: ['nodejs_compat'],
      workers_dev: !local,
      preview_urls: false,
      observability: { enabled: false },
      vars: { SITE_ORIGIN: local ? 'http://127.0.0.1:27897' : 'https://keystep-piano.lyc4614.workers.dev' },
      assets: { directory: './dist', binding: 'ASSETS', run_worker_first: true },
      d1_databases: [{ binding: 'DB', database_name: name, database_id: id }],
      ratelimits: [{ name: 'LOGIN_LIMIT', namespace_id: '8881', simple: { limit: 8, period: 60 } }],
    },
    null,
    2
  )
)
const flags = ['--config', config]
if (command === 'init' || command === 'dev') {
  wrangler([
    'd1',
    'execute',
    'DB',
    local ? '--local' : '--remote',
    '--yes',
    '--file',
    'cloud/schema.sql',
    ...flags,
  ])
}
if (command === 'deploy') wrangler(['deploy', ...flags])
if (command === 'check') wrangler(['deploy', '--dry-run', '--outdir', '.cloud/check', ...flags])
if (command === 'dev') {
  const password = randomUUID()
  console.log('本机测试账号 piano@example.test，临时密码 ' + password)
  const account = await newAccount('piano@example.test', password)
  wrangler([
    'dev',
    '--local',
    '--ip',
    '127.0.0.1',
    '--port',
    '27897',
    '--show-interactive-dev-session=false',
    '--var',
    'PIANO_ACCOUNT:' + account,
    ...flags,
  ])
}

if (command === 'account') {
  // No shell arguments, files or terminal echo for the password. Only the
  // salted verifier is piped to Wrangler, never the password or login proof.
  const input = process.stdin
  if (!input.isTTY) throw Error('请在交互式终端中运行')
  input.setRawMode(true)
  input.setEncoding('utf8')
  process.stdout.write('输入邮箱和密码，各占一行，输入时不回显。\n')
  let text = ''
  for await (const chunk of input.iterator({ destroyOnReturn: false })) {
    if (chunk.includes('\x03')) process.exit(1)
    text += chunk.replace(/\r\n?/g, '\n')
    if (text.split('\n').length >= 3) break
  }
  input.setRawMode(false)
  input.pause()
  const [email, password] = text.split('\n')
  if (
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
    email.length > 254 ||
    password.length < 12 ||
    password.length > 256
  )
    throw Error('请检查邮箱和密码长度（12 至 256 位）')
  const verifier = await newAccount(email, password)
  wrangler(['secret', 'put', 'PIANO_ACCOUNT', ...flags], {
    stdio: ['pipe', 'inherit', 'inherit'],
    input: verifier,
  })
}
