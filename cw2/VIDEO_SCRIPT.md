# CW2 视频稿件（发言稿版，目标 4:50 / 上限 5:00）

> 口播 522 词，按 140 词/分钟约 3:44，加操作停顿约 4:30–4:50。每段之间用过渡句衔接，不要跳段。
> 演示部分照读英文；代码部分播放 [CW2_Video_Deck.pptx](video/CW2_Video_Deck.pptx) 第 7–12 页，旁白在该页备注里，代码页只有英文。

录制前按 [DEMO_GUIDE.md](DEMO_GUIDE.md) 起好三个服务。

## 0:00–0:15 自我介绍

**画面**：`http://127.0.0.1:4200/explore` 首屏，停住不动。

> Hi, I'm Bowen LAI, student number B01089110. In this video I'll show the Angular front end I built for COM661 CW2, then walk through the code behind its riskiest parts.

中文：大家好，我是赖博文，学号 B01089110。这个视频我先展示为 COM661 CW2 做的 Angular 前端，再讲其中最难处理的几段代码。

## 0:15–0:40 界面

**画面**：停在 Explore，鼠标轻扫过筛选行与卡片。

> Let me start with what you see. Everything begins on Explore: one search box, a row of filters, and place cards with their own photographs. The top bar leads to Cities, Compare, Rating insights, and your account. The cards are meant to read like postcards, with the rating as a stamp.

中文：先说界面上有什么。一切从 Explore 开始：一个搜索框、一排筛选、每张都带照片的地点卡片。顶栏通向 Cities、Compare、Rating insights 和账户页。卡片像明信片，评分像邮戳。

## 0:40–1:20 演示一：检索与翻页

- 操作：国家选 Japan（50 条 / 5 页）→ 翻到第 2 页 → 输入 museum 收窄到 10 条 → 点三次 Compare。

> Now let me use it. I'll choose Japan, which gives fifty places over five pages, and scroll through them. Next, page two. As you can see, the address bar carries the whole query, so this link reproduces the result. Now I'll type museum, and the set narrows to ten. Before I leave, I'll add three places to the comparison list.

中文：现在实际用一下。选 Japan，得到 50 个地点、5 页，先滚一遍。接下来翻到第 2 页。地址栏带着完整查询，链接能复现结果。然后输入 museum 收窄到 10 条。离开前把三个地点加入对比。

## 1:20–2:10 演示二：详情、评论、回复、对比、洞察

- 操作：打开地点 → 指星级分布 → alice 登录 → 写评论提交 → 编辑保存 → 发回复 → 点两次 helpful → `/compare` → `/insights`。

> Let me open one of these places. This is the detail page, with the rating distribution beside the form that adds to it. I'll sign in as alice, and the app returns me here. I'll submit a review, then edit it, so you can see the version check. Below it are replies: I'll add one, then click helpful twice. Next, the comparison page reloads all three records. Finally, insights: a thresholded ranking, and a trend chart with the same numbers in a table.

中文：打开其中一个地点。详情页把评分分布放在添加评论的表单旁。用 alice 登录后回到这里，提交评论再编辑，让你看到版本检查。下面是回复，加一条，再点两次 helpful。接着对比页重新拉取三条记录。最后洞察页：带阈值的排行榜，以及数值同表一致的趋势图。

## 2:10–2:40 演示三：管理员

- 操作：admin 登录 → Destination desk → Accounts → 改角色 → 停用、恢复 → 未登录窗口访问 `/manage`。

> Now the administrator side. I'll sign in as admin and open the Destination desk. Here I can change this member's role, then suspend and restore them, all through one endpoint. To show the guard, I'll open the management URL signed out: the route turns me away, and the API would answer 403 anyway.

中文：现在是管理员部分。用 admin 登录，打开 Destination desk，改这个会员的角色，再停用、恢复，全部走同一个接口。为了展示守卫，我在未登录窗口打开管理地址：路由把我挡走，接口也会返回 403。

## 2:40–4:25 代码（播放 PPT 第 7–12 页，照备注念）

每页备注就是该页旁白，开头都带过渡句（"Let me move to the code…"、"Next…"、"Then…"、"After that…"、"Now…"、"Finally…"）。

| 页 | 标题 | 文件 | 讲什么 |
|---:|---|---|---|
| 7 | How a URL becomes a request | `pages/explore.ts` | 完整 state 流：parseFilters → switchMap → scan |
| 8 | Conditional writes in one place | `core/api.service.ts` | 完整 updateReview：If-Match 与 412 |
| 9 | A save that survives a conflict | `shared/review-editor.ts` | 完整 save()：防重复提交、冲突标记 |
| 10 | The administrator update | `pages/manage.ts` | setRole / toggleActive / changeUser 三件套 |
| 11 | The photograph chain | `shared/travel-photo.ts` | 指令的候选链与逐级回退 |
| 12 | Session and route guards | `core/auth.service.ts` | restore、interceptor、两个守卫 |

## 4:25–4:45 证据与结尾

**画面**：切到 Testing Summary 第一页，再切回应用。

> Before I finish, the evidence: forty-two endpoint combinations from the interface, forty-two browser scenarios and thirty-eight unit tests, all beside the code.

中文：最后是证据：界面上全部 42 个接口组合、42 个浏览器场景、38 个单测，都放在代码旁边。

## 录制检查

1. 时长 ≤ 5:00，目标 4:50，全程有声；开头 10 秒自我介绍。
2. 段与段之间必须有过渡句，不要静默跳段。
3. 代码页只有英文，不要额外念文件路径。
4. 导出命名 `B01089110_Bowen_LAI_CW2_Video.mp4`，放进 `cw2/final_submission/`。
