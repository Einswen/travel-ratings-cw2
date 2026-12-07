# CW2 视频脚本（2026-12-07 版，目标 4:45 / 上限 5:00）

> 标定参考：两份 90/91 分样例视频为 4:46 和 4:44（1080p，含旁白），比 5:00 提前约 15 秒。本稿按 4:45 编排，旁白约 670 词（约 140 词/分钟），留操作停顿余量。
>
> 本版新增：管理员用户管理（改角色、停用/恢复）与 42 个接口组合的说明，与 2026-12-07 的代码一致。

录制前按 [DEMO_GUIDE.md](DEMO_GUIDE.md) 起好三个服务。英文口播可直接照读，中文是操作提示，不要念。

## 0:00–0:20 领域与目标（约 50 词）

**画面**：`http://127.0.0.1:4200/explore` 首屏，停 2 秒再缓慢下滚一屏，让卡片照片露出来。

> This is Travel Ratings, an Angular front end for the CW1 Flask and MongoDB API. It helps a traveller find a place, judge the evidence behind its rating, and contribute a review without losing work. The data covers one hundred cities and one thousand places, and each place carries its own licensed photograph.

## 0:20–2:45 浏览器演示（约 330 词）

**0:20–0:48 检索与照片**
- 操作：搜索框输入 `museum`；国家选 `Japan`；排序选评分从高到低。滚动结果，指出不同城市/不同地点的照片不同。

> Discovery combines name search, country, category, rating, access and ordering. Each card shows a licensed photograph matched to that place's city and category, so a card is no longer limited to a single city-wide image. Typing waits three hundred milliseconds, select changes apply immediately, and the query is written into the URL so this result survives a refresh.

**0:48–1:05 翻页与就地更新**
- 操作：翻到第 2 页；再改一个筛选，展示旧结果保留 + 更新提示。

> Pagination keeps the same query state. While a new page loads, the previous cards stay visible and inert, so a click cannot open a stale result, and a late response cannot replace a newer one.

**1:05–1:42 详情、评分证据与写作**
- 操作：打开一个地点；指星级分布；点 Write a review；用 alice 登录；写评论提交；再编辑改星级并保存。

> The detail page puts the rating evidence next to the contribution. Signing in returns to this place. A new review submits with POST; editing loads the review with its ETag and sends that version in If-Match, so a change by someone else is rejected instead of silently overwritten.

**1:42–1:56 回复与点赞**
- 操作：展开 Replies，发一条回复；点一次 helpful，再点一次取消。

> Replies load paginated and their author can edit or delete them. Helpful votes are idempotent: a second click does not create a duplicate.

**1:56–2:08 对比**
- 操作：`/compare`，加入三个地点，展示对比表。

> Comparison holds up to three places and reloads their live records, so the table shows current values rather than a cached snapshot.

**2:08–2:22 洞察**
- 操作：`/insights`，选一个分类，展示排行榜与月度趋势，展开 Read the trend data 表格。

> Insights adds a review-count threshold for rankings and a period-by-period trend. The chart maps the API's period averages, and the same values appear in an exact table.

**2:22–2:45 管理员用户管理**
- 操作：以 admin 登录 → 目的地台 → Accounts → 找一个会员，把角色从 user 改成 admin，再改回 user；点 Deactivate，再点 Reactivate；最后用未登录窗口访问 `/manage`，展示被守卫挡回。

> Administrators get one more surface. The account table changes a role and suspends or restores a member through one PATCH. The server refuses to change your own role and refuses to remove the last active administrator. A visitor who types the management URL is turned away by the route guard, and the API would answer 403 anyway.

## 2:45–4:35 代码走查（约 290 词）

**2:45–3:08 `explore.ts`：URL 状态与请求取消**
- 操作：打开 `src/app/pages/explore.ts`，选中 `parseFilters` 调用与 `switchMap`。

> The URL is the authoritative discovery state. parseFilters validates every parameter before it reaches the API. Form changes debounce, write to the URL, and the route stream re-requests. switchMap cancels the previous request, which keeps a late response from replacing newer results.

**3:08–3:30 `api.service.ts`：类型化请求、版本头与账户更新**
- 操作：打开 `src/app/core/api.service.ts`，选中带 `If-Match` 的写请求、`catalog$` 与 `updateUser`。

> Every request is typed and goes through one service. Mutations carry the version the user read. The catalog is a shared replayed request, invalidated after a confirmed write. Account updates use the same boundary, which is why the administrator action is one method, not a second HTTP layer.

**3:30–3:52 `review-editor.ts`：草稿与冲突**
- 操作：打开 `src/app/shared/review-editor.ts`，选中加载、保存与错误分支。

> The editor keeps the draft when the server answers 412 or a concurrent 409, blocks blind retries, and offers an explicit reload of the latest version. A capacity 409 is reported as capacity, not as a stale edit.

**3:52–4:12 照片映射：`travel-photo.ts` 与 `place-photos.ts`**
- 操作：打开 `src/app/shared/travel-photo.ts`，再打开 `src/app/shared/place-photos.ts`。

> Photographs resolve through one chain: a saved custom URL, then the place photograph from the generated city-and-category map, then the city photograph, then the category cover. A failed load drops to the next layer, so a broken image never leaves an empty card.

**4:12–4:30 `auth.service.ts`：会话与权限**
- 操作：打开 `src/app/core/auth.service.ts`，选中 `restore()`、拦截器与守卫。

> Identity is restored by calling the API, not by trusting a stored role. The interceptor attaches the Bearer header only to our own API prefix, and a protected 401 clears the local session. Guards cover the account and destination pages; the server still authorises every protected write, including the new account update.

**4:30–4:35 状态与取舍**
- 操作：打开 `src/app/core/remote.ts`（只看一眼即可）。

> Loading, ready and error states are one helper, so every page fails the same way.

## 4:35–4:50 证据与运行（约 60 词）

**画面**：切到 Testing Summary 第一页，再切回应用。

> All forty-two endpoint combinations are exercised from the interface: the forty-one CW1 routes plus the administrator account update added for CW2. The recorded run covers forty-two browser scenarios and thirty-seven unit tests, and the run instructions sit beside the code.

## 录制检查

1. 时长 ≤ 5:00（按样例控制在 4:45 左右），全程有声；演示里至少出现一次真实的创建、修改、删除。
2. 管理员段要能看清"改角色 → 停用 → 恢复"三步，以及未登录访问 `/manage` 被挡回。
3. 不要念文件路径以外的代码行，讲到"为什么"就停。
4. 导出后命名 `B01089110_Bowen_LAI_CW2_Video.mp4`，放进 `cw2/final_submission/`。
