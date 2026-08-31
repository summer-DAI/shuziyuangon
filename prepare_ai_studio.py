#!/usr/bin/env python3
"""从当前单文件 Demo 生成 Google AI Studio 可上传的轻量文件包。"""

import re
import shutil
from pathlib import Path


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "营销数字员工mvp0826.html"
OUT = ROOT / "上传给AIStudio"

VENDOR_AND_DATA = re.compile(
    r"<script>/\*!\s*xlsx\.js.*?</script>\s*"
    r"<script>.*?</script>\s*"
    r"<script>window\.__EMBEDDED_REPORT_B64__\s*=.*?</script>\s*",
    re.DOTALL,
)
APP_SCRIPT = re.compile(
    r"<script>(/\*\s*=+\s*\n\s*营销数字员工.*?</script>)",
    re.DOTALL,
)


def main() -> None:
    source = SOURCE.read_text(encoding="utf-8")

    app_match = APP_SCRIPT.search(source)
    if not app_match:
        raise SystemExit("未找到主应用脚本，停止生成。")

    app = app_match.group(1).removesuffix("</script>")
    index = source[: app_match.start()] + source[app_match.end() :]
    index, removed = VENDOR_AND_DATA.subn("", index, count=1)
    if removed != 1:
        raise SystemExit("未能完整移除内嵌依赖，停止生成。")

    index = index.replace(
        "</head>",
        '<script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>\n'
        "</head>",
        1,
    )
    index = index.replace("</body>", '<script src="app.js"></script>\n</body>', 1)
    index = re.sub(
        r"<title>.*?</title>",
        "<title>营销数字员工 · AI Studio 复现版</title>",
        index,
        count=1,
    )

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "reports").mkdir(parents=True, exist_ok=True)
    (OUT / "index.html").write_text(index, encoding="utf-8")
    (OUT / "app.js").write_text(app.rstrip() + "\n", encoding="utf-8")

    for name in ("dafeixin.html", "dafeixin-review.html"):
        shutil.copy2(ROOT / "reports" / name, OUT / "reports" / name)

    print("AI Studio 上传包已更新：")
    for path in (
        OUT / "index.html",
        OUT / "app.js",
        OUT / "reports" / "dafeixin.html",
        OUT / "reports" / "dafeixin-review.html",
    ):
        print(f"- {path.relative_to(ROOT)} ({path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
