# CW2 视频脚本（2026-12-07 版，目标 4:45 / 上限 5:00）

> 标定参考：两份 90/91 分样例视频为 4:46 和 4:44（1080p，含旁白），比 5:00 提前约 15 秒。本稿按 4:45 编排；旁白 587 词，按 140 词/分钟约 4:12，余下约 30 秒留给操作与停顿。
>
> 本版新增：管理员用户管理（改角色、停用/恢复）与 42 个接口组合的说明，与 2026-12-07 的代码一致。

录制前按 [DEMO_GUIDE.md](DEMO_GUIDE.md) 起好三个服务。英文口播可直接照读，中文是操作提示，不要念。

## 0:00–0:20 领域与目标（约 50 词）

**画面**：`http://127.0.0.1:4200/explore` 首屏，停 2 秒再缓慢下滚一屏，让卡片照片露出来。

> This is Travel Ratings, an Angular front end for the CW1 Flask and MongoDB API. It helps a traveller find a place, judge the evidence behind its rating, and contribute a review without losing work. The data covers one hundred cities and one thousand places, and each place carries its own licensed photograph.

## 0:20–2:40 浏览器演示（约 320 词）

**0:20–0:45 检索与照片**
- 操作：搜索框输入 `museum`；国家选 `Japan`；排序选评分从高到低。滚动结果，指出不同城市/不同地点的照片不同。

> Discovery combines name search, country, category, rating, access and ordering. Each card shows a licensed photograph matched to that place's city and category, so a card is no longer limited to a single city-wide image. Typing waits three hundred milliseconds, select changes apply immediately, and the query is written into the URL so this result survives a refresh.

**0:45–1:00 翻页与就地更新**
- 操作：翻到第 2 页；再改一个筛选，展示旧结果保留 + 更新提示。

> Pagination keeps the same query state. While a new page loads, the previous cards stay visible and inert, so a click cannot open a stale result, and a late response cannot replace a newer one.

**1:00–1:35 详情、评分证据与写作**
- 操作：打开一个地点；指星级分布；点 Write a review；用 alice 登录；写评论提交；再编辑改星级并保存。

> The detail page puts the rating evidence next to the contribution. Signing in returns to this place. A new review submits with POST; editing loads the review with its ETag and sends that version in If-Match, so a change by someone else is rejected instead of silently overwritten.

**1:35–1:48 回复与点赞**
- 操作：展开 Replies，发一条回复；点一次 helpful，再点一次取消。

> Replies load paginated and their author can edit or delete them. Helpful votes are idempotent: a second click does not create a duplicate.

**1:48–2:00 对比**
- 操作：`/compare`，加入三个地点，展示对比表。

> Comparison holds up to three places and reloads their live records, so the table shows current values rather than a cached snapshot.

**2:00–2:14 洞察**
- 操作：`/insights`，选一个分类，展示排行榜与月度趋势，展开 Read the trend data 表格。

> Insights adds a review-count threshold for rankings and a period-by-period trend. The chart maps the API's period averages, and the same values appear in an exact table.

**2:14–2:40 管理员用户管理**
- 操作：以 admin 登录 → 目的地台 → Accounts → 找一个会员，把角色从 user 改成 admin，再改回 user；点 Deactivate，再点 Reactivate；最后用未登录窗口访问 `/manage`，展示被守卫挡回。

> Administrators get one more surface. The account table changes a role and suspends or restores a member through one PATCH. The server refuses to change your own role and refuses to remove the last active administrator. A visitor who types the management URL is turned away by the route guard, and the API would answer 403 anyway.

## 2:40–4:30 代码走查（播放 PPT，旁白在备注里）

代码这段**不录 VS Code 屏幕**，改为播放 [Code_Walkthrough_Slides.pptx](video/Code_Walkthrough_Slides.pptx)（10 页 + 1 页封面），每页的**演讲者备注里就是这一页要说的话**。录制时打开 PowerPoint/Keynote 的"演示者视图"，照备注念。

