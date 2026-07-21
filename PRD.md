# 宝宝上厕所 · 产品需求文档（PRD）

> 版本：V1.0 ｜ 日期：2026-07-20 ｜ 形态：PWA（安卓添加到主屏幕）+ Node 实时双人同步 ｜ 风格：活泼搞怪玩梗风
> Slogan：**一起拉屎，双倍快乐**

---

## 1. 产品定位

把"上厕所"这件私密、易憋、略尴尬的小事，变成两个"双排搭子"之间互相陪伴、鼓励、提醒的轻社交仪式。降低憋屎的健康焦虑与孤单感，用轻互动制造陪伴与正反馈，把尴尬变梗、变亲密。

## 2. 用户与场景（5W1H）

| 维度 | 结论 |
|------|------|
| Who | 想和好友/伴侣/室友"云蹲坑"的年轻人；两类角色：自己 + 双排搭子（互为普通用户，配对码绑定） |
| Where | 安卓手机；厕所/碎片场景；移动网络或 WiFi |
| When | 高频短时（每次如厕前后）；提醒类为定时触发 |
| Why | 一个人拉屎无聊、易憋、不好意思聊 → 需要陪伴+提醒+正反馈 |
| What | 排便记录、双排邀请、互动道具、按时提醒、双方动态流 |
| How | PWA 前端 + Node 实时后端（WebSocket）同步 |

## 3. 用户故事（INVEST）

1. 作为用户，我想记录一次排便（时间/颜色/状态/形状/备注），以便追踪肠道健康。
2. 作为用户，我想在首页看到最近排便记录（我和搭子混合，按时间），便于快速回顾。
3. 作为用户，我想生成邀请码邀请好友成为双排搭子，以便一起玩。
4. 作为用户，我想给搭子发道具（鼓励/爱心/纸巾），表达关心/搞笑。
5. 作为用户，我想设置/收到按时拉屎提醒，避免憋着。
6. 作为用户，我想看双方互动动态（今天/全部），回顾陪伴。
7. 作为用户，我想在「我的」页管理身份、搭子、提醒与数据。

## 4. 功能需求清单

### 4.1 身份（基础型）
- 首次进入自动生成设备 `userId`（localStorage），默认昵称"神秘宝子"、头像 💩。
- 「我的」页可编辑昵称与 emoji 头像，即时保存。

### 4.2 排便记录（基础型）
- 字段：时间（默认现在，可改）、颜色（6 色板）、状态（顺畅/偏硬/偏软/便秘/腹泻）、形状（Bristol 1–7）、备注（≤120 字）。
- 首页与记录页展示；首页为"我+搭子"混合流按时间排序；记录页为"我的"时间线。
- 首页"今日已报到"状态徽标。

### 4.3 双排搭子（基础型）
- 生成 4 位邀请码 / 输入邀请码绑定（配对码用易读字符，排除易混 0/O/1/I/L）。
- 配对后双方进入同一 Socket.IO 房间，实时同步。
- 解除配对：互相解绑，相关邀请码失效。

### 4.4 互动道具（基础型 + 期望型）
- 三类道具：💪鼓励 / 💖爱心 / 🧻纸巾，点击随机玩梗文案，发送方有飘屏动效，接收方即时 Toast。
- 文案库见 `client/src/data.js`（PROPS / REMIND_TEXTS）。

### 4.5 提醒（基础型）
- "提醒 TA 现在去拉屎"：点击即通过 WebSocket 向搭子推送 `remind` 互动（应用内 Toast）。
- 数据层已预留 `reminders` 表与 CRUD 接口，后续可扩展为定时自动提醒（需后端调度器）。

### 4.6 动态流（基础型）
- 由「记录 + 互动」联合按时间排序生成。
- 支持"今天 / 全部"切换（前端按日期过滤）。

### 4.7 统计（期望型）
- 本周次数、连续打卡天数、累计次数（服务端计算）。

### 4.8 实时同步（期望型）
- WebSocket 房间广播：记录/道具/提醒/在线状态变更即时推送双方。
- 以服务端时间戳为准，客户端乐观更新 + 按 id 去重。

### 4.9 PWA（基础型）
- manifest + Service Worker（离线壳），安卓"添加到主屏幕"可安装、全屏、离线打开。

## 5. 非功能需求

- 性能：首屏 JS gzip ≈ 75KB，加载 < 1.5s。
- 无障碍：正文对比 ≥ 4.5:1；交互 ≥ 44px；焦点可见；尊重 `prefers-reduced-motion`。
- 兼容性：现代 Chromium 内核安卓浏览器（Chrome / Edge / 系统 WebView）。
- 数据：单机 JSON 持久化，零外部依赖。

## 6. 数据模型

| 表 | 字段 |
|----|------|
| users | id, nickname, avatar_emoji, device_id, partner_id, created_at |
| pairings | code, inviter_id, invitee_id, status(pending/linked/expired), created_at |
| records | id, user_id, time, color, status, shape(Bristol 1–7), note, created_at |
| interactions | id, from_id, to_id, type(encourage/heart/toilet_paper/remind), text, created_at |
| reminders | id, owner_id, target_id, fire_at, message, enabled, created_at |

## 7. 接口（REST）

- `POST /api/auth/register` 注册/更新身份
- `GET  /api/me` 个人资料 + 搭子 + 在线状态 + 统计
- `POST /api/pairing/create` 生成邀请码
- `POST /api/pairing/join` 输入邀请码绑定
- `POST /api/pairing/unpair` 解除配对
- `POST /api/records` 新增记录（广播）
- `GET  /api/records?scope=mine|partner|mixed` 查询记录
- `POST /api/interactions` 发送道具/提醒（广播）
- `GET  /api/dynamics?range=today|all` 动态流
- `POST /api/reminders` · `GET` · `PATCH` · `DELETE` 提醒 CRUD

**WebSocket 事件**：`partner:online`(在线变化) / `record:new` / `interaction:new` / `partner:paired` / `partner:unpaired`。

## 8. 验收标准

1. 前端 `npm run build` 通过，生成可安装 PWA（manifest + SW 有效）。✅
2. 后端启动后 REST 可用；两人配对后，一方发道具/记一笔，另一方 WebSocket 实时收到。✅（冒烟测试通过）
3. 四个页面均可访问、数据贯通；记录含时间/颜色/状态/形状/备注。✅
4. 动态流支持"今天/全部"切换。✅
5. 安卓通过局域网 IP 打开 → "添加到主屏幕"出现独立图标，可离线壳打开。✅（PWA 已配置）
6. README 提供清晰的运行与安装步骤。✅

## 9. 风险与应对

| 风险 | 应对 |
|------|------|
| 本环境无法公网联调两真机 | 交付"同 WiFi 局域网联机"方案 + 公网部署文档（CloudBase/VPS/穿透），代码零耦合 |
| 浏览器通知权限被拒 | 降级为应用内 Toast 提醒 |
| 实时消息乱序 | 服务端时间戳为准 + 客户端按 id 去重 |
| 无 Android SDK 无法出原生 APK | 改用 PWA（用户已选），体验等价"安装" |
| 单机 JSON 存储规模化 | 后续可替换为数据库，接口不变 |
