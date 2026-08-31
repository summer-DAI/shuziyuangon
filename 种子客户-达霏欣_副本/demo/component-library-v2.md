# 【营销数字员工】组件库 v2 · 长任务 Demo 实证版

> **版本**：v0.2  
> **日期**：2026-08-26  
> **JoySpace**：[【营销数字员工】组件库 v2 · 长任务 Demo 实证版](https://joyspace.jd.com/pages/V1aFmOLVrid3a0fcfAja)（`01智能营销-数字员工` 目录）  
> **实证来源**：`种子客户-达霏欣_副本/demo`（达霏欣营销策略规划长任务 demo）  
> **延续文档**：[组件库梳理 v1](https://joyspace.jd.com/pages/QpHnvr3AKzQc6gNxHDG5) · [对话公共 & 策略报告 PRD](https://joyspace.jd.com/pages/rHcqR6zuB7vN4QwMagek)

---

## 1. 目的与适用范围

### 1.1 目的

建立一套营销数字员工可复用的**产品组件**与**页面模版**，满足 MVP 版本需求；后期新场景通过**组合已有组件或模版**快速上线。

v2 在 v1 四层分类不变的前提下，用**已跑通的长任务 demo** 填充组件清单、样式变体与复用路径，避免「只有分类、没有实例」。

### 1.2 MVP 核心链路（v1 + demo 实证）

```text
用户输入需求
  → 需求澄清（可选）
  → 思考过程呈现
  → 信息补充 / 关键节点确认（可选，含 ROI 可达性闸口）
  → 结果呈现（报告 + 投放）
  → 多轮对话 / 投后预告（可选）
```

### 1.3 本次 demo 额外跑通的能力

| 能力 | 说明 |
|------|------|
| ROI 可达性澄清闸口 | 执行中暂停，展示本店/竞店/行业 ROI，支持调整目标或仍要生成 |
| 内嵌分栏报告预览 | 对话左栏 + 报告右栏，可拖拽调整宽度 |
| 一键投放 | 短信文案生成 → 编辑确认 → 自动执行 → 完成态折叠 |
| 投后复盘预告 | 投放完成后 bot 提示「3 天后可复盘」；侧栏专家仍为 coming-soon |

### 1.4 代码锚点

| 类型 | 路径 |
|------|------|
| 样式全集 | `demo/index.html`（`:root` + 13 个 CSS 分区） |
| 交互逻辑 | `demo/app.js`（`CLARIFY_PROFILES`、`EXEC_STEP_DEFS`、`renderLaunchPanelHtml`） |
| 报告样例 | `demo/reports/dafeixin.html` |
| 流程规则 | `营销策略规划_完整流程与规则汇编.md` |

---

## 2. 分类体系与判定规则

### 2.1 四层组件 + 页面模版（沿用 v1）

| 层级 | 定义 | v2 填充原则 |
|------|------|-------------|
| **基础交互组件** | 基础展示与用户操作 | chip / badge / button / modal 等原子件 |
| **全局工作台框架组件** | 固定结构与全局导航 | sidebar、分栏、overlay 等壳层 |
| **AI 任务工作区组件** | 任务提出 → 澄清 → 执行 → 继续操作 | 按执行前 / 中 / 后组织 |
| **营销策略报告组件** | 营销专业信息与决策动作 | 对齐 01–04 报告骨架与表格语义 |
| **页面模版** | 组合前四层、规定页面结构 | 长任务 / 短任务 / 纯报告阅读 |

### 2.2 组件判定规则

| 问题 | 归入 |
|------|------|
| 是否跨所有专家/场景出现？ | 基础交互 或 全局框架 |
| 是否表达「任务进行状态」或「人机协同」？ | AI 任务工作区 |
| 是否表达营销策略专业结论（人群/预算/ROI）？ | 营销策略报告 |
| 是否规定整页信息结构与跳转？ | 页面模版 |
| 是否与 exec-panel 同族（可折叠过程/状态）？ | 工作区组件，标注 **FoldablePanel 族** |
| 是否仅为某 Skill 一次性文案？ | **不进组件库**，放 Skill 配置 |

### 2.3 组件族（v2 新增）

| 组件族 | 成员 | 行为模式 |
|--------|------|----------|
| **FoldablePanel 族** | `exec-panel`、`status-fold` | 运行中全展 → 完成后胶囊收起 → 可展开明细 |
| **Clarify 族** | 参数澄清卡、ROI 闸口卡 | 问题 + 选项 pills + 手动输入 + 确认态 |
| **Deliverable 族** | `product-row` + `launch-slot` | 成果入口与后续执行动作嵌套 |
| **Tag 语义族** | 动作/来源/一级目标标签 | 总览纯文本 vs `goal-cell` 加粗 rowspan |

---

## 3. 组件清单总表

图例：**状态** = 已实现 / 部分 / 待开发

### 3.1 基础交互组件

| 组件 | 样式 / 状态变体 | CSS / 函数锚点 | 状态 |
|------|----------------|----------------|------|
| **Button 按钮** | `primary` / `ghost` / `launch-mini-btn` / `act-btn` / `tool-btn` / `mode-disabled` | `.launch-btn`、`.learn-mode-bar .tool-btn` | 已实现 |
| **Badge 标签** | `badge-green/red/blue/orange/gray/purple` | `.badge-*` | 已实现 |
| **报告 Tag** | `tag-goal` / `tag-fill` / `tag-keep` / 来源标签 | `reports/dafeixin.html` | 已实现 |
| **Chip 信息条** | `loaded-file` / `preset-chip` / `config-chip` / `clarify-result` | `renderLoadedFileChip` 等 | 已实现 |
| **选项 Pill** | 默认 / `selected` / `manual-opt` / `waiting-manual` | `.clarify-opt` | 已实现 |
| **Toast** | default / `success` / `error` | `#toast` | 已实现 |
| **Modal 壳** | 遮罩 + tabs（知识库/记忆库/指标库） | `#assetsModal` | 已实现 |
| **表单控件** | 多行输入、URL 输入、combobox、`.learn-blank` | `.super-textarea`、`launch-sms-editor` | 已实现 |

**视觉原则（报告 Tag）**：语义色仅表状态/动作；一级目标在 01 总览表无底色，02/04 用 `goal-cell` 加粗无胶囊。

### 3.2 全局工作台框架组件

| 组件 | 样式变体 | 锚点 | 状态 |
|------|----------|------|------|
| **App Shell** | sidebar 248px + main | `.app` | 已实现 |
| **Brand 品牌区** | `brand-mark` 渐变 + 双行标题 | sidebar 顶部 | 已实现 |
| **Nav 导航** | `nav-item` active / `nav-subitem` | 侧栏 | 已实现 |
| **RecentTasks 任务历史** | `recent-task-item` | 达霏欣侧栏 | 已实现 |
| **ExpertCard 专家入口** | `active` / `coming-soon` | 5 专家槽位 | 已实现 |
| **主内容布局** | Landing / `dialog-docked` / `report-split` | `#mainContent` | 已实现 |
| **ReportPane 报告分栏** | iframe + `#splitResizer` | `openInlineReport` | 已实现 |
| **Overlay** | `split-overlay` / `fullscreen-overlay` | 分屏/全屏 | 已实现 |
| **Topbar** | workbuddy 版顶栏 | `workbuddy-web-demo1` | 部分 |

**框架变体说明（达霏欣 vs workbuddy）**：

- 专家：主区卡片网格 → 侧栏紧凑列表
- 竞品学习：Modal 表单 → 输入框内联 sentence
- 报告：仅 overlay → **内嵌右栏为主**

### 3.3 AI 任务工作区组件

#### 执行前 · 输入

| 组件 | 样式变体 | 锚点 | 状态 |
|------|----------|------|------|
| **Hero 欢迎区** | 轻 hero + `guide-float` | `#homeHero` | 已实现 |
| **SuperInput 超级输入框** | 多行 + `input-toolbar` | `.super-input` | 已实现 |
| **模式切换条** | `learn-active` / `mode-disabled` | 竞品学习等 4 模式 | 已实现 |
| **LearnSentence 模板句** | `learn-mode-tag` + blank/combobox | `renderLearnSentence` | 已实现 |
| **TemplateCard 灵感卡** | 可点击 / `tpl-disabled` | `.tpl-card` | 已实现 |
| **AttachMenu 附件** | 弹出菜单 | `.attach-menu` | 已实现 |
| **LearnHistory 学习历史** | `learn-history-item` | 最近填写回放 | 已实现 |

#### 执行前/中 · 需求澄清

| 组件 | 样式变体 | 锚点 | 状态 |
|------|----------|------|------|
| **ClarifyCard 澄清卡** | Q + pills；`clarify-title` | `CLARIFY_PROFILES` | 已实现 |
| **ROI 澄清卡** | `clarify-roi-facts` 三列 + 双 CTA | `showRoiClarifyCard` | 已实现 |
| **澄清状态机** | choosing → waiting-manual → confirmed | `handleClarifyOptionClick` | 已实现 |
| **AnalysisInsight 洞察卡** | 摘要 + bullet list | `appendAnalysisInsightCard` | 部分 |

**澄清 Profile**：

| Profile | 意图关键词 | 步骤 |
|---------|-----------|------|
| `strategy` | 投放策略、达霏欣、营销策略 | target → timing → competitor → budget → pools → targetRoi |
| `gmv_trend` | GMV、增长趋势 | target → period → benchmark |
| `funnel` | 转化漏斗 | target → competitor → funnelScope → period |

#### 执行中 · 过程呈现

| 组件 | 样式变体 | 锚点 | 状态 |
|------|----------|------|------|
| **AgentReply 回答壳** | head（品牌）+ body | `.agent-reply` | 已实现 |
| **ExecPanel 思考面板** | running / done-collapsed / expanded | `appendExecPanel` | 已实现 |
| **ExecStep 步骤** | hidden → active（脉冲）→ done | `EXEC_STEP_DEFS` 7 步 | 已实现 |
| **StatusFold 状态折叠** | generating / draft / launching / done | `buildStatusFoldHtml` | 已实现 |
| **Msg 气泡** | `msg.user` / `msg.bot` | `appendUserMsg` | 已实现 |
| **TaskPause 暂停** | PRD P0 | — | **待开发** |

**执行步骤（营销策略长任务）**：

1. 分析理解营销目标与投放约束
2. **诊断 ROI 可达性**（`pauseOnRoi: true`，可暂停澄清）
3. 三级策略分组
4. 竞争格局矩阵（人有我优/弱/无/有/基本持平）
5. 策略指纹挑选
6. 预算分配与预估 ROI
7. 生成可视化报告

#### 执行后 · 成果与继续操作

| 组件 | 样式变体 | 锚点 | 状态 |
|------|----------|------|------|
| **ReplySummary 成果摘要** | 段落说明 | `.agent-reply-summary` | 已实现 |
| **ProductRow 交付物卡** | 文件图标 + open-split | `appendProductCard` | 已实现 |
| **DeliverableStack** | 报告卡 + `launch-slot` | `.deliverable-stack` | 已实现 |
| **LaunchMiniBtn** | idle 一键投放 | `launch-mini-btn` | 已实现 |
| **SmsEditor 短信编辑** | 字数 + 链接插入 | `launch-sms-editor` | 已实现 |
| **ReviewTeaser 复盘预告** | bot 文本 | `launchPhase: done` | 已实现 |

**投放 Phase（StatusFold）**：

| Phase | 摘要文案 | 交互 |
|-------|----------|------|
| `idle` | — | 显示「一键投放」按钮 |
| `generating` | 正在生成文案 | 加载态 |
| `draft` | 文案待确认 | 编辑短信 + 确认/重生成 |
| `launching` | 正在投放 | 加载态 |
| `done` | 投放已完成 | 折叠 + 复盘预告 |

### 3.4 营销策略报告组件

| 组件 | 样式变体 | 章节 | 状态 |
|------|----------|------|------|
| **ReportHeader** | `kv` 键值网格 | 页眉 | 已实现 |
| **Section 章节** | `h2` + `.num` + `.desc` | 01–04 | 已实现 |
| **总览表** | `tbl-overview` + `tag-goal` | 01 预算规划 | 已实现 |
| **诊断表** | `goal-cell` rowspan、`num-hl`、`col-action` | 02 人群投放建议 | 已实现 |
| **策略池表** | 圈选/排除折叠、`crowd-name` | 03 | 已实现 |
| **差异化表** | 人有我优等竞争标签 | 04 | 已实现 |
| **KPI 行** | 4 列 / `accent` | 内嵌预览 | 已实现 |
| **StratCard 策略卡** | meta + `strat-detail` + `crowd-rule` | 旧卡片式预览 | 已实现 |
| **ChartCard 图表** | ECharts `.chart` | 预算/对比 | 已实现 |
| **ExplainGrid 说明卡** | green/red/blue/orange/gray | 竞争格局 | 已实现 |
| **RoiModal 阻断** | modal + cancelled 态 | standalone 报告路径 | 已实现 |
| **Export 导出** | Word/PDF | — | **待开发** |

**报告展示容器变体**：

1. 对话内嵌 KPI/卡片
2. 右栏 iframe（主路径）
3. 分屏 overlay
4. 全屏 overlay
5. standalone `reports/*.html`

**报告骨架（v2 默认）**：

```text
Header（竞店/节点/目标/预算/刊例价）
01 预算规划及收益预估
02 人群投放建议（本店 vs 竞店 + 动作）
03 人群策略规划（圈选/排除 + 预算表）
04 其他策略建议（人有我优差异化）
```

### 3.5 页面模版

| 模版 | 组合组件 | 状态 |
|------|----------|------|
| **长任务 · 营销策略规划** | learn 输入 → 澄清 → exec-panel → ROI 闸口 → product-row + report-pane + launch | **已跑通** |
| **短任务 · 投前分析** | 输入 → 澄清 → exec-panel → analysis-insight | 部分（GMV/漏斗） |
| **纯报告阅读** | report-pane / overlay / standalone | 已跑通 |
| **竞品学习入口** | learn-sentence 预填 + 历史 | 已跑通 |
| **投后复盘** | insight + 报告 + 效果 KPI | 预告 only |
| **多品牌 Preset** | 同壳 + `PRESET_REPORTS` | dafeixin（iqoo/fangtai 在 workbuddy） |

---

## 4. 达霏欣链路 ↔ 组件映射（附录）

| 步骤 | 用户动作 / 系统行为 | 组件 | 截图 |
|------|---------------------|------|------|
| 1 | 打开首页，看到引导与输入区 | Hero、GuideChip、SuperInput、TemplateCard | 见下图 ① |
| 2 | 开启竞品学习模式，内联填空 | LearnModeBar、LearnSentence | 见下图 ② |
| 3 | 发送后缺参，多轮澄清 | ClarifyCard、ClarifyOpt | 见下图 ③ |
| 4 | 参数齐，开始执行，思考过程展开 | AgentReply、ExecPanel（running）、ExecStep | 见下图 ④ |
| 5 | ROI 步骤暂停，弹出可达性澄清 | ClarifyCard + clarify-roi-facts | 见下图 ⑤ |
| 6 | 用户「仍要生成」，继续执行并收起 | ExecPanel（collapsed 胶囊） | 见下图 ⑥ |
| 7 | 报告交付，右侧分栏预览 | ProductRow、ReportPane | 见下图 ⑦ |
| 8 | 一键投放 → 文案确认 | StatusFold（draft）、SmsEditor | 见下图 ⑧ |
| 9 | 投放完成，复盘预告 | StatusFold（done）、ReviewTeaser | 见下图 ⑨ |

### 截图示意

**① 首页输入区**

![首页输入区](../assets/component-library-v2/01-landing-input.png)

**② 竞品学习内联填空**

![竞品学习模式](../assets/component-library-v2/02-learn-mode.png)

**③ 需求澄清卡**

![需求澄清](../assets/component-library-v2/03-clarify.png)

**④ 思考过程（运行中）**

![执行中](../assets/component-library-v2/04-exec-running.png)

**⑤ ROI 可达性闸口**

![ROI闸口](../assets/component-library-v2/05-roi-gate.png)

**⑥ 思考过程（收起）**

![执行完成收起](../assets/component-library-v2/06-exec-done.png)

**⑦ 报告分栏预览**

![报告分栏](../assets/component-library-v2/07-report-split.png)

**⑧ 投放文案确认**

![投放文案](../assets/component-library-v2/08-launch-draft.png)

**⑨ 投放完成**

![投放完成](../assets/component-library-v2/09-launch-done.png)

**两条演示路径**：

1. **首页引导**：点「请帮达霏欣制定非大促投放策略」→ 发送 → 全链路
2. **竞品学习**：左下「竞品学习模式」→ 预填达霏欣/蔓迪/2万/拉新80%+促转20%/ROI5 → 发送

---

## 5. 复用指南

### 5.1 配置驱动复用（demo 已验证）

| 配置对象 | 作用 | 扩展方式 |
|----------|------|----------|
| `CLARIFY_PROFILES` | 澄清流程与步骤 | 新增 profile + intent 规则 |
| `EXEC_STEP_DEFS` | 执行步骤与 `pauseOnRoi` 闸口 | 新增 step def，标记 pause 点 |
| `PRESET_REPORTS` | 品牌报告与默认 config | 新增 preset key + html 文件 |
| `EXPERTS` | 专家槽位 active/coming-soon | 改状态即可渐进上线 |
| `TEMPLATES` | 同行都在玩引导文案 | 新增 template key |

### 5.2 跨场景复用矩阵

| 组件族 | 策略规划 | 投前分析 | 投放执行 | 投后复盘 |
|--------|----------|----------|----------|----------|
| 输入 + 澄清 | ✓ | ✓ | 文案确认 | 周期/指标选择 |
| ExecPanel | ✓ | ✓ | 简化为 2–3 步 | 数据拉取步骤 |
| Clarify ROI | ✓ | — | — | 目标对比 |
| ProductRow | 报告 | 分析结论 | 任务单 | 复盘报告 |
| StatusFold | 投放 | — | ✓ | 自动巡检 |
| 报告 01–04 | ✓ | 简化版 | — | 效果对照版 |

### 5.3 工程化路径（由近到远）

1. **设计 Token 包**：`:root` CSS 变量 → 独立 `tokens.css`
2. **CSS 模块切片**：`framework.css` / `workspace.css` / `report.css`
3. **HTML 片段库**：`buildStatusFoldHtml`、`appendExecPanel` → 模板函数
4. **Web Components / React**：FoldablePanel、ClarifyCard、ProductRow 优先
5. **Agent 架构解耦**：对话公共层接口与报告渲染接口分离

### 5.4 待补齐 / 不复用项

| 项 | 状态 | 建议 |
|----|------|------|
| 任务暂停/继续 | PRD P0，demo 无 | 预留 `TaskControl` 组件位 |
| 中间产物卡（竞店候选） | PRD P1 | ClarifyCard 或 ProductRow 轻量变体 |
| 报告导出 Word/PDF | PRD P1 | 报告层加 `ExportAction` |
| 投后复盘专家页 | coming-soon | 复用 insight + 报告 + 效果 KPI |
| Skill 一次性文案 | — | 不进组件库，放 Skill 配置 |

---

## 6. MVP 优先级对照表

### P0 — 已实现（demo 实证）

- 自然语言输入框、结构化填空/模板句
- 澄清卡（含 ROI 可达性闸口）
- 执行进度可视化（exec-panel）
- 成果卡片 + 内嵌分栏报告
- 短信投放 status-fold 全 phase

### P0 — 待开发

- 任务暂停/继续
- 异常与空状态规范

### P1 — 下一批

- 报告导出（Word/PDF）
- 中间产物卡片
- 全屏批注/编辑
- 投后复盘完整页
- 更多短任务 profile

### P2 — 长远

- Web Component 化
- 跨租户主题
- 非营销策略报告类型

---

## 7. 专家槽位与 demo 状态

| Key | 名称 | Demo 状态 | 对应链路阶段 |
|-----|------|-----------|--------------|
| `forecast` | 投前分析专家 | coming-soon | 投前短任务 |
| `strategy` | 营销策略专家 | **active** | 输入→报告 |
| `execute` | 营销执行专家 | 投放中模拟 | 一键投放 |
| `review` | 投后复盘专家 | coming-soon | 复盘预告 |
| `content` | 内容生成专家 | 短信生成模拟 | 文案 draft |

---

## 8. 截图索引

截图存放：`assets/component-library-v2/`

| 文件 | 说明 |
|------|------|
| `01-landing-input.png` | 首页输入区 |
| `02-learn-mode.png` | 竞品学习内联填空 |
| `03-clarify.png` | 需求澄清卡 |
| `04-exec-running.png` | 思考过程运行中 |
| `05-roi-gate.png` | ROI 可达性闸口 |
| `06-exec-done.png` | 思考过程收起 |
| `07-report-split.png` | 报告分栏 |
| `08-launch-draft.png` | 投放文案确认 |
| `09-launch-done.png` | 投放完成 |

---

*文档维护：新增组件时同步更新本表「状态」列与附录映射；代码锚点以 `demo/index.html` + `demo/app.js` 为准。*
