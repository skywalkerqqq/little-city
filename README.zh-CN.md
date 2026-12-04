# Little City · 真实复刻版

[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-r187-000000?logo=three.js&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-3DA639?logo=opensourceinitiative&logoColor=white)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%E2%89%A522.12-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Replica](https://img.shields.io/badge/type-replica%20%2F%20study-8A2BE2)](#-关于这个复刻--about-this-replica)

[English](README.md) | **简体中文**

一个完全运行在浏览器里的**手绘风格沙盒城市建造游戏**。摆下几块积木，它们就会长成一座小镇；
接着居民搬进来——磨坊主把面粉送到面包房，渔船出海——四季轮转，直到黄昏亮起灯火。
小镇的每一根线条都由代码绘制，建筑没有任何模型或贴图文件。

![一座已经建成的 Little City 海岛小镇，有城堡、灯塔、风车和港口](docs/readme/replica-running.jpg)

## 📌 关于这个复刻 / About this replica

> [!NOTE]
> **这是复刻版，不是原作。** 游戏本身的一切荣誉归原作者所有。
>
> - **原作仓库：** [yaoderek/littlecity.io](https://github.com/yaoderek/littlecity.io)，
>   作者 **Derek Yao**（[@yaoderek](https://github.com/yaoderek)）
> - **在线试玩原作：** [littlecity.io](https://littlecity.io/)
> - **收录页面：** [threejs.cc/item/little-city-threejs](https://threejs.cc/item/little-city-threejs/)
> - **上游许可：** MIT（见 [LICENSE](LICENSE)，原版权声明已完整保留）
>
> 本仓库由 **skywalkerqqq** 以**学习 / 复刻**为目的发布：完整保留上游源码，便于在本地运行、
> 阅读和学习。**与 Derek Yao 无隶属关系，也未获其背书或维护**。想要始终最新、稳定可玩的版本，
> 请使用原作站点。如果你喜欢它，请给[原仓库](https://github.com/yaoderek/littlecity.io)点个 star。

## ✨ 特性

- 🏘️ **摆放即建造** —— 房子挨着高塔会变成礼拜堂，临着广场会变成店铺，海边叠起四块会变成灯塔。
  共有 **200 多条特殊建筑规则**等你发现。
- 🎲 **一键生长小镇** —— 港口镇、大理石城、城堡镇、集市镇、河畔镇、农庄、山城、花园城，随机生成。
- 🌦️ **会生活的小镇** —— 集市日、带巡游的婚礼、海滩日、野餐、雪天、丰收晚餐；居民在街上走动，
  船只驶离码头。
- 🍂 **四季与光线** —— 白天到黄昏再到夜晚，季节变化会改变整个色调。
- 💾 **自动保存** —— 小镇保存在浏览器里，可通过链接或明信片分享。
- 🌍 **完整国际化** —— 内置 9 种语言（English、简体中文、Español、Français、Português、
  日本語、한국어、Deutsch、Türkçe）。
- ✏️ **零美术资源** —— 所有建筑、树木和波浪都在运行时由代码绘制。

## 🚀 本地运行

需要 **Node.js ≥ 22.12**。

```sh
git clone https://github.com/skywalkerqqq/<your-repo-name>.git
cd <your-repo-name>
npm install
npm run dev
```

然后打开 **http://127.0.0.1:5173/**。

## 🧰 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器（`127.0.0.1:5173`） |
| `npm run build` | 生产构建，输出到 `dist/` |
| `npm run preview` | 本地预览生产构建 |
| `npm run typecheck` | TypeScript 类型检查（不产出文件） |
| `npm run lint` | ESLint 检查，不容忍任何警告 |
| `npm run test` | 单元测试（Vitest） |
| `npm run e2e` | 浏览器端测试（Vitest + Playwright） |
| `npm run check` | 类型检查 + lint + 单元测试 |

## 🗂️ 目录结构

```text
src/
  app/        启动、统计、场景说明
  core/       冻结的核心契约：world、grid、kinds、rand、style
  gen/        程序化几何：网格、台阶、地形、树木
  parts/      绘制出的零件：房屋、角色、地面、人物
  rules/      219 条建筑规则（roles、life、decoration、joinery、urban）
  resolve/    把积木解析成建筑的规则引擎
  life/       小镇的动态生活：人物、鸟群、劫掠、恶作剧、季节、音效
  render/     Three.js 渲染器、着色器与画风
  terrain/    地形塑形
  ui/         界面与图鉴
  i18n/       翻译与 8 个语言包
server/       可选的「小镇论坛」服务器（Node，无第三方依赖）
tests/        跨模块测试
tools/        CLI 工具：截图、图鉴、压测、SEO、音乐、翻译
```

## 🌐 语言 / Languages

界面已完整国际化：英文文案作为查找键，其余语言是 `src/i18n/locales/` 下的 JSON 文件。
可通过 `?lang=` 查询参数或游戏内菜单切换语言。

## ⚠️ 与上游的差异

本复刻完整保留了代码，但对属于原作者部署环境的部分做了移除或中和处理：

- **统计已关闭。** `.env.production` 中的 `VITE_POSTHOG_KEY` 已置空。原 key 已移除，因为保留它会把
  本复刻的用户数据发送到原作者的统计项目。如需开启，请填入你自己的 key。
- **小镇论坛已关闭。** `VITE_FORUM_URL` 已置空，因此不会出现论坛按钮，也不会发起任何请求。
- **部署脚本已移除。** 上游的 `tools/deploy-*.sh` 会强制推送到原作者的仓库，故有意移除。
- **内部规划文档已移除。** `docs/swarm/**` 与 `docs/superpowers/**` 是上游 AI 辅助开发的过程记录，
  并非游戏文档，未包含在此仓库中。
- **补充了署名声明**，位于页面页脚、`llms.txt` 以及全部 9 种语言文案中。

## 📄 许可证

[MIT](LICENSE) © skywalkerqqq · 原作品 © 2026 **Derek Yao** 及贡献者。

MIT 协议要求保留原始版权声明——已在 [LICENSE](LICENSE) 中完整保留。
