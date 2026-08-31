# 营销数字员工 · AI Studio 复现包

该目录由项目根目录的 `营销数字员工mvp0826.html` 自动拆分生成，适合逐文件上传到 Google AI Studio Apps。

## 文件结构

```text
上传给AIStudio/
├── index.html
├── app.js
├── reports/
│   ├── dafeixin.html
│   └── dafeixin-review.html
├── 上传说明.txt
└── README.md
```

实际上传前四个运行文件即可，具体提示词见 `上传说明.txt`。

## 本地验证

```bash
cd "/Users/daibin.ethan/Desktop/营销数字员工mvp/上传给AIStudio"
python3 -m http.server 8767 --bind 127.0.0.1
```

浏览器打开：http://127.0.0.1:8767/index.html

## 更新上传包

每次修改主 Demo 后，在项目根目录运行：

```bash
python3 prepare_ai_studio.py
```

脚本会同步生成最新的 `index.html`、`app.js` 和两份报告。

## 当前保留的核心链路

- 首页专家、技能、连接器选择
- 技能/MCP 与超级对话框标签双向同步
- 营销策略配置与竞店输入框内多选
- ROI 可达性澄清
- 策略报告与投后复盘报告
- 一键投放二次确认
- 投放结果在对话区展示

当前版本不包含文件上传功能。
