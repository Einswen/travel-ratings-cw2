/** Render the Chinese translation set from cw2/docs_zh into cw2/final_submission_zh. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { marked } from '/Users/einswen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/marked/lib/marked.esm.js';
import { chromium } from '/Users/einswen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = path.join(root, 'docs_zh');
const output = path.join(root, 'final_submission_zh');
const stamp = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' }).format(new Date());
await fs.mkdir(output, { recursive: true });

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const style = `
@page { size: A4; margin: 19mm 16mm 19mm; }
*{box-sizing:border-box}body{font:10.4pt/1.6 'PingFang SC','Hiragino Sans GB',Arial,sans-serif;color:#182131;margin:0;background:#fff}
h1{font-size:24pt;line-height:1.2;letter-spacing:-.3pt;margin:0 0 16pt;color:#243a78}h2{font-size:15pt;line-height:1.3;margin:22pt 0 9pt;break-after:avoid}h3{font-size:11.5pt;margin:15pt 0 6pt;break-after:avoid}
p{margin:0 0 9pt;orphans:3;widows:3}ul,ol{padding-left:18pt;margin:8pt 0 12pt}li{margin-bottom:5pt}a{color:#243a78;text-decoration:none;overflow-wrap:anywhere}
table{border-collapse:collapse;width:100%;font-size:8.4pt;line-height:1.45;margin:12pt 0 17pt;table-layout:fixed}th,td{border:1px solid #cdd3df;padding:6pt;vertical-align:top;overflow-wrap:anywhere}th{background:#edf0f8;text-align:left;font-weight:700}thead{display:table-header-group}tr{break-inside:avoid}
code{font-family:Menlo,monospace;font-size:.88em;overflow-wrap:anywhere}pre{font:7.2pt/1.42 Menlo,monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f5f8;padding:10pt;margin:10pt 0;tab-size:2}blockquote{border:1px solid #cdd3df;padding:10pt;margin:12pt 0}img{max-width:100%}.meta{font-size:8pt;color:#596373;margin-bottom:20pt}
`;
const chromiumPath = process.env.CHROMIUM_PATH || path.join(os.homedir(), 'Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const browser = await chromium.launch({ headless: true, executablePath: chromiumPath });
const page = await browser.newPage();

const jobs = [
  ['01_设计开发', 'B01089110_Bowen_LAI_CW2_Design_and_Development_中文'],
  ['02_接口端点摘要', 'B01089110_Bowen_LAI_CW2_API_Endpoints_Summary_中文'],
  ['03_应用文档', 'B01089110_Bowen_LAI_CW2_Application_Documentation_中文'],
  ['04_测试总结', 'B01089110_Bowen_LAI_CW2_Testing_Summary_中文'],
];

for (const [source, name] of jobs) {
  const markdown = await fs.readFile(path.join(docs, source + '.md'), 'utf8');
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${escape(name)}</title><style>${style}</style><body><div class="meta">COM661 CW2 · Bowen LAI · B01089110 · ${stamp} · 中文译本</div>${marked.parse(markdown)}</body></html>`;
  await page.setContent(html, { waitUntil: 'load' });
  await page.emulateMedia({ media: 'print' });
  const overflow = await page.evaluate(() => [...document.querySelectorAll('table,pre')].filter(el => el.scrollWidth > el.clientWidth + 2).length);
  if (overflow) throw new Error(`${name}: ${overflow} overflowing tables/code blocks`);
  await page.pdf({ path: path.join(output, name + '.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;font:8px Arial;color:#697386;padding:0 16mm;display:flex;justify-content:space-between"><span>Bowen LAI · B01089110 · Travel Ratings CW2 · 中文译本</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>', margin: { top: '19mm', right: '16mm', bottom: '19mm', left: '16mm' } });
  console.log('已生成', name + '.pdf');
}
await browser.close();
