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

### 1.2 用户路线 1：生成营销策略并执行

| 步骤 | 用户动作 | 页面/组件 | Demo 锚点 |
|------|----------|-----------|-----------|
| 1 | 进入首页 | 欢迎区 + 对话框 + 专家区 + 案例区 | `#homeView`、`#homeHero` |
| 2 | 用户登录 | 登录弹窗 | `#loginModal`、`#sidebarLoginBtn` |
| 3 | 选择营销策略专家 | 专家卡片 / 一句话填空标签 | `#expertModules`、`#learnSentencePanel` |
| 4 | 输入店铺名称、投放节点 | 对话框填空 / 自由输入 | `#fTarget`、`#fTiming`、`#nlInput` |
| 5 | 点击发送 | 发送按钮 | `#sendBtn` → `runStrategyFlow()` |
| 6 | 表格补充策略与内容信息 | 策略配置卡 | `.strategy-config-card` |
| 7 | 确认并生成策略 | 确认按钮 | `.strategy-config-submit` → `startStrategyPipeline()` |
| 8 | ROI 澄清 | ROI 可达性澄清卡（条件触发） | `showRoiClarifyCard()`、`pauseOnRoi` 步骤 |
| 9 | 查看报告 | 报告卡片 + 右侧分栏 | `appendProductCard`、`#reportPane` |
| 10 | 点击一键投放 | 报告底栏主按钮 | `[data-report-action="launch"]` |
| 11 | 弹出确认投放弹窗 | 投放确认 Modal | `#launchConfirmModal` |
| 12 | 二次确认 | 弹窗内「确认创建」 | `#launchConfirmSubmitBtn` → `confirmLaunchTask()` |
| 13 | 返回投放完成结果 | 成功态 + Toast | `#launchConfirmSuccess`、`State.launchPhase = 'done'` |

```text
进入首页 → 登录 → 选营销策略专家 → 填店铺/节点 → 发送
  → 补配置表格 → 确认并生成 → [ROI 澄清] → 查看报告
  → 一键投放 → 确认弹窗 → 二次确认 → 投放完成结果
```

> **ROI 澄清**：当目标 ROI 高于本店/竞店/行业参照时，执行过程暂停；用户可调整 ROI 或选择「仍要生成」后继续。

### 1.3 MVP 核心链路（组件视角）

```text
用户输入需求
  → 登录鉴权
  → 需求澄清（可选）
  → 信息补充表格（策略 + 内容字段）
  → 思考过程呈现
  → ROI 可达性澄清（条件触发）
  → 结果呈现（报告 + 一键投放）
  → 投放确认弹窗 → 完成结果
  → 多轮对话 / 投后预告（可选）
```

### 1.4 本次 demo 额外跑通的能力

| 能力 | 说明 |
|------|------|
| ROI 可达性澄清闸口 | 执行中暂停，展示本店/竞店/行业 ROI，支持调整目标或仍要生成 |
| 内嵌分栏报告预览 | 对话左栏 + 报告右栏，可拖拽调整宽度 |
| 一键投放 | 短信文案生成 → 编辑确认 → 自动执行 → 完成态折叠 |
| 投后复盘预告 | 投放完成后 bot 提示「3 天后可复盘」；侧栏专家仍为 coming-soon |

### 1.5 代码锚点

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
| **ModeSwitch 族** | `learn-mode-bar` + `tool-btn` | 专家子模式切换；可复用于其他专家工作区 |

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
| **长任务 · 营销策略规划** | 登录 → learn 输入 → 配置表格 → exec-panel → ROI 闸口 → product-row + report-pane → 投放确认弹窗 → 完成结果 | **已跑通** |
| **短任务 · 投前分析** | 输入 → 澄清 → exec-panel → analysis-insight | 部分（GMV/漏斗） |
| **纯报告阅读** | report-pane / overlay / standalone | 已跑通 |
| **竞品学习入口** | learn-sentence 预填 + 历史 | 已跑通 |
| **投后复盘** | insight + 报告 + 效果 KPI | 预告 only |
| **多品牌 Preset** | 同壳 + `PRESET_REPORTS` | dafeixin（iqoo/fangtai 在 workbuddy） |

### 3.6 组件形态图鉴（截图 + 复用说明）

> 下图均来自达霏欣 demo 实截图。沉淀目标：**看见样子就能选型**；样式变体与代码锚点见上文表格，此处强调**长什么样、何时复用**。

---

#### 全局框架 · 专家入口 ExpertCard

![侧栏专家槽位](种子客户-达霏欣_副本/assets/component-library-v2/components/sidebar-experts.png)

| 样式变体 | `active`（当前可用）/ `coming-soon`（待补充灰态） |
| 锚点 | `.expert-card`，配置 `EXPERTS` |
| **复用** | 任意专家 Agent 上线时只改配置位 `active/coming-soon`，不换布局。投前 / 策略 / 执行 / 复盘 / 内容 五槽位可扩展。 |

