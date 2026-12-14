import type { PluginOption } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import AutoImport from 'unplugin-auto-import/vite'
import Icons from 'unplugin-icons/vite'
import Components from 'unplugin-vue-components/vite'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

interface ElementPlusDirective {
    importName: string
    dir: string
}

const ELEMENT_PLUS_DIRECTIVES: Record<string, ElementPlusDirective> = {
    Loading: { importName: 'ElLoadingDirective', dir: 'loading' },
    Popover: { importName: 'ElPopoverDirective', dir: 'popover' },
    InfiniteScroll: { importName: 'ElInfiniteScroll', dir: 'infinite-scroll' },
}

let componentDirs: Map<string, string> | null = null

/**
 * 扫描组件入口，把组件名对应到子目录，避免从 element-plus 整包入口解析类型
 */
function loadElementPlusComponentDirs(): Map<string, string> {
    if (componentDirs)
        return componentDirs

    const base = path.join(projectRoot, 'node_modules/element-plus/es/components')
    const map = new Map<string, string>()
    if (!fs.existsSync(base)) {
        componentDirs = map
        return map
    }

    for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
        if (!entry.isDirectory())
            continue
        const dtsPath = path.join(base, entry.name, 'index.d.ts')
        if (!fs.existsSync(dtsPath))
            continue
        const text = fs.readFileSync(dtsPath, 'utf8')
        for (const match of text.matchAll(/declare const (El[A-Z]\w+)/g)) {
            const componentName = match[1]
            if (componentName)
                map.set(componentName, entry.name)
        }
        for (const match of text.matchAll(/\bas (El[A-Z]\w+)/g)) {
            const componentName = match[1]
            if (componentName)
                map.set(componentName, entry.name)
        }
    }

    componentDirs = map
    return map
}

/**
 * 组件样式副作用；没有独立样式文件时不注入
 */
function elementPlusStyleEffects(dirName: string): string[] | undefined {
    const styleFile = path.join(projectRoot, 'node_modules/element-plus/es/components', dirName, 'style/css.mjs')
    if (!fs.existsSync(styleFile))
        return undefined
    return [
        'element-plus/es/components/base/style/css',
        `element-plus/es/components/${dirName}/style/css`,
    ]
}

/**
 * 按组件目录解析 Element Plus，供自动导入和组件插件共用
 */
function elementPlusDeepResolvers() {
    return [
        {
            type: 'component' as const,
            resolve: (name: string) => {
                if (/^ElIcon.+/.test(name)) {
                    return {
                        name: name.replace(/^ElIcon/, ''),
                        from: '@element-plus/icons-vue',
                    }
                }
                const dirName = loadElementPlusComponentDirs().get(name)
                if (!dirName)
                    return undefined
                const from = `element-plus/es/components/${dirName}/index`
                const sideEffects = elementPlusStyleEffects(dirName)
                return sideEffects ? { name, from, sideEffects } : { name, from }
            },
        },
        {
            type: 'directive' as const,
            resolve: (name: string) => {
                const directive = ELEMENT_PLUS_DIRECTIVES[name]
                if (!directive)
                    return undefined
                const from = `element-plus/es/components/${directive.dir}/index`
                const sideEffects = elementPlusStyleEffects(directive.dir)
                return sideEffects ? { name: directive.importName, from, sideEffects } : { name: directive.importName, from }
            },
        },
    ]
}

export default (): PluginOption[] => ([
    /**
     * 按需自动导入 API
     * @see https://github.com/antfu/unplugin-auto-import#readme
     */
    AutoImport({
        eslintrc: {
            enabled: true,
        },
        include: [
            /\.[tj]sx?$/, // .ts, .tsx, .js, .jsx
            /\.vue$/,
            /\.vue\?vue/, // .vue
            /\.md$/, // .md
        ],
        imports: [
            'vue',
            'vue-router',
            {
                '@lincy/utils': ['deepClone', 'deepMerge', 'deepEqual', 'sleep', 'UTC2Date'],
                'pinia': ['defineStore', 'storeToRefs'],
                'vue-router': ['createRouter', 'createWebHashHistory'],
            },
        ],
        dts: 'src/auto-imports.d.ts',
        dtsMode: 'overwrite',
        dirs: ['src/components'],

        resolvers: elementPlusDeepResolvers(),
        defaultExportByFilename: false,
        vueTemplate: true,
    }),
    /**
     * 按需自动导入 Vue 组件
     * @see https://github.com/antfu/unplugin-vue-components#readme
     */
    Components({
        include: [
            /\.[tj]sx?$/, // .ts, .tsx, .js, .jsx
            /\.vue$/,
            /\.vue\?vue/, // .vue
            /\.md$/, // .md
        ],
        extensions: ['vue', 'tsx', 'jsx'],
        resolvers: elementPlusDeepResolvers(),
        dts: 'src/components.d.ts',
        directoryAsNamespace: true,
    }),
    /**
     * 按需访问数千个图标作为组件
     * @see https://github.com/antfu/unplugin-icons#readme
     * @example <i-mdi-account-box style="font-size: 2em; color: red"/>
     */
    Icons({
        autoInstall: true,
    }),
])
