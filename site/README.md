# TxxT・工具箱・墨墨 官网

站点只有两个页签：`01 / 应用` 与 `02 / 墨墨`。**应用**是两件要下载的产品（TxxT、工具箱）；**墨墨**是两个能直接玩的游戏（墨潮、稿子大亨）。没有页脚，没有站点级下载按钮，没有「小游戏」分区。

页签是**真链接**（`<a href="#momo" data-tab="momo">`）：点一下浏览器压一条历史，`hashchange` 只负责切 `is-on` 与 `aria-selected`，切完滚回顶上。这样后退回到上一个区、再后退才离开站点。**不要用 `history.replaceState` 写 hash** —— 它会把历史条目覆盖掉，后退直接退出站点。老地址 `#games`（2026-12-01 撤掉的小游戏分区）会落到墨墨，旧链接与书签不会打成 404。

## 01 / 应用

两张并列卡：TxxT（Windows EXE + Android APK）与工具箱（Windows EXE，含录音棚 / 像素工厂 / 文稿工坊）。三个下载地址都是同域 `/downloads/...`，不带 `github.com` —— 跨域 `<a download>` 会被浏览器忽略，点了整页跳到仓库页，国内还常被断流。

卡下面一条「安装三步」回答下载页真正的第二个问题：下完怎么办。首次启动选一个本地文件夹当稿库，不注册、不上传、断网也能写。

## 02 / 墨墨

只收两款，但两者不是同一物种，所以壳也不一样：

| 作品 | 玩法 | 打开方式 |
| --- | --- | --- |
| 墨潮 | 无尽肉鸽增量生存：12 把武器各 8 级与进化、19 个被动、5 个角色、5 只 Boss、11 项永久升级、18 个成就。武器自动出手，玩家只管走位、冲刺、选升级；Boss 表走完按 tier 循环，没有「打完就结束」 | 首页卡 → **整屏弹层**（`.pane-rogue` 里挂 `rogue/`），Esc 关，`↻ 重开一局` |
| 稿子大亨 | 写字 → 写满一份投稿 → 稿费雇写手 → 粉丝滚雪球 → 重开一本换声望。关掉网页也在长，离线按 60% 效率结算 | 首页卡 → **独立整页** `/idle/paper/`，左上角「← 返回」回 `/#momo` |

**为什么墨潮留在弹层**：它是一局一命、有明确开始与结束的玩法，弹层给的是一块完整的屏幕，不需要地址、不需要刷新、退出即结束。**为什么稿子大亨必须整页**：它没有「局」，会一直跑；做成弹层等于每次想看一眼都要重新打开一层壳，且刷新就丢上下文。

墨潮的键位：`WASD` 走位、`空格` 冲刺、`P` 暂停、`1–3` 选升级；触屏是左下拖动走位、右下冲刺、点升级牌。键位提示写在弹层顶栏，**只在细指针设备上显示**（触屏收起，规则在开局面板里另写一遍）。

## 结构

全站字体以 **Noto Sans SC** 起头（主站、`/idle/*`、墨潮同一串栈，缺字体才回落 PingFang / 雅黑）。dist 里没有字体文件——这也是为什么换字体后首包没有变大。

```
site/
├─ index.html
├─ src/
│  ├─ main.tsx / App.tsx        # 只挂 Hall；tokens.css 先于 base.css 注入
│  ├─ styles/
│  │  ├─ tokens.css             # 91 个设计令牌，唯一事实源
│  │  ├─ tokens.ts              # 生成物（canvas 读）
│  │  └─ base.css               # reset、focus、选中色（全部走令牌）
│  ├─ ui/                       # 通用控件：Button / IconButton / Tag / Tabs / Ticket（只收有消费方的）
│  └─ themes/hall/
│     ├─ Hall.tsx               # 静态结构：顶栏 + 两个区 + 墨潮弹层
│     ├─ hall.css               # 全部布局与形态（令牌-only）
│     ├─ engine.ts              # attachHall()：分区路由、弹层开合、Esc、音效开关
│     ├─ core/ctx.ts            # AbortController / timeouts / 音效 / 弹层 DOM
│     ├─ rogue/                 # 墨潮：自建 DOM、自算、自存档（game.ts / battle.ts / draw.ts …）
│     └─ sfx.ts                 # 外壳音效（开/关/点）WebAudio 现算，零资源
├─ public/
│  ├─ tokens.css                # 生成物：独立整页用 <link> 引入
│  ├─ idle/                     # 稿子大亨：core.js + core.css 共用，paper/ 一款
│  ├─ downloads/                # 不进仓库，服务器挂载
│  └─ logo.svg
└─ scripts/
   ├─ build-tokens.mjs          # 令牌 → tokens.ts + public/tokens.css（--check）
   ├─ qa-design-lint.mjs        # 裸值 / 令牌同步检查
   ├─ qa-hall.mjs               # 首页验收：两区、两卡、三条下载、墨潮开合、390px、console
   ├─ probe-download.mjs        # 真点一次下载，断言 download 事件且不离开本站
   ├─ probe-r3-rogue.mjs        # 墨潮深水区（推进时间、放敌人、给武器）
   ├─ probe-r3-perf.mjs         # 墨潮帧率
   ├─ probe-r4-visual.mjs       # 墨潮画面：构筑条遮挡率、chip 浮标、敌弹
   └─ clean-qa-shots.mjs        # 清 .qa 过程截图（7 天）
```