---

#### 全局框架 · 报告分栏 ReportPane

![对话左 + 报告右分栏](种子客户-达霏欣_副本/assets/component-library-v2/components/report-split.png)

| 样式变体 | 内嵌 iframe + 拖拽 `#splitResizer`；可配合全屏 overlay |
| 锚点 | `#mainRoot.report-split`、`openInlineReport` |
| **复用** | 凡产出 HTML/PDF 类报告的长任务均可复用；短任务若仅对话内结论可不启用右栏。 |

---

#### 执行前 · Hero 欢迎区

![首页欢迎与标题](种子客户-达霏欣_副本/assets/component-library-v2/components/hero-greeting.png)

| 样式变体 | 非卡片化轻 Hero，无厚重底卡 |
| 锚点 | `#homeHero`、`.landing-head` |
| **复用** | 各专家首页可替换问候语与副标题，壳层不变。 |

---

#### 执行前 · 模式切换条 ModeSwitchBar（重点复用组件）

![模式切换条：竞品学习 / AI大师 / 活动节奏 / 智能复盘](种子客户-达霏欣_副本/assets/component-library-v2/components/mode-switch-bar-crop.png)

| 样式变体 | `learn-active` 选中态 / `mode-disabled` 未开放态 / 默认 ghost |
| 锚点 | `.learn-mode-bar`、`.tool-btn` |
| **复用（重要）** | 当前仅在**营销策略专家 · 首页输入区**启用，用于在同一专家下切换子工作模式（竞品学习、AI 大师、活动节奏、智能复盘）。**未来需求**：投前分析专家、投后复盘专家等也可能采用「专家内多子模式」——应直接复用本组件，而非重做 Tab。实现上：`EXPERTS[expertKey].modes[]` 配置模式列表 + 当前 `activeMode`，切换后联动 `SuperInput` 区（纯 NL / 结构化 sentence / 禁用态）。达霏欣现状：仅「竞品学习模式」可点，其余三枚 `mode-disabled`。 |

---

#### 执行前 · 超级输入框 SuperInput

![超级输入框与发送、附件](种子客户-达霏欣_副本/assets/component-library-v2/components/super-input.png)

| 样式变体 | 多行 `.super-textarea` + 底栏 `input-toolbar`（附件 + 发送） |
| 锚点 | `.super-input`、`#sendBtn` |
| **复用** | 所有专家对话入口的默认输入壳；与 `ModeSwitchBar` 组合：未开子模式时 NL 输入，开「竞品学习」时切换为 `LearnSentence`。 |

---

#### 执行前 · 引导问题 GuideChip

![试试问问引导条](种子客户-达霏欣_副本/assets/component-library-v2/components/guide-chips.png)

| 样式变体 | `.guide-chip` 长文案完整展示；点击填入输入框 |
| 锚点 | `.guide-float`、`.guide-chip` |
| **复用** | 按专家配置 `TEMPLATES` / 引导文案列表；策略 / 投前 / 复盘可各有一套 chips。 |

---

#### 执行前 · 结构化模板句 LearnSentence

![竞品学习内联填空](种子客户-达霏欣_副本/assets/component-library-v2/components/learn-sentence.png)

| 样式变体 | `.learn-mode-tag` 深色标签 + 行内 blank / combobox / 数字框 |
| 锚点 | `renderLearnSentence`、`renderLearnPoolsInline` |
| **复用** | **ModeSwitchBar 选中「结构化模式」时的输入变体**。其他专家若有「表单式一句话」需求（如复盘选周期+指标），复用同一套 inline 填空组件，只换字段配置。 |

---

#### 执行前 · 灵感卡 TemplateCard

![同行都在玩模板卡](种子客户-达霏欣_副本/assets/component-library-v2/components/template-cards.png)

| 样式变体 | 可点击 / `tpl-disabled` 灰态 |
| 锚点 | `.tpl-card`、`.template-section` |
| **复用** | 首页「能力发现」区；不同专家可换卡片标题与 `data-tpl` 映射，布局网格不变。 |

---

#### 澄清 · 澄清卡 ClarifyCard

![需求澄清卡](种子客户-达霏欣_副本/assets/component-library-v2/components/clarify-card.png)

| 样式变体 | 头像 + 黄框 `.panel` + 问题文案 |
| 锚点 | `.clarify-card`、`CLARIFY_PROFILES` |
| **复用** | 所有缺参 / 关键假设确认场景；换 `profile` 即换步骤序列，UI 不换。 |

---

#### 澄清 · 选项 Pill ClarifyOpt

![澄清选项胶囊](种子客户-达霏欣_副本/assets/component-library-v2/components/clarify-pills.png)

| 样式变体 | 默认 / `selected` / `manual-opt`（虚线）/ `waiting-manual` |
| 锚点 | `.clarify-opt` |
| **复用** | 与 ROI 闸口、未来「执行策略确认」共用同一 Pill 组件族。 |

