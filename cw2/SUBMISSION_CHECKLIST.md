# CW2 提交清单（2026-12-09）

上传目录：`cw2/final_submission/`。10 件，合计 153 MB（上限 200 MB）。所有文件名带 `B01089110_Bowen_LAI_CW2_` 前缀，页眉页脚也带姓名学号。

## 逐件状态

| 顺序 | 文件 | spec 对应项 | 状态 |
|---:|---|---|---|
| 1 | B01089110_Bowen_LAI_CW2_Frontend_Code.zip | 前端代码 ZIP（无 node_modules，含 package.json） | 就绪 |
| 2 | B01089110_Bowen_LAI_CW2_Video.mp4 | 5 分钟视频（自我介绍 + 界面 + 演示 + 代码走查 + 证据） | 就绪（4:54，1920×1080，89.7 MB，有旁白） |
| 3 | B01089110_Bowen_LAI_CW2_Code_Listing.pdf | 开发/修改文件代码清单 | 就绪（156 页，47 个文件） |
| 4 | B01089110_Bowen_LAI_CW2_API_Endpoints_Summary.pdf | 端点摘要 + 自 CW1 的改动 | 就绪（42/42：41 个 CW1 端点 + 1 个管理员账户更新） |
| 5 | B01089110_Bowen_LAI_CW2_Testing_Summary.pdf | 测试总结 | 就绪（42 场景 + 39 单测 + 无障碍） |
| 6 | B01089110_Bowen_LAI_CW2_Application_Documentation.pdf | 应用文档 | 就绪 |
| 7 | B01089110_Bowen_LAI_CW2_Self_Assessment.xlsx | 填写的官方自评表 | 就绪（合计 93.5） |
| 8 | B01089110_Bowen_LAI_CW2_Design_and_Development.pdf | 设计开发文档（算法、选择理由、替代方案） | 就绪 |
| 9 | B01089110_Bowen_LAI_CW2_AI_Conversation_Appendix.pdf | AI 对话记录（prompts + responses） | 就绪 |
| 可选 | B01089110_Bowen_LAI_CW2_Runtime_Support.zip | 运行复现用的 CW1 API 与隔离脚本 | 就绪；后端无法自行启动时提交它 |

## 上传前 5 分钟检查

1. 视频已就位：`B01089110_Bowen_LAI_CW2_Video.mp4`，4:54、1080p、有声音。
2. 双击打开 xlsx，确认 J6/J8/J10/J12/J14 分别为 9.5 / 9.5 / 9.5 / 9 / 9，C16 显示 93.5。
3. 随机打开两份 PDF，确认页眉为 `COM661 CW2 · Bowen LAI · B01089110 · 6 December 2026`。
4. 解压前端 ZIP 到空目录，`npm ci && npm run build` 能通过（可选，证据已在包内）。
5. 截止时间：spec 写 12/11 12:00；Blackboard 显示 12/12 02:00（北京时间）。按早的算。

## 不要上传

- `cw2/deliverables/` 里的 README.md、FILE_MANIFEST.json、05_Self_Assessment_Draft.pdf、未填写的原始 xlsx、CW2_Working_Package_No_Video.zip
- `cw2/docs/` 里的中文内部笔记（07–10、工作交接）
- 任何 `.DS_Store`
