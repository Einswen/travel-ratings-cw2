"""Build the CW2 video deck: text pages, then code excerpts, bilingual throughout.

Usage: python cw2/scripts/build_video_deck.py
Reads the cropped screenshots from tmp/slides/crops and writes cw2/video/CW2_Video_Deck.pptx.
"""
import re
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parents[2]
CROPS = ROOT / 'tmp/slides/crops'
OUT = ROOT / 'cw2/video/CW2_Video_Deck.pptx'

DARK = RGBColor(0x1B, 0x1B, 0x1B)
INK = RGBColor(0xF2, 0xF2, 0xF2)
MUTED = RGBColor(0x9C, 0x9C, 0x9C)
ACCENT = RGBColor(0x4E, 0xC1, 0x8F)
CJK = re.compile(r'[\u4e00-\u9fff]')
FOOTER = 'Bowen LAI · B01089110 · Travel Ratings CW2'

CODE_SLIDES = [
    ('s01-explore-route', 'Discovery state comes from the URL', '检索状态来自 URL', 'pages/explore.ts',
     'The URL is the authoritative discovery state. parseFilters validates each parameter, and switchMap cancels the previous request so a late response cannot replace newer results.',
     'URL 是检索状态的唯一来源。parseFilters 先校验每个参数，switchMap 取消上一个请求，迟到的响应不会覆盖新结果。'),
    ('s02-explore-url', 'Typing debounces, selects apply at once', '输入防抖、下拉即时', 'pages/explore.ts',
     'Typing waits three hundred milliseconds; select changes apply at once. Both write the canonical query into the URL, so a refresh or the back button rebuilds the same request.',
     '文本输入等 300 毫秒，下拉选择立即生效；两者都把规范化查询写进 URL，刷新或后退能重建同一请求。'),
    ('s03-api-ifmatch', 'One typed boundary for conditional writes', '条件写只有一个边界', 'core/api.service.ts',
     'Every request is typed and goes through one service. Mutations send the version the user read in If-Match, so a stale edit gets 412 instead of overwriting a newer version.',
     '所有请求都带类型并经过唯一服务。写操作在 If-Match 里发送用户读到的版本，过期编辑得到 412，而不是覆盖更新的版本。'),
    ('s04-api-update-user', 'The administrator action reuses the same boundary', '管理员操作复用同一边界', 'core/api.service.ts',
     'Account updates are one method on the same service, which is why the administrator action needed no second HTTP layer.',
     '账户更新就是同一服务里的一个方法，所以管理员操作不需要第二套 HTTP 层。'),
    ('s05-review-editor', 'Draft and version survive a conflict', '冲突后草稿仍在', 'shared/review-editor.ts',
     'The editor keeps the ETag beside the loaded representation. On 412 or a concurrent 409 the draft stays, saving is blocked, and reloading is an explicit action.',
     '编辑器把 ETag 和已加载内容放在一起。遇到 412 或并发 409 时草稿保留、保存被阻止，重新加载是一个明确动作。'),
    ('s06-travel-photo', 'Photographs resolve through one chain', '图片规则集中在一处', 'shared/travel-photo.ts',
     'A saved custom URL wins first; legacy static-map URLs and unsafe schemes fall back, so image rules live in one function.',
     '保存的自定义 URL 优先；旧静态地图链接和不安全协议回退，所以图片规则只在一个函数里。'),
    ('s07-place-fallback', 'Place, then city, then category cover', '地点→城市→分类封面', 'shared/travel-photo.ts',
     'photoFallback prefers the place photograph, then the city, then the category cover, and steps down again when a file fails to load.',
     'photoFallback 先取地点照片，再取城市照片，再取分类封面；文件加载失败时继续往下退一级。'),
    ('s08-auth-restore', 'Identity is proved by the API, not by storage', '身份由接口证明', 'core/auth.service.ts',
     'Restore calls GET /users/me with the stored token; a missing, expired or rejected token clears the session. Storage never supplies the role.',
     '恢复会话用存下的 token 调 GET /users/me；缺失、过期或被拒绝的 token 会清空会话。角色从不由本地存储提供。'),
    ('s09-auth-guards', 'Bearer is scoped, guards protect routes', 'Bearer 限域，守卫护路由', 'core/auth.service.ts',
     'The interceptor attaches Bearer only to our own API prefix and clears the session on a protected 401. Guards protect the account and destination routes.',
     '拦截器只给自家 API 前缀附加 Bearer，受保护的 401 会清空会话；守卫保护账户与目的地路由。'),
    ('s10-remote', 'Loading, ready and error are one helper', '三种状态一个 helper', 'core/remote.ts',
     'One helper produces loading, ready and recoverable error states, so every page fails the same way.',
     '一个 helper 产出加载、就绪和可恢复错误三种状态，所以每个页面失败方式一致。'),
]


