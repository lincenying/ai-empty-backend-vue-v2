import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import process from 'node:process'

const root = process.cwd()
const eslintExtensions = new Set(['.cjs', '.cts', '.js', '.jsx', '.mjs', '.mts', '.ts', '.tsx', '.vue'])
const styleExtensions = new Set(['.css', '.scss', '.vue'])
const appExtensions = new Set(['.ts', '.tsx', '.vue'])
const nodeFiles = new Set(['vite.config.ts', 'unocss.config.ts', 'eslint.config.ts'])

/**
 * 读取 git 输出的路径列表，按 NUL 分隔。
 * @param {string[]} args git 参数
 * @returns {string[]} 仓库内相对路径
 */
function gitPaths(args) {
    const output = execFileSync('git', args, {
        cwd: root,
        encoding: 'buffer',
    })
    return output.toString('utf8').split('\0').filter(Boolean)
}

/**
 * 收集相对 HEAD 的已修改文件和未跟踪文件。
 * @returns {string[]} 仍然存在的相对路径
 */
function listChangedFiles() {
    const fromArgs = process.argv.slice(2).filter(file => !file.startsWith('-'))
    if (fromArgs.length > 0)
        return fromArgs.filter(file => existsSync(join(root, file)))

    const files = [
        ...gitPaths(['diff', '--name-only', '--diff-filter=ACMR', '-z', 'HEAD']),
        ...gitPaths(['ls-files', '--others', '--exclude-standard', '-z']),
    ]
    return [...new Set(files)].filter(file => existsSync(join(root, file)))
}

/**
 * 执行命令，保留输出，不因非零退出码抛错。
 * @param {string} command 可执行文件
 * @param {string[]} args 参数
 * @param {NodeJS.ProcessEnv} env 附加环境变量
 * @returns {number} 退出码
 */
function run(command, args, env = {}) {
    try {
        execFileSync(command, args, {
            cwd: root,
            stdio: 'inherit',
            env: { ...process.env, ...env },
        })
        return 0
    }
    catch (error) {
        const status = /** @type {{ status?: number }} */ (error).status
        return typeof status === 'number' ? status : 1
    }
}

/**
 * 写一份只包含改动文件和全局声明的临时 tsconfig。
 * @param {string} name 文件名
 * @param {string} extendsPath 继承的配置
 * @param {string[]} include 相对临时配置目录的包含路径
 * @returns {string} 临时配置的相对路径
 */
function writeTsconfig(name, extendsPath, include) {
    const dir = join(root, 'node_modules', '.tmp')
    mkdirSync(dir, { recursive: true })
    const configPath = join(dir, name)
    writeFileSync(configPath, `${JSON.stringify({
        extends: extendsPath,
        compilerOptions: {
            tsBuildInfoFile: `./${name}.tsbuildinfo`,
        },
        include,
    }, null, 2)}\n`)
    return join('node_modules', '.tmp', name)
}

/**
 * 只对改动过的文件运行 ESLint 和 Stylelint。
 * 传入 --types 时再跑 vue-tsc；类型检查会顺着 import 带上依赖，耗时接近全量。
 */
function main() {
    const files = listChangedFiles()
    if (files.length === 0) {
        console.log('没有改动文件，跳过检查')
        return
    }

    console.log(`检查 ${files.length} 个改动文件`)
    let status = 0

    const eslintFiles = files.filter(file => eslintExtensions.has(extname(file).toLowerCase()))
    if (eslintFiles.length > 0) {
        const code = run(process.execPath, [
            join(root, 'node_modules', 'eslint', 'bin', 'eslint.js'),
            '--no-error-on-unmatched-pattern',
            '--no-warn-ignored',
            ...eslintFiles,
        ], { GIT_PARAMS: 'lint-changed' })
        status = status || code
    }

    const checkTypes = process.argv.includes('--types')
    const appFiles = files.filter(file => file.startsWith('src/') && appExtensions.has(extname(file).toLowerCase()))
    if (checkTypes && appFiles.length > 0) {
        const checker = appFiles.some(file => file.endsWith('.vue')) ? join(root, 'node_modules', 'vue-tsc', 'bin', 'vue-tsc.js') : join(root, 'node_modules', 'typescript', 'bin', 'tsc')
        const config = writeTsconfig('tsconfig.changed.app.json', '../../tsconfig.app.json', [
            ...appFiles.map(file => `../../${file}`),
            // components.d.ts 会引用全部单文件组件，放进来就等于检查整个项目
            '../../src/auto-imports.d.ts',
            '../../src/components.d.ts',
            '../../src/vite-env.d.ts',
            '../../src/shims.d.ts',
            '../../src/shims-global.d.ts',
            '../../src/shims-types.d.ts',
            '../../src/shims-vue.d.ts',
            '../../src/shims-unocss.d.ts',
        ])
        const code = run(process.execPath, [checker, '--noEmit', '--pretty', 'false', '--project', config])
        status = status || code
    }

    const configNodeFiles = files.filter(file => nodeFiles.has(file) || file.startsWith('vite.'))
    if (checkTypes && configNodeFiles.length > 0) {
        const config = writeTsconfig('tsconfig.changed.node.json', '../../tsconfig.node.json', configNodeFiles.map(file => `../../${file}`))
        const tscBin = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
        const code = run(process.execPath, [tscBin, '--noEmit', '--pretty', 'false', '--project', config])
        status = status || code
    }

    const styleFiles = files.filter(file => styleExtensions.has(extname(file).toLowerCase()))
    if (styleFiles.length > 0) {
        const code = run('pnpm', ['exec', 'stylelint', '--formatter', 'compact', ...styleFiles])
        status = status || code
    }

    process.exitCode = status
}

main()
