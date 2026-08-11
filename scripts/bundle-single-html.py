#!/usr/bin/env python3
"""Bundle index.html + app.js + data/reports into one standalone HTML file."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = Path.home() / "Desktop" / "营销数字员工v3.html"


def js_string(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def build_embedded_assets() -> str:
    sample_path = ROOT / "data" / "sample_data.json"
    iqoo_path = ROOT / "reports" / "iqoo.html"
    fangtai_path = ROOT / "reports" / "fangtai.html"

    with sample_path.open("r", encoding="utf-8") as f:
        sample_data = json.load(f)
    iqoo_html = iqoo_path.read_text(encoding="utf-8")
    fangtai_html = fangtai_path.read_text(encoding="utf-8")

    assets = {
        "data/sample_data.json": sample_data,
        "reports/iqoo.html": iqoo_html,
        "reports/fangtai.html": fangtai_html,
    }
    payload = json.dumps(assets, ensure_ascii=False).replace("<", "\\u003c")
    return "const EMBEDDED_ASSETS = " + payload + ";\n"


def patch_app_js(source: str) -> str:
    preamble = build_embedded_assets() + r"""
  const __origFetch__ = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.includes('sample_data.json')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(EMBEDDED_ASSETS['data/sample_data.json'])
      });
    }
    return __origFetch__(input, init);
  };

  function __reportBlobUrl__(file) {
    const html = EMBEDDED_ASSETS[file] || '';
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    return URL.createObjectURL(blob);
  }
"""

    source = source.replace(
        "(function () {\n  'use strict';",
        "(function () {\n  'use strict';\n" + preamble,
        1,
    )

    old_iframe = """function buildReportIframeHtml(file) {
    return `<div class="report-pane-frame-wrap"><iframe data-resizable src="${file}" style="width:100%;min-height:640px;height:640px;border:none;background:#fff;display:block;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.08);"></iframe></div>`;
  }"""

    new_iframe = """function buildReportIframeHtml(file) {
    const src = __reportBlobUrl__(file);
    return `<div class="report-pane-frame-wrap"><iframe data-resizable src="${src}" style="width:100%;min-height:640px;height:640px;border:none;background:#fff;display:block;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.08);"></iframe></div>`;
  }"""

    if old_iframe not in source:
        raise SystemExit("buildReportIframeHtml pattern not found in app.js")
    source = source.replace(old_iframe, new_iframe, 1)
    return source


def main() -> None:
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    app_js = patch_app_js((ROOT / "app.js").read_text(encoding="utf-8"))

    marker = '<script src="app.js"></script>'
    if marker not in index_html:
        raise SystemExit("app.js script tag not found in index.html")
    index_html = index_html.replace(
        marker,
        f"<script>\n{app_js}\n</script>",
        1,
    )

    OUT.write_text(index_html, encoding="utf-8")
    size_mb = OUT.stat().st_size / (1024 * 1024)
    print(f"Wrote {OUT} ({size_mb:.1f} MB)")


if __name__ == "__main__":
    main()