def new_slide(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = DARK
    return slide


def footer(slide):
    box = slide.shapes.add_textbox(Inches(0.55), Inches(7.08), Inches(12.2), Inches(0.28)).text_frame
    box.text = FOOTER
    box.paragraphs[0].font.size = Pt(10)
    box.paragraphs[0].font.color.rgb = MUTED


def text_slide(prs, title_zh, title_en, blocks, notes):
    slide = new_slide(prs)
    head = slide.shapes.add_textbox(Inches(0.55), Inches(0.3), Inches(12.2), Inches(0.5)).text_frame
    head.text = f'{title_zh} / {title_en}'
    head.paragraphs[0].font.size = Pt(26)
    head.paragraphs[0].font.bold = True
    head.paragraphs[0].font.color.rgb = INK
    head.paragraphs[0].font.name = 'Helvetica Neue'
    body = slide.shapes.add_textbox(Inches(0.55), Inches(1.05), Inches(12.2), Inches(5.9))
    body.word_wrap = True
    frame = body.text_frame
    frame.word_wrap = True
    first = True
    for label, text, color, size in blocks:
        paragraph = frame.paragraphs[0] if first else frame.add_paragraph()
        first = False
        if label:
            run = paragraph.add_run()
            run.text = label + '\n'
            run.font.size = Pt(size - 2)
            run.font.bold = True
            run.font.color.rgb = ACCENT
            run.font.name = 'Helvetica Neue'
        run = paragraph.add_run()
        run.text = text
        run.font.size = Pt(size)
        run.font.color.rgb = color
        run.font.name = 'PingFang SC' if CJK.search(text) else 'Helvetica Neue'
        paragraph.space_after = Pt(10)
    footer(slide)
    slide.notes_slide.notes_text_frame.text = notes


def code_slide(prs, name, title, title_zh, where, note, note_zh):
    slide = new_slide(prs)
    head = slide.shapes.add_textbox(Inches(0.55), Inches(0.16), Inches(12.2), Inches(0.45)).text_frame
    head.text = title
    head.paragraphs[0].font.size = Pt(20)
    head.paragraphs[0].font.bold = True
    head.paragraphs[0].font.color.rgb = INK
    head.paragraphs[0].font.name = 'Helvetica Neue'
    zh = slide.shapes.add_textbox(Inches(0.55), Inches(0.60), Inches(12.2), Inches(0.3)).text_frame
    zh.text = title_zh
    zh.paragraphs[0].font.size = Pt(13)
    zh.paragraphs[0].font.color.rgb = ACCENT
    zh.paragraphs[0].font.name = 'PingFang SC'
    sub = slide.shapes.add_textbox(Inches(0.55), Inches(0.88), Inches(12.2), Inches(0.26)).text_frame
    sub.text = where
    sub.paragraphs[0].font.size = Pt(10)
    sub.paragraphs[0].font.color.rgb = MUTED
    sub.paragraphs[0].font.name = 'Menlo'
    picture = slide.shapes.add_picture(str(CROPS / f'{name}.png'), Inches(0.55), Inches(1.2), width=Inches(12.23))
    if picture.height > Inches(5.65):
        ratio = Inches(5.65) / picture.height
        picture.height = Inches(5.65)
        picture.width = int(picture.width * ratio)
        picture.left = int((prs.slide_width - picture.width) / 2)
    footer(slide)
    slide.notes_slide.notes_text_frame.text = f'{note}\n\n中文对照：{note_zh}'


def build():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    text_slide(prs, 'CW2 视频稿件', 'Video script',
               [('时长 / Length', '目标 4:50，上限 5:00 / Target 4:50, limit 5:00', INK, 18),
                ('结构 / Structure', '自我介绍 → 界面简介 → 浏览器演示 0:00–2:45 → 代码讲解 2:45–4:35 → 证据与结尾 4:35–4:50', INK, 16),
                ('学生 / Student', FOOTER, MUTED, 14)],
               '开口前静音 3 秒，先念自我介绍。')

    text_slide(prs, '自我介绍', 'About me',
               [('中文', '大家好，我是赖博文，英文名 Bowen LAI，学号 B01089110。COM661 CW2 是个人作业，前端部分由我独立完成：Angular 应用、认证与管理员功能、文档和测试。这个视频分三部分：界面与实时演示、代码讲解、测试证据。', INK, 16),
                ('English', 'Hello, I am Bowen LAI, student number B01089110. COM661 CW2 is individual work; I built the Angular application, its authentication and administrator features, and the documentation and tests. This video has three parts: the interface with a live demo, the code walkthrough, and the testing evidence.', INK, 16)],
               'Speak: "Hello, I am Bowen LAI, student number B01089110. COM661 CW2 is individual work; I built the Angular application, its authentication and administrator features, and the documentation and tests."\n中文：这一页约 10 秒，念完直接进界面。')

    text_slide(prs, '界面简介', 'The interface',
               [('中文', '五个主页面：Explore（组合筛选与照片卡片）、Cities（城市列表与附近搜索）、Compare（最多三个地点并排）、Rating insights（排行榜与逐期趋势）、Account 与 Destination desk（账户设置、管理员目的地台、账户目录、审计）。顶部导航固定，登录后显示身份入口。视觉上苔绿与奶油配色、圆角字体、明信片式卡片，照片全部本地托管并附授权记录。', INK, 15),
                ('English', 'Five pages: Explore (combined filters with photo cards), Cities (list and nearby search), Compare (up to three places side by side), Rating insights (rankings and a period trend), and Account with the administrator Destination desk. A persistent top bar carries navigation and the account entry. Moss green on cream, rounded type, postcard cards, and locally hosted photographs with recorded licences.', INK, 15)],
               '这一页不录进视频，只用于定位页面。')

    text_slide(prs, '演示一：检索、翻页、准备对比', 'Demo 1 · discovery, paging, shortlist  (0:24–1:12)',
               [('中文操作', '打开 /explore → 国家选 Japan（50 条 / 5 页）→ 翻到第 2 页 → 输入 museum 收窄到 10 条 → 点三次 Compare。', INK, 14),
                ('Steps', 'Open /explore, choose country Japan (fifty results, five pages), go to page two, type museum to narrow to ten, then click Compare on three cards.', INK, 14),
                ('English（照读）', 'This is Travel Ratings, an Angular front end for the CW1 Flask and MongoDB API. Discovery combines name, country, category, rating, access and ordering, and each card shows a licensed photograph matched to its place. Pagination keeps the same query state; typing narrows the set after three hundred milliseconds, and a late response cannot replace a newer one. Three places go into the shortlist here.', INK, 14),
                ('中文对照', '这是 Travel Ratings，CW1 Flask 与 MongoDB 接口的 Angular 前端。检索支持名称、国家、分类、评分、无障碍与排序，每张卡片显示与该地点匹配的授权照片。翻页保留同一查询状态；输入在 300 毫秒后收窄结果，迟到的响应不会覆盖新结果。三个地点在这里加入对比名单。', MUTED, 13)],
               'Speak the English paragraph; hold each step about two seconds.\n中文提示：每步停两秒；先翻页再收窄，最后点三次 Compare。')

    text_slide(prs, '演示二：详情、评论、回复、对比、洞察', 'Demo 2 · detail, reviews, replies, comparison, insights  (1:12–2:24)',
               [('中文操作', '打开一个地点 → 指星级分布 → 用 alice 登录 → 写评论提交 → 编辑改星级保存 → 展开 Replies 发一条回复 → 点 helpful 两次 → 打开 /compare → 打开 /insights 并展开趋势表。', INK, 14),
                ('Steps', 'Open a place, point at the star distribution, sign in as alice, submit a review, edit it and save, post a reply, toggle helpful, open /compare, then /insights with one category and the trend table.', INK, 14),
                ('English（照读）', 'The detail page puts rating evidence next to the contribution. A new review submits with POST; editing loads the review with its ETag and sends that version in If-Match, so someone else\u2019s change is rejected instead of overwritten. Replies are paginated and their author can edit or delete them; helpful votes are idempotent. Comparison reloads the three records, and the trend chart maps the API averages with the same values in a table.', INK, 14),
                ('中文对照', '详情页把评分证据放在贡献入口旁边。新评论用 POST；编辑时读取评论与 ETag，再用 If-Match 发送，别人的改动会被拒绝而不是被覆盖。回复分页加载、作者可改可删，点赞幂等。对比页重新拉取三个地点，趋势图与表格使用同一组接口数值。', MUTED, 13)],
               'Keep the ETag sentence intact; it is the evidence for conditional writes.\n中文提示：ETag 那句不要省；点赞点两次展示幂等。')

    text_slide(prs, '演示三：管理员用户管理', 'Demo 3 · administrator account management  (2:24–2:45)',
               [('中文操作', 'admin 登录 → Destination desk → Accounts → 把某会员改为 admin，再改回 user → 停用、再恢复 → 未登录窗口访问 /manage，展示被挡回。', INK, 14),
                ('Steps', 'Sign in as admin, open Destination desk, Accounts: change a member to admin and back, deactivate and restore, then open /manage in a signed-out window.', INK, 14),
                ('English（照读）', 'Administrators change a role and suspend or restore an account through one PATCH. The server refuses self-change and the removal of the last administrator. A visitor who types the management URL is turned away by the guard.', INK, 14),
                ('中文对照', '管理员通过一个 PATCH 改角色、停用或恢复账号；服务端拒绝改自己，也拒绝移除最后一个管理员。未登录访问管理地址会被路由守卫挡回。', MUTED, 13)],
               'Show the refusal, not only the success.\n中文提示：一定要展示被拒绝的画面。')

    for item in CODE_SLIDES:
        code_slide(prs, *item)

    text_slide(prs, '证据与结尾', 'Evidence and close  (4:35–4:50)',
               [('中文', '切到 Testing Summary 第一页，再切回应用。', INK, 15),
                ('English（照读）', 'All forty-two endpoint combinations are exercised from the interface, with forty-two browser scenarios and thirty-eight unit tests recorded beside the code.', INK, 15),
                ('中文对照', '全部 42 个接口组合都由界面触发，并记录了 42 个浏览器场景与 38 个单测。', MUTED, 14)],
               'End on a full stop.\n中文提示：说完这句就结束，不要再加总结句。')

    text_slide(prs, '录制检查', 'Before you export',
               [('时长', '≤ 5:00，目标 4:50，全程有声。 / Under five minutes, aim for 4:50, voice throughout.', INK, 14),
                ('必须出现', '自我介绍、翻页成功、结果收窄、三个地点进对比、评论增改删、管理员改角色/停用/恢复、未登录访问 /manage 被挡。 / Self-introduction, paging, narrowing, three places entering comparison, review create/edit/delete, role change with suspend and restore, and the guarded route.', INK, 14),
                ('代码段', '播放本 PPT 演示者视图，照备注念，不额外念文件路径。 / Present this deck and read the notes; do not read file paths.', INK, 14),
                ('导出', '命名 B01089110_Bowen_LAI_CW2_Video.mp4，放入 cw2/final_submission/。 / Export and place it in cw2/final_submission/.', INK, 14)],
               'Run the deck once end to end before recording.\n中文提示：录之前完整走一遍本 PPT。')

    OUT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT)
    print(f'saved {OUT.name}: {len(prs.slides.__iter__.__self__._sldIdLst)} slides, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    build()
