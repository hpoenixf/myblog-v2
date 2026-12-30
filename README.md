# hpoenixf's Blog

**系统架构、设计原则与架构演进的实践笔记。**

[阅读个人博客](https://hpoenixf.com/) · [作者简介](https://hpoenixf.com/about) · [完整 Agent 工程阅读站](https://fundlix.net/article/)

## 从这些问题开始

- **系统怎样协作？** [十五分钟入门 Agent](https://fundlix.net/article/articles/agent-in-15-minutes) → [六层调用全景（进阶）](https://fundlix.net/article/articles/017-prompt-to-answer-six-layer-panorama-v3)、[Model / Runtime / MCP / Skill 的职责](https://hpoenixf.com/blog/agent-model-runtime-mcp-skill-boundaries)。
- **系统怎样演进？** [代码越来越便宜，系统为什么越来越难升级](https://hpoenixf.com/blog/code-cheaper-systems-harder-to-evolve)、[稳定什么与改变什么](https://hpoenixf.com/blog/agent-differentiated-evolution-contracts)、[一次改动为什么拖住整天](https://hpoenixf.com/blog/agent-runtime-refactor-one-day-blocked)。
- **怎样判断真正完成？** [测试全绿是否就算成功](https://hpoenixf.com/blog/honest-agent-evaluation)、[局部拒绝与运行终结权](https://hpoenixf.com/blog/agent-veto-authority-and-run-termination)、[文件保存与实际交付](https://hpoenixf.com/blog/agent-html-evolution-challenges)。
- **怎样设计长期有效的机制？** [跨六国业务设计系统](https://hpoenixf.com/blog/design-quality-assurance)、[金融数据接入层的职责反思](https://hpoenixf.com/blog/mcp-market-responsibility-retrospective)。

## 博客精选与完整阅读站

个人博客的 Agent 新稿聚焦系统架构、原则、架构设计与全景。PDF、时间语义、普通回复、MCP、Hook、压缩等模块细节在[完整阅读站](https://fundlix.net/article/)持续维护，不再作为个人博客的独立新稿或目录条目。

已有模块的旧 `/blog/` 地址保留明确迁移页，并指向真实对应正文；它们退出个人博客首页、列表、搜索、标签计数、RSS、sitemap 和前后篇推荐。静态迁移页不是 HTTP 301。旧个人、前端与读书文章保留原文及原有访问方式。

[博客选集规则](docs/blog-editorial-policy.md)约束后续同步；[迁移清单](blog-reader-migrations.json)只控制个人博客，不控制完整阅读站。Fundlix 产品页由 [fundlix.net](https://fundlix.net/) 独立发布。博客构建时为旧 `/fundlix/` 路径生成 16 个中英文静态跳转页。

## 本仓库

博客基于 **Next.js 15、React、TypeScript、Contentlayer2/MDX 与 Tailwind CSS** 构建。文章见 [`data/blog/`](data/blog/)，作者信息见 [`data/authors/default.mdx`](data/authors/default.mdx)，线上发布由 [GitHub Pages workflow](.github/workflows/pages.yml) 执行。

```bash
pnpm install --frozen-lockfile
pnpm build
```

阅读站点与文章库独立维护：博客按时间线浏览，[Engineering Notes](https://github.com/hpoenixf/fundlix-article) 按模块机制、系统架构和研发实践组织可连续阅读的专题。

文章合并后，旧稿保留短阅读指引，并在 frontmatter 用 `mergedInto` 指向主稿 slug、`canonicalUrl` 指向主稿地址。旧 URL 继续生成并标记 `noindex, follow`，同时退出首页、列表、搜索、标签计数、RSS、sitemap 和前后篇导航；`draft` 仍按原有规则处理未发布文章。

## Fundlix 阅读站与个人博客解耦

完整中英文 Article 正文只在 [fundlix.net/article/](https://fundlix.net/article/) 发布：由 fundlix-article 源码及 fundlix-site 的固定发布锁维护。个人博客不再复建文章库、读取新的文章发布锁或等待它发版。

旧的 `/fundlix-article/` 与更早的 `/eff-agent-article/` 路径保留静态 HTML 跳转直达品牌阅读站（非 HTTP 301），保留查询参数和片段；仍提供无脚本跳转/可点击链接。旧公开直链 PDF、图片及图示按切换前的历史字节冻结，不复制后续正文；历史 RSS 引导到品牌订阅入口，旧 sitemap 不再列出正文。完整迁移与验收见 [reader brand cutover](docs/reader-brand-cutover.md)。
