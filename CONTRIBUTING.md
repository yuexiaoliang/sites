# 贡献指南

## 启动开发环境

使用 Node.js 24 和 npm。在项目根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开 [开发页面](http://localhost:5173/)。Vite 提供页面热更新，Node.js 监视服务端文件。开发模式默认使用 `.local/dev`，首次登录从 `.local/dev/setup-code.txt` 读取一次性设置码。`DATA_DIR` 和 `IMPORT_FILE` 可以覆盖默认值，请用测试数据。

## 项目结构

| 职责                           | 入口                                                               |
| ------------------------------ | ------------------------------------------------------------------ |
| Vue 应用与页面布局             | `src/client/main.ts`、`App.vue`、`components/`                     |
| 收藏状态、撤销、保存与版本冲突 | `src/client/state.ts`、`collection.ts`、`api.ts`                   |
| 表单和操作面板                 | `src/client/editor/`                                               |
| 链接移动、多选、快捷键和拖拽   | `src/client/board/`、`keyboard.ts`、`drag/`                        |
| 网页搜索和收藏筛选             | `src/client/components/SearchBar.vue`、`search/`                   |
| 前后端共用的数据结构和校验     | `src/shared/`                                                      |
| 服务启动、路由与静态资源       | `server.ts`、`src/server/app.ts`、`api.ts`、`http.ts`、`assets.ts` |
| 登录、会话和密码校验           | `src/server/auth.ts`、`password.ts`                                |
| SQLite 读写、建表、导入和备份  | `src/server/db/`                                                   |

浏览器只提交板块和搜索引擎。管理员读取收藏时收到 `ETag`，保存时把它放入 `If-Match` 请求头。服务端在一个事务内检查版本并写入收藏。缺少版本返回 428，版本过期返回 412。前端会保留当前页面的修改，等待用户处理冲突。

访客请求由 SQL 按链接过滤。公开板块始终显示板块名，排除单独私密的链接和备注。私密板块只保留单独公开的链接和备注，没有公开链接时连板块名也隐藏。

管理员响应和备份中，链接未标记时跟随板块设置。`shared: true` 表示在私密板块内单独公开，板块改为公开后会清除该标记。`private: true` 表示单独私密，移动链接或切换板块可见范围时会保留。两个标记不能同时为真。数据库首次运行或升级时在同一事务内按顺序应用结构变更，旧数据保持原有的可见范围。

修改权限或数据库结构时，请覆盖首次建库、旧库重启、登录、会话失效、公开和私密状态。静态服务只提供 `dist/client` 下的构建文件，`src/client/public` 中的文件会被原样复制。个人数据和密钥应放在源码目录以外。

## 维护翻译

界面文案放在 `src/client/locales/`，前后端共用的错误提示放在 `src/shared/locales/`，终端提示放在 `src/server/messages.ts`。添加文案时同步更新英文和简体中文。包含数量或名称的句子用函数生成完整文案，便于处理不同语言的语序和单复数。

增加语言时，在 `src/shared/locale.ts` 中登记语言标签和本地名称，然后在 `src/client/i18n.ts`、`src/shared/errors.ts` 和 `src/server/messages.ts` 中接入翻译。将对应的 `site.<语言标签>.webmanifest` 放入 `src/client/public/`，并检查移动布局和读屏标签。语言偏好由浏览器保存，收藏和搜索引擎的内容按用户录入的原文显示。

## 提交前检查

首次执行浏览器测试前运行 `npx playwright install chromium`。Linux 环境如缺少系统依赖，可运行 `npx playwright install --with-deps chromium`。

| 命令                | 用途                                                     |
| ------------------- | -------------------------------------------------------- |
| `npm run format`    | 用 Prettier 格式化源码和文档                             |
| `npm run typecheck` | 严格检查 TypeScript 及 Vue 模板，包括脚本和测试          |
| `npm run test:unit` | 校验数据格式、HTTP 权限、SQLite 事务、备份恢复和源码导出 |
| `npm run test:e2e`  | 构建页面并在 Chromium 桌面和移动视口中运行交互测试       |
| `npm run check`     | 运行格式检查、ESLint、类型检查、构建及全部测试           |

测试使用临时数据库。权限场景通过真实 HTTP 服务验证，交互场景使用独立的模拟数据控制响应延迟、失败和重试。浏览器测试会使用本机端口 `38473`。

## 导出源码

在装有 `zip` 的环境执行 `npm run export:source`，得到 `dist/sites.zip`。脚本按目录与文件类型选择源文件。新增文档或资源后，检查 `scripts/export-source.ts` 的清单，并在空目录解压验证。

提交问题时请使用示例数据。请勿上传真实收藏、设置码、会话信息、浏览器测试跟踪文件或数据库。
