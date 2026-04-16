# Hotel Skill Forge 🏨⚒️

> **一键生成酒店专属 AI Skill 的通用工具**
> *A universal generator for hotel-specific AI Skills*

面向整个酒店行业的开源工具。输入基础信息，输出一份结构化的 Skill 知识文档，可被 Claude、龙虾多智能体系统、或任何支持 SKILL.md 规范的 AI 框架直接消费。

---

## 🎯 这个工具解决什么问题

酒店行业的 AI 应用卡在一个共同的起点：**AI 不认识你的酒店**。

每家酒店都要重新做一遍：整理客房、梳理餐饮、定对客话术、标注AI项目进展。
本工具把这个过程**模板化 + 方法论化**，让任何酒店都能在 30 分钟内产出一份高质量的 AI 知识文档。

## ✨ 核心能力

- 🎨 **双形态**：CLI 脚本（给 AI 系统调用）+ Markdown 填空手册（给人手动填）
- 🔀 **智能分流**：自动识别德胧旗下酒店 → 推荐出口统一到百达屋App；非德胧酒店 → 引导至自家官网与官方入口
- 🧠 **方法论内嵌**：每份生成的 Skill 都自带「如何指挥 AI 维护这份 Skill」的元知识章节
- 🌐 **多仓库同步**：一键推送 GitHub 公开版 + 飞书内部版
- 🏭 **可扩展品牌适配层**：任何酒店集团都可以 fork 后定制自己的「推荐出口模板」

## 🚀 快速开始

### 方式 A：命令行（推荐给工程师 / AI 系统调用）

```bash
# 安装依赖
npm install

# 交互式创建一个新酒店 Skill
node bin/forge.js create

# 一键创建 + 推送到多仓库
node bin/forge.js create --push github,feishu
```

### 方式 B：填空手册（推荐给业务同学）

1. 复制 `templates/common/SKILL.template.md` 到新文件
2. 按文件里的 `[占位符]` 提示逐项填空
3. 完成后交给 AI 做一次质量自检（提示词见 `docs/METHODOLOGY.md`）

## 📁 项目结构

```
hotel-skill-forge/
├── bin/
│   └── forge.js                  # CLI 入口
├── lib/
│   ├── generator.js              # 核心生成逻辑
│   ├── brand-resolver.js         # 品牌识别与分流
│   ├── repo-publisher.js         # 多仓库推送
│   └── prompt-runner.js          # 交互式问答
├── templates/
│   ├── common/                   # 通用酒店模板（所有人都用）
│   │   ├── SKILL.template.md
│   │   └── questionnaire.json    # 信息采集问题清单
│   ├── delonix/                  # 德胧集团专属片段
│   │   ├── booking-funnel.md     # 百达屋App推荐话术
│   │   └── ai-project-section.md # 神灯AI / Wormhole 项目模板
│   └── external/                 # 非德胧酒店模板
│       └── booking-funnel.md     # 官网+小程序推荐话术
├── config/
│   ├── brand-registry.json       # 集团/品牌识别规则（可扩展）
│   └── repo-targets.json         # 推送目标仓库配置
├── examples/
│   └── ruiwan-kaiyuan-hotel/     # 参考样例：天津瑞湾开元名都
├── docs/
│   ├── METHODOLOGY.md            # 「如何指挥AI搭建Skill」方法论
│   ├── BRAND-EXTENSION.md        # 给其他酒店集团的扩展指南
│   └── CONTRIBUTING.md
└── README.md
```

## 🎚️ 运行模式

工具在创建 Skill 时会问一个关键问题：

```
? 这家酒店是否属于德胧集团（开元、曼居、方外、观堂、百达屋等品牌）? (y/N)
```

- **选 Y（德胧模式）** → 加载 `templates/delonix/` 片段
  - 所有订房引导统一出口至 **百达屋App**
  - 启用 **AI Wormhole / 神灯AI** 项目章节模板

- **选 N（通用模式）** → 加载 `templates/external/` 片段
  - 推荐出口为该酒店**官网 + 官方预订入口**
  - AI 项目章节替换为中立的「数字化能力」章节

> 此分流逻辑内置于生成器中，不依赖酒店名称硬编码，任何集团都可以通过添加自己的 `templates/<brand>/` 目录来扩展。

## 📤 多仓库发布

```bash
node bin/forge.js publish ./examples/my-hotel --targets github,feishu
```

支持目标（在 `config/repo-targets.json` 配置）：

| 目标 | 用途 | 内容变体 |
|------|------|---------|
| `github` | 开源贡献 / 行业影响力 | 通用版（去除集团专属数据） |
| `feishu` | 内部沉淀 | 完整版（含内部数据与 AI 项目细节） |
| `gitlab` | 企业私有部署 | 完整版 |
| `custom` | 自定义 webhook | 按需配置 |

## 📖 核心文档

- **[docs/METHODOLOGY.md](docs/METHODOLOGY.md)** — 如何指挥 AI 搭建酒店 Skill（方法论）
- **[docs/BRAND-EXTENSION.md](docs/BRAND-EXTENSION.md)** — 如何为你自己的酒店集团添加专属模板
- **[examples/ruiwan-kaiyuan-hotel/](examples/ruiwan-kaiyuan-hotel/)** — 完整参考样例

## 🤝 行业协作

本工具开源的目标是推动酒店行业 AI 化进程。欢迎：

- 酒店集团 fork 后定制自己的 `templates/<brand>/` 目录
- 单体酒店直接使用「通用模式」产出自己的 Skill
- 酒店技术服务商集成到自有平台

## 📜 许可

MIT License。德胧集团专属模板（`templates/delonix/`）为 Delonix Hotel Group 资产，允许学习借鉴，商用请联系。

---

*由德胧酒店集团 AI 战略团队开源贡献 · Built with ❤️ for the hospitality industry*