| 页 | 时间 | 内容 | 文件与行号 |
|---:|---|---|---|
| 2 | 2:40–2:52 | URL 是检索状态的唯一来源，`switchMap` 取消旧请求 | `pages/explore.ts` 78–98 |
| 3 | 2:52–3:02 | 输入防抖 300ms、下拉立即生效、写回 URL | `pages/explore.ts` 120–140 |
| 4 | 3:02–3:14 | 类型化请求，`If-Match` 携带用户读到的版本 | `core/api.service.ts` 145–163 |
| 5 | 3:14–3:22 | 管理员账户更新复用同一个 HTTP 边界 | `core/api.service.ts` 224–232 |
| 6 | 3:22–3:36 | 编辑器保存草稿与 ETag，412/409 时阻止盲写 | `shared/review-editor.ts` 34–58 |
| 7 | 3:36–3:48 | `travelPhoto` 拒绝静态地图与不安全协议 | `shared/travel-photo.ts` 1–24 |
| 8 | 3:48–3:58 | 地点照片 → 城市照片 → 分类封面 | `shared/travel-photo.ts` 25–45 |
| 9 | 3:58–4:08 | `restore()` 用 `/users/me` 验证身份，不信任本地角色 | `core/auth.service.ts` 20–40 |
| 10 | 4:08–4:22 | 拦截器只给自家 API 加 Bearer；401 清会话；两个守卫 | `core/auth.service.ts` 45–62 |
| 11 | 4:22–4:30 | loading / ready / error 一个 helper 统一 | `core/remote.ts` 1–24 |

旁白原文（也写在每页备注里）：

> **第 2 页** The URL is the authoritative discovery state. parseFilters validates every parameter before it reaches the API, and the route stream maps that state into a request. switchMap cancels the previous request, so a late response cannot replace newer results.
>
> **第 3 页** Search input is debounced by three hundred milliseconds; select changes are written immediately. Both write the canonical query into the URL with page one, so a bookmark, a refresh or the back button rebuilds the same request.
>
> **第 4 页** Every request is typed and goes through one service. Mutations carry the version the user read in If-Match, so the server rejects a stale edit with 412 instead of overwriting a newer version.
>
> **第 5 页** Account updates are one method on the same service, which is why the administrator role and status action needed no second HTTP layer.
>
> **第 6 页** The editor stores the ETag with the representation loaded into the form. When the server answers 412 or a concurrent 409, the draft stays in the form, saving is blocked, and reloading the latest version is an explicit action.
>
> **第 7 页** A saved custom URL wins first. Legacy static-map URLs are refused here, and unsafe schemes fall back. That single function keeps image logic out of every template.
>
> **第 8 页** photoFallback prefers the place photograph, then the city photograph, then the category cover. The directive also falls back on a failed load, so a broken image never leaves an empty card.
>
> **第 9 页** Restore calls GET /users/me with the stored token. A missing, expired or rejected token clears the session; the interface never trusts a stored role.
>
> **第 10 页** The interceptor attaches the Bearer header only to our own API prefix and clears the session on a protected 401. accountGuard and adminGuard protect the account and destination routes; the server still authorises every protected write.
>
> **第 11 页** One helper produces loading, ready and recoverable error states, so every page fails the same way and every failure offers a way back.

## 4:30–4:45 证据与运行（约 40 词）

**画面**：切到 Testing Summary 第一页，再切回应用。

> All forty-two endpoint combinations are exercised from the interface, and the recorded run covers forty-two browser scenarios and thirty-seven unit tests beside the code.

## 录制检查

1. 时长 ≤ 5:00（按样例控制在 4:45 左右），全程有声；演示里至少出现一次真实的创建、修改、删除。
2. 管理员段要能看清"改角色 → 停用 → 恢复"三步，以及未登录访问 `/manage` 被挡回。
3. 不要念文件路径以外的代码行，讲到"为什么"就停。
4. 导出后命名 `B01089110_Bowen_LAI_CW2_Video.mp4`，放进 `cw2/final_submission/`。
