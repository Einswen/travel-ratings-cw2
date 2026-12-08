# CW2 视频脚本（2026-12-07 版，目标 4:50 / 上限 5:00）

> 旁白 571 词，按 140 词/分钟约 4:05，留 45 秒给操作停顿，总长控制在 4:50。两份 90/91 分样例为 4:46 和 4:44。
>
> 本版修正：开头加入自我介绍；检索演示改用能翻页的筛选（country=Japan 共 50 条 / 5 页）；对比页提前放好三个地点；全稿合并为 18 页 PPT，代码段旁白在备注里。

录制前按 [DEMO_GUIDE.md](DEMO_GUIDE.md) 起好三个服务。英文口播可直接照读，中文是操作提示，不要念。

## 0:00–0:24 自我介绍与领域（约 70 词）

**画面**：`http://127.0.0.1:4200/explore` 首屏，停在首屏不动。

> Hello, I am Bowen LAI, student number B01089110. COM661 CW2 is individual work; I built the Angular application, its authentication and administrator features, and the documentation and tests. This video has three parts: the interface with a live demo, the code walkthrough, and the testing evidence.

中文对照：大家好，我是赖博文（Bowen LAI），学号 B01089110。COM661 CW2 是个人作业，前端由我独立完成：Angular 应用、认证与管理员功能、文档和测试。视频分三部分：界面与实时演示、代码讲解、测试证据。

## 0:24–0:42 检索与照片（46 词）

- 操作：国家选 `Japan`（50 条结果），滚动一屏，指出不同地点照片不同。

> Discovery combines name, country, category, rating, access and ordering. Each card shows a licensed photograph matched to its place, so two places in one city no longer share one image. The query lives in the URL, so this result survives a refresh.

## 0:42–1:00 翻页与收窄（34 词）

- 操作：翻到第 2 页；再在搜索框输入 `museum`，结果收窄到 10 条；指出 URL 同步变化。

> Pagination keeps the same query state. Typing narrows the set after three hundred milliseconds, and a late response can never replace a newer one because switchMap cancels the previous request.

## 1:00–1:12 准备对比（22 词）

- 操作：在结果卡片上点三次 Compare，把三个地点加入对比。

> Three places go into the shortlist here; the comparison page reads them in a moment.

## 1:12–1:45 详情、评分与写作（55 词）

- 操作：打开一个地点；指星级分布；用 alice 登录；写评论提交；再编辑改星级并保存。

> The detail page puts rating evidence next to the contribution. Signing in returns to this place. A new review submits with POST; editing loads the review with its ETag and sends that version in If-Match, so someone else's change is rejected instead of overwritten.

## 1:45–1:58 回复与点赞（26 词）

- 操作：展开 Replies，发一条回复；点一次 helpful，再点一次取消。

> Replies are paginated and their author can edit or delete them. Helpful votes are idempotent: a second click does not create a duplicate.

## 1:58–2:10 对比（20 词）

- 操作：打开 `/compare`，展示三个地点的对比表。

> Comparison reloads the three records, so the table shows current values rather than a cached snapshot.

## 2:10–2:24 洞察（26 词）

- 操作：`/insights`，选一个分类，展示排行榜与月度趋势，展开 Read the trend data 表格。

> Insights adds a review-count threshold for rankings and a period-by-period trend. The chart maps the API's averages, and the same values appear in a table.

## 2:24–2:45 管理员用户管理（40 词）

- 操作：以 admin 登录 → 目的地台 → Accounts → 把某会员角色改为 admin，再改回；停用再恢复；用未登录窗口访问 `/manage` 展示被挡回。

> Administrators change a role and suspend or restore an account through one PATCH. The server refuses self-change and the removal of the last administrator. A visitor who types the management URL is turned away by the guard.

## 2:45–4:35 代码走查（播放 PPT，旁白在备注里）

代码段不录 VS Code 屏幕，播放 [CW2_Video_Deck.pptx](video/CW2_Video_Deck.pptx)（17 页：前 5 页纯文字，其后 10 页代码，末 2 页证据与检查）。每页备注就是这一页要说的话，录制时用"演示者视图"照读。

| 页 | 文件 |
|---:|---|
| 2 | `pages/explore.ts` — URL 状态与 switchMap |
| 3 | `pages/explore.ts` — 防抖与写回 URL |
| 4 | `core/api.service.ts` — If-Match 条件写 |
| 5 | `core/api.service.ts` — 管理员账户更新 |
| 6 | `shared/review-editor.ts` — 草稿与 412/409 |
| 7 | `shared/travel-photo.ts` — 拒绝静态地图与不安全协议 |
| 8 | `shared/travel-photo.ts` — 地点→城市→分类的回退链 |
| 9 | `core/auth.service.ts` — 用 /users/me 恢复身份 |
| 10 | `core/auth.service.ts` — Bearer 作用域与两个守卫 |
| 11 | `core/remote.ts` — loading/ready/error |

## 4:35–4:50 证据与运行（30 词）

**画面**：切到 Testing Summary 第一页，再切回应用。

> All forty-two endpoint combinations are exercised from the interface, with forty-two browser scenarios and thirty-eight unit tests recorded beside the code.

## 录制检查

1. 时长 ≤ 5:00，目标 4:50，全程有声；开头 10 秒是自我介绍（赖博文 / Bowen LAI / B01089110）。
2. 确保演示里出现：翻页成功、收窄结果、三个地点进对比、评论的增改删、管理员改角色/停用/恢复、未登录访问 `/manage` 被挡。
3. 代码段用 PPT 演示者视图，照备注念；不要额外念文件路径。
4. 导出后命名 `B01089110_Bowen_LAI_CW2_Video.mp4`，放进 `cw2/final_submission/`。
