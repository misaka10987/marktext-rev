import fs from 'fs-extra'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { isBuiltin } from 'node:module'
import { build, type InlineConfig, type Plugin } from 'vite'
import { optimize } from 'svgo'
import prism from './prism.mts'
import vue from '@vitejs/plugin-vue2'
import postcssPresetEnv from 'postcss-preset-env'
import pkg from '../package.json' with { type: 'json' }
import { getEnvironmentDefinitions, getRendererEnvironmentDefinitions } from './marktextEnvironment.mts'

const { dependencies } = pkg
const target = process.argv[2]
const dev = target === 'dev'
const out = 'dist/electron'
process.env.NODE_ENV = dev ? 'development' : 'production'
if (dev) await import('dotenv/config')

// Existing <use> elements expect an object with a URL. Keep symbols in the
// document so file:// windows and standalone Muya need no sprite server.
function icons (): Plugin {
  return {
    name: 'marktext-icons',
    enforce: 'pre',
    load (id) {
      if (!id.endsWith('.svg') || !id.includes('/assets/icons/')) return
      const name = 'mt-' + path.basename(id, '.svg')
      const { data: svg } = optimize(fs.readFileSync(id, 'utf8'), {
        plugins: ['preset-default', 'removeDimensions', { name: 'prefixIds', params: { prefix: name } }]
      })
      const viewBox = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/)?.[1]
      const symbol = svg.replace('<svg', '<symbol id="' + name + '"').replace('</svg>', '</symbol>')
      return `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify('<svg style="display:none">' + symbol + '</svg>')})
        export default { url: '#${name}', viewBox: ${JSON.stringify(viewBox)} }`
    }
  }
}

function resources (): Plugin {
  return {
    name: 'marktext-resources',
    async writeBundle () {
      await fs.copy('src/index.html', out + '/index.html')
      await fs.copy('static', out + '/static')
      await fs.copy('src/muya/themes', out + '/static/themes')
    },
    buildStart () {
      this.addWatchFile('src/index.html')
    }
  }
}

// Electron resolves installed packages at runtime. Bundle browser-only
// dependencies and asset imports so Vite can transform them.
function external (id: string) {
  if (isBuiltin(id) || ['electron', 'dotenv/config', 'electron-devtools-installer'].includes(id)) return true
  if (id.includes('?') || id === 'vue') return false
  return Object.hasOwn(dependencies, id) || /^(element-ui|@electron\/remote)\//.test(id)
}

type Target = 'main' | 'renderer' | 'muya'

function config (name: Target): InlineConfig {
  const main = name === 'main'
  const muya = name === 'muya'
  const alias: Record<string, string> = {
    '@': path.resolve('src/renderer'),
    common: path.resolve('src/common'),
    main: path.resolve('src/main'),
    muya: path.resolve('src/muya'),
    vue: 'vue/dist/vue.esm.js',
    snapsvg: path.resolve('src/muya/lib/assets/libs/snap.svg-min.js')
  }
  if (muya) alias.path = 'path-browserify'
  const entries = {
    main: dev ? 'main/index.dev.ts' : 'main/index.ts',
    muya: 'muya/lib/index.js',
    renderer: 'renderer/main.ts'
  }
  return {
    configFile: false,
    mode: process.env.NODE_ENV,
    publicDir: false,
    base: './',
    resolve: { alias, extensions: ['.js', '.ts', '.vue', '.json', '.css', '.node', '.mjs'] },
    plugins: [
      !main && vue(),
      prism,
      icons(),
      name === 'renderer' && resources(),
      {
        name: 'snap-browser',
        enforce: 'pre',
        load (id) {
          if (id.endsWith('/snap.svg-min.js')) {
            // The vendored browser build assigns to a free eve variable.
            const code = fs.readFileSync(id, 'utf8')
            return `(function(module, exports, define, eve){${code}\n}).call(window); export default window.Snap`
          }
        }
      }
    ],
    css: { postcss: { plugins: [postcssPresetEnv({ stage: 0 })] } },
    define: {
      ...(main ? getEnvironmentDefinitions() : getRendererEnvironmentDefinitions()),
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV),
      'process.env.UNSPLASH_ACCESS_KEY': JSON.stringify(process.env.UNSPLASH_ACCESS_KEY) || 'undefined',
      ...(dev ? { __nodeModules: JSON.stringify(path.resolve('node_modules')), __static: JSON.stringify(path.resolve('static')) } : {})
    },
    build: {
      target: main ? 'node24' : 'chrome140',
      outDir: muya ? 'src/muya/dist' : out,
      emptyOutDir: muya,
      watch: dev ? {} : null,
      sourcemap: true,
      minify: !dev && 'esbuild',
      cssCodeSplit: false,
      reportCompressedSize: false,
      lib: {
        entry: 'src/' + entries[name],
        name: 'Muya',
        formats: [muya ? 'umd' : 'cjs'],
        fileName: () => muya ? 'index.min.js' : name + '.js',
        cssFileName: muya ? 'index.min' : name
      },
      rollupOptions: {
        external: muya ? [] : external,
        output: { sourcemapExcludeSources: !dev, interop: 'auto', dynamicImportInCjs: false }
      }
    }
  }
}

async function run () {
  if (!target || dev || target === 'clean') await fs.emptyDir(out)
  if (target === 'clean') return
  let names: Target[]
  if (!target || dev) names = ['main', 'renderer']
  else if (target === 'main' || target === 'renderer' || target === 'muya') names = [target]
  else throw new Error(`Unknown build target: ${target}`)
  const electron: unknown = dev ? (await import('electron')).default : null
  const ready = new Set()
  let child: ReturnType<typeof spawn> | undefined
  for (const name of names) {
    const result = await build(config(name))
    if (!dev) continue
    if (typeof electron !== 'string' || !('on' in result)) throw new Error('Expected an Electron executable and Vite watcher')
    result.on('event', event => {
      if (event.code === 'START') ready.delete(name)
      if (event.code === 'ERROR') console.error(event.error)
      if (event.code === 'BUNDLE_END') {
        ready.add(name)
        event.result.close()
      }
      if (event.code !== 'END' || ready.size < names.length) return
      if (child) child.kill()
      const app = spawn(electron, [path.resolve(out, 'main.js')], { stdio: 'inherit' })
      child = app
      app.on('exit', code => {
        if (child === app) process.exit(code || 0)
      })
    })
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
