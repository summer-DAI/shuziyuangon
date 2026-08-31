#!/usr/bin/env python3
"""打包纯离线单文件：营销数字员工mvp0826.html"""
import base64
import json
import re
from pathlib import Path

DEMO = Path(__file__).resolve().parents[1]
OUT = Path(__file__).resolve().parents[3] / "营销数字员工mvp0826.html"

CDN_XLSX = re.compile(
    r'<script\s+src="https://cdn\.jsdelivr\.net/npm/xlsx[^"]*"></script>\s*',
    re.I,
)
CDN_ECHARTS = re.compile(
    r'<script\s+src="https://cdn\.jsdelivr\.net/npm/echarts[^"]*"></script>\s*',
    re.I,
)

EMBED_BLOCK = """
  const EMBEDDED_REPORT_B64 = window.__EMBEDDED_REPORT_B64__ || null;
  const EMBEDDED_REPORT_BLOB_URLS = {};
  function b64ToUtf8(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  function getEmbeddedReportHtml(embedKey) {
    if (!EMBEDDED_REPORT_B64 || !EMBEDDED_REPORT_B64[embedKey]) return null;
    try { return b64ToUtf8(EMBEDDED_REPORT_B64[embedKey]); } catch (e) { return null; }
  }
  function getEmbeddedReportBlobUrl(embedKey) {
    if (!getEmbeddedReportHtml(embedKey)) return null;
    if (!EMBEDDED_REPORT_BLOB_URLS[embedKey]) {
      EMBEDDED_REPORT_BLOB_URLS[embedKey] = URL.createObjectURL(
        new Blob([getEmbeddedReportHtml(embedKey)], { type: 'text/html;charset=utf-8' })
      );
    }
    return EMBEDDED_REPORT_BLOB_URLS[embedKey];
  }
  function getReportEmbedKey(res) {
    const key = res?.presetDataset || State.presetDataset || 'dafeixin';
    return res?.reportType === 'review' ? key + '-review' : key;
  }
"""

OLD_BUILD = """  function buildReportIframeHtml(file, opts) {
    opts = opts || {};
    const title = opts.title || (opts.reportType === 'review' ? '投后复盘报告' : '营销策略报告');
    return `<div class="report-pane-frame-wrap"><iframe data-resizable src="${escapeHtml(file)}" title="${escapeHtml(title)}" style="width:100%;min-height:640px;height:640px;border:none;background:#f5f7fb;display:block;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.08);"></iframe></div>`;
  }"""

NEW_BUILD = """  function buildReportIframeHtml(file, opts) {
    opts = opts || {};
    const title = opts.title || (opts.reportType === 'review' ? '投后复盘报告' : '营销策略报告');
    let src = file;
    const embedKey = opts.embedKey;
    if (embedKey && EMBEDDED_REPORT_B64) {
      const blobUrl = getEmbeddedReportBlobUrl(embedKey);
      if (blobUrl) src = blobUrl;
    }
    return `<div class="report-pane-frame-wrap"><iframe data-resizable src="${escapeHtml(src)}" title="${escapeHtml(title)}" style="width:100%;min-height:640px;height:640px;border:none;background:#f5f7fb;display:block;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.08);"></iframe></div>`;
  }"""

OLD_RENDER = """      container.innerHTML = buildReportIframeHtml(file, {
        reportType: res.reportType,
        title: getReportTitle(res)
      });"""

NEW_RENDER = """      container.innerHTML = buildReportIframeHtml(file, {
        reportType: res.reportType,
        title: getReportTitle(res),
        embedKey: EMBEDDED_REPORT_B64 ? getReportEmbedKey(res) : null
      });"""

OLD_LOAD_SAMPLE = """  async function loadSampleData() {
    try {
      toast('正在加载示例数据…');
      const res = await fetch('data/sample_data.json');
      if (!res.ok) throw new Error('示例数据加载失败');
      const rows = await res.json();
      setLoadedData(rows, { name: 'oppo vivo 手机策略数据 0717.xlsx', size: 1790368, source: '示例数据' });
      toast('示例数据加载成功（' + rows.length + ' 行）', 'success');
    } catch (e) {
      toast('示例数据加载失败：' + e.message, 'error');
      console.error(e);
    }
  }"""

NEW_LOAD_SAMPLE = """  async function loadSampleData() {
    toast('离线版未内置示例数据，请使用营销策略专家或上传 Excel', 'error');
  }"""


def patch_app(app: str) -> str:
    marker = "  const ALL_SHOPS = BRAND_SHOPS.slice();"
    if marker not in app:
        raise SystemExit("marker not found in app.js")
    app = app.replace(marker, EMBED_BLOCK + "\n" + marker, 1)
    if OLD_BUILD not in app:
        raise SystemExit("buildReportIframeHtml block not found")
    app = app.replace(OLD_BUILD, NEW_BUILD, 1)
    if OLD_RENDER not in app:
        raise SystemExit("renderReportContent block not found")
    app = app.replace(OLD_RENDER, NEW_RENDER, 1)
    if OLD_LOAD_SAMPLE in app:
        app = app.replace(OLD_LOAD_SAMPLE, NEW_LOAD_SAMPLE, 1)
    return app


def main() -> None:
    index = (DEMO / "index.html").read_text(encoding="utf-8")
    app = patch_app((DEMO / "app.js").read_text(encoding="utf-8"))
    xlsx = (DEMO / "vendor/xlsx.full.min.js").read_text(encoding="utf-8")
    echarts = (DEMO / "vendor/echarts.min.js").read_text(encoding="utf-8")

    reports = {
        "dafeixin": (DEMO / "reports/dafeixin.html").read_text(encoding="utf-8"),
        "dafeixin-review": (DEMO / "reports/dafeixin-review.html").read_text(encoding="utf-8"),
    }

    index = re.sub(r"<title>.*?</title>", "<title>营销数字员工mvp0826</title>", index, count=1)
    index = CDN_XLSX.sub("", index)
    index = CDN_ECHARTS.sub("", index)
    index = index.replace("<script src=\"app.js\"></script>", "")

    b64_map = {k: base64.b64encode(v.encode("utf-8")).decode("ascii") for k, v in reports.items()}
    embed_json = json.dumps(b64_map, ensure_ascii=False)

    bundle = index.rstrip()
    if not bundle.endswith("</html>"):
        bundle += "\n"
    inject = f"""
<script>{xlsx}</script>
<script>{echarts}</script>
<script>window.__EMBEDDED_REPORT_B64__ = {embed_json};</script>
<script>{app}</script>
"""
    bundle = bundle.replace("</body>", inject + "</body>", 1)
    OUT.write_text(bundle, encoding="utf-8")
    size_mb = OUT.stat().st_size / (1024 * 1024)
    print(f"Written {OUT}")
    print(f"Size: {size_mb:.2f} MB (offline, no CDN)")


if __name__ == "__main__":
    main()
