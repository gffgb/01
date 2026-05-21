# AI Writing Workbench
项目开发中，还有bug

本项目是一个本地可运行的 AI 长文写作工作台，当前支持小说与论文两种项目类型。它不是普通聊天机器人，而是围绕“项目设定、人物/世界观、总纲、细纲、正文、润色、资料、检验、导出”的写作流程构建。

## 功能概览

- 项目管理：创建、编辑、删除小说/论文项目。
- 正文写作工作台：左侧章节目录，中间正文编辑器，右侧 AI 辅助面板。
- 小说模式：人物卡、世界观、伏笔、总大纲、章节细纲、章节正文、续写、重写、润色、扩写、缩写、一致性检查。
- 论文模式：目录/章节大纲、正文生成、学术化润色、降重、逻辑检查、公式解释、图表解读、参考文献占位提醒。
- AI 配置管理：支持多个 OpenAI-compatible 配置，支持启用配置、默认配置、测试连接。
- 请求日志：记录 input/output/cached/total tokens、延迟、成功状态与错误信息。
- Prompt cache 提示：当 cached tokens 为 0 时，会提示可能原因。
- 资料库：支持资料检索、保存资料、引用到当前章节。
- 自动保存：项目设定、章节标题、细纲、正文、摘要、AI 配置均使用 debounce 保存。
- 版本管理：AI 生成正文、润色、改写、摘要、细纲等都会保存章节版本。
- 导出：支持 Markdown 与 TXT；DOCX 入口预留。

## 技术栈

- Next.js + TypeScript + Tailwind CSS
- Next.js API Routes
- SQLite + Prisma
- OpenAI-compatible Chat Completions API

## 安装与运行

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

Windows PowerShell 可以使用：

```powershell
Copy-Item .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

打开：

```text
http://localhost:3000
```

## AI API 配置

API Key 不再要求写在 `.env` 中。请在应用内打开项目工作台，进入 `AI 设置`：

1. 新建配置，例如 `DeepSeek V4 Pro`。
2. Provider 类型选择 `openai-compatible`。
3. Base URL 填你的平台地址，例如 DeepSeek 兼容接口地址。
4. Model 填平台要求的精确模型名，例如 `deepseek-v4-pro`，注意不要有尾部空格。
5. 填写 API Key。
6. 点击保存或等待自动保存。
7. 点击测试连接。
8. 点击设为启用。

后端接口会保存配置到 SQLite 的 `AIProviderConfig` 表。前端读取配置时不会返回明文 API Key，只显示 `已保存，重新输入可覆盖`。

所有 AI 生成功能都会读取当前 `isActive = true` 的配置。如果没有启用配置，会返回：`请先配置 AI API`。

## 数据库迁移

核心 schema 位于：

```text
prisma/schema.prisma
```

第二阶段新增表：

- `AIProviderConfig`
- `AIRequestLog`
- `WritingCheck`

同时扩展了：

- `Project.projectType` 与论文相关字段
- `ChapterVersion.version`
- `ResearchNote.sourceName`
- `ResearchNote.usedInChapterIds`

`Outline.version` 保持为 `Int @default(1)`。创建新版本时，代码会查询同一项目、同一类型下的最大版本号并递增，不再使用 `Date.now()`。

## 请求日志与 Prompt Cache

进入项目工作台的 `请求日志`，可以查看：

- input tokens
- output tokens
- cached tokens
- total tokens
- latency
- success/error
- cache hit rate

如果 `cachedTokens = 0`，页面会提示：可能是输入低于 1024 tokens、prompt 前缀不一致、请求间隔过长，或当前 API 平台不支持 prompt caching。

## 正文写作工作台使用方式

进入项目后打开 `正文工作台`：

- 左侧选择章节，查看章节状态。
- 中间编辑章节标题和正文，内容会自动保存。
- 右侧查看当前细纲、摘要、资料与检查结果。
- 使用右侧按钮生成本章细纲、正文、续写、重写、润色、检查逻辑/人物/世界观/前后文矛盾。
- 选中文本后，润色、扩写、缩写等操作会优先作用于选区。
- 使用“根据正文更新本章摘要”维护长篇上下文，后续章节生成会自动带入前 3 章摘要。

## 常用命令

```bash
npm run dev
npm run lint
npm run typecheck
npm run build
npx prisma generate
npx prisma migrate dev --name your_migration_name
```

## 环境变量

`.env.example` 包含本地数据库配置：

```env
DATABASE_URL="file:./dev.db"
```

资料检索如果需要外部搜索 API，可配置：

```env
SEARCH_API_KEY=""
SEARCH_BASE_URL=""
```

未配置搜索 API 时，系统会返回结构化占位资料，保证本地流程可跑通。
