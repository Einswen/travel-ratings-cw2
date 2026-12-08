"""Build the CW2 video deck as a spoken script: text pages first, then complete code blocks.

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

PAGES = [
    ('CW2 视频稿件', 'Video script', [
        ('时长 / Length', '目标 4:50，上限 5:00 / Target 4:50, limit 5:00', INK, 18),
        ('结构 / Structure', '自我介绍 → 界面 → 实时演示 0:00–2:55 → 代码 2:55–4:35 → 证据与结尾 4:35–4:50', INK, 16),
        ('学生 / Student', FOOTER, MUTED, 14),
    ], '开口前静音 3 秒，先念自我介绍；每个部分之间用过渡句接上。'),

    ('自我介绍', 'About me', [
        ('English（照读）', "Hi, I'm Bowen LAI, student number B01089110. In this video I'll show the Angular front end I built for COM661 CW2, then walk through the code behind its riskiest parts.", INK, 16),
        ('中文', '大家好，我是赖博文，学号 B01089110。这个视频我先展示为 COM661 CW2 做的 Angular 前端，再讲其中最难处理的几段代码。', MUTED, 14),
    ], "Say the English paragraph, then move straight into the interface."),

    ('界面', 'The interface', [
        ('English（照读）', "Let me start with what you see. Everything begins on Explore: one search box, a row of filters, and place cards with their own photographs. The top bar leads to Cities, Compare, Rating insights, and your account. The cards are meant to read like postcards, with the rating as a stamp.", INK, 15),
        ('中文', '先说界面上有什么。一切都从 Explore 页开始：一个搜索框、一排筛选、以及每张都带照片的地点卡片。顶栏可以进 Cities、Compare、Rating insights，登录后还有账户页。苔绿与奶油配色是刻意的：卡片像明信片，评分像邮戳，而不是页面里最吵的元素。', MUTED, 13),
    ], 'Stay on Explore while you say this.'),

    ('演示一：检索与翻页', 'Demo 1 · searching and paging', [
        ('English（照读）', "Now let me use it. I'll choose Japan, which gives fifty places over five pages, and scroll through them. Next, page two. As you can see, the address bar carries the whole query, so this link reproduces the result. Now I'll type museum, and the set narrows to ten. Before I leave, I'll add three places to the comparison list.", INK, 15),
        ('中文', '现在实际用一下。国家选 Japan，得到 50 个地点、5 页，先滚一遍结果。接下来翻到第 2 页。可以看到地址栏带着完整查询，把链接发别人也能看到同样结果。然后我在搜索框输入 museum，结果收窄到 10 条。离开这一页前，我把三个地点加入对比名单。', MUTED, 13),
    ], 'Hold two seconds after "page two" so the grid visibly changes.'),

    ('演示二：详情、评论、回复、对比、洞察', 'Demo 2 · detail, reviews, comparison, insights', [
        ('English（照读）', "Let me open one of these places. This is the detail page, with the rating distribution beside the form that adds to it. I'll sign in as alice, and the app returns me here. I'll submit a review, then edit it, so you can see the version check. Below it are replies: I'll add one, then click helpful twice. Next, the comparison page reloads all three records. Finally, insights: a thresholded ranking, and a trend chart with the same numbers in a table.", INK, 14),
        ('中文', '打开其中一个地点。这是详情页，评分分布就放在添加评论的表单旁边。用 alice 登录后，应用把我带回这个地点。我先提交一条评论，再编辑它，让你看到版本检查生效。评论下面是回复，我加一条，再点两次 helpful，说明第二次点击不会重复计数。接着切到对比页，它会重新拉取三个地点；最后是洞察页：带最低评论数阈值的排行榜，以及数值同时出现在表格里的趋势图。', MUTED, 12.5),
    ], 'Say "and then edit it" only after the new review appears.'),

    ('演示三：管理员', 'Demo 3 · the administrator side', [
        ('English（照读）', "Now the administrator side. I'll sign in as admin and open the Destination desk. Here I can change this member's role, then suspend and restore them, all through one endpoint. To show the guard, I'll open the management URL signed out: the route turns me away, and the API would answer 403 anyway.", INK, 14),
        ('中文', '现在是管理员部分。用 admin 登录，打开 Destination desk，也就是管理页。这里可以改这个会员的角色，也可以停用再恢复，全部走同一个接口。为了展示守卫，我在未登录窗口直接打开管理地址：路由会把我挡走，就算绕过界面，接口也会返回 403。', MUTED, 12.5),
    ], 'Show the refusal frame for at least three seconds.'),
]

CODE = [
    ('c1-explore-stream', 'How a URL becomes a request', 'pages/explore.ts',
     "Let me move to the code, starting with the discovery state in explore.ts. This block turns the query string into one stream: every route change is parsed, switchMap replaces the request in flight, and scan keeps the last good page on screen while the next loads. That is why a slow response cannot overwrite a newer search."),
    ('c2-api-conditional', 'Conditional writes in one place', 'core/api.service.ts',
     "Next, the API service. Every mutation goes through this service, and this is the review update: the key line is If-Match, which carries the version the user read, so a concurrent save gets 412 instead of being overwritten."),
    ('c3-review-save', 'A save that survives a conflict', 'shared/review-editor.ts',
     "Then the review editor, and this is the whole save method. It refuses to run twice, chooses create or update, and on failure keeps the draft and records whether the error was a version conflict."),
    ('c4-admin-account', 'The administrator update', 'pages/manage.ts',
     "After that, the administrator update. One private method carries both the role change and suspend or restore, so busy state, errors and the refresh behave the same."),
    ('c5-photo-fallback', 'The photograph chain', 'shared/travel-photo.ts',
     "Now the photograph chain. The directive holds an ordered candidate list and steps to the next on each load error: place, then city, then category cover, without restarting when Angular re-renders."),
    ('c6-auth-session', 'Session and route guards', 'core/auth.service.ts',
     "Finally, authentication. Restore asks the API who the token belongs to instead of trusting storage, and the interceptor attaches Bearer only to our own API prefix; a protected 401 clears the session, and the guards redirect."),
]

CLOSING = ('证据与结尾', 'Evidence and close', [
    ('English（照读）', "Before I finish, the evidence: forty-two endpoint combinations from the interface, forty-two browser scenarios and thirty-nine unit tests, all beside the code.", INK, 15),
    ('中文', '最后是证据：记录下来的运行覆盖了界面上全部 42 个接口组合、42 个浏览器场景和 39 个单测，都放在代码旁边。这就是本次提交。', MUTED, 13),
], 'End on a full stop.')

CHECKS = ('录制检查', 'Before you export', [
    ('时长', '≤ 5:00，目标 4:50，全程有声。 / Under five minutes, aim for 4:50, voice throughout.', INK, 14),
    ('必须出现', '自我介绍、翻页、收窄、三个地点进对比、评论增改、回复与点赞、管理员改角色/停用/恢复、未登录被挡住。 / Self-introduction, paging, narrowing, three places in comparison, review create and edit, replies and votes, role change with suspend and restore, and the guarded route.', INK, 14),
    ('代码段', '播放本 PPT 演示者视图，照备注念；代码页只有英文，不加中文。 / Present this deck and read the notes; the code pages stay English-only.', INK, 14),
    ('导出', '命名 B01089110_Bowen_LAI_CW2_Video.mp4，放入 cw2/final_submission/。 / Export and place it in cw2/final_submission/.', INK, 14),
], 'Run the deck once end to end before recording.')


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
    box.paragraphs[0].font.name = 'Helvetica Neue'


def text_slide(prs, title_zh, title_en, blocks, notes):
    slide = new_slide(prs)
    head = slide.shapes.add_textbox(Inches(0.55), Inches(0.3), Inches(12.2), Inches(0.5)).text_frame
    head.text = f'{title_zh} / {title_en}' if title_zh else title_en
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


def code_slide(prs, name, title, where, note):
    slide = new_slide(prs)
    head = slide.shapes.add_textbox(Inches(0.55), Inches(0.22), Inches(12.2), Inches(0.45)).text_frame
    head.text = title
    head.paragraphs[0].font.size = Pt(20)
    head.paragraphs[0].font.bold = True
    head.paragraphs[0].font.color.rgb = INK
    head.paragraphs[0].font.name = 'Helvetica Neue'
    sub = slide.shapes.add_textbox(Inches(0.55), Inches(0.68), Inches(12.2), Inches(0.26)).text_frame
    sub.text = where
    sub.paragraphs[0].font.size = Pt(11)
    sub.paragraphs[0].font.color.rgb = MUTED
    sub.paragraphs[0].font.name = 'Menlo'
    picture = slide.shapes.add_picture(str(CROPS / f'{name}.png'), Inches(0.55), Inches(1.05), width=Inches(12.23))
    if picture.height > Inches(5.85):
        ratio = Inches(5.85) / picture.height
        picture.height = Inches(5.85)
        picture.width = int(picture.width * ratio)
        picture.left = int((prs.slide_width - picture.width) / 2)
    footer(slide)
    slide.notes_slide.notes_text_frame.text = note


def build():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    text_slide(prs, *PAGES[0])
    text_slide(prs, *PAGES[1])
    text_slide(prs, *PAGES[2])
    text_slide(prs, *PAGES[3])
    text_slide(prs, *PAGES[4])
    text_slide(prs, *PAGES[5])
    for item in CODE:
        code_slide(prs, *item)
    text_slide(prs, *CLOSING)
    text_slide(prs, *CHECKS)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT)
    print(f'saved {OUT.name}: {len(prs.slides._sldIdLst)} slides, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    build()