---

#### 澄清 · ROI 可达性闸口卡

![ROI 澄清三列指标](种子客户-达霏欣_副本/assets/component-library-v2/components/roi-clarify-card.png)

| 样式变体 | `clarify-title` + `clarify-roi-facts` 三列 + 「调整预期 / 仍要生成」 |
| 锚点 | `showRoiClarifyCard`、`pauseOnRoi` |
| **复用** | 长任务**执行中人工闸口**范式：Exec 步骤可配置 `pauseOnRoi` 或同类 pause 标记；投后复盘「目标对比」可复用三列 facts 布局。 |

---

#### 执行中 · 思考面板 ExecPanel（运行中）

![思考过程展开](种子客户-达霏欣_副本/assets/component-library-v2/components/exec-panel-running.png)

| 样式变体 | `is-running` 全展 + 步骤 `active` 脉冲圆点 + 底部「生成回复中」 |
| 锚点 | `appendExecPanel`、`EXEC_STEP_DEFS` |
| **复用** | 所有长/短任务进度可视化；步骤列表由配置驱动，7 步可缩减为 2–3 步（投前分析）。 |

---

#### 执行后 · 成果摘要 + 交付物卡 ProductRow

![报告交付卡片与一键投放入口](种子客户-达霏欣_副本/assets/component-library-v2/components/exec-done-product-row.png)

| 样式变体 | `agent-reply-summary` + `.product-row`（文件图标 + 分栏预览按钮） |
| 锚点 | `appendProductCard`、`deliverable-stack` |
| **复用** | 任意可下载/可预览成果（报告、分析结论、任务单）；右侧动作为 open-split / 下载等，由 `data-act` 扩展。 |

---

#### 执行后 · 状态折叠 StatusFold（文案确认）

![短信文案待确认](种子客户-达霏欣_副本/assets/component-library-v2/components/status-fold-draft.png)

| 样式变体 | `draft`：可编辑短信 + 链接插入 + 确认/重生成（与 `exec-panel` 同族折叠逻辑） |
| 锚点 | `buildStatusFoldHtml`、`renderLaunchPanelHtml` |
| **复用** | **FoldablePanel 族**：执行中/后的多 phase 任务（生成中 → 待确认 → 执行中 → 完成）。投后自动巡检、投放审批均可复用 phase 配置。 |

---

#### 执行后 · 状态折叠 StatusFold（投放完成 + 复盘预告）

![投放已完成折叠态](种子客户-达霏欣_副本/assets/component-library-v2/components/status-fold-done.png)

| 样式变体 | `done` 胶囊「投放已完成」+ 内文「3 天后投后复盘」 |
| 锚点 | `launchPhase: done`、`status-fold.is-success` |
| **复用** | 完成态统一用胶囊摘要 + 可展开详情；复盘专家上线后可接同一 slot 跳转。 |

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

![首页输入区](种子客户-达霏欣_副本/assets/component-library-v2/01-landing-input.png)

**② 竞品学习内联填空**

![竞品学习模式](种子客户-达霏欣_副本/assets/component-library-v2/02-learn-mode.png)

**③ 需求澄清卡**

![需求澄清](种子客户-达霏欣_副本/assets/component-library-v2/03-clarify.png)

**④ 思考过程（运行中）**

![执行中](种子客户-达霏欣_副本/assets/component-library-v2/04-exec-running.png)

**⑤ ROI 可达性闸口**

![ROI闸口](种子客户-达霏欣_副本/assets/component-library-v2/05-roi-gate.png)

**⑥ 思考过程（收起）**

![执行完成收起](种子客户-达霏欣_副本/assets/component-library-v2/06-exec-done.png)

**⑦ 报告分栏预览**

![报告分栏](种子客户-达霏欣_副本/assets/component-library-v2/07-report-split.png)

**⑧ 投放文案确认**

![投放文案](种子客户-达霏欣_副本/assets/component-library-v2/08-launch-draft.png)

**⑨ 投放完成**

![投放完成](种子客户-达霏欣_副本/assets/component-library-v2/09-launch-done.png)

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
| `EXPERTS[].modes` / `ModeSwitchBar` | 专家内子模式列表与输入区联动 | 新增 mode key + 绑定 NL / LearnSentence / disabled |
| `TEMPLATES` | 同行都在玩引导文案 | 新增 template key |

### 5.2 跨场景复用矩阵

| 组件族 | 策略规划 | 投前分析 | 投放执行 | 投后复盘 |
|--------|----------|----------|----------|----------|
| **ModeSwitchBar** | ✓（竞品学习等 4 子模式） | 可扩展（如渠道/周期子模式） | — | 可扩展（如复盘维度子模式） |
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

截图存放：`种子客户-达霏欣_副本/assets/component-library-v2/`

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