## 运行

```powershell
cd D:\Projects\TxxT-Play\site
npm install
npm run dev        # http://localhost:5273/
npm run build      # 令牌同步检查 → tsc --noEmit → vite build
npm run preview    # http://localhost:5274/
```

设计系统相关：

```powershell
npm run tokens         # 改完 src/styles/tokens.css 后同步 tokens.ts 与 public/tokens.css
npm run design:check   # 裸值检查 + 令牌产物同步（build 前置，失败即停）
```

规范见 [`DESIGN-SYSTEMS.md`](./DESIGN-SYSTEMS.md)。一句话版：颜色 / 字号 / 间距 / 阴影只从 `--tx-*` 取，页面与组件不许写裸值；`src/ui/` 的 `.tx-*` 类名就是组件契约，React 与 innerHTML 共用同一批类。样式注入顺序固定为 `tokens → base → ui/components → 页面`（`main.tsx` 里 App 必须排在样式之后，否则页面会压过原语）。

`base: './'`，构建产物可直接放进任意静态目录。

`public/` 下的整页（`/idle/paper/`）**只有 dev 需要一段改写**：Vite dev 的 SPA 兜底会把目录当成站点首页返回。`vite.config.ts` 里的 `staticDirIndex` 插件把这些目录路径改写到 `index.html`；build / preview / nginx 本来就能自己解目录索引。

## 下载与安装

安装包原本挂在同域 `/downloads`（宿主机 `/opt/txxt-sync/downloads`，独立挂载）。**2026-12-09 随 TxxT 下线一并删除**：站内已没有可下载的 exe / apk，`/downloads/` 返回 404，升级通道（客户端读 `latest.yml`）也随之断开。下表是下线前的清单，留作存档。

| 平台 | 文件 | 入口 |
| --- | --- | --- |
| Windows | `/downloads/TxxT-Setup-1.4.9.exe` | 应用区 TxxT 卡 |
| Android | `/downloads/TxxT-Android-1.2.2.apk` | 应用区 TxxT 卡（不按 UA 隐藏） |
| Windows（工具箱） | `/downloads/Toolbox-Setup-0.1.3.exe` | 应用区工具箱卡 |

Android 当前是 debug 签名内测包，正式分发前要换 release keystore 并统一版本号口径。工具箱是独立项目（`D:\Projects\工具箱`），与 TxxT 不共用数据；安装包没有代码签名，Windows 首次运行会出现 SmartScreen 提示。

## 公网部署

**2026-12-09 起 TxxT 不再部署在 `115.159.51.233`。** 那台机器上的官网、`/downloads`、`/v1/` 同步服务与 `txx-sync` 容器已全部下线，根路径现在返回 404，只剩同一台 nginx 在服务 `/aiexam/`（云枢备考平台）。旧配置与同步数据留存在服务器 `/root/txxt-removed-20261209/`。

TxxT 的新出口待定；在那之前 `npm run build` 后用 `npx vite preview`（5274）本地验收即可，**不要再按下面这套往 115.159.51.233 发版**。

> 以下为历史记录（2026-12-01 至 12-09 有效的口径）：线上入口 `https://115.159.51.233/`，静态站 root 走 `/opt/txxt-sync/site/current` 软链到 `releases/<时间戳>`；安装包挂 `/opt/txxt-sync/downloads`；同步 API 只反代 `/v1/`。

## 安全基线

- TLS 1.2 / 1.3；HSTS、CSP、`X-Frame-Options: DENY`、`nosniff`、Referrer-Policy 全站生效；`server_tokens off`。
- 未知 Host 的 80 请求返回 444，不暴露 Nginx 默认页。
- 站点 30 r/s、API 10 r/s、认证 2 r/s、下载 2 r/s（burst 64）按 IP 限流；站点只允许 GET/HEAD。
- 反向代理只保留必要头，API 关闭 `proxy_buffering`。
- 服务器仍有与本官网无关的 Hadoop 9870 等端口对外开放，建议在腾讯云安全组收口。

## 验收

```powershell
npm run build
npm run preview                      # 5274
node scripts/qa-hall.mjs             # 只跑本地 5274；线上已下线，不再有 QA_BASE 生产验收
node scripts/qa-design-lint.mjs
```

`qa-hall.mjs` 断言：

