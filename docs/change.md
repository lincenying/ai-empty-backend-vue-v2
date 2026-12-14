## 2026-12-14 14:51:00

- 工作区其余已弃用的 `typescript.*` 配置改为 `js/ts.*`：关闭自动获取类型、关闭 package.json 自动导入、关闭全项目诊断，并保留文件监听排除目录。

chore: 迁移已弃用的 TypeScript 工作区配置

## 2026-12-14 14:47:00

- 工作区 TypeScript SDK 配置从已弃用的 `typescript.tsdk` 改为 `js/ts.tsdk.path`。

chore: 替换已弃用的 typescript.tsdk 配置

## 2026-12-14 14:04:46

- 降低 tsserver 语义进程内存：应用工程不再自动引入全部 `@types`，Element Plus 改为按组件入口解析，自动导入去掉未使用的 VueUse 全量声明，并限制语义服务的文件监听与自动类型获取。

perf: 降低 tsserver 语义进程内存占用

## 2026-11-24 13:39:15

- 左侧导航「示例」分组仅在开发环境（`VITE_APP_ENV=development`）展示，测试、预发、生产环境隐藏。

feat: 示例菜单分组仅开发环境可见

## 2026-10-27 16:57:50

- 表格样式与模型管理页对齐：表头背景改为 `#f9fafd`，表格外增加白色圆角盒，列表卡片保持白底阴影。

style: 统一表格表头背景与外部白盒样式
