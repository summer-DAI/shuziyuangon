/* ==========================================================================
   超级营销数字员工 · 营销策略规划 - 应用逻辑
   实现自「一期四品牌策略规划HTML工具逻辑.md」全部核心规则
   ========================================================================== */

(function () {
  'use strict';

  // -----------------------------------------------------------------
  // 1. 常量与配置
  // -----------------------------------------------------------------
  const SMS_PRICE = 0.23;
  const EXP_MIN = 1000;
  const CTRL_MIN = 1000;
  const TOL = 0.0002;
  const MAX_MODULES_PER_POOL = 5;
  const MAX_STRATS_PER_SIDE = 5;

  // 4 个手机品牌店铺 + 默认竞店关系
  const BRAND_SHOPS = [
    'OPPO京东自营旗舰店',
    'vivo京东自营旗舰店',
    '一加手机京东自营旗舰店',
    'iQOO京东自营旗舰店'
  ];
  const DEFAULT_COMPETITORS = {
    'OPPO京东自营旗舰店': ['vivo京东自营旗舰店'],
    'vivo京东自营旗舰店': ['OPPO京东自营旗舰店'],
    '一加手机京东自营旗舰店': ['iQOO京东自营旗舰店'],
    'iQOO京东自营旗舰店': ['一加手机京东自营旗舰店']
  };

  // 预设数据集（离线报告）
  const PRESET_REPORTS = {
    fotile: {
      label: '方太 VS 老板',
      file: 'reports/fangtai.html',
      tagline: '方太 VS 老板 · 大促节点',
      config: {
        target: '方太京东自营旗舰店',
        competitors: ['老板电器京东自营旗舰店'],
        timing: '非大促节点',
        budget: 20000,
        pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }]
      }
    },
    iqoo: {
      label: '一加 VS IQOO',
      file: 'reports/iqoo.html',
      tagline: '一加 VS IQOO · 大促节点',
      config: {
        target: '一加手机京东自营旗舰店',
        competitors: ['iQOO京东自营旗舰店'],
        timing: '大促节点',
        budget: 50000,
        pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }]
      }
    }
  };

  // 全部店铺（手机 + 厨电）
  const ALL_SHOPS = BRAND_SHOPS.concat([
    '方太京东自营旗舰店', '老板电器京东自营旗舰店'
  ]);

  // 5 个专家
  const EXPERTS = {
    forecast: { name: '投前分析专家', role: '投前分析专家', avatar: '🧭', desc: '擅长转化瓶颈诊断｜竞对爆款监控｜客源流失排查' },
    strategy: { name: '营销策略专家', role: '营销策略专家', avatar: '🎯', desc: '结合本店、竞店和行业数据发现机会，帮你制定营销策略' },
    execute:  { name: '营销执行专家', role: '营销执行专家', avatar: '⚡', desc: '自动执行交给系统，精力留给策略' },
    review:   { name: '投后复盘专家', role: '投后复盘专家', avatar: '📊', desc: '搞定数据提取、处理、分析，为您提供专业、准确的复盘报告' },
    content:  { name: '内容生成专家', role: '内容生成专家', avatar: '✍️', desc: '帮你生成符合品牌调性、合规的文案，一键即用' }
  };

  // 报告模板
  const TEMPLATES = {
    budget:   '请帮我做一份「预算不知如何分配」分析：从店铺增长趋势、转化漏斗、流入流出三个角度，挖掘可投入的增长点。',
    new:      '请帮我做一份「新品启航」分析：分析品类品牌相关度，挖掘适合我的新品类机会。',
    comp:     '请帮我做一份「知己知彼」分析：拆解竞对新品态势、流入流出分析。',
    content:  '请帮我批量生成一批「内容生成」文案：符合品牌调性、品类特征，合规可用。',
    daily:    '请帮我做一份「日常复盘」分析：寻求营销策略优化方向。',
    bigpromo: '请帮我做一份「大促多波次复盘」：识别异常波动、智能归因。'
  };

  // 执行步骤
  const EXEC_STEPS = [
    '正在理解你的营销目标',
    '正在按三级策略分组并计算整体转化率',
    '正在判断「人有我优/弱/无/有/基本持平」',
    '正在挑选每侧的优秀策略并生成策略指纹',
    '正在按策略池分配预算与人数',
    '正在生成可视化报告'
  ];

  // 资产库 mock 数据
  const ASSETS_INIT = {
    kb: [
      { id: 'kb1', name: '一加手机品牌调性手册', meta: '知识库 · 12 篇 · 2 天前', icon: '📘' },
      { id: 'kb2', name: '京东 3C 类目大促节奏', meta: '知识库 · 8 篇 · 1 周前', icon: '📗' }
    ],
    memory: [
      { id: 'mem1', name: '上次大促复盘要点', meta: '记忆库 · 一加 vs IQOO · 3 天前', icon: '🧠' },
      { id: 'mem2', name: '高潜人群包偏好', meta: '记忆库 · 5 条 · 1 周前', icon: '🧠' }
    ],
    metric: [
      { id: 'm1', name: 'GMV 增长趋势', meta: '数据指标库 · 12 个月 · 每日更新', icon: '📈' },
      { id: 'm2', name: '用户转化漏斗', meta: '数据指标库 · 5 阶段 · 实时', icon: '📉' },
      { id: 'm3', name: '流入流出分析', meta: '数据指标库 · TOP100 · 每日', icon: '🔁' }
    ]
  };

  // -----------------------------------------------------------------
  // 2. 全局状态
  // -----------------------------------------------------------------
  const State = {
    rawRows: [],
    fileMeta: { name: '', size: 0, source: '' },
    presetDataset: null,        // 'fotile' | 'iqoo' | null
    config: {
      target: '',
      competitors: [],
      timing: '',
      budget: 0,
      pools: []
    },
    configApplied: false,
    analysisResult: null,
    currentExpert: 'strategy',
    assets: JSON.parse(JSON.stringify(ASSETS_INIT)),
    currentAssetsTab: 'kb',
    chatMode: false
  };

  // -----------------------------------------------------------------
  // 3. 工具函数
  // -----------------------------------------------------------------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function isFiniteNum(v) {
    if (v === null || v === undefined || v === '') return false;
    const n = Number(v);
    return Number.isFinite(n);
  }
  function num(v) {
    if (!isFiniteNum(v)) return null;
    return Number(v);
  }
  function pct(v, d = 2) {
    if (!isFiniteNum(v)) return '—';
    return (Number(v) * 100).toFixed(d) + '%';
  }
  function intNum(v) { return Math.round(Number(v) || 0); }
  function fmtMoney(v) {
    if (!isFiniteNum(v)) return '—';
    const n = Number(v);
    if (n >= 10000) return (n / 10000).toFixed(1) + ' 万元';
    return n.toFixed(0) + ' 元';
  }
  function fmtInt(v) {
    if (!isFiniteNum(v)) return '—';
    return intNum(v).toLocaleString();
  }
  function escapeHtml(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(msg, type) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show ' + (type || '');
    setTimeout(() => t.classList.remove('show'), 2500);
  }

  // -----------------------------------------------------------------
  // 4. 数据加载
  // -----------------------------------------------------------------
  async function loadSampleData() {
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
  }

  function loadUploadedFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: 'array' });
        const sheetName = wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(ws, { defval: null });
        const rows = normalizeRawRows(json);
        setLoadedData(rows, { name: file.name, size: file.size, source: '用户上传' });
        toast('文件解析成功（' + rows.length + ' 行）', 'success');
      } catch (err) {
        console.error(err);
        toast('文件解析失败：' + err.message, 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function normalizeRawRows(raw) {
    const aliasMap = {
      tag1: ['策略一级标签', '策略目的一级标签', 'tag1'],
      tag2: ['策略二级标签', '策略目的二级标签', 'tag2'],
      tag3: ['策略三级标签', '策略目的三级标签', 'tag3'],
      cat1: ['策略一级品类', 'cat1'],
      cat2: ['策略二级品类', 'cat2'],
      cat3: ['策略三级品类', 'cat3'],
      shop_id: ['shop_id', '店铺ID'],
      shop_name: ['shop_name', '店铺名称'],
      bot_id: ['bot_id'],
      bot_name: ['bot_name'],
      task_id: ['task_id', '任务ID'],
      timing: ['时机', 'timing'],
      crowd_id: ['人群包id', '人群包ID'],
      crowd_desc: ['人群描述', '人群规则'],
      exp_sent: ['实验组成功发送人数', '实验发送人数', 'exp_sent'],
      exp_paid: ['实验组付费人数', '实验组成功付费人数', 'exp_paid'],
      exp_gmv: ['实验组gmv', 'exp_gmv'],
      exp_roi: ['实验组ROI', 'exp_roi'],
      exp_conv: ['实验组转化率', 'exp_conv'],
      ctrl_size: ['对照组人数', 'ctrl_size'],
      ctrl_paid: ['对照组付费人数', 'ctrl_paid'],
      ctrl_gmv: ['对照组gmv', 'ctrl_gmv'],
      ctrl_roi: ['对照组ROI', 'ctrl_roi'],
      ctrl_conv: ['对照组转化率', 'ctrl_conv'],
      inc_gmv: ['增量GMV', '增量GMV(元)', 'inc_gmv'],
      inc_roi: ['增量ROI', 'inc_roi'],
      inc_conv: ['增量转化率', 'inc_conv'],
      crowd_count: ['人群数量', 'crowd_count'],
      touch_node_id: ['触达节点id', '触达节点ID']
    };
    function pick(row, key) {
      const list = aliasMap[key] || [key];
      for (const a of list) {
        if (a in row && row[a] !== null && row[a] !== undefined && row[a] !== '') return row[a];
      }
      return null;
    }
    return raw.map(r => ({
      bot_id: pick(r, 'bot_id'),
      bot_name: pick(r, 'bot_name'),
      shop_id: pick(r, 'shop_id'),
      shop_name: pick(r, 'shop_name'),
      task_id: pick(r, 'task_id'),
      timing: pick(r, 'timing'),
      touch_node_id: pick(r, 'touch_node_id'),
      crowd_id: pick(r, 'crowd_id'),
      crowd_desc: pick(r, 'crowd_desc'),
      tag1: pick(r, 'tag1'),
      tag2: pick(r, 'tag2'),
      tag3: pick(r, 'tag3'),
      cat1: pick(r, 'cat1'),
      cat2: pick(r, 'cat2'),
      cat3: pick(r, 'cat3'),
      crowd_count: num(pick(r, 'crowd_count')),
      exp_sent: num(pick(r, 'exp_sent')),
      exp_paid: num(pick(r, 'exp_paid')),
      exp_gmv: num(pick(r, 'exp_gmv')),
      exp_roi: num(pick(r, 'exp_roi')),
      exp_conv: num(pick(r, 'exp_conv')),
      ctrl_size: num(pick(r, 'ctrl_size')),
      ctrl_paid: num(pick(r, 'ctrl_paid')),
      ctrl_gmv: num(pick(r, 'ctrl_gmv')),
      ctrl_roi: num(pick(r, 'ctrl_roi')),
      ctrl_conv: num(pick(r, 'ctrl_conv')),
      inc_gmv: num(pick(r, 'inc_gmv')),
      inc_roi: num(pick(r, 'inc_roi')),
      inc_conv: num(pick(r, 'inc_conv'))
    })).filter(r => r.shop_name);
  }

  function setLoadedData(rows, meta) {
    State.rawRows = rows;
    State.fileMeta = meta;
    renderLoadedFileChip();
  }

  function renderLoadedFileChip() {
    const chip = $('#loadedFile');
    if (!chip) return;
    if (!State.rawRows.length) {
      chip.style.display = 'none';
      return;
    }
    const kb = (State.fileMeta.size / 1024).toFixed(1);
    chip.style.display = 'inline-flex';
    chip.querySelector('.file-name').textContent = State.fileMeta.name;
    chip.querySelector('.file-meta').textContent = '· ' + kb + ' KB · ' + State.rawRows.length + ' 行';
  }

  function clearLoadedData() {
    State.rawRows = [];
    State.fileMeta = { name: '', size: 0, source: '' };
    renderLoadedFileChip();
    toast('已清除数据');
  }

  // -----------------------------------------------------------------
  // 5. 专家卡片
  // -----------------------------------------------------------------
  function bindExperts() {
    $$('.expert-card').forEach(card => {
      const expertKey = card.dataset.expert;
      // 点击卡片（除按钮外）切换 active
      card.addEventListener('click', (e) => {
        if (e.target.closest('.expert-summon')) return; // 按钮单独处理
        $$('.expert-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        State.currentExpert = expertKey;
        fillInputFromExpert(expertKey);
      });
      // 召唤按钮
      const summonBtn = card.querySelector('.expert-summon');
      if (summonBtn) {
        summonBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          $$('.expert-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');
          State.currentExpert = expertKey;
          fillInputFromExpert(expertKey);
          $('#nlInput').focus();
        });
      }
    });
  }

  function fillInputFromExpert(key) {
    const cfg = State.configApplied ? State.config : null;
    const target = cfg && cfg.target ? cfg.target.replace('京东自营旗舰店', '') : '一加';
    const timing = cfg && cfg.timing ? cfg.timing.replace('节点', '') : '大促';
    const budget = cfg && cfg.budget ? (cfg.budget / 10000).toFixed(0) + '万' : '5万';
    const ratio = cfg && cfg.pools && cfg.pools.length
      ? cfg.pools.map(p => p.type + p.ratio + '%').join('+')
      : '促转70%+拉新30%';
    const templateMap = {
      forecast: `请帮我做一份「投前分析」：从转化瓶颈诊断、竞对爆款监控、客源流失排查三个角度，看${target}目前最该先补的板块。`,
      strategy: `请帮我制定营销策略：我的店铺是${target}，需要在「${timing}」节点投放，预算总共「${budget}元」以「${ratio}」为目标，请结合本店、竞店和行业数据给出建议。`,
      execute:  `请帮我执行营销策略：自动执行交给系统，精力留给策略（目标店铺：${target}）。`,
      review:   `请帮我做一份「投后复盘」：搞定数据提取、处理、分析，为${target}提供专业、准确的复盘报告。`,
      content:  `请帮我生成内容：符合${target}品牌调性、合规的文案，一键即用。`
    };
    const input = $('#nlInput');
    input.value = templateMap[key] || '';
    input.focus();
  }

  // -----------------------------------------------------------------
  // 6. 引导提问 & 报告模板
  // -----------------------------------------------------------------
  function bindGuideQuestions() {
    $$('#guideFloat .guide-chip').forEach(g => {
      g.onclick = () => {
        const input = $('#nlInput');
        input.value = g.dataset.q;
        input.focus();
        toast('已带入问题，可继续编辑');
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });
  }
  function bindTemplates() {
    $$('.tpl-card').forEach(t => {
      t.onclick = () => {
        const tplKey = t.dataset.tpl;
        const tplName = t.querySelector('.tpl-name').textContent;
        const input = $('#nlInput');
        input.value = TEMPLATES[tplKey] || ('请使用「' + tplName + '」模板生成');
        input.focus();
        toast('已带入模板：' + tplName);
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });
  }

  // -----------------------------------------------------------------
  // 7. 上传 & 数据源下拉
  // -----------------------------------------------------------------
  // 上传本地文件 - 下拉按钮
  function bindUploadDropdown() {
    const btn = $('#uploadDropdownBtn');
    const menu = $('#uploadDropdownMenu');
    const input = $('#fileInput');
    if (!btn || !menu) return;

    function closeMenu() {
      menu.classList.remove('show');
      btn.classList.remove('open');
    }
    function toggleMenu(e) {
      e.stopPropagation();
      menu.classList.toggle('show');
      btn.classList.toggle('open', menu.classList.contains('show'));
    }

    btn.addEventListener('click', toggleMenu);
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && e.target !== btn) closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });

    $$('.dropdown-item[data-upload-action]', menu).forEach(it => {
      it.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = it.dataset.uploadAction;
        closeMenu();
        if (action === 'local') {
          // 唤起本地文件管理器
          input.click();
        } else if (action === 'recent') {
          toast('最近上传：暂无可用记录');
        } else if (action === 'assets') {
          // 直接打开素材库弹窗
          if (typeof openAssetsModal === 'function') openAssetsModal();
          else $('#assetsNavItem').click();
        }
      });
    });
  }

  function bindUpload() {
    const input = $('#fileInput');
    const select = $('#dataSourceSelect');

    select.onchange = (e) => {
      const val = e.target.value;
      if (val === 'local') {
        // 弹出文件选择器（上传 icon 移动到此）
        input.click();
        // 不切换 select
        select.value = State.presetDataset || 'local';
      } else {
        selectPresetDataset(val);
      }
    };

    input.onchange = (e) => {
      const f = e.target.files[0];
      if (f) loadUploadedFile(f);
      e.target.value = '';
    };
  }

  function selectPresetDataset(key) {
    State.presetDataset = key;
    const preset = PRESET_REPORTS[key];
    // 自动应用配置
    State.config = JSON.parse(JSON.stringify(preset.config));
    State.configApplied = true;
    renderPresetChip();
    renderConfigChip();
    $('#dataSourceSelect').value = key;
    toast('已选择：' + preset.label + '，已自动配置竞品学习参数', 'success');
  }

  function clearPresetDataset() {
    State.presetDataset = null;
    State.configApplied = false;
    State.config = { target: '', competitors: [], timing: '', budget: 0, pools: [] };
    renderPresetChip();
    renderConfigChip();
    $('#dataSourceSelect').value = 'local';
  }

  function renderPresetChip() {
    const chip = $('#presetChip');
    if (!chip) return;
    if (!State.presetDataset) {
      chip.style.display = 'none';
      return;
    }
    const preset = PRESET_REPORTS[State.presetDataset];
    chip.style.display = 'inline-flex';
    chip.querySelector('.name').textContent = preset.label;
  }

  function bindPresetChip() {
    const clear = $('#presetChip .clear');
    if (clear) clear.onclick = clearPresetDataset;
  }
  function bindLoadedFileChip() {
    const clear = $('#loadedFile .file-clear');
    if (clear) clear.onclick = clearLoadedData;
  }
  function bindConfigChip() {
    const edit = $('#configChip .edit');
    if (edit) edit.onclick = () => openLearnModal();
  }

  // -----------------------------------------------------------------
  // 8. 竞品学习模式 弹窗
  // -----------------------------------------------------------------
  function bindLearnModal() {
    $('#learnBtn').onclick = () => openLearnModal();
    $('#modalClose').onclick = () => closeLearnModal();
    $('#learnModal').addEventListener('click', (e) => {
      if (e.target.id === 'learnModal') closeLearnModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#learnModal').classList.contains('show')) closeLearnModal();
    });
    $('#resetBtn').onclick = resetStrategyForm;
    $('#applyConfigBtn').onclick = applyConfig;
  }

  function openLearnModal() {
    renderStrategyForm();
    $('#learnModal').classList.add('show');
  }
  function closeLearnModal() {
    $('#learnModal').classList.remove('show');
  }

  function applyConfig() {
    const total = State.config.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    if (total !== 100) { toast('策略池占比合计必须等于 100%', 'error'); return; }
    if (!State.config.target) { toast('请选择目标店铺', 'error'); return; }
    if (!State.config.competitors.length) { toast('请至少选择 1 家竞店', 'error'); return; }
    if (!(State.config.budget > 0)) { toast('预算必须大于 0', 'error'); return; }
    if (!State.config.timing) { toast('请选择投放时机', 'error'); return; }
    State.configApplied = true;
    closeLearnModal();
    renderConfigChip();
    toast('已应用配置', 'success');
  }

  function renderConfigChip() {
    const chip = $('#configChip');
    if (!chip) return;
    if (!State.configApplied) { chip.style.display = 'none'; return; }
    const cfg = State.config;
    const total = cfg.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    const poolsStr = cfg.pools.map(p => p.type + p.ratio + '%').join('+');
    const summary = cfg.target.replace('京东自营旗舰店', '') +
      ' · ' + cfg.timing.replace('节点', '') +
      ' · ' + (cfg.budget / 10000).toFixed(0) + '万' +
      ' · ' + poolsStr;
    chip.style.display = 'inline-flex';
    chip.querySelector('.summary').textContent = summary;
  }

  function renderStrategyForm() {
    const targetSel = $('#fTarget');
    // 目标店铺：下拉所有店铺；如果有预设/已应用则锁定当前值
    const allTargets = State.presetDataset
      ? ALL_SHOPS.filter(s => s !== State.config.target)
      : ALL_SHOPS;
    targetSel.innerHTML = '<option value="">-- 请选择目标店铺 --</option>' +
      ALL_SHOPS.map(s => `<option value="${s}" ${s === State.config.target ? 'selected' : ''}>${s}</option>`).join('');
    targetSel.disabled = !!State.presetDataset;
    targetSel.onchange = () => {
      State.config.target = targetSel.value;
      // 自动设置默认竞店
      const def = DEFAULT_COMPETITORS[State.config.target] || [];
      State.config.competitors = def.slice();
      renderCompetitors();
    };

    // 时机：未选预设时空白
    $('#fTiming').value = State.config.timing || '';
    $('#fTiming').disabled = !!State.presetDataset;
    $('#fTiming').onchange = (e) => State.config.timing = e.target.value;

    // 预算：未选预设时空白
    $('#fBudget').value = State.config.budget || '';
    $('#fBudget').disabled = !!State.presetDataset;
    $('#fBudget').onchange = (e) => State.config.budget = Number(e.target.value) || 0;

    // 竞店
    renderCompetitors();

    // 策略池：未选预设时为空，已选预设时显示
    if (State.presetDataset) {
      // 保持现有 pools
    } else if (!State.configApplied) {
      State.config.pools = [];
    }
    renderPools();

    // 按钮
    $('#addPoolBtn').onclick = addPool;
  }

  function renderCompetitors() {
    const wrap = $('#fCompetitors');
    const opts = ALL_SHOPS.filter(s => s !== State.config.target);
    wrap.innerHTML = '';
    if (!State.config.target) {
      // 占位
      const ph = document.createElement('span');
      ph.className = 'placeholder';
      ph.textContent = '请先选择目标店铺';
      wrap.appendChild(ph);
      return;
    }
    State.config.competitors.forEach(c => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = `${escapeHtml(c)} <button title="移除">×</button>`;
      chip.querySelector('button').onclick = () => {
        State.config.competitors = State.config.competitors.filter(x => x !== c);
        renderCompetitors();
      };
      wrap.appendChild(chip);
    });
    const sel = document.createElement('select');
    sel.innerHTML = `<option value="">+ 添加竞店</option>` +
      opts.filter(o => !State.config.competitors.includes(o))
        .map(o => `<option value="${o}">${o}</option>`).join('');
    sel.onchange = () => {
      if (sel.value) {
        State.config.competitors.push(sel.value);
        renderCompetitors();
      }
    };
    wrap.appendChild(sel);
  }

  function renderPools() {
    const list = $('#poolList');
    list.innerHTML = '';
    if (!State.config.pools.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.style.padding = '14px';
      empty.textContent = '尚未添加策略池';
      list.appendChild(empty);
      updateRatioHint();
      return;
    }
    State.config.pools.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'pool-row';
      row.innerHTML = `
        <select>
          ${POOL_OPTIONS.map(o => `<option value="${o.v}" ${o.v === p.type ? 'selected' : ''}>${o.v}${o.layer === 'AGG' ? '（聚合）' : ''}</option>`).join('')}
        </select>
        <input type="number" value="${p.ratio}" min="0" max="100" step="5" />
        <button class="remove" title="删除">×</button>`;
      row.querySelector('select').onchange = (e) => { State.config.pools[idx].type = e.target.value; };
      row.querySelector('input').oninput = (e) => { State.config.pools[idx].ratio = Number(e.target.value) || 0; updateRatioHint(); };
      row.querySelector('.remove').onclick = () => { State.config.pools.splice(idx, 1); renderPools(); updateRatioHint(); };
      list.appendChild(row);
    });
    updateRatioHint();
  }

  // 策略池选项（精简）
  const POOL_OPTIONS = [
    { v: '促转', layer: 'L1' },
    { v: '拉新', layer: 'L1' },
    { v: '老客', layer: 'L1' },
    { v: '定向场景', layer: 'L1' },
    { v: '竞品拉新', layer: 'AGG' },
    { v: '店铺高潜促转', layer: 'L2' },
    { v: '品牌高潜促转', layer: 'L2' },
    { v: '竞品拉新-摇摆', layer: 'L2' },
    { v: '竞品拉新-全新', layer: 'L2' },
    { v: '品类摇摆拉新', layer: 'L2' }
  ];

  function addPool() {
    State.config.pools.push({ type: '老客', ratio: 0 });
    renderPools();
  }
  function resetStrategyForm() {
    if (State.presetDataset) {
      // 重置为当前预设的配置
      State.config = JSON.parse(JSON.stringify(PRESET_REPORTS[State.presetDataset].config));
    } else {
      State.config = {
        target: '', competitors: [], timing: '', budget: 0, pools: []
      };
    }
    State.configApplied = false;
    renderStrategyForm();
  }
  function updateRatioHint() {
    const total = State.config.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    const h = $('#ratioHint');
    h.textContent = '占比合计 ' + total + '%';
    h.className = 'ratio-hint ' + (total === 100 ? 'ok' : 'warn');
  }

  // -----------------------------------------------------------------
  // 9. 资产库 弹窗
  // -----------------------------------------------------------------
  function bindAssets() {
    const navItem = $('#assetsNavItem');
    const sublist = $('#assetsSublist');

    navItem.addEventListener('click', () => {
      navItem.classList.toggle('expanded');
    });

    $$('.nav-subitem').forEach(s => {
      s.addEventListener('click', (e) => {
        e.stopPropagation();
        openAssetsModal(s.dataset.assets);
      });
    });

    // tabs
    $$('.assets-tab').forEach(t => {
      t.addEventListener('click', () => {
        $$('.assets-tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        State.currentAssetsTab = t.dataset.assetsTab;
        renderAssetsList();
      });
    });

    $('#assetsModalClose').onclick = () => $('#assetsModal').classList.remove('show');
    $('#assetsModal').addEventListener('click', (e) => {
      if (e.target.id === 'assetsModal') $('#assetsModal').classList.remove('show');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#assetsModal').classList.contains('show')) $('#assetsModal').classList.remove('show');
    });

    $('#assetsAddBtn').onclick = () => {
      const tab = State.currentAssetsTab;
      const tabName = { kb: '知识', memory: '记忆', metric: '指标' }[tab];
      const name = prompt('请输入' + tabName + '库资产名称：');
      if (!name) return;
      const id = tab + '_' + Date.now();
      const iconMap = { kb: '📘', memory: '🧠', metric: '📊' };
      const metaPrefix = { kb: '知识库', memory: '记忆库', metric: '数据指标库' }[tab];
      State.assets[tab].unshift({
        id, name,
        meta: metaPrefix + ' · 刚刚',
        icon: iconMap[tab]
      });
      renderAssetCounts();
      renderAssetsList();
      toast('已新增：' + name, 'success');
    };
  }

  function openAssetsModal(tab) {
    State.currentAssetsTab = tab || 'kb';
    $$('.assets-tab').forEach(t => t.classList.toggle('active', t.dataset.assetsTab === State.currentAssetsTab));
    renderAssetCounts();
    renderAssetsList();
    $('#assetsModal').classList.add('show');
  }

  function renderAssetCounts() {
    $('#countKb').textContent = State.assets.kb.length;
    $('#countMemory').textContent = State.assets.memory.length;
    $('#countMetric').textContent = State.assets.metric.length;
  }

  function renderAssetsList() {
    const list = $('#assetsList');
    const items = State.assets[State.currentAssetsTab] || [];
    if (!items.length) {
      list.innerHTML = `<div class="assets-empty">
        <div class="emoji">📂</div>
        <div>暂无资产，点击右上角「新增」添加</div>
      </div>`;
      return;
    }
    const iconClass = { kb: 'kb', memory: 'mem', metric: 'metric' }[State.currentAssetsTab];
    list.innerHTML = items.map(it => `
      <div class="asset-item">
        <div class="asset-icon ${iconClass}">${it.icon || '📄'}</div>
        <div class="asset-info">
          <div class="asset-name">${escapeHtml(it.name)}</div>
          <div class="asset-meta">${escapeHtml(it.meta)}</div>
        </div>
        <div class="asset-actions">
          <button class="asset-action-btn" data-act="view" data-id="${it.id}">查看</button>
          <button class="asset-action-btn danger" data-act="del" data-id="${it.id}">删除</button>
        </div>
      </div>
    `).join('');
    list.querySelectorAll('.asset-action-btn').forEach(btn => {
      btn.onclick = (e) => {
        const act = btn.dataset.act;
        const id = btn.dataset.id;
        if (act === 'del') {
          State.assets[State.currentAssetsTab] =
            State.assets[State.currentAssetsTab].filter(x => x.id !== id);
          renderAssetCounts();
          renderAssetsList();
          toast('已删除');
        } else {
          toast('查看 ' + id);
        }
      };
    });
  }

  // -----------------------------------------------------------------
  // 10. 我的技能 弹窗
  // -----------------------------------------------------------------
  function bindSkills() {
    $('#skillsBtn').onclick = () => $('#skillsModal').classList.add('show');
    $('#skillsModalClose').onclick = () => $('#skillsModal').classList.remove('show');
    $('#skillsModal').addEventListener('click', (e) => {
      if (e.target.id === 'skillsModal') $('#skillsModal').classList.remove('show');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#skillsModal').classList.contains('show')) $('#skillsModal').classList.remove('show');
    });
    $$('.skill-item .toggle').forEach(t => {
      t.onclick = () => {
        t.classList.toggle('off');
        t.dataset.on = t.classList.contains('off') ? 'false' : 'true';
      };
    });
  }

  // -----------------------------------------------------------------
  // 11. 自动补全浮窗
  // -----------------------------------------------------------------
  function bindAutoComplete() {
    const input = $('#nlInput');
    const popup = $('#autoCompletePopup');
    const acClose = $('#acClose');

    let acDismissed = false;
    let acShown = false;

    function positionAc() {
      // 把浮层放到输入框的「旁边」：优先右侧垂直对齐 textarea 顶端；
      // 右侧空间不够则与输入框右边重叠对齐；左侧同理
      const rect = input.getBoundingClientRect();
      const pw = popup.offsetWidth || 380;
      const ph = popup.offsetHeight || 220;
      const margin = 8;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      // 垂直：与 textarea 顶端对齐（也就是输入框的「上方区域」而不是 toolbar 下方）
      let top = rect.top - 4;

      // 水平：优先放输入框右侧
      let left = rect.right + margin;

      // 右侧空间不够：浮层右边缘与输入框右边缘对齐（浮层会覆盖输入框右半部分）
      if (left + pw > vw - 8) {
        left = rect.right - pw;
      }
      // 浮层比输入框还宽，叠加在输入框正上方
      if (left < rect.left) {
        left = rect.right - pw;
      }
      // 还在屏幕外就贴着输入框左边
      if (left < 8) left = 8;

      // 垂直越界保护
      if (top + ph > vh - 8) top = Math.max(8, vh - ph - 8);
      if (top < 8) top = 8;

      popup.style.top = top + 'px';
      popup.style.left = left + 'px';
    }

    function showAc() {
      if (acDismissed) return;
      const val = (input.value || '').trim();
      // 触发条件：包含"店铺/策略/制定/营销"等关键词 且 长度 > 4
      const trigger = /(店铺|策略|制定|营销|帮我|如何|怎么|分析|投放|竞品|复盘|内容)/.test(val) && val.length >= 4;
      if (!trigger) {
        hideAc();
        return;
      }
      positionAc();
      popup.classList.add('show');
      acShown = true;
    }
    function hideAc() {
      popup.classList.remove('show');
      acShown = false;
    }

    input.addEventListener('input', () => {
      // 用户开始编辑，重新启用（如果之前关掉过）
      // 但保留用户主动 dismiss 的状态
      showAc();
    });
    input.addEventListener('focus', showAc);
    // 输入框尺寸变化时重新定位
    window.addEventListener('resize', () => { if (acShown) positionAc(); });
    window.addEventListener('scroll', () => { if (acShown) positionAc(); }, true);
    input.addEventListener('blur', () => {
      setTimeout(() => {
        if (!popup.matches(':hover')) hideAc();
      }, 200);
    });

    acClose.addEventListener('click', () => {
      hideAc();
      acDismissed = true;
    });

    $$('.autocomplete-popup .ac-item').forEach(it => {
      it.addEventListener('mousedown', (e) => {
        e.preventDefault();
        input.value = it.dataset.ac;
        input.focus();
        hideAc();
        toast('已填入推荐话术');
      });
    });
  }

  // -----------------------------------------------------------------
  // 12. 任务执行流程（对话式）
  // -----------------------------------------------------------------
  function switchToChat() {
    State.chatMode = true;
    $('#homeView').classList.add('hide');
    $('#chatView').classList.add('show');
    $('#chatStream').innerHTML = '';
  }
  function switchToHome() {
    State.chatMode = false;
    $('#homeView').classList.remove('hide');
    $('#chatView').classList.remove('show');
    $('#chatStream').innerHTML = '';
  }

  function appendUserMsg(text) {
    const wrap = document.createElement('div');
    wrap.className = 'msg user';
    wrap.innerHTML = `
      <div class="avatar">林</div>
      <div class="bubble">${escapeHtml(text)}<div class="meta">${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</div></div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();
  }

  function appendStatusBlock() {
    const wrap = document.createElement('div');
    wrap.className = 'status-block';
    wrap.innerHTML = `
      <div class="avatar">${EXPERTS[State.currentExpert].avatar}</div>
      <div class="panel" id="statusPanel">
        <div class="status-row searching" data-step="-1">
          <div class="icon"></div>
          <div>正在搜索全网数据，为您匹配最佳的店铺…</div>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();
    return wrap.querySelector('#statusPanel');
  }

  function appendStatusStep(panel, text, state) {
    const row = document.createElement('div');
    row.className = 'status-row ' + (state || '');
    row.innerHTML = `<div class="icon"></div><div>${escapeHtml(text)}</div>`;
    panel.appendChild(row);
    scrollChat();
  }

  function appendClarifyPanel() {
    const wrap = document.createElement('div');
    wrap.className = 'clarify-card';
    wrap.innerHTML = `
      <div class="avatar">${EXPERTS[State.currentExpert].avatar}</div>
      <div class="panel">
        <div class="clarify-q">已为您在全网匹配到了适合的竞店，您需要指定<b>竞品店铺</b>吗？</div>
        <div class="clarify-options">
          <div class="clarify-opt" data-opt="OPPO">
            <span class="opt-tag">A</span>
            <span class="opt-name">OPPO京东自营旗舰店</span>
          </div>
          <div class="clarify-opt" data-opt="VIVO">
            <span class="opt-tag">B</span>
            <span class="opt-name">VIVO京东自营旗舰店</span>
          </div>
          <div class="clarify-opt" data-opt="manual">
            <span class="opt-tag">C</span>
            <span class="opt-name">手动补充</span>
          </div>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();
    // bind
    wrap.querySelectorAll('.clarify-opt').forEach(opt => {
      opt.addEventListener('click', () => {
        const key = opt.dataset.opt;
        wrap.remove();
        if (key === 'manual') {
          // 切回首页让用户继续填写
          appendBotText('好的，请在输入框中告诉我您想要指定的竞品店铺，我再继续为您分析。');
          switchToHome();
          $('#nlInput').value = '我希望指定竞品店铺为：';
          $('#nlInput').focus();
        } else {
          const map = { OPPO: 'OPPO京东自营旗舰店', VIVO: 'VIVO京东自营旗舰店' };
          const competitor = map[key];
          // 用默认目标 + 选中的竞店继续
          State.config = {
            target: State.config.target || '一加手机京东自营旗舰店',
            competitors: [competitor],
            timing: State.config.timing || '大促节点',
            budget: State.config.budget || 50000,
            pools: State.config.pools.length ? State.config.pools : [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }]
          };
          State.configApplied = true;
          renderConfigChip();
          appendBotText('已为您指定竞品店铺：' + competitor + '。继续为您生成策略方案…');
          // 继续执行
          setTimeout(() => continueAfterClarify(), 600);
        }
      });
    });
  }

  function appendBotText(text) {
    const wrap = document.createElement('div');
    wrap.className = 'msg bot';
    wrap.innerHTML = `
      <div class="avatar">${EXPERTS[State.currentExpert].avatar}</div>
      <div class="bubble">${escapeHtml(text)}</div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();
  }

  function appendProductCard(res) {
    const wrap = document.createElement('div');
    wrap.className = 'product-card';
    const fileName = (State.presetDataset ? PRESET_REPORTS[State.presetDataset].label : State.config.target.replace('京东自营旗舰店', '')) + '_' + (State.config.timing || '大促') + '_v1.html';
    wrap.innerHTML = `
      <div class="avatar">${EXPERTS[State.currentExpert].avatar}</div>
      <div class="panel">
        <div class="product-header">📦 报告生成完成</div>
        <div class="product-list">
          <div class="product-row" data-act="open-split">
            <div class="ico">📄</div>
            <div class="name">报告_${escapeHtml(fileName)}</div>
            <div class="actions">
              <button class="act-btn" data-act="open-split" title="分屏查看">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/></svg>
              </button>
              <button class="act-btn" data-act="open-full" title="全屏">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3H5a2 2 0 0 0-2 2v4M21 9V5a2 2 0 0 0-2-2h-4M3 15v4a2 2 0 0 0 2 2h4M15 21h4a2 2 0 0 0 2-2v-4"/></svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();

    // 绑定
    wrap.querySelectorAll('[data-act]').forEach(el => {
      el.addEventListener('click', () => {
        const act = el.dataset.act;
        if (act === 'open-split' || act === 'open-full') {
          // 渲染报告
          renderSplitView(res, act === 'open-full');
        }
      });
    });
  }

  function scrollChat() {
    const c = document.querySelector('.content');
    c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' });
  }

  function runStrategyFlow() {
    const userText = $('#nlInput').value.trim() || '请帮我做一份营销策略规划';
    // 切换到对话视图
    switchToChat();
    appendUserMsg(userText);
    // 如果当前是 strategy 专家或文本中含策略/分析词，保持，否则默认 strategy
    if (!['forecast','strategy','execute','review','content'].includes(State.currentExpert)) {
      State.currentExpert = 'strategy';
    }
    setTimeout(() => {
      // 搜索状态
      const panel = appendStatusBlock();
      setTimeout(() => {
        // 搜索完成：判断是否需要澄清
        const needClarify = !State.configApplied && !State.presetDataset;
        if (needClarify) {
          panel.remove();
          appendClarifyPanel();
        } else {
          // 直接进入执行
          startExecutionSteps(panel);
        }
      }, 1500);
    }, 300);
  }

  function continueAfterClarify() {
    const panel = appendStatusBlock();
    startExecutionSteps(panel);
  }

  function startExecutionSteps(panel) {
    // 移除 searching 行
    const searching = panel.querySelector('.status-row.searching');
    if (searching) searching.remove();
    // 加 done 占位
    EXEC_STEPS.forEach((s, i) => {
      appendStatusStep(panel, s, '');
    });
    const rows = panel.querySelectorAll('.status-row');
    let i = 0;
    function next() {
      if (i >= rows.length) {
        finishChatRun();
        return;
      }
      if (i > 0) {
        rows[i - 1].classList.remove('active');
        rows[i - 1].classList.add('done');
      }
      rows[i].classList.add('active');
      setTimeout(() => {
        i++;
        next();
      }, 380 + Math.random() * 240);
    }
    next();
  }

  function finishChatRun() {
    try {
      let res;
      if (State.presetDataset) {
        res = { presetDataset: State.presetDataset };
        appendProductCard(res);
        return;
      }
      // 校验 - 兼容未配置
      if (!State.configApplied) {
        // 用一加 + OPPO + 大促 + 5万 + 70/30 默认
        State.config = {
          target: '一加手机京东自营旗舰店',
          competitors: ['OPPO京东自营旗舰店'],
          timing: '大促节点',
          budget: 50000,
          pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }]
        };
        State.configApplied = true;
        renderConfigChip();
      }
      if (!State.rawRows.length) {
        // 自动加载示例数据
        fetch('data/sample_data.json').then(r => r.json()).then(rows => {
          setLoadedData(rows, { name: 'oppo vivo 手机策略数据 0717.xlsx', size: 1790368, source: '示例数据' });
          const result = analyze();
          State.analysisResult = result;
          appendProductCard(result);
        }).catch(err => {
          console.error(err);
          appendBotText('数据加载失败：' + err.message);
        });
        return;
      }
      const result = analyze();
      State.analysisResult = result;
      appendProductCard(result);
    } catch (e) {
      console.error(e);
      appendBotText('分析过程出错：' + e.message);
    }
  }

  // -----------------------------------------------------------------
  // 13. 分析引擎（核心，保持不变）
  // -----------------------------------------------------------------
  function analyze() {
    const cfg = State.config;
    const rows = State.rawRows;

    function normTiming(t) {
      if (!t) return null;
      if (String(t).includes('非大促')) return '非大促节点';
      return '大促节点';
    }
    const normedRows = rows.map(r => ({ ...r, _timing: normTiming(r.timing) }));

    const tagComplete = normedRows.filter(r =>
      r.tag1 && r.tag2 && r.tag3 && !String(r.tag1).includes('无法判断')
    );

    const phoneRows = tagComplete.filter(r => {
      if (r.cat3) return r.cat3 === '手机';
      if (r.cat2) return r.cat2 === '手机';
      return r.cat1 === '手机通讯';
    });

    const allPoolRows = phoneRows.filter(r =>
      isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN &&
      r._timing === cfg.timing
    );

    const targetMatches = pool => row => {
      const t1 = row.tag1, t2 = row.tag2, t3 = row.tag3;
      if (pool.type === '促转') return t1 === '促转';
      if (pool.type === '拉新') return t1 === '拉新';
      if (pool.type === '老客') return t1 === '老客';
      if (pool.type === '定向场景') return t1 === '定向场景';
      if (pool.type === '竞品拉新') return t1 === '拉新' && t2 && t2.startsWith('拉新-竞品');
      if (pool.type === '店铺高潜促转') return t1 === '促转' && t2 === '促转-店铺高潜用户';
      if (pool.type === '品牌高潜促转') return t1 === '促转' && t2 === '促转-品牌高潜用户';
      if (pool.type === '竞品拉新-摇摆') return t1 === '拉新' && t2 === '拉新-竞品摇摆';
      if (pool.type === '竞品拉新-全新') return t1 === '拉新' && t2 === '拉新-竞品全新';
      if (pool.type === '品类摇摆拉新') return t1 === '拉新' && t2 === '拉新-品类摇摆';
      return false;
    };
    for (let i = 0; i < cfg.pools.length; i++) {
      for (let j = i + 1; j < cfg.pools.length; j++) {
        const pi = cfg.pools[i], pj = cfg.pools[j];
        for (const r of allPoolRows) {
          if (targetMatches(pi)(r) && targetMatches(pj)(r)) {
            throw new Error('策略池目标重叠：「' + pi.type + '」与「' + pj.type + '」存在共同记录，请调整。');
          }
        }
      }
    }

    const totalSent = Math.floor(cfg.budget / SMS_PRICE);

    const poolResults = cfg.pools.map((pool, idx) => {
      let targetCount;
      if (idx < cfg.pools.length - 1) {
        targetCount = Math.floor(totalSent * pool.ratio / 100);
      } else {
        const usedSoFar = cfg.pools.slice(0, -1).reduce((s, p) => s + Math.floor(totalSent * p.ratio / 100), 0);
        targetCount = totalSent - usedSoFar;
      }
      const targetBudget = targetCount * SMS_PRICE;

      const baseRows = allPoolRows.filter(r =>
        targetMatches(pool)(r) &&
        (r.shop_name === cfg.target || cfg.competitors.includes(r.shop_name))
      );

      const byTag3 = {};
      for (const r of baseRows) {
        const k = r.tag3;
        if (!byTag3[k]) byTag3[k] = { tag3: k, targetRows: [], compRows: [] };
        if (r.shop_name === cfg.target) byTag3[k].targetRows.push(r);
        else byTag3[k].compRows.push(r);
      }

      const modules = Object.values(byTag3).map(group => buildModule(group, cfg)).filter(m => m !== null);
      modules.sort((a, b) => b.moduleScore - a.moduleScore || a.tag3.localeCompare(b.tag3, 'zh'));
      const topModules = modules.slice(0, MAX_MODULES_PER_POOL);

      const candidates = [];
      topModules.forEach((m, mi) => {
        m.execSide.forEach((s, si) => {
          candidates.push({ moduleIdx: mi, sideIdx: si, module: m, strategy: s });
        });
      });
      const defaultRatios = [0.45, 0.35, 0.30, 0.25, 0.20];
      candidates.forEach((c, i) => {
        c.defaultPeople = Math.round(targetCount * (defaultRatios[Math.min(i, 4)] || 0.20));
        c.simulatedPeople = c.defaultPeople;
        c.selected = true;
      });

      let remaining = targetCount;
      candidates.forEach(c => {
        if (!c.selected) { c.finalPeople = 0; return; }
        c.finalPeople = Math.min(c.simulatedPeople, Math.max(0, remaining));
        remaining -= c.finalPeople;
      });
      const coveredPeople = targetCount - remaining;
      const usedBudget = coveredPeople * SMS_PRICE;
      const gap = remaining;

      return { pool, targetCount, targetBudget, modules: topModules, candidates, coveredPeople, usedBudget, gap };
    });

    return {
      cfg, totalSent,
      fileMeta: { ...State.fileMeta },
      time: new Date().toLocaleString('zh-CN'),
      dataStats: {
        raw: State.rawRows.length,
        phone: phoneRows.length,
        complete: tagComplete.length,
        base: allPoolRows.length
      },
      pools: poolResults
    };
  }

  function buildModule(group, cfg) {
    const { tag3, targetRows, compRows } = group;

    function overall(rows) {
      let sent = 0, paid = 0;
      for (const r of rows) {
        if (isFiniteNum(r.exp_sent) && isFiniteNum(r.exp_paid)) {
          sent += r.exp_sent;
          paid += r.exp_paid;
        }
      }
      return sent > 0 ? paid / sent : null;
    }
    const tConv = overall(targetRows);
    const cConv = overall(compRows);

    const compByShop = {};
    for (const r of compRows) {
      if (!compByShop[r.shop_name]) compByShop[r.shop_name] = { sent: 0, paid: 0 };
      if (isFiniteNum(r.exp_sent) && isFiniteNum(r.exp_paid)) {
        compByShop[r.shop_name].sent += r.exp_sent;
        compByShop[r.shop_name].paid += r.exp_paid;
      }
    }
    const compConvList = Object.values(compByShop).map(s => s.sent > 0 ? s.paid / s.sent : null).filter(x => x !== null);
    const compRange = compConvList.length ? [Math.min(...compConvList), Math.max(...compConvList)] : null;

    const hasT = targetRows.length > 0;
    const hasC = compRows.length > 0;
    let category, action;
    if (hasT && !hasC) {
      category = '人无我有'; action = '巩固-人无我有';
    } else if (!hasT && hasC) {
      category = '人有我无'; action = '补齐-人有我无';
    } else {
      if (tConv === null || cConv === null) {
        category = '基本持平'; action = '巩固-基本持平';
      } else {
        const d = tConv - cConv;
        if (d > TOL) { category = '人有我优'; action = '巩固-人有我优'; }
        else if (d < -TOL) { category = '人有我弱'; action = '优化-人有我弱'; }
        else { category = '基本持平'; action = '巩固-基本持平'; }
      }
    }

    const isValidAB = (r) => isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN
      && isFiniteNum(r.ctrl_size) && r.ctrl_size >= CTRL_MIN
      && isFiniteNum(r.inc_conv);

    let tBench, cBench;
    if (hasT && hasC) {
      tBench = tConv; cBench = Math.max(tConv || 0, cConv || 0);
    } else if (hasT) {
      tBench = tConv; cBench = null;
    } else {
      tBench = null; cBench = cConv;
    }

    function pickExcellent(rows, bench) {
      if (bench === null || bench === undefined) return [];
      const eligible = rows.filter(r =>
        isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN &&
        isFiniteNum(r.exp_conv) &&
        r.exp_conv > bench &&
        (!isValidAB(r) || (isFiniteNum(r.inc_conv) && r.inc_conv >= 0))
      );
      function tier(r) {
        if (isValidAB(r)) {
          if (r.inc_conv > 0) return 0;
          if (r.inc_conv === 0) return 1;
        }
        return 2;
      }
      eligible.sort((a, b) => {
        const ta = tier(a), tb = tier(b);
        if (ta !== tb) return ta - tb;
        if (ta === 0 || ta === 1) {
          const da = isFiniteNum(a.inc_conv) ? a.inc_conv : 0;
          const db = isFiniteNum(b.inc_conv) ? b.inc_conv : 0;
          if (db !== da) return db - da;
        }
        if (b.exp_conv !== a.exp_conv) return b.exp_conv - a.exp_conv;
        return b.exp_sent - a.exp_sent;
      });
      const seen = new Set();
      const out = [];
      for (const r of eligible) {
        const fp = fingerprint(r);
        if (seen.has(fp)) continue;
        seen.add(fp);
        out.push({ ...r, fingerprint: fp, role: '优秀策略' });
        if (out.length >= MAX_STRATS_PER_SIDE) break;
      }
      return out;
    }

    function pickPoor(rows, excellentRows) {
      if (!excellentRows.length) return [];
      const exValid = excellentRows.filter(r => isValidAB(r) && isFiniteNum(r.inc_conv));
      const exAny = excellentRows.filter(r => isFiniteNum(r.exp_conv));
      let exMinInc = exValid.length ? Math.min(...exValid.map(r => r.inc_conv)) : null;
      let exMinConv = exAny.length ? Math.min(...exAny.map(r => r.exp_conv)) : null;
      const cands = rows.filter(r => isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN && isFiniteNum(r.exp_conv));
      function tier(r) { return isValidAB(r) ? 0 : 1; }
      cands.sort((a, b) => {
        const ta = tier(a), tb = tier(b);
        if (ta !== tb) return ta - tb;
        if (ta === 0) {
          const da = isFiniteNum(a.inc_conv) ? a.inc_conv : 0;
          const db = isFiniteNum(b.inc_conv) ? b.inc_conv : 0;
          if (da !== db) return da - db;
        }
        if (a.exp_conv !== b.exp_conv) return a.exp_conv - b.exp_conv;
        return b.exp_sent - a.exp_sent;
      });
      const seen = new Set();
      const out = [];
      for (const r of cands) {
        let weak = false;
        if (exValid.length) {
          if (isValidAB(r) && isFiniteNum(r.inc_conv) && exMinInc !== null && r.inc_conv < exMinInc) weak = true;
        } else {
          if (exMinConv !== null && r.exp_conv < exMinConv) weak = true;
        }
        if (!weak) continue;
        const fp = fingerprint(r);
        if (seen.has(fp)) continue;
        seen.add(fp);
        out.push({ ...r, fingerprint: fp, role: '相对较差策略' });
        if (out.length >= MAX_STRATS_PER_SIDE) break;
      }
      return out;
    }

    const tExcellent = pickExcellent(targetRows, tBench);
    const cExcellent = pickExcellent(compRows, cBench);
    const tPoor = pickPoor(targetRows, cExcellent);
    const cPoor = pickPoor(compRows, tExcellent);

    let execSide, explSide;
    if (category === '人有我优') { execSide = tExcellent; explSide = cPoor; }
    else if (category === '人有我弱') { execSide = cExcellent; explSide = tPoor; }
    else if (category === '人无我有') { execSide = tExcellent; explSide = []; }
    else if (category === '人有我无') { execSide = cExcellent; explSide = []; }
    else { execSide = tExcellent; explSide = cExcellent; }

    if (!execSide.length) return null;

    const actionScore = { '人有我优': 10, '人有我弱': 8, '人无我有': 7, '人有我无': 6, '基本持平': 5 }[category];
    const allValidInc = State.rawRows
      .filter(r => isValidAB(r) && isFiniteNum(r.inc_conv))
      .map(r => r.inc_conv).sort((a, b) => a - b);
    const allValidExpConv = State.rawRows
      .filter(r => isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN && isFiniteNum(r.exp_conv))
      .map(r => r.exp_conv).sort((a, b) => a - b);
    function quantile(arr, v) {
      if (!arr.length) return 0;
      let i = 0;
      while (i < arr.length && arr[i] < v) i++;
      return i / arr.length;
    }
    execSide.forEach((s, i) => {
      let base;
      if (isValidAB(s) && isFiniteNum(s.inc_conv)) {
        const q = quantile(allValidInc, s.inc_conv);
        base = 55 + q * 35;
        if (s.inc_conv > 0) base += 10;
      } else {
        const q = quantile(allValidExpConv, s.exp_conv);
        base = 45 + q * 45;
      }
      base = Math.max(0, Math.min(100, base));
      s.candidateScore = Math.max(0, Math.min(100, base + actionScore - i));
    });

    const firstScore = execSide[0].candidateScore;
    const diff = (tConv !== null && cConv !== null) ? Math.abs(tConv - cConv) : 0;
    const moduleScore = Math.min(110, firstScore + Math.min(10, diff * 10000));

    return {
      tag3, category, action,
      tConv, cConv, compRange,
      tRowsCount: targetRows.length, cRowsCount: compRows.length,
      execSide, explSide, moduleScore
    };
  }

  function fingerprint(r) {
    if (!r.crowd_desc) return 'STRUCTURE_UNKNOWN';
    const desc = String(r.crowd_desc);
    const parts = [];
    if (/A\s*组合集/.test(desc)) {
      if (/(排除|^)\s*A/.test(desc) || /A\s*组合集\s*\(排除\)/.test(desc)) parts.push('EX_A');
      else if (/交集/.test(desc.split('A 组合集')[1] || '')) parts.push('INT_A');
      else parts.push('INC_A');
    }
    if (/B\s*组合集/.test(desc)) {
      if (/B\s*组合集\s*\(排除\)/.test(desc)) parts.push('EX_B');
      else parts.push('INT_B');
    }
    if (/C\s*组合集/.test(desc)) parts.push('INT_C');
    if (!parts.length) return 'STRUCTURE_UNPARSED';
    const tparams = [];
    const windows = desc.match(/(\d+)\s*日|实时/g) || [];
    windows.forEach(w => tparams.push(w));
    const thresh = desc.match(/(大于等于|小于|大于|<=|>=|<|>)\s*\d+/g) || [];
    thresh.forEach(t => tparams.push(t));
    if (tparams.length) parts.push('PARAM:' + tparams.sort().join('+'));
    return parts.join('|') || 'STRUCTURE_UNPARSED';
  }

  // -----------------------------------------------------------------
  // 14. 分屏/全屏报告视图
  // -----------------------------------------------------------------
  function renderSplitView(res, fullscreen) {
    // 准备报告内容
    const target = res.cfg ? res.cfg.target : (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.target : '');
    const timing = res.cfg ? res.cfg.timing : (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.timing : '');
    const title = (target || '营销策略') + ' · ' + (timing || '大促节点') + ' 策略方案';
    $('#splitTitle').textContent = title;
    $('#fullscreenTitle').textContent = title;
    // 左侧 meta 已移除（只展示报告内容）
    // 右侧报告
    if (res.presetDataset) {
      const file = PRESET_REPORTS[res.presetDataset].file;
      const iframe = `<iframe data-resizable src="${file}" style="width:100%; min-height:600px; height:600px; border:none; background:#fff; display:block;"></iframe>`;
      $('#splitRight').innerHTML = iframe;
      $('#fullscreenBody').innerHTML = iframe;
    } else {
      const html = buildReportHtml(res);
      $('#splitRight').innerHTML = html;
      $('#fullscreenBody').innerHTML = html;
      // 渲染图表
      setTimeout(() => {
        renderBudgetChart(res, '#splitRight');
        renderBudgetChart(res, '#fullscreenBody');
        res.pools.forEach((p, i) => {
          renderCompareChart(p, i, '#splitRight');
          renderCompareChart(p, i, '#fullscreenBody');
        });
      }, 60);
    }

    if (fullscreen) {
      $('#fullscreenOverlay').classList.add('show');
    } else {
      $('#splitOverlay').classList.add('show');
    }
  }

  function buildReportHtml(res) {
    const usedPeople = res.pools.reduce((s, p) => s + p.coveredPeople, 0);
    const usedBudget = res.pools.reduce((s, p) => s + p.usedBudget, 0);
    const totalGap = res.pools.reduce((s, p) => s + p.gap, 0);

    let html = '';
    html += `<h1 class="report-h1">${escapeHtml(res.cfg.target)} · ${escapeHtml(res.cfg.timing)} 营销策略规划</h1>
      <div class="report-subtitle">基于「${escapeHtml((res.fileMeta && res.fileMeta.name) || '示例数据')}」共 ${res.dataStats.raw} 行历史策略，标签完整 ${res.dataStats.complete} 行，手机品类 ${res.dataStats.phone} 行，命中基础过滤 ${res.dataStats.base} 行</div>`;

    html += `
      <h2 class="report-h2"><span class="num">01</span> 整体执行策略</h2>
      <div class="kpi-row">
        <div class="kpi accent">
          <div class="label">总预算</div>
          <div class="val">${fmtMoney(res.cfg.budget)}</div>
        </div>
        <div class="kpi">
          <div class="label">目标发送人数</div>
          <div class="val">${fmtInt(res.totalSent)}<span class="unit">人</span></div>
        </div>
        <div class="kpi">
          <div class="label">已覆盖人数</div>
          <div class="val">${fmtInt(usedPeople)}<span class="unit">人</span></div>
        </div>
        <div class="kpi">
          <div class="label">已使用预算</div>
          <div class="val">${fmtMoney(usedBudget)}</div>
        </div>
      </div>`;

    html += `<div class="chart-card">
        <div class="chart-title">各策略池预算分配</div>
        <div class="chart" data-chart="budget"></div>
      </div>`;

    res.pools.forEach((p, i) => {
      html += `<h2 class="report-h2"><span class="num">${String(i + 2).padStart(2, '0')}</span> ${escapeHtml(p.pool.type)} 策略池（${p.pool.ratio}%）</h2>`;
      html += `<div class="pool-summary">
        <div class="pool-head">
          <div class="name">${escapeHtml(p.pool.type)}</div>
          <div class="ratio">目标 <b>${fmtInt(p.targetCount)}</b> 人 · 预算 <b>${fmtMoney(p.targetBudget)}</b></div>
        </div>
        <div class="pool-grid">
          <div class="item">
            <div class="lbl">已覆盖人数</div>
            <div class="num">${fmtInt(p.coveredPeople)}<span class="unit">人</span></div>
          </div>
          <div class="item">
            <div class="lbl">已使用预算</div>
            <div class="num">${fmtMoney(p.usedBudget)}</div>
          </div>
          <div class="item">
            <div class="lbl">剩余缺口</div>
            <div class="num" style="color:${p.gap > 0 ? 'var(--danger)' : 'var(--success)'}">${fmtInt(p.gap)}<span class="unit">人</span></div>
          </div>
        </div>
      </div>`;

      if (!p.modules.length) {
        html += `<div class="empty">本策略池下未找到任何可执行的三级策略模块</div>`;
        return;
      }

      const cats = {};
      p.modules.forEach(m => {
        if (!cats[m.category]) cats[m.category] = [];
        cats[m.category].push(m);
      });
      const catOrder = ['人有我优', '人无我有', '基本持平', '人有我弱', '人有我无'];
      const catBadge = {
        '人有我优': 'green', '人无我有': 'blue', '基本持平': 'gray',
        '人有我弱': 'red', '人有我无': 'orange'
      };

      catOrder.forEach(cat => {
        if (!cats[cat]) return;
        const list = cats[cat];
        html += `<h3 class="report-h3">
          <span class="badge badge-${catBadge[cat]}">${cat}</span>
          ${actionExplain(cat)}（${list.length} 个三级策略 / 共 ${list.reduce((s, m) => s + m.execSide.length, 0)} 条执行候选）
        </h3>`;
        list.forEach((m) => {
          const realIdx = p.modules.indexOf(m);
          html += renderModule(m, p, realIdx);
        });
      });

      html += `<div class="chart-card">
          <div class="chart-title">本池三级策略 · 本店 vs 竞店 整体转化率</div>
          <div class="chart" data-chart="comp_${i}"></div>
        </div>`;
    });

    html += `<h2 class="report-h2"><span class="num">${String(res.pools.length + 2).padStart(2, '0')}</span> 为什么是这些策略</h2>
      <div class="explain-grid">
        <div class="explain-card green">
          <div class="ttl">巩固 · 人有我优</div>
          本店在该三级策略上整体转化率高于竞店，应继续使用本店侧表现最好的具体策略。执行侧只选本店。
        </div>
        <div class="explain-card red">
          <div class="ttl">优化 · 人有我弱</div>
          本店整体落后于竞店。本店侧只展示较差的策略用于解释原因，执行侧改用竞店侧的优秀策略来补齐。
        </div>
        <div class="explain-card blue">
          <div class="ttl">巩固 · 人无我有</div>
          本店有但竞店没有。本店侧的优秀策略是独家资产，应继续执行。
        </div>
        <div class="explain-card orange">
          <div class="ttl">补齐 · 人有我无</div>
          竞店有但本店没有。竞店侧的优秀策略建议作为参考补齐，执行侧为竞店。
        </div>
        <div class="explain-card gray">
          <div class="ttl">巩固 · 基本持平</div>
          双方差距在 0.02 个百分点以内，差异不显著。本店侧作为执行侧继续巩固。
        </div>
        <div class="explain-card" style="background:var(--primary-soft); color:var(--primary-dark); border-color:#c7d2fe">
          <div class="ttl">策略指纹去重</div>
          同一人群结构只保留 1 条（即使 task_id 不同），避免同一思路被重复投放。
        </div>
      </div>
      <div class="legend-bar">
        <span><span class="dot" style="background:#10b981"></span> 巩固-人有我优</span>
        <span><span class="dot" style="background:#ef4444"></span> 优化-人有我弱</span>
        <span><span class="dot" style="background:#3b82f6"></span> 巩固-人无我有</span>
        <span><span class="dot" style="background:#f59e0b"></span> 补齐-人有我无</span>
        <span><span class="dot" style="background:#6b7280"></span> 巩固-基本持平</span>
      </div>`;
    return html;
  }

  function actionExplain(cat) {
    return {
      '人有我优': '巩固-人有我优',
      '人有我弱': '优化-人有我弱',
      '人无我有': '巩固-人无我有',
      '人有我无': '补齐-人有我无',
      '基本持平': '巩固-基本持平'
    }[cat] || cat;
  }

  function renderModule(m, pool, mi) {
    const catBadge = {
      '人有我优': 'green', '人无我有': 'blue', '基本持平': 'gray',
      '人有我弱': 'red', '人有我无': 'orange'
    }[m.category];
    let html = `<div class="strat-card">
      <div class="strat-head">
        <div class="strat-name">
          <span class="badge badge-${catBadge}">${m.category}</span>
          <span>${escapeHtml(m.tag3)}</span>
        </div>
        <div class="strat-meta">
          <span>本店整体转化率 <b>${pct(m.tConv)}</b></span>
          <span>竞店整体 <b>${pct(m.cConv)}</b></span>
          ${m.compRange ? `<span>竞店范围 <b>${pct(m.compRange[0])} ~ ${pct(m.compRange[1])}</b></span>` : ''}
          <span>建议动作 <b style="color:var(--primary)">${m.action}</b></span>
        </div>
      </div>`;

    if (m.execSide.length) {
      html += `<div style="margin-top:10px; font-size:12px; color:var(--text-mute); font-weight:500">✅ 执行侧（${m.execSide.length} 条）</div>`;
      m.execSide.forEach((s, si) => {
        const candidate = pool.candidates.find(c => c.strategy === s && c.moduleIdx === mi);
        const people = candidate ? candidate.finalPeople : 0;
        const budget = people * SMS_PRICE;
        const abValid = isFiniteNum(s.exp_sent) && s.exp_sent >= EXP_MIN && isFiniteNum(s.ctrl_size) && s.ctrl_size >= CTRL_MIN && isFiniteNum(s.inc_conv);
        html += `<div style="margin-top:8px; padding:10px 12px; background:var(--primary-soft); border:1px dashed #c7d2fe; border-radius:8px">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px">
            <div style="font-size:13px; font-weight:600">#${si + 1} ${escapeHtml(s.shop_name)} · ${escapeHtml(s.task_id || '—')}</div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap">
              <span class="badge ${abValid ? 'badge-green' : 'badge-gray'}">${abValid ? '有效AB' : '无有效AB'}</span>
              <span class="badge badge-purple">候选分 ${s.candidateScore.toFixed(0)}</span>
              <span class="badge badge-blue">${fmtInt(people)} 人 · ${fmtMoney(budget)}</span>
            </div>
          </div>
          <div class="strat-detail">
            <div class="col">
              <div class="lbl">人群包 ID</div>
              <div class="val">${escapeHtml(String(s.crowd_id || '—'))}</div>
            </div>
            <div class="col">
              <div class="lbl">转化率 / 增量转化率</div>
              <div class="val">${pct(s.exp_conv)} / ${abValid ? pct(s.inc_conv) : '/'}</div>
            </div>
            <div class="col">
              <div class="lbl">实验发送 / 对照</div>
              <div class="val">${fmtInt(s.exp_sent)} / ${isFiniteNum(s.ctrl_size) ? fmtInt(s.ctrl_size) : '—'}</div>
            </div>
          </div>
          <div style="margin-top:6px">
            <div class="lbl" style="font-size:11px; color:var(--text-mute); margin-bottom:2px">人群规则</div>
            <div class="crowd-rule">${escapeHtml(s.crowd_desc || '无规则描述')}</div>
          </div>
        </div>`;
      });
    }

    if (m.explSide.length) {
      html += `<div style="margin-top:10px; font-size:12px; color:var(--text-mute); font-weight:500">ℹ️ 解释侧（${m.explSide.length} 条）</div>`;
      m.explSide.forEach(s => {
        const abValid = isFiniteNum(s.exp_sent) && s.exp_sent >= EXP_MIN && isFiniteNum(s.ctrl_size) && s.ctrl_size >= CTRL_MIN && isFiniteNum(s.inc_conv);
        html += `<div style="margin-top:6px; padding:8px 12px; background:var(--gray-soft); border-radius:8px; font-size:12px; color:var(--text-soft)">
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px">
            <div>${escapeHtml(s.shop_name)} · ${escapeHtml(s.task_id || '—')} · 人群包 ${escapeHtml(String(s.crowd_id || '—'))}</div>
            <div>
              <span class="badge ${abValid ? 'badge-green' : 'badge-gray'}">${abValid ? '有效AB' : '无有效AB'}</span>
              转化率 ${pct(s.exp_conv)} / 增量 ${abValid ? pct(s.inc_conv) : '/'} · 发送 ${fmtInt(s.exp_sent)}
            </div>
          </div>
          <div class="crowd-rule" style="margin-top:4px">${escapeHtml(s.crowd_desc || '无规则描述')}</div>
        </div>`;
      });
    }

    html += `<div class="strat-explain">
      <b>为什么是这条：</b>${whyExplain(m)}
    </div>`;
    html += `</div>`;
    return html;
  }

  function whyExplain(m) {
    const d = m.tConv !== null && m.cConv !== null ? m.tConv - m.cConv : null;
    const dp = d !== null ? (d * 100).toFixed(2) : '—';
    if (m.category === '人有我优') return `本店整体转化率（${pct(m.tConv)}）高于竞店（${pct(m.cConv)}）${dp} 个百分点，属于本店优势区，沿用本店侧表现更好的具体策略。`;
    if (m.category === '人有我弱') return `本店整体转化率（${pct(m.tConv)}）低于竞店（${pct(m.cConv)}）${Math.abs(d * 100).toFixed(2)} 个百分点，需要借鉴竞店侧的具体规则。`;
    if (m.category === '人无我有') return `竞店没有使用过「${m.tag3}」，这是本店的独家资产，应继续执行。`;
    if (m.category === '人有我无') return `本店没有使用过「${m.tag3}」，但竞店整体转化率达到 ${pct(m.cConv)}，建议补齐这条策略。`;
    return `本店与竞店整体转化率差距在 0.02 个百分点以内（实际差 ${dp} pp），双方基本持平，本店侧继续巩固。`;
  }

  // -----------------------------------------------------------------
  // 15. 图表
  // -----------------------------------------------------------------
  const charts = {};
  function renderBudgetChart(res, scopeSel) {
    const root = $(scopeSel);
    if (!root) return;
    const dom = root.querySelector('[data-chart="budget"]');
    if (!dom) return;
    const c = echarts.init(dom);
    const key = 'budget_' + scopeSel.replace(/[^a-z0-9]/gi, '_') + '_' + Date.now() + Math.random();
    charts[key] = c;
    c.setOption({
      tooltip: { trigger: 'item', formatter: '{b}<br/>{c} 元 ({d}%)' },
      legend: { bottom: 0, type: 'plain' },
      series: [{
        type: 'pie',
        radius: ['28%', '52%'],
        center: ['50%', '46%'],
        avoidLabelOverlap: true,
        label: { formatter: '{b}\n{d}%', fontSize: 13, fontWeight: 600 },
        labelLine: { length: 10, length2: 10 },
        data: res.pools.map(p => ({ name: p.pool.type, value: Math.round(p.targetBudget) }))
      }],
      color: ['#4f46e5', '#0ea5e9', '#f97316', '#10b981', '#ec4899', '#a855f7']
    });
  }
  function renderCompareChart(pool, idx, scopeSel) {
    const root = $(scopeSel);
    if (!root) return;
    const dom = root.querySelector('[data-chart="comp_' + idx + '"]');
    if (!dom) return;
    const c = echarts.init(dom);
    const data = pool.modules.map(m => {
      let n = m.tag3.replace('促转-', '').replace('拉新-', '').replace('老客-', '').replace('定向场景-', '');
      if (n.length > 5) n = n.slice(0, 5) + '…';
      return { name: n, full: m.tag3, t: m.tConv !== null ? +(m.tConv * 100).toFixed(2) : null, c: m.cConv !== null ? +(m.cConv * 100).toFixed(2) : null, cat: m.category };
    });
    c.setOption({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: (params) => {
          const i = params[0].dataIndex;
          const m = pool.modules[i];
          let s = `<b>${m.tag3}</b> <span style="color:#888">[${m.category}]</span><br/>`;
          s += `本店：${pct(m.tConv)}<br/>竞店：${pct(m.cConv)}<br/>动作：${m.action}`;
          return s;
        }
      },
      legend: { data: ['本店整体转化率 (%)', '竞店整体转化率 (%)'], top: 0 },
      grid: { left: 50, right: 20, top: 36, bottom: data.length > 1 ? 70 : 40 },
      xAxis: { type: 'category', data: data.map(d => d.name), axisLabel: { interval: 0, rotate: data.length > 1 ? 30 : 0, fontSize: 11 } },
      yAxis: { type: 'value', name: '%', axisLabel: { fontSize: 11 } },
      series: [
        { name: '本店整体转化率 (%)', type: 'bar', data: data.map(d => d.t), itemStyle: { color: '#4f46e5' }, barWidth: '32%',
          label: { show: true, position: 'top', fontSize: 10, formatter: (p) => p.value === 0 || p.value === null ? '' : p.value + '%' } },
        { name: '竞店整体转化率 (%)', type: 'bar', data: data.map(d => d.c), itemStyle: { color: '#94a3b8' }, barWidth: '32%',
          label: { show: true, position: 'top', fontSize: 10, formatter: (p) => p.value === 0 || p.value === null ? '' : p.value + '%' } }
      ]
    });
  }

  // -----------------------------------------------------------------
  // 16. 分屏/全屏关闭
  // -----------------------------------------------------------------
  function bindSplitOverlay() {
    $('#splitCloseBtn').onclick = () => {
      $('#splitOverlay').classList.remove('show');
      Object.values(charts).forEach(c => c && c.dispose && c.dispose());
    };
    $('#splitFullscreenBtn').onclick = () => {
      $('#splitOverlay').classList.remove('show');
      $('#fullscreenOverlay').classList.add('show');
    };
    $('#fullscreenCloseBtn').onclick = () => {
      $('#fullscreenOverlay').classList.remove('show');
    };
  }

  // -----------------------------------------------------------------
  // 17. 侧边栏导航（基础）
  // -----------------------------------------------------------------
  function bindSidebarNav() {
    $$('.nav-item[data-page]').forEach(n => {
      n.onclick = () => {
        const page = n.dataset.page;
        if (page === 'home') {
          switchToHome();
        } else {
          toast('「' + n.textContent.trim() + '」页面建设中');
        }
      };
    });
    $('#newChatBtn').onclick = switchToHome;
  }

  // -----------------------------------------------------------------
  // 18. 初始化
  // -----------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    bindExperts();
    bindGuideQuestions();
    bindTemplates();
    bindUpload();
    bindUploadDropdown();
    bindPresetChip();
    bindLoadedFileChip();
    bindConfigChip();
    bindLearnModal();
    bindAssets();
    bindSkills();
    bindAutoComplete();
    bindSidebarNav();
    bindSplitOverlay();
    bindReportIframeAutoHeight();

    $('#sendBtn').onclick = runStrategyFlow;
    // 允许 Ctrl/Cmd + Enter 发送
    $('#nlInput').addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        runStrategyFlow();
      }
    });
  });

  // -----------------------------------------------------------------
  // 18.5 报告 iframe 动态高度
  //      静态报告通过 postMessage 上报 body.scrollHeight，这里把
  //      data-resizable iframe 的高度同步到内容高度，避免全屏后
  //      下半部分空白。
  // -----------------------------------------------------------------
  function bindReportIframeAutoHeight() {
    window.addEventListener('message', (e) => {
      if (!e || !e.data || e.data.type !== 'wb-report-height') return;
      const h = parseInt(e.data.height, 10);
      if (!h || !isFinite(h)) return;
      document.querySelectorAll('iframe[data-resizable]').forEach((f) => {
        // 增加 12px 缓冲，避免最后一行紧贴 iframe 底边
        f.style.height = (h + 12) + 'px';
      });
    });
  }

  // 暴露到 window
  window.__STATE__ = State;
  window.__ANALYZE__ = analyze;
  window.__loadSample__ = loadSampleData;
  window.__loadUploadedFile__ = loadUploadedFile;
  window.__openLearnModal__ = openLearnModal;
  window.__runStrategyFlow__ = runStrategyFlow;
})();