- 两个页签（应用 2 / 墨墨 2），一次只显示一个区，地址栏跟着走；**后退回上一区、前进回墨墨，且始终留在站内**。
- 应用区两张卡、三条下载（HEAD 200，脚本会逐条 curl）、三步安装说明。
- 墨墨区两张卡：`墨潮` 是弹层入口（`button[data-game=rogue]`），`稿子大亨` 是同标签整页链接 `/idle/paper/`。
- 点墨潮 → 弹层 `is-on`、铺满视口（`#pane-rogue` 宽高 = 视口）、`body` 锁滚动；Esc 关掉后 `aria-hidden=true`、滚动恢复。
- `/idle/paper/` 取回来有 `game.js` 与返回链接。
- 旧地址 `/ink/`、`/idle/army/`、`/idle/feed/`：线上必须 404；本地 `vite preview` 的 SPA 兜底会返 200（返回的是首页，不是旧页面），这一项只在线上是硬判据。
- 390×844：无横向溢出、页签不被隐藏、两步区单列、墨潮关掉按钮 44×44。
- console / pageerror 0。

深水区与性能（三个探针都读 `QA_BASE`，默认 `http://localhost:5273/`，本地跑要给上 5274）：

```powershell
$env:QA_BASE='http://localhost:5274/'
node scripts/probe-r3-rogue.mjs      # 墨潮：推进时间、放敌人、给武器、Boss、存档
node scripts/probe-r3-perf.mjs       # 墨潮帧率（中位 16.6ms / p95 18.3ms @ 237 敌）
node scripts/probe-r4-visual.mjs     # 构筑条压住战场多少（现在 3.3%）、敌弹可见
node scripts/probe-download.mjs      # 真点下载：触发 download 事件且不离开本站
```

截图与中间产物落在 `.qa/`，保留 7 天：

```powershell
node scripts/clean-qa-shots.mjs          # 删 7 天前的
node scripts/clean-qa-shots.mjs --all    # 这一版验收结束，全清
```

## 历史（2026-12-01 的收口）

站点原来有 12 台机台（墨潮、破砖、砖块、垒塔、叠山、稿纸、抽词、敲印、吊井、果切、伸棍、猎鸭）与 4 款增量游戏（墨兽、稿子大亨、投喂、枪械军队），分三个页签。

收口后的判断是：**一个只有两款游戏的门面，再摆 4×3 的货架，等于用十二个格子讲两件事** —— 密度是假的，注意力被摊薄。于是只留墨潮与稿子大亨，其余十台机台、三款增量页（含 `/ink/`、`/idle/feed/`、`/idle/army/`）连同「小游戏」分区一起撤掉。

被删的代码在 git 历史里可查（`git log -- site/src/themes/hall/games`）；真要复活某一台，按 `rogue/` 的形状接回来：自建 DOM、自己算、自己存档，机台外壳只负责开合。

同一天的第二刀：**字体统一 Noto**（主站不再以 Segoe UI 起头），`/ink/` 剩下的三套手写体（Long Cang / Ma Shan Zheng / Zhi Mang Xing，共 6.7 MB）一并删掉——它们没有任何引用方。dist 从 **7.18 MB 降到 0.41 MB**，发布包 129 KB。换字体后主站像素差 3–7%（字形不同，不是布局位移），`/idle/paper/` 只有 0.28%(它本来就是 Noto)，这正是「同一套字族」的证据。

第三刀是**把设计系统真正接上页面**：页签、音效开关、事实标签、开局按钮、下载票根改走 `src/ui/` 的原语（新增 `.tx-ticket`），墨潮弹层的重开 / 关闭也换成 `.tx-btn` / `.tx-icon-btn`。踩到的坑：`main.tsx` 里 `import App` 必须排在样式之后（顺序固定为 `tokens → base → ui/components → 页面`），否则页面 CSS 压过原语，页签与票根会整段失效。

第四刀收墨潮的游戏壳：`≤600` 的顶栏内距从 4px 收到 8px，`≤420` 把「重开一局」收成 44×44 的 ↻ 图标按钮（带 `aria-label`）——360 / 320 宽下 ✕ 才完整留在视口里（原来 360 宽被裁掉一半）。同时清掉 S2 遗留的死选择器：`@media(max-width:600px)` 里还写着 `.bar-nav .tab`，而类名早已改成 `.tx-tab`，所以窄屏页签一直按桌面尺寸排版。`rogue.css` 里所有 9–11px 的注记换成 `--rg-fs-micro`(11，仅编号) 与 `--rg-fs-xs`(12)，脚注从 9px 提到 12px，选人卡下方也不再贴着「开始游戏」。

同一刀把 `src/ui/` 里四个零调用方的原语删掉（Card / Kbd / StatHud / Meter），`--tx-card-h` 一并删，令牌 92 → 91，CSS 55.7 → 53.6 kB。删前删后像素差逐张比对完全一致——它们从来没有画出过任何像素。原语表现在就 5 个：Button、IconButton、Tag、Tabs、Ticket，全部有消费方。
第五刀把 `/idle/` 与画布也拉回同一套刻度：`core.css` 里写死的 `#5b5750` 换成 `--tx-ink-2`，17 处 `10/11/13/15/19/24px` 归到 `caption / micro / body / body-lg / title`；稿子大亨与墨潮局内的 `ctx.font` 原本写死 Microsoft YaHei / SimHei，现在同样是 Noto 起头——页面与画布终于是一套字。`qa-design-lint.mjs` 新增第 7 项：断点值按文件白名单放行，新值直接报错，省得下次又悄悄长出 780px。