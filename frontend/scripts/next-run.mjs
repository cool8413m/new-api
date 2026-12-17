import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)
const args = process.argv.slice(2)

let nativeAvailable = false
try {
  require('@next/swc-win32-x64-msvc')
  nativeAvailable = true
} catch {
  nativeAvailable = false
}

const env = { ...process.env }
if (!nativeAvailable) {
  env.NEXT_TEST_WASM = '1'
  env.NEXT_TEST_WASM_DIR = path.join(root, 'node_modules', '@next', 'swc-wasm-nodejs')
}

const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')
const nextArgs = [nextBin, ...args]

// Turbopack requires native bindings. Fall back to webpack when only WASM is available.
if (!nativeAvailable && !nextArgs.includes('--webpack')) {
  nextArgs.push('--webpack')
}

const child = spawn(process.execPath, nextArgs, {
  cwd: root,
  stdio: 'inherit',
  env,
})

child.on('exit', (code) => process.exit(code ?? 0))
