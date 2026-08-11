/* ==========================================================================
   营销数字员工 · 营销策略规划 - 应用逻辑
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
    forecast: { name: '投前分析专家', role: '投前分析专家', avatar: '投', desc: '擅长转化瓶颈诊断｜竞对爆款监控｜客源流失排查' },
    strategy: { name: '营销策略专家', role: '营销策略专家', avatar: '策', desc: '结合本店、竞店和行业数据发现机会，帮你制定营销策略' },
    execute:  { name: '营销执行专家', role: '营销执行专家', avatar: '执', desc: '自动执行交给系统，精力留给策略' },
    review:   { name: '投后复盘专家', role: '投后复盘专家', avatar: '复', desc: '搞定数据提取、处理、分析，为您提供专业、准确的复盘报告' },
    content:  { name: '内容生成专家', role: '内容生成专家', avatar: '文', desc: '帮你生成符合品牌调性、合规的文案，一键即用' }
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
      { id: 'kb1', name: '一加手机品牌调性手册', meta: '知识库 · 12 篇 · 2 天前' },
      { id: 'kb2', name: '京东 3C 类目大促节奏', meta: '知识库 · 8 篇 · 1 周前' }
    ],
    memory: [
      { id: 'mem1', name: '上次大促复盘要点', meta: '记忆库 · 一加 vs IQOO · 3 天前' },
      { id: 'mem2', name: '高潜人群包偏好', meta: '记忆库 · 5 条 · 1 周前' }
    ],
    metric: [
      { id: 'm1', name: 'GMV 增长趋势', meta: '数据指标库 · 12 个月 · 每日更新' },
      { id: 'm2', name: '用户转化漏斗', meta: '数据指标库 · 5 阶段 · 实时' },
      { id: 'm3', name: '流入流出分析', meta: '数据指标库 · TOP100 · 每日' }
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
      timingRange: { start: '', end: '' },
      budget: 0,
      pools: [],
      extra: ''
    },
    configApplied: false,
    analysisResult: null,
    currentExpert: 'strategy',
    assets: JSON.parse(JSON.stringify(ASSETS_INIT)),
    currentAssetsTab: 'kb',
    chatMode: false,
    reportDone: false,
    pipelineRunning: false,
    reportSplitOpen: false,
    lastReportResult: null,
    fullscreenReturnToSplit: false,
    clarifyActive: false,
    clarifyProfile: 'strategy',
    clarifyDraft: null,
    clarifyManualStep: null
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
  function getAssetTypeLabel(tab) {
    return { kb: '知', memory: '记', metric: '指' }[tab] || '资';
  }

  function iconFileSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>';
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
  // 5. 专家卡片（仅营销策略专家可用，其余为待补充占位）
  // -----------------------------------------------------------------
  function bindExperts() {
    $$('.expert-card').forEach(card => {
      const expertKey = card.dataset.expert;
      const isComingSoon = card.classList.contains('coming-soon') || card.dataset.comingSoon === '1';

      card.addEventListener('click', (e) => {
        if (e.target.closest('.expert-summon')) return;
        if (isComingSoon) {
          toast('功能待补充，敬请期待');
          return;
        }
        activateExpert(card, expertKey);
      });

      const summonBtn = card.querySelector('.expert-summon');
      if (summonBtn) {
        summonBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (isComingSoon) {
            toast('功能待补充，敬请期待');
            return;
          }
          activateExpert(card, expertKey);
          $('#nlInput').focus();
        });
      }
    });
  }

  function activateExpert(card, expertKey) {
    $$('.expert-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    const prevExpert = State.currentExpert;
    State.currentExpert = expertKey;
    const input = $('#nlInput');
    if (input) {
      if (prevExpert !== expertKey) input.value = '';
      if (EXPERTS[expertKey]) {
        input.placeholder = '向「' + EXPERTS[expertKey].name + '」提问：描述店铺、节点、预算与目标…';
      }
      input.focus();
    }
    const name = (EXPERTS[expertKey] && EXPERTS[expertKey].name) || '营销策略专家';
    toast('已切换为' + name);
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
      };
    });
  }

  // -----------------------------------------------------------------
  // 7. 上传 & 数据源（+ 附件菜单）
  // -----------------------------------------------------------------
  function bindAttachMenu() {
    const wrap = $('#attachWrap');
    const btn = $('#attachBtn');
    const menu = $('#attachMenu');
    const input = $('#fileInput');
    if (!btn || !menu) return;

    function closeMenu() {
      menu.classList.remove('show');
      btn.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    }
    function toggleMenu(e) {
      e.stopPropagation();
      const open = menu.classList.toggle('show');
      btn.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    btn.addEventListener('click', toggleMenu);
    document.addEventListener('click', (e) => {
      if (wrap && !wrap.contains(e.target)) closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });

    menu.querySelectorAll('[data-attach-action]').forEach(it => {
      it.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = it.dataset.attachAction;
        closeMenu();
        if (action === 'local') {
          input.click();
        } else if (action === 'assets') {
          if (typeof openAssetsModal === 'function') openAssetsModal();
          else if ($('#assetsNavItem')) $('#assetsNavItem').click();
        }
      });
    });
  }

  function bindUpload() {
    const input = $('#fileInput');
    if (!input) return;
    input.onchange = (e) => {
      const f = e.target.files[0];
      if (f) loadUploadedFile(f);
      e.target.value = '';
    };
  }

  function selectPresetDataset(key) {
    State.presetDataset = key;
    const preset = PRESET_REPORTS[key];
    State.config = JSON.parse(JSON.stringify(preset.config));
    State.configApplied = true;
    renderPresetChip();
    renderConfigChip();
    openLearnInline();
    toast('已选择：' + preset.label + '，已自动配置竞品学习参数', 'success');
  }

  function clearPresetDataset() {
    State.presetDataset = null;
    State.configApplied = false;
    State.config = { target: '', competitors: [], timing: '', timingRange: { start: '', end: '' }, budget: 0, pools: [], extra: '' };
    renderPresetChip();
    renderConfigChip();
  }

  function normShopName(s) {
    return (s || '').toLowerCase().replace(/\s/g, '');
  }

  function normalizePoolType(type) {
    if (type === '拉新') return '竞品拉新';
    return type;
  }

  function normalizePools(pools) {
    return (pools || []).map(p => ({
      type: normalizePoolType(p.type),
      ratio: Number(p.ratio) || 0
    })).sort((a, b) => a.type.localeCompare(b.type));
  }

  function poolsConfigMatch(a, b) {
    const pa = normalizePools(a);
    const pb = normalizePools(b);
    if (pa.length !== pb.length) return false;
    return pa.every((p, i) => p.type === pb[i].type && p.ratio === pb[i].ratio);
  }

  function competitorsConfigMatch(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    const sa = a.map(normShopName).sort();
    const sb = b.map(normShopName).sort();
    return sa.every((c, i) => c === sb[i]);
  }

  /** 根据用户填写的店铺/节点/竞店/预算/配比匹配离线报告预设 */
  function matchPresetFromConfig(cfg) {
    if (!cfg || !cfg.target) return null;
    for (const key of Object.keys(PRESET_REPORTS)) {
      const preset = PRESET_REPORTS[key].config;
      if (cfg.target !== preset.target) continue;
      if (cfg.timing !== preset.timing) continue;
      if (Number(cfg.budget) !== Number(preset.budget)) continue;
      if (!competitorsConfigMatch(cfg.competitors, preset.competitors)) continue;
      if (!poolsConfigMatch(cfg.pools, preset.pools)) continue;
      return key;
    }
    return null;
  }

  function applyMatchedPreset(key) {
    if (!key || !PRESET_REPORTS[key]) return false;
    State.presetDataset = key;
    State.config = JSON.parse(JSON.stringify(PRESET_REPORTS[key].config));
    State.configApplied = true;
    renderPresetChip();
    renderConfigChip();
    return true;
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
    if (edit) edit.onclick = () => openLearnInline();
  }

  // -----------------------------------------------------------------
  // 8. 竞品学习模式（一句话填空）
  // -----------------------------------------------------------------
  function bindLearnModal() {
    $('#learnBtn').onclick = () => openLearnInline();
    const tagClose = $('#learnTagClose');
    if (tagClose) tagClose.onclick = () => closeLearnInline();
  }

  function stabilizeLandingScroll() {
    const body = $('#sessionBody');
    const content = $('#mainContent');
    if (body && content && !content.classList.contains('dialog-docked')) {
      body.scrollTop = 0;
    }
  }

  function updateLearnModeUI(open) {
    const guide = $('#guideFloat');
    const history = $('#learnHistoryPanel');
    const btn = $('#learnBtn');
    if (guide) guide.classList.toggle('learn-hidden', open);
    if (history) history.classList.toggle('show', open);
    if (btn) btn.classList.toggle('learn-active', open);
  }

  const LEARN_POOL_TYPES = ['拉新', '促转', '老客'];

  function displayPoolType(type) {
    if (type === '竞品拉新') return '拉新';
    return type;
  }

  function formatPoolsLabel(pools) {
    return (pools || []).map(p => `${displayPoolType(p.type)}${p.ratio}%`).join('+');
  }

  function ensureLearnPoolSlot() {
    // 空态也保留一个可填写的方向比例槽位，避免只剩「+」看不出要填什么
    if (!State.config.pools.length && !State.presetDataset) {
      State.config.pools = [{ type: '', ratio: '' }];
    }
  }

  function isPoolSlotFilled(p) {
    return !!(p && p.type && p.ratio !== '' && p.ratio != null);
  }

  function renderLearnPoolsInline() {
    ensureLearnPoolSlot();
    const wrap = $('#fPools');
    if (!wrap) return;
    wrap.innerHTML = '';
    const locked = !!State.presetDataset;

    State.config.pools.forEach((p, idx) => {
      if (idx > 0) {
        const join = document.createElement('span');
        join.className = 'learn-pool-join';
        join.textContent = '+';
        wrap.appendChild(join);
      }

      const uiType = p.type ? displayPoolType(p.type) : '';
      const item = document.createElement('span');
      item.className = 'learn-pool-item';
      const canRemove = !locked;
      item.innerHTML = `
        <span class="learn-combobox learn-blank-pool-type learn-pool-type-wrap">
          <input type="text" class="learn-combobox-input" placeholder="选择方向" title="投放方向" readonly autocomplete="off" size="4">
          <button type="button" class="learn-combobox-trigger" tabindex="-1" aria-label="展开方向列表">▾</button>
          <div class="learn-combobox-menu" hidden></div>
        </span>
        <input type="number" class="learn-blank learn-blank-pool-ratio" min="0" max="100" step="5" placeholder="比例" title="方向比例">
        <span class="pool-pct-suffix">%</span>
        ${canRemove ? '<button type="button" class="learn-pool-remove" title="移除该方向">−</button>' : ''}`;

      const typeWrap = item.querySelector('.learn-pool-type-wrap');
      const typeIn = item.querySelector('.learn-combobox-input');
      const typeMenu = item.querySelector('.learn-combobox-menu');
      const typeTrigger = item.querySelector('.learn-combobox-trigger');
      typeWrap.dataset.value = p.type || '';
      typeIn.value = uiType;
      typeIn.disabled = locked;
      typeTrigger.disabled = locked;
      syncAutosizeInput(typeIn, { min: 56, max: 120 });

      const usedTypes = State.config.pools
        .map((pool, i) => (i === idx || !pool.type ? null : displayPoolType(pool.type)))
        .filter(Boolean);

      if (!locked) {
        bindLearnCombobox({
          wrap: typeWrap,
          input: typeIn,
          menu: typeMenu,
          trigger: typeTrigger,
          allowCustom: false,
          getItems: () => LEARN_POOL_TYPES
            .filter(t => t === uiType || !usedTypes.includes(t))
            .map(t => ({ value: t, label: t })),
          onPick: (value, label) => {
            State.config.pools[idx].type = value;
            typeWrap.dataset.value = value;
            typeIn.value = label;
            syncAutosizeInput(typeIn, { min: 56, max: 120 });
            renderLearnPoolsInline();
          },
          onCommit: () => {}
        });
      }

      const ratioIn = item.querySelector('.learn-blank-pool-ratio');
      ratioIn.value = p.ratio === '' || p.ratio == null ? '' : p.ratio;
      ratioIn.disabled = locked;
      syncAutosizeInput(ratioIn, { min: 36, max: 64, pad: 12 });
      ratioIn.oninput = (e) => {
        State.config.pools[idx].ratio = e.target.value === '' ? '' : Number(e.target.value) || 0;
        syncAutosizeInput(ratioIn, { min: 36, max: 64, pad: 12 });
        const addBtnEl = wrap.querySelector('.learn-add-pool-inline');
        if (addBtnEl) {
          const last = State.config.pools[State.config.pools.length - 1];
          addBtnEl.disabled = locked
            || State.config.pools.length >= LEARN_POOL_TYPES.length
            || !isPoolSlotFilled(last);
        }
      };

      const removeBtn = item.querySelector('.learn-pool-remove');
      if (removeBtn) {
        removeBtn.onclick = () => {
          State.config.pools.splice(idx, 1);
          renderLearnPoolsInline();
        };
      }

      wrap.appendChild(item);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'learn-add-pool-inline';
    addBtn.title = '添加方向比例';
    addBtn.textContent = '+';
    const last = State.config.pools[State.config.pools.length - 1];
    const canAdd = !locked
      && State.config.pools.length < LEARN_POOL_TYPES.length
      && isPoolSlotFilled(last);
    addBtn.disabled = !canAdd;
    addBtn.onclick = () => addLearnPool();
    wrap.appendChild(addBtn);
  }

  function addLearnPool() {
    const last = State.config.pools[State.config.pools.length - 1];
    if (!isPoolSlotFilled(last)) return;
    if (State.config.pools.length >= LEARN_POOL_TYPES.length) return;
    State.config.pools.push({ type: '', ratio: '' });
    renderLearnPoolsInline();
  }

  function renderLearnPoolsUI() {
    renderLearnPoolsInline();
  }

  function isLearnInlineOpen() {
    const panel = $('#learnSentencePanel');
    return panel && panel.classList.contains('show');
  }

  const LEARN_HISTORY_KEY = 'wb_learn_config_history';
  const LEARN_HISTORY_MAX = 8;
  const LEARN_HISTORY_SEED = [
    PRESET_REPORTS.iqoo.config,
    PRESET_REPORTS.fotile.config,
    {
      target: 'OPPO京东自营旗舰店',
      competitors: ['vivo京东自营旗舰店'],
      timing: '大促节点',
      budget: 500000,
      pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }]
    }
  ];

  function isNonPromoTiming(timing) {
    return timing === '非大促节点' || /非大促/.test(timing || '');
  }

  function formatDateCN(iso) {
    if (!iso) return '';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[0]}年${Number(parts[1])}月${Number(parts[2])}日`;
  }

  function formatTimingLabel(cfg) {
    const timing = (cfg.timing || '').replace('节点', '') || cfg.timing || '';
    if (!isNonPromoTiming(cfg.timing)) return timing;
    const start = cfg.timingRange?.start;
    const end = cfg.timingRange?.end;
    if (start && end) return `${timing}（${formatDateCN(start)}-${formatDateCN(end)}）`;
    return timing;
  }

  function updateTimingRangeUI() {
    const isNonPromo = isNonPromoTiming(State.config.timing);
    const showRange = isNonPromo && !State.presetDataset;
    const rangeEl = $('#fTimingRange');
    const startEl = $('#fTimingStart');
    const endEl = $('#fTimingEnd');
    const suffixEl = $('#fTimingSuffix');
    if (rangeEl) rangeEl.hidden = !showRange;
    if (suffixEl) {
      suffixEl.textContent = isNonPromo ? '期间投放，' : '节点投放，';
    }
    if (startEl) {
      startEl.disabled = !!State.presetDataset || !showRange;
      startEl.value = showRange ? (State.config.timingRange?.start || '') : '';
    }
    if (endEl) {
      endEl.disabled = !!State.presetDataset || !showRange;
      endEl.value = showRange ? (State.config.timingRange?.end || '') : '';
    }
    if (!isNonPromo) State.config.timingRange = { start: '', end: '' };
  }

  function learnConfigSignature(cfg) {
    const pools = normalizePools(cfg.pools || []);
    const comps = (cfg.competitors || []).slice().sort().join('|');
    const range = cfg.timingRange || {};
    return [cfg.target, cfg.timing, range.start, range.end, cfg.budget, comps, JSON.stringify(pools), cfg.extra || ''].join('::');
  }

  function formatLearnHistoryLabel(cfg) {
    const shop = (cfg.target || '').replace('京东自营旗舰店', '') || '未选店铺';
    const timing = formatTimingLabel(cfg) || '未选节点';
    const comps = (cfg.competitors || [])
      .map(c => c.replace('京东自营旗舰店', ''))
      .join('、') || '未选竞店';
    const budget = cfg.budget >= 10000
      ? (cfg.budget / 10000).toFixed(cfg.budget % 10000 === 0 ? 0 : 1) + '万'
      : cfg.budget + '元';
    const pools = (cfg.pools || []).map(p => `${displayPoolType(p.type)}${p.ratio}%`).join(' + ');
    const extra = (cfg.extra || '').trim();
    return {
      title: `${shop} · ${timing} · ${comps}`,
      meta: `${budget} · ${pools || '未配置配比'}${extra ? ' · ' + extra : ''}`
    };
  }

  function readLearnHistory() {
    try {
      const raw = localStorage.getItem(LEARN_HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function writeLearnHistory(list) {
    try {
      localStorage.setItem(LEARN_HISTORY_KEY, JSON.stringify(list.slice(0, LEARN_HISTORY_MAX)));
    } catch (e) { /* ignore quota */ }
  }

  function ensureLearnHistorySeed() {
    if (readLearnHistory().length) return;
    writeLearnHistory(LEARN_HISTORY_SEED.map(c => ({
      config: JSON.parse(JSON.stringify(c)),
      savedAt: Date.now()
    })));
  }

  function saveLearnHistory(cfg) {
    if (!cfg || !cfg.target) return;
    const entry = {
      config: JSON.parse(JSON.stringify(cfg)),
      savedAt: Date.now()
    };
    const sig = learnConfigSignature(entry.config);
    const list = readLearnHistory().filter(item => learnConfigSignature(item.config) !== sig);
    list.unshift(entry);
    writeLearnHistory(list);
    renderLearnHistory();
  }

  function applyLearnHistoryConfig(cfg) {
    State.config = JSON.parse(JSON.stringify(cfg));
    if (!State.config.timingRange) State.config.timingRange = { start: '', end: '' };
    if (State.config.extra == null) State.config.extra = '';
    State.configApplied = false;
    const matched = matchPresetFromConfig(State.config);
    if (matched) {
      State.presetDataset = matched;
    } else {
      State.presetDataset = null;
    }
    renderPresetChip();
    renderConfigChip();
    renderLearnSentence();
    const nl = $('#nlInput');
    if (nl && isLearnInlineOpen()) nl.value = State.config.extra || '';
    toast('已填入历史配置', 'success');
  }

  function renderLearnHistory() {
    const listEl = $('#learnHistoryList');
    if (!listEl) return;
    const items = readLearnHistory();
    if (!items.length) {
      listEl.innerHTML = '<div class="learn-history-empty">暂无历史记录，发送后将自动保存</div>';
      return;
    }
    listEl.innerHTML = items.map((item, idx) => {
      const label = formatLearnHistoryLabel(item.config);
      return `
        <button type="button" class="learn-history-item" data-idx="${idx}">
          <div class="item-body">
            <div class="item-title">${escapeHtml(label.title)}</div>
            <div class="item-meta">${escapeHtml(label.meta)}</div>
          </div>
          <span class="item-action">填入</span>
        </button>`;
    }).join('');
    listEl.querySelectorAll('.learn-history-item').forEach(btn => {
      btn.onclick = () => {
        const item = items[Number(btn.dataset.idx)];
        if (item) applyLearnHistoryConfig(item.config);
      };
    });
  }

  function syncLearnPoolsFromInline() {
    const wrap = $('#fPools');
    if (!wrap) return;
    wrap.querySelectorAll('.learn-pool-item').forEach((item, idx) => {
      if (!State.config.pools[idx]) return;
      const typeWrap = item.querySelector('.learn-pool-type-wrap');
      const input = item.querySelector('.learn-blank-pool-ratio');
      if (typeWrap && typeWrap.dataset.value != null) {
        State.config.pools[idx].type = typeWrap.dataset.value;
      }
      if (input) State.config.pools[idx].ratio = input.value === '' ? '' : Number(input.value) || 0;
    });
  }

  function syncLearnFromSentence() {
    const targetSel = $('#fTarget');
    const timingSel = $('#fTiming');
    const budgetIn = $('#fBudget');
    const startEl = $('#fTimingStart');
    const endEl = $('#fTimingEnd');
    if (targetSel) State.config.target = resolveShopInput(targetSel.value);
    if (timingSel) {
      const t = (timingSel.value || '').trim();
      if (!t) State.config.timing = '';
      else if (/非大促/.test(t)) State.config.timing = '非大促节点';
      else if (/大促/.test(t)) State.config.timing = '大促节点';
    }
    if (budgetIn) State.config.budget = Number(budgetIn.value) || 0;
    const nl = $('#nlInput');
    if (nl && isLearnInlineOpen()) State.config.extra = (nl.value || '').trim();
    syncLearnPoolsFromInline();
    if (isNonPromoTiming(State.config.timing)) {
      State.config.timingRange = {
        start: startEl?.value || '',
        end: endEl?.value || ''
      };
    } else {
      State.config.timingRange = { start: '', end: '' };
    }
  }

  function buildLearnSentenceText() {
    const target = (State.config.target || '').replace('京东自营旗舰店', '') || State.config.target;
    const timing = formatTimingLabel(State.config);
    const comps = State.config.competitors
      .map(c => c.replace('京东自营旗舰店', ''))
      .join('、');
    const budget = State.config.budget;
    const ratio = formatPoolsLabel(State.config.pools);
    const timingVerb = isNonPromoTiming(State.config.timing) ? '期间' : '节点';
    const extra = (State.config.extra || '').trim();
    let text = `请帮我制定营销策略：我的店铺是${target}，需要在${timing}${timingVerb}投放，参考核心竞店${comps}，预算总共${budget}元，其中${ratio}`;
    if (extra) text += `。${extra}`;
    else text += '。';
    return text;
  }

  function openLearnInline() {
    renderLearnSentence();
    renderLearnHistory();
    const panel = $('#learnSentencePanel');
    const input = $('#superInput');
    if (panel) panel.classList.add('show');
    if (input) input.classList.add('learn-active');
    const nl = $('#nlInput');
    if (nl) {
      // 对话框下方保留自由输入，仅回填用户补充内容
      nl.value = State.config.extra || '';
      nl.placeholder = '';
    }
    updateLearnModeUI(true);
    stabilizeLandingScroll();
    const targetSel = $('#fTarget');
    if (targetSel) targetSel.focus({ preventScroll: true });
  }

  function closeLearnInline() {
    syncLearnFromSentence();
    const panel = $('#learnSentencePanel');
    const input = $('#superInput');
    if (panel) panel.classList.remove('show');
    if (input) input.classList.remove('learn-active');
    const nl = $('#nlInput');
    if (nl) {
      nl.placeholder = '描述你的店铺、节点、预算与目标，例如：请帮我制定大促营销策略…';
    }
    updateLearnModeUI(false);
    stabilizeLandingScroll();
  }

  function toggleLearnInline() {
    if (isLearnInlineOpen()) closeLearnInline();
    else openLearnInline();
  }

  function validateLearnConfig() {
    syncLearnFromSentence();
    const total = State.config.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    if (!State.config.target) { toast('请选择目标店铺', 'error'); return false; }
    if (!State.config.competitors.length) { toast('请至少选择 1 家竞店', 'error'); return false; }
    if (!(State.config.budget > 0)) { toast('预算必须大于 0', 'error'); return false; }
    if (!State.config.timing) { toast('请选择投放时机', 'error'); return false; }
    if (isNonPromoTiming(State.config.timing) && !State.presetDataset) {
      const { start, end } = State.config.timingRange || {};
      if (!start || !end) { toast('请选择非大促投放的起止日期', 'error'); return false; }
      if (start > end) { toast('结束日期不能早于开始日期', 'error'); return false; }
    }
    if (!State.config.pools.length || State.config.pools.every(p => !p.type && (p.ratio === '' || p.ratio == null))) {
      toast('请填写方向比例', 'error'); return false;
    }
    if (State.config.pools.some(p => !p.type)) { toast('请选择投放方向', 'error'); return false; }
    if (State.config.pools.some(p => p.ratio === '' || p.ratio == null)) { toast('请填写方向比例', 'error'); return false; }
    if (total !== 100) { toast('方向比例合计必须等于 100%', 'error'); return false; }
    return true;
  }

  function commitLearnConfig() {
    State.configApplied = true;
    renderConfigChip();
  }

  /** 配置完成即生成：写入文案并直接跑策略流程 */
  function generateFromLearn() {
    if (!validateLearnConfig()) return;
    const nl = $('#nlInput');
    if (nl) State.config.extra = (nl.value || '').trim();
    commitLearnConfig();
    saveLearnHistory(State.config);
    const matched = matchPresetFromConfig(State.config);
    if (matched) applyMatchedPreset(matched);
    if (nl) nl.value = buildLearnSentenceText();
    closeLearnInline();
    State.currentExpert = 'strategy';
    runStrategyFlow();
    toast('配置已确认，正在生成策略规划…', 'success');
  }

  function renderConfigChip() {
    const chip = $('#configChip');
    if (!chip) return;
    if (!State.configApplied) { chip.style.display = 'none'; return; }
    const cfg = State.config;
    const poolsStr = formatPoolsLabel(cfg.pools);
    const summary = cfg.target.replace('京东自营旗舰店', '') +
      ' · ' + formatTimingLabel(cfg) +
      ' · ' + (cfg.budget / 10000).toFixed(0) + '万' +
      ' · ' + poolsStr;
    chip.style.display = 'inline-flex';
    chip.querySelector('.summary').textContent = summary;
  }

  function resolveShopInput(raw) {
    const val = (raw || '').trim();
    if (!val) return '';
    const exact = ALL_SHOPS.find(s => s === val);
    if (exact) return exact;
    const byShort = ALL_SHOPS.find(s => shopShortName(s) === val || s.includes(val));
    if (byShort) return byShort;
    return val;
  }

  function shopInputDisplay(name) {
    if (!name) return '';
    return ALL_SHOPS.includes(name) ? shopShortName(name) : name;
  }

  function restoreLearnComboboxMenu(menu) {
    if (!menu) return;
    const host = menu._learnHost || (menu.dataset.hostId ? document.getElementById(menu.dataset.hostId) : null);
    menu.hidden = true;
    menu.classList.remove('learn-combobox-menu-portal');
    menu.style.position = '';
    menu.style.top = '';
    menu.style.left = '';
    menu.style.minWidth = '';
    menu.style.zIndex = '';
    if (host && menu.parentElement !== host) host.appendChild(menu);
  }

  function closeAllLearnComboboxMenus(exceptWrap) {
    document.querySelectorAll('.learn-combobox').forEach(box => {
      if (exceptWrap && box === exceptWrap) return;
      box.classList.remove('is-open');
      const menu = box._learnMenu || box.querySelector('.learn-combobox-menu');
      if (menu) restoreLearnComboboxMenu(menu);
    });
    document.querySelectorAll('.learn-combobox-menu-portal').forEach(menu => {
      const host = menu._learnHost || (menu.dataset.hostId ? document.getElementById(menu.dataset.hostId) : null);
      if (exceptWrap && host === exceptWrap) return;
      if (host) host.classList.remove('is-open');
      restoreLearnComboboxMenu(menu);
    });
  }

  function placeLearnComboboxMenu(wrap, menu) {
    if (!wrap.id) wrap.id = 'learnCombo_' + Math.random().toString(36).slice(2, 9);
    menu.dataset.hostId = wrap.id;
    menu._learnHost = wrap;
    wrap._learnMenu = menu;
    const rect = wrap.getBoundingClientRect();
    menu.classList.add('learn-combobox-menu-portal');
    menu.style.position = 'fixed';
    menu.style.top = Math.round(rect.bottom + 4) + 'px';
    menu.style.left = Math.round(rect.left) + 'px';
    menu.style.minWidth = Math.max(120, Math.round(rect.width)) + 'px';
    menu.style.zIndex = '10000';
    document.body.appendChild(menu);
    menu.hidden = false;
  }

  function bindLearnCombobox({
    wrap,
    input,
    menu,
    trigger,
    getItems,
    onPick,
    onCommit,
    allowCustom = true,
    emptyHint = '可输入自定义店铺名'
  }) {
    if (!wrap || !input || !menu) return;
    wrap._learnMenu = menu;
    menu._learnHost = wrap;

    function closeMenu() {
      wrap.classList.remove('is-open');
      restoreLearnComboboxMenu(menu);
    }

    function openMenu() {
      closeAllLearnComboboxMenus(wrap);
      const query = allowCustom ? (input.value || '').trim().toLowerCase() : '';
      const items = getItems().filter(item => {
        if (!query) return true;
        return item.label.toLowerCase().includes(query) || item.value.toLowerCase().includes(query);
      });
      let html = items.map(item =>
        `<button type="button" class="learn-combobox-option" data-value="${escapeHtml(item.value)}" data-label="${escapeHtml(item.label)}">${escapeHtml(item.label)}</button>`
      ).join('');
      if (!items.length) {
        html = `<div class="learn-combobox-hint">暂无匹配项</div>`;
      } else if (allowCustom) {
        html += query
          ? `<div class="learn-combobox-hint">按 Enter 使用「${escapeHtml(input.value.trim())}」</div>`
          : `<div class="learn-combobox-hint">${escapeHtml(emptyHint)}</div>`;
      }
      menu.innerHTML = html;
      wrap.classList.add('is-open');
      placeLearnComboboxMenu(wrap, menu);
    }

    if (trigger) trigger.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (input.disabled) return;
      if (!menu.hidden && menu.parentElement === document.body) closeMenu();
      else openMenu();
    };

    input.onfocus = () => {
      if (input.disabled) return;
      openMenu();
    };
    input.oninput = () => {
      if (input.disabled || !allowCustom) return;
      openMenu();
    };
    input.onclick = (e) => {
      e.stopPropagation();
      if (input.disabled) return;
      openMenu();
    };

    menu.onmousedown = (e) => {
      const btn = e.target.closest('.learn-combobox-option[data-value]');
      if (!btn) return;
      e.preventDefault();
      input.value = btn.dataset.label;
      onPick(btn.dataset.value, btn.dataset.label);
      closeMenu();
    };

    input.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (allowCustom) onCommit();
        closeMenu();
      } else if (e.key === 'Escape') {
        closeMenu();
      } else if (!allowCustom && (e.key.length === 1 || e.key === 'Backspace')) {
        e.preventDefault();
      }
    };

    input.onblur = () => {
      setTimeout(() => {
        if (!wrap.contains(document.activeElement) && !menu.contains(document.activeElement)) {
          if (allowCustom) onCommit();
          closeMenu();
        }
      }, 120);
    };
  }

  if (!window._learnComboboxDocBound) {
    window._learnComboboxDocBound = true;
    document.addEventListener('click', (e) => {
      if (e.target.closest('.learn-combobox') || e.target.closest('.learn-combobox-menu-portal')) return;
      closeAllLearnComboboxMenus();
    });
    window.addEventListener('scroll', () => closeAllLearnComboboxMenus(), true);
    window.addEventListener('resize', () => closeAllLearnComboboxMenus());
  }

  let targetComboboxBound = false;
  let timingComboboxBound = false;

  function measureLearnTextWidth(text, refEl) {
    const canvas = measureLearnTextWidth._canvas || (measureLearnTextWidth._canvas = document.createElement('canvas'));
    const ctx = canvas.getContext('2d');
    const style = window.getComputedStyle(refEl);
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return ctx.measureText(text || '').width;
  }

  function syncAutosizeInput(input, opts) {
    if (!input) return;
    const min = (opts && opts.min) || 40;
    const max = (opts && opts.max) || 220;
    const pad = (opts && opts.pad) || 14;
    const text = String(input.value || input.placeholder || '占位');
    const width = Math.ceil(measureLearnTextWidth(text, input)) + pad;
    input.style.width = Math.max(min, Math.min(max, width)) + 'px';
  }

  // 兼容旧调用名
  function syncCompactComboboxWidth(input) {
    syncAutosizeInput(input, { min: 40, max: 220, pad: 14 });
  }

  function bindAutosizeOnInput(input, opts) {
    if (!input || input._autosizeBound) return;
    input._autosizeBound = true;
    const sync = () => syncAutosizeInput(input, opts);
    input.addEventListener('input', sync);
    input.addEventListener('change', sync);
    sync();
  }

  function timingDisplay(value) {
    if (!value) return '';
    return String(value).replace('节点', '');
  }

  function bindTargetCombobox() {
    if (targetComboboxBound) return;
    targetComboboxBound = true;
    bindLearnCombobox({
      wrap: $('#fTargetWrap'),
      input: $('#fTarget'),
      menu: $('#fTargetMenu'),
      trigger: $('#fTargetTrigger'),
      allowCustom: true,
      emptyHint: '可输入自定义店铺名',
      getItems: () => getShopComboboxItems(),
      onPick: (value) => {
        State.config.target = value;
        applyTargetFromInput();
      },
      onCommit: applyTargetFromInput
    });
  }

  function bindTimingCombobox() {
    if (timingComboboxBound) return;
    timingComboboxBound = true;
    bindLearnCombobox({
      wrap: $('#fTimingWrap'),
      input: $('#fTiming'),
      menu: $('#fTimingMenu'),
      trigger: $('#fTimingTrigger'),
      allowCustom: false,
      getItems: () => ([
        { value: '大促节点', label: '大促' },
        { value: '非大促节点', label: '非大促' }
      ]),
      onPick: (value) => {
        State.config.timing = value;
        $('#fTiming').value = timingDisplay(value);
        syncAutosizeInput($('#fTiming'), { min: 56, max: 120 });
        updateTimingRangeUI();
      },
      onCommit: () => {}
    });
  }

  function getShopComboboxItems(exclude) {
    const skip = new Set([].concat(exclude || []).filter(Boolean));
    return ALL_SHOPS
      .filter(s => !skip.has(s))
      .map(s => ({ value: s, label: shopShortName(s) }));
  }

  function applyTargetFromInput() {
    const targetIn = $('#fTarget');
    if (!targetIn) return;
    const resolved = resolveShopInput(targetIn.value);
    const prev = State.config.target;
    State.config.target = resolved;
    targetIn.value = shopInputDisplay(resolved);
    syncAutosizeInput(targetIn, { min: 72, max: 200 });
    if (resolved && resolved !== prev && DEFAULT_COMPETITORS[resolved]) {
      State.config.competitors = DEFAULT_COMPETITORS[resolved].slice();
    }
    renderCompetitors();
  }

  function addCompetitorFromInput(raw) {
    const val = resolveShopInput(raw);
    if (!val) return false;
    if (val === State.config.target) {
      toast('竞店不能与目标店铺相同', 'error');
      return false;
    }
    if (State.config.competitors.includes(val)) return false;
    State.config.competitors.push(val);
    renderCompetitors();
    return true;
  }

  function renderLearnSentence() {
    const targetIn = $('#fTarget');
    if (targetIn) {
      targetIn.value = shopInputDisplay(State.config.target);
      targetIn.disabled = !!State.presetDataset;
      const trigger = $('#fTargetTrigger');
      if (trigger) trigger.disabled = !!State.presetDataset;
      bindAutosizeOnInput(targetIn, { min: 72, max: 200 });
      syncAutosizeInput(targetIn, { min: 72, max: 200 });
    }
    bindTargetCombobox();
    bindTimingCombobox();

    const timingIn = $('#fTiming');
    if (timingIn) {
      timingIn.value = timingDisplay(State.config.timing);
      timingIn.disabled = !!State.presetDataset;
      syncAutosizeInput(timingIn, { min: 56, max: 120 });
      const timingTrigger = $('#fTimingTrigger');
      if (timingTrigger) timingTrigger.disabled = !!State.presetDataset;
    }
    if (!State.config.timingRange) State.config.timingRange = { start: '', end: '' };

    const startEl = $('#fTimingStart');
    const endEl = $('#fTimingEnd');
    if (startEl) {
      startEl.onchange = (e) => {
        State.config.timingRange = State.config.timingRange || { start: '', end: '' };
        State.config.timingRange.start = e.target.value;
      };
    }
    if (endEl) {
      endEl.onchange = (e) => {
        State.config.timingRange = State.config.timingRange || { start: '', end: '' };
        State.config.timingRange.end = e.target.value;
      };
    }
    updateTimingRangeUI();

    const budgetIn = $('#fBudget');
    if (budgetIn) {
      budgetIn.value = State.config.budget || '';
      budgetIn.disabled = !!State.presetDataset;
      State.config.budget = Number(budgetIn.value) || State.config.budget || 0;
      budgetIn.onchange = (e) => {
        State.config.budget = Number(e.target.value) || 0;
        syncAutosizeInput(budgetIn, { min: 56, max: 140, pad: 28 });
      };
      budgetIn.oninput = (e) => {
        State.config.budget = Number(e.target.value) || 0;
        syncAutosizeInput(budgetIn, { min: 56, max: 140, pad: 28 });
      };
      syncAutosizeInput(budgetIn, { min: 56, max: 140, pad: 28 });
    }

    renderCompetitors();
    renderLearnPoolsInline();
  }

  /** @deprecated 保留供重置等内部调用 */
  function renderStrategyForm() {
    renderLearnSentence();
  }

  function renderCompetitors() {
    const wrap = $('#fCompetitors');
    wrap.innerHTML = '';
    const locked = !!State.presetDataset;

    State.config.competitors.forEach(c => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      const label = shopInputDisplay(c);
      chip.innerHTML = locked
        ? escapeHtml(label)
        : `${escapeHtml(label)} <button type="button" title="移除">×</button>`;
      if (!locked) {
        chip.querySelector('button').onclick = () => {
          State.config.competitors = State.config.competitors.filter(x => x !== c);
          renderCompetitors();
        };
      }
      wrap.appendChild(chip);
    });

    if (locked) return;

    const compWrap = document.createElement('span');
    compWrap.className = 'learn-combobox learn-blank-comp';
    compWrap.innerHTML = `
      <input type="text" class="learn-combobox-input" placeholder="${State.config.competitors.length ? '+ 竞店' : '选择或输入竞店'}" autocomplete="off">
      <button type="button" class="learn-combobox-trigger" tabindex="-1" aria-label="展开竞店列表">▾</button>
      <div class="learn-combobox-menu" hidden></div>`;
    wrap.appendChild(compWrap);

    const input = compWrap.querySelector('.learn-combobox-input');
    const menu = compWrap.querySelector('.learn-combobox-menu');
    const trigger = compWrap.querySelector('.learn-combobox-trigger');
    syncAutosizeInput(input, { min: 56, max: 180 });

    const commitCompetitor = () => {
      if (addCompetitorFromInput(input.value)) input.value = '';
      syncAutosizeInput(input, { min: 56, max: 180 });
    };

    bindLearnCombobox({
      wrap: compWrap,
      input,
      menu,
      trigger,
      allowCustom: true,
      emptyHint: '可输入自定义竞店名',
      getItems: () => getShopComboboxItems([State.config.target].concat(State.config.competitors)),
      onPick: (value) => {
        input.value = shopInputDisplay(value);
        addCompetitorFromInput(value);
        input.value = '';
        syncAutosizeInput(input, { min: 56, max: 180 });
      },
      onCommit: commitCompetitor
    });
    input.addEventListener('input', () => syncAutosizeInput(input, { min: 56, max: 180 }));
  }

  // 策略池选项（分析引擎用，竞品学习 UI 仅展示拉新/促转/老客）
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

  function resetStrategyForm() {
    if (State.presetDataset) {
      State.config = JSON.parse(JSON.stringify(PRESET_REPORTS[State.presetDataset].config));
    } else {
      State.config = {
        target: '', competitors: [], timing: '', timingRange: { start: '', end: '' }, budget: 0, pools: [], extra: ''
      };
    }
    State.configApplied = false;
    renderConfigChip();
    renderLearnSentence();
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
      const metaPrefix = { kb: '知识库', memory: '记忆库', metric: '数据指标库' }[tab];
      State.assets[tab].unshift({
        id, name,
        meta: metaPrefix + ' · 刚刚'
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
        <div class="assets-empty-icon">${iconFileSvg()}</div>
        <div>暂无资产，点击右上角「新增」添加</div>
      </div>`;
      return;
    }
    const iconClass = { kb: 'kb', memory: 'mem', metric: 'metric' }[State.currentAssetsTab];
    list.innerHTML = items.map(it => `
      <div class="asset-item">
        <div class="asset-icon ${iconClass}">${getAssetTypeLabel(State.currentAssetsTab)}</div>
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
  // 10. 多轮澄清（按问题类型走不同澄清链路）
  // -----------------------------------------------------------------
  const CLARIFY_MANUAL_LABEL = '我在下方输入框补充';

  const CLARIFY_POOL_PRESETS = [
    { label: '促转 70% + 拉新 30%', pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }] },
    { label: '纯促转 100%', pools: [{ type: '促转', ratio: 100 }] },
    { label: '促转 50% + 拉新 50%', pools: [{ type: '促转', ratio: 50 }, { type: '竞品拉新', ratio: 50 }] }
  ];

  const CLARIFY_BUDGET_PRESETS = [
    { label: '2 万元', value: 20000 },
    { label: '5 万元', value: 50000 },
    { label: '20 万元', value: 200000 },
    { label: '50 万元', value: 500000 }
  ];

  const CLARIFY_PERIOD_PRESETS = {
    gmv_trend: [
      { label: '近 3 个月', value: '近3个月' },
      { label: '近 6 个月', value: '近6个月' },
      { label: '近 12 个月', value: '近12个月' }
    ],
    funnel: [
      { label: '近 7 天', value: '近7天' },
      { label: '近 30 天', value: '近30天' },
      { label: '大促期间', value: '大促期间' },
      { label: '非大促常态', value: '非大促常态' }
    ]
  };

  const CLARIFY_BENCHMARK_PRESETS = [
    { label: '手机通讯行业整体', value: '手机通讯行业整体' },
    { label: '同价位段 TOP10 均值', value: '同价位段TOP10均值' },
    { label: '同品类店铺均值', value: '同品类店铺均值' }
  ];

  const CLARIFY_FUNNEL_SCOPE_PRESETS = [
    { label: '全链路（浏览→成交）', value: '全链路' },
    { label: '浏览 → 加购', value: '浏览→加购' },
    { label: '加购 → 成交', value: '加购→成交' },
    { label: '支付 → 复购', value: '支付→复购' }
  ];

  const CLARIFY_PROFILES = {
    strategy: {
      id: 'strategy',
      intro: '好的，我来帮您制定营销策略。为了给出更准确的方案，需要先确认几个信息：',
      steps: ['target', 'timing', 'competitor', 'budget', 'pools'],
      emptyDraft: () => ({ target: '', competitors: [], timing: '', timingRange: { start: '', end: '' }, budget: 0, pools: [], extra: '' })
    },
    gmv_trend: {
      id: 'gmv_trend',
      intro: '好的，我来帮您对比 GMV 增长趋势。为了给出准确的对标结论，需要先确认几个信息：',
      steps: ['target', 'period', 'benchmark'],
      emptyDraft: () => ({ target: '', period: '', benchmark: '' })
    },
    funnel: {
      id: 'funnel',
      intro: '好的，我来帮您做转化漏斗对比分析。需要先确认几个信息：',
      steps: ['target', 'competitor', 'funnelScope', 'period'],
      emptyDraft: () => ({ target: '', competitors: [], funnelScope: '', period: '' })
    }
  };

  const CLARIFY_INTENT_RULES = [
    { intent: 'gmv_trend', match: /GMV|增长趋势|行业.*对比|对比行业/ },
    { intent: 'funnel', match: /转化漏斗|漏斗分析|转化.*竞对|竞对.*转化/ },
    { intent: 'strategy', match: /投放策略|营销策略|竞店表现|策略规划|制定.*策略|参考竞店/ }
  ];

  function shopShortName(shop) {
    return (shop || '').replace('京东自营旗舰店', '').replace('手机', '').trim();
  }

  function detectClarifyIntent(text) {
    const t = (text || '').trim();
    for (const rule of CLARIFY_INTENT_RULES) {
      if (rule.match.test(t)) return rule.intent;
    }
    return 'strategy';
  }

  function getClarifyProfile() {
    return CLARIFY_PROFILES[State.clarifyProfile] || CLARIFY_PROFILES.strategy;
  }

  function getClarifySteps() {
    return getClarifyProfile().steps;
  }

  function resetClarifyFlow() {
    State.clarifyActive = false;
    State.clarifyProfile = 'strategy';
    State.clarifyDraft = null;
    State.clarifyManualStep = null;
  }

  function emptyClarifyDraft(profileId) {
    const profile = CLARIFY_PROFILES[profileId || State.clarifyProfile] || CLARIFY_PROFILES.strategy;
    return profile.emptyDraft();
  }

  function extractHintsFromText(text, draft, profileId) {
    if (!text || !draft) return;
    const profile = profileId || State.clarifyProfile || 'strategy';

    ALL_SHOPS.forEach(shop => {
      const short = shopShortName(shop);
      if (text.includes(shop) || (short && text.includes(short))) {
        if (!draft.target) draft.target = shop;
        else if (draft.competitors && shop !== draft.target && !draft.competitors.includes(shop)) {
          draft.competitors.push(shop);
        }
      }
    });

    if (profile === 'strategy') {
      if (/非大促/.test(text)) draft.timing = '非大促节点';
      else if (/大促/.test(text)) draft.timing = '大促节点';

      const wanMatch = text.match(/(\d+(?:\.\d+)?)\s*万/);
      if (wanMatch) draft.budget = Math.round(Number(wanMatch[1]) * 10000);
      else {
        const numMatch = text.match(/(?:预算|总共|共计)?\s*(\d{4,})/);
        if (numMatch) draft.budget = Number(numMatch[1]);
      }

      if (/促转.*70.*拉新.*30|70\s*%.*30\s*%|结转\s*70.*拉新\s*30/i.test(text)) {
        draft.pools = [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }];
      } else if (/纯促转|促转\s*100|100\s*%.*促转/.test(text)) {
        draft.pools = [{ type: '促转', ratio: 100 }];
      } else if (/促转.*50.*拉新.*50|50\s*%.*50\s*%/.test(text)) {
        draft.pools = [{ type: '促转', ratio: 50 }, { type: '竞品拉新', ratio: 50 }];
      }
      return;
    }

    if (profile === 'gmv_trend') {
      if (/12\s*个?月|近\s*1\s*年/.test(text)) draft.period = '近12个月';
      else if (/6\s*个?月|半年/.test(text)) draft.period = '近6个月';
      else if (/3\s*个?月|季度/.test(text)) draft.period = '近3个月';
      if (/TOP10|同价位/.test(text)) draft.benchmark = '同价位段TOP10均值';
      else if (/同品类|品类均值/.test(text)) draft.benchmark = '同品类店铺均值';
      else if (/行业|整体/.test(text)) draft.benchmark = '手机通讯行业整体';
      return;
    }

    if (profile === 'funnel') {
      if (/全链路|浏览.*成交/.test(text)) draft.funnelScope = '全链路';
      else if (/浏览.*加购/.test(text)) draft.funnelScope = '浏览→加购';
      else if (/加购.*成交/.test(text)) draft.funnelScope = '加购→成交';
      else if (/复购/.test(text)) draft.funnelScope = '支付→复购';
      if (/近\s*7\s*天|7\s*天/.test(text)) draft.period = '近7天';
      else if (/近\s*30\s*天|30\s*天|一个月/.test(text)) draft.period = '近30天';
      else if (/非大促|常态/.test(text)) draft.period = '非大促常态';
      else if (/大促/.test(text)) draft.period = '大促期间';
    }
  }

  function appendManualClarifyOption(options) {
    return options.concat([{
      tag: String.fromCharCode(65 + options.length),
      label: CLARIFY_MANUAL_LABEL,
      value: '__manual__',
      manual: true
    }]);
  }

  function getManualClarifyPrompt(step) {
    const profile = State.clarifyProfile || 'strategy';
    const prompts = {
      strategy: {
        target: '好的，请在下方输入框告诉我目标店铺名称，例如「一加手机」。',
        timing: '好的，请在下方输入框说明投放节点，例如「大促」或「非大促」。',
        competitor: '好的，请在下方输入框告诉我竞店名称，例如「iQOO」。',
        budget: '好的，请在下方输入框告诉我预算，例如「5万」或「50000」。',
        pools: '好的，请在下方输入框说明策略配比，例如「促转70%+拉新30%」。'
      },
      gmv_trend: {
        target: '好的，请在下方输入框告诉我要分析的店铺，例如「一加手机」。',
        period: '好的，请在下方输入框说明时间范围，例如「近6个月」。',
        benchmark: '好的，请在下方输入框说明对比基准，例如「手机通讯行业整体」。'
      },
      funnel: {
        target: '好的，请在下方输入框告诉我本店名称，例如「一加手机」。',
        competitor: '好的，请在下方输入框告诉我要对标的竞店，例如「iQOO」。',
        funnelScope: '好的，请在下方输入框说明分析环节，例如「加购→成交」。',
        period: '好的，请在下方输入框说明统计周期，例如「近30天」或「大促期间」。'
      }
    };
    return (prompts[profile] && prompts[profile][step]) || '好的，请在下方输入框补充说明。';
  }

  function getManualClarifyPlaceholder(step) {
    const profile = State.clarifyProfile || 'strategy';
    const placeholders = {
      strategy: {
        target: '目标店铺：',
        timing: '投放节点：',
        competitor: '参考竞店：',
        budget: '总预算：',
        pools: '策略配比：'
      },
      gmv_trend: {
        target: '分析店铺：',
        period: '时间范围：',
        benchmark: '对比基准：'
      },
      funnel: {
        target: '本店：',
        competitor: '对标竞店：',
        funnelScope: '分析环节：',
        period: '统计周期：'
      }
    };
    return (placeholders[profile] && placeholders[profile][step]) || '';
  }

  function getClarifyAnswerLabel(step, value) {
    if (value === '__manual__' || value == null) return '';
    if (step === 'target' || step === 'competitor') return shopShortName(value);
    if (step === 'timing') return String(value).replace('节点', '');
    if (step === 'budget') return fmtMoney(value);
    if (step === 'pools') {
      return (value || []).map(p => p.type + p.ratio + '%').join(' + ');
    }
    if (step === 'period' || step === 'benchmark' || step === 'funnelScope') return String(value);
    return String(value);
  }

  function clarifyValueKey(value) {
    if (value === '__manual__') return '__manual__';
    if (Array.isArray(value) || (value && typeof value === 'object')) {
      return JSON.stringify(value);
    }
    return String(value);
  }

  function clearClarifyField(draft, step) {
    if (step === 'target') draft.target = '';
    else if (step === 'timing') draft.timing = '';
    else if (step === 'competitor') draft.competitors = [];
    else if (step === 'budget') draft.budget = 0;
    else if (step === 'pools') draft.pools = [];
    else if (step === 'period') draft.period = '';
    else if (step === 'benchmark') draft.benchmark = '';
    else if (step === 'funnelScope') draft.funnelScope = '';
  }

  function clearClarifyFromStep(step) {
    const draft = State.clarifyDraft;
    if (!draft) return;
    const steps = getClarifySteps();
    const idx = steps.indexOf(step);
    if (idx < 0) return;
    for (let i = idx; i < steps.length; i++) clearClarifyField(draft, steps[i]);
  }

  function removeClarifyCardsFromStep(step) {
    const steps = getClarifySteps();
    const idx = steps.indexOf(step);
    if (idx < 0) return;
    steps.slice(idx).forEach(s => {
      $$('.clarify-card[data-clarify-step="' + s + '"]').forEach(card => card.remove());
    });
  }

  function getNextClarifyStep() {
    const draft = State.clarifyDraft;
    if (!draft) return null;
    const profile = State.clarifyProfile || 'strategy';

    if (profile === 'gmv_trend') {
      if (!draft.target) return 'target';
      if (!draft.period) return 'period';
      if (!draft.benchmark) return 'benchmark';
      return null;
    }

    if (profile === 'funnel') {
      if (!draft.target) return 'target';
      if (!draft.competitors || !draft.competitors.length) return 'competitor';
      if (!draft.funnelScope) return 'funnelScope';
      if (!draft.period) return 'period';
      return null;
    }

    if (!draft.target) return 'target';
    if (!draft.timing) return 'timing';
    if (!draft.competitors.length) return 'competitor';
    if (!(draft.budget > 0)) return 'budget';
    if (!draft.pools.length) return 'pools';
    return null;
  }

  function getClarifyStepMeta(step) {
    const draft = State.clarifyDraft || emptyClarifyDraft();
    const profile = State.clarifyProfile || 'strategy';

    if (step === 'target') {
      return {
        question: profile === 'funnel'
          ? '请问要分析的<b>本店</b>是哪家？'
          : profile === 'gmv_trend'
            ? '请问要对比 GMV 的<b>店铺</b>是哪家？'
            : '请问您的<b>目标店铺</b>是哪家？',
        options: appendManualClarifyOption(ALL_SHOPS.map((shop, i) => ({
          tag: String.fromCharCode(65 + i),
          label: shopShortName(shop),
          value: shop
        })))
      };
    }

    if (step === 'timing') {
      return {
        question: '这次投放的<b>节点</b>是？',
        options: appendManualClarifyOption([
          { tag: 'A', label: '大促节点', value: '大促节点' },
          { tag: 'B', label: '非大促节点', value: '非大促节点' }
        ])
      };
    }

    if (step === 'competitor') {
      const defaults = DEFAULT_COMPETITORS[draft.target] || ALL_SHOPS.filter(s => s !== draft.target);
      const options = defaults.slice(0, 3).map((shop, i) => ({
        tag: String.fromCharCode(65 + i),
        label: shopShortName(shop),
        value: shop
      }));
      return {
        question: profile === 'funnel'
          ? '希望对标哪一家<b>竞店</b>的漏斗表现？'
          : '希望参考哪一家<b>竞店</b>的表现？',
        options: appendManualClarifyOption(options)
      };
    }

    if (step === 'budget') {
      return {
        question: '本次<b>总预算</b>大约是多少？',
        options: appendManualClarifyOption(CLARIFY_BUDGET_PRESETS.map((item, i) => ({
          tag: String.fromCharCode(65 + i),
          label: item.label,
          value: item.value
        })))
      };
    }

    if (step === 'pools') {
      return {
        question: '策略目标的<b>配比</b>如何设定？',
        options: appendManualClarifyOption(CLARIFY_POOL_PRESETS.map((item, i) => ({
          tag: String.fromCharCode(65 + i),
          label: item.label,
          value: item.pools
        })))
      };
    }

    if (step === 'period') {
      const presets = CLARIFY_PERIOD_PRESETS[profile] || CLARIFY_PERIOD_PRESETS.gmv_trend;
      return {
        question: profile === 'funnel'
          ? '漏斗分析的<b>统计周期</b>是？'
          : 'GMV 对比的<b>时间范围</b>是？',
        options: appendManualClarifyOption(presets.map((item, i) => ({
          tag: String.fromCharCode(65 + i),
          label: item.label,
          value: item.value
        })))
      };
    }

    if (step === 'benchmark') {
      return {
        question: '希望与哪个<b>行业基准</b>对比？',
        options: appendManualClarifyOption(CLARIFY_BENCHMARK_PRESETS.map((item, i) => ({
          tag: String.fromCharCode(65 + i),
          label: item.label,
          value: item.value
        })))
      };
    }

    if (step === 'funnelScope') {
      return {
        question: '重点分析哪一段<b>转化环节</b>？',
        options: appendManualClarifyOption(CLARIFY_FUNNEL_SCOPE_PRESETS.map((item, i) => ({
          tag: String.fromCharCode(65 + i),
          label: item.label,
          value: item.value
        })))
      };
    }

    return { question: '请补充信息', options: appendManualClarifyOption([]) };
  }

  function stripClarifyPrefix(step, text) {
    const val = (text || '').trim();
    const rules = {
      target: /^(?:目标店铺|分析店铺|本店)[：:]\s*/,
      timing: /^投放节点[：:]\s*/,
      competitor: /^(?:参考竞店|对标竞店)[：:]\s*/,
      budget: /^总预算[：:]\s*/,
      pools: /^策略配比[：:]\s*/,
      period: /^(?:时间范围|统计周期)[：:]\s*/,
      benchmark: /^对比基准[：:]\s*/,
      funnelScope: /^分析环节[：:]\s*/
    };
    return val.replace(rules[step] || /$^/, '').trim();
  }

  function normalizeCustomShop(name) {
    const n = (name || '').trim().replace(/[。．.]+$/g, '');
    if (!n || n.length < 2) return null;
    if (n.includes('旗舰店')) return n;
    return n + '京东自营旗舰店';
  }

  function parseClarifyInput(step, text) {
    const val = stripClarifyPrefix(step, (text || '').trim());
    if (!val) return null;
    const meta = getClarifyStepMeta(step);

    for (const opt of meta.options) {
      if (opt.value === '__manual__') continue;
      if (val === opt.label || val.includes(opt.label)) return opt.value;
    }

    if (step === 'target') {
      const hit = ALL_SHOPS.find(s => val.includes(shopShortName(s)) || val.includes(s));
      if (hit) return hit;
      return normalizeCustomShop(val);
    }
    if (step === 'timing') {
      if (/非大促/.test(val)) return '非大促节点';
      if (/大促/.test(val)) return '大促节点';
      if (val.length >= 2) return val.includes('节点') ? val : val + '节点';
    }
    if (step === 'competitor') {
      const hit = ALL_SHOPS.find(s => val.includes(shopShortName(s)) || val.includes(s));
      if (hit && hit !== State.clarifyDraft.target) return hit;
      const custom = normalizeCustomShop(val);
      if (custom && custom !== State.clarifyDraft.target) return custom;
    }
    if (step === 'budget') {
      const wan = val.match(/(\d+(?:\.\d+)?)\s*万/);
      if (wan) return Math.round(Number(wan[1]) * 10000);
      const num = val.match(/(\d+)/);
      if (num && Number(num[1]) > 0) return Number(num[1]);
    }
    if (step === 'pools') {
      for (const preset of CLARIFY_POOL_PRESETS) {
        if (val.includes(preset.label.replace(/\s/g, '')) || val.includes(preset.label)) return preset.pools;
      }
      if (/70.*30/.test(val)) return CLARIFY_POOL_PRESETS[0].pools;
      if (/纯促转|100/.test(val)) return CLARIFY_POOL_PRESETS[1].pools;
      if (/50.*50/.test(val)) return CLARIFY_POOL_PRESETS[2].pools;
      const ratioMatch = val.match(/促转\s*(\d+)\s*%?\s*[+＋]?\s*(?:拉新|竞品拉新)\s*(\d+)\s*%?/);
      if (ratioMatch) {
        return [
          { type: '促转', ratio: Number(ratioMatch[1]) },
          { type: '竞品拉新', ratio: Number(ratioMatch[2]) }
        ];
      }
    }
    if (step === 'period') {
      const profile = State.clarifyProfile || 'strategy';
      const presets = CLARIFY_PERIOD_PRESETS[profile] || CLARIFY_PERIOD_PRESETS.gmv_trend;
      for (const item of presets) {
        if (val.includes(item.label.replace(/\s/g, '')) || val.includes(item.value) || val.includes(item.label)) {
          return item.value;
        }
      }
      if (/12\s*个?月|近\s*1\s*年/.test(val)) return '近12个月';
      if (/6\s*个?月|半年/.test(val)) return '近6个月';
      if (/3\s*个?月|季度/.test(val)) return '近3个月';
      if (/7\s*天/.test(val)) return '近7天';
      if (/30\s*天|一个月/.test(val)) return '近30天';
      if (/非大促|常态/.test(val)) return '非大促常态';
      if (/大促/.test(val)) return '大促期间';
    }
    if (step === 'benchmark') {
      for (const item of CLARIFY_BENCHMARK_PRESETS) {
        if (val.includes(item.label.replace(/\s/g, '')) || val.includes(item.value) || val.includes(item.label)) {
          return item.value;
        }
      }
      if (/TOP10|同价位/.test(val)) return '同价位段TOP10均值';
      if (/同品类|品类均值/.test(val)) return '同品类店铺均值';
      if (/行业|整体/.test(val)) return '手机通讯行业整体';
    }
    if (step === 'funnelScope') {
      for (const item of CLARIFY_FUNNEL_SCOPE_PRESETS) {
        if (val.includes(item.label.replace(/\s/g, '')) || val.includes(item.value) || val.includes(item.label)) {
          return item.value;
        }
      }
      if (/全链路|浏览.*成交/.test(val)) return '全链路';
      if (/浏览.*加购/.test(val)) return '浏览→加购';
      if (/加购.*成交/.test(val)) return '加购→成交';
      if (/复购/.test(val)) return '支付→复购';
    }
    return null;
  }

  function reopenClarifyStep(step) {
    if (!State.clarifyActive) return;
    removeClarifyCardsFromStep(step);
    clearClarifyFromStep(step);
    State.clarifyManualStep = null;
    showClarifyStep(step);
    scrollChat();
  }

  function updateClarifyCardUI(card, step, value, mode) {
    if (!card) return;
    const panel = card.querySelector('.panel');
    if (!panel) return;

    let options = panel.querySelector('.clarify-options');
    let result = panel.querySelector('.clarify-result');
    if (!result) {
      result = document.createElement('div');
      result.className = 'clarify-result';
      result.innerHTML = `
        <div class="clarify-result-main">
          <span class="clarify-result-k">已确认</span>
          <span class="clarify-result-v"></span>
        </div>
        <button type="button" class="clarify-reselect-btn">重新选择</button>
      `;
      panel.appendChild(result);
      result.querySelector('.clarify-reselect-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        reopenClarifyStep(step);
      });
    }

    const hint = panel.querySelector('.clarify-selected-hint');
    if (hint) hint.remove();

    if (mode === 'confirmed' && value != null) {
      card.dataset.answered = '1';
      card.dataset.state = 'confirmed';
      card.dataset.confirmedValue = clarifyValueKey(value);
      if (options) options.hidden = true;
      result.hidden = false;
      result.querySelector('.clarify-result-v').textContent = getClarifyAnswerLabel(step, value);
      return;
    }

    if (mode === 'waiting-manual') {
      card.dataset.answered = '1';
      card.dataset.state = 'waiting-manual';
      if (options) options.hidden = false;
      result.hidden = true;
      card.querySelectorAll('.clarify-opt').forEach(optEl => {
        const isManual = optEl.classList.contains('manual-opt');
        optEl.classList.toggle('selected', false);
        optEl.classList.toggle('waiting-manual', isManual);
      });
      let waitHint = panel.querySelector('.clarify-wait-hint');
      if (!waitHint) {
        waitHint = document.createElement('div');
        waitHint.className = 'clarify-wait-hint';
        panel.appendChild(waitHint);
      }
      waitHint.textContent = '等待您在下方输入框补充…';
      return;
    }

    card.dataset.state = 'choosing';
    card.dataset.answered = '0';
    if (options) options.hidden = false;
    result.hidden = true;
    panel.querySelector('.clarify-wait-hint')?.remove();
  }

  function applyClarifyAnswer(step, value, opts) {
    const draft = State.clarifyDraft;
    if (!draft) return;
    const skipAdvance = opts && opts.skipAdvance;

    if (value === '__manual__') {
      State.clarifyManualStep = step;
      appendBotText(getManualClarifyPrompt(step));
      const nl = $('#nlInput');
      if (nl) {
        nl.value = getManualClarifyPlaceholder(step);
        nl.focus();
      }
      return;
    }

    State.clarifyManualStep = null;
    if (step === 'target') draft.target = value;
    else if (step === 'timing') draft.timing = value;
    else if (step === 'competitor') draft.competitors = [value];
    else if (step === 'budget') draft.budget = Number(value) || 0;
    else if (step === 'pools') draft.pools = JSON.parse(JSON.stringify(value));
    else if (step === 'period') draft.period = value;
    else if (step === 'benchmark') draft.benchmark = value;
    else if (step === 'funnelScope') draft.funnelScope = value;

    if (!skipAdvance) advanceClarifyFlow();
  }

  function getClarifyCard(step) {
    const cards = $$(`.clarify-card[data-clarify-step="${step}"]`);
    return cards.length ? cards[cards.length - 1] : null;
  }

  function handleClarifyOptionClick(step, value, wrap) {
    if (!wrap || !State.clarifyActive) return;
    const wasAnswered = wrap.dataset.answered === '1';
    const selectedKey = wrap.querySelector('.clarify-opt.selected')?.dataset.optValue;
    const nextKey = clarifyValueKey(value);

    if (wasAnswered && selectedKey === nextKey && value !== '__manual__') return;

    const steps = getClarifySteps();
    if (wasAnswered || steps.indexOf(step) < steps.indexOf(getNextClarifyStep() || steps[steps.length - 1])) {
      removeClarifyCardsFromStep(step);
      clearClarifyFromStep(step);
      State.clarifyManualStep = null;
      showClarifyStep(step);
      const newCard = getClarifyCard(step);
      if (value === '__manual__') {
        applyClarifyAnswer(step, value);
        if (newCard) updateClarifyCardUI(newCard, step, null, 'waiting-manual');
        return;
      }
      applyClarifyAnswer(step, value);
      if (newCard) updateClarifyCardUI(newCard, step, value, 'confirmed');
      return;
    }

    if (value === '__manual__') {
      applyClarifyAnswer(step, value);
      updateClarifyCardUI(wrap, step, null, 'waiting-manual');
      return;
    }

    applyClarifyAnswer(step, value);
    updateClarifyCardUI(wrap, step, value, 'confirmed');
  }

  function showClarifyStep(step) {
    const meta = getClarifyStepMeta(step);
    const wrap = document.createElement('div');
    wrap.className = 'clarify-card';
    wrap.dataset.clarifyStep = step;
    wrap.dataset.state = 'choosing';
    wrap.innerHTML = `
      <div class="avatar">${EXPERTS[State.currentExpert].avatar}</div>
      <div class="panel">
        <div class="clarify-q">${meta.question}</div>
        <div class="clarify-options">
          ${meta.options.map(opt => `
            <div class="clarify-opt${opt.manual ? ' manual-opt' : ''}" data-opt-value="${escapeHtml(clarifyValueKey(opt.value))}">
              <span class="opt-tag">${escapeHtml(opt.tag)}</span>
              <span class="opt-name">${escapeHtml(opt.label)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();

    wrap.querySelectorAll('.clarify-opt').forEach((optEl, idx) => {
      const opt = meta.options[idx];
      optEl.addEventListener('click', () => handleClarifyOptionClick(step, opt.value, wrap));
    });
  }

  function advanceClarifyFlow() {
    const step = getNextClarifyStep();
    if (!step) {
      finishClarifyFlow();
      return;
    }
    showClarifyStep(step);
  }

  function startClarifyFlow(userText) {
    State.clarifyProfile = detectClarifyIntent(userText);
    State.clarifyActive = true;
    State.clarifyDraft = emptyClarifyDraft(State.clarifyProfile);
    extractHintsFromText(userText, State.clarifyDraft, State.clarifyProfile);
    appendBotText(getClarifyProfile().intro);
    advanceClarifyFlow();
  }

  function handleClarifyTextInput(text) {
    const step = State.clarifyManualStep || getNextClarifyStep();
    if (!step) return;
    const parsed = parseClarifyInput(step, text);
    if (!parsed) {
      appendBotText('抱歉，没能理解您的回复。您也可以直接点击上方选项，或换个方式描述。');
      return;
    }

    const card = getClarifyCard(step);
    const waitingManual = card && card.dataset.state === 'waiting-manual';

    State.clarifyManualStep = null;
    if (waitingManual && card) {
      updateClarifyCardUI(card, step, parsed, 'confirmed');
      applyClarifyAnswer(step, parsed);
      return;
    }

    if (card && card.dataset.state === 'confirmed') {
      removeClarifyCardsFromStep(step);
      clearClarifyFromStep(step);
      showClarifyStep(step);
      const newCard = getClarifyCard(step);
      applyClarifyAnswer(step, parsed);
      if (newCard) updateClarifyCardUI(newCard, step, parsed, 'confirmed');
      return;
    }

    if (card) updateClarifyCardUI(card, step, parsed, 'confirmed');
    applyClarifyAnswer(step, parsed);
  }

  function buildAnalysisInsight(profileId, draft) {
    const shop = shopShortName(draft.target) || '本店';
    if (profileId === 'gmv_trend') {
      const period = draft.period || '近6个月';
      const benchmark = draft.benchmark || '手机通讯行业整体';
      return {
        title: 'GMV 增长趋势对比',
        summary: `${shop} 在 ${period} 内 GMV 同比增速 +18.6%，高于 ${benchmark} 均值（+12.3%），增长主要来自大促节点与新品首发带动。`,
        bullets: [
          '本店增速领先行业 6.3 个百分点，近 3 个月趋势向上',
          '行业整体在大促后进入平稳期，本店仍保持双位数增长',
          '建议关注同价位段 TOP 店铺在 618 后的回流节奏'
        ]
      };
    }
    const rival = shopShortName((draft.competitors || [])[0]) || '竞店';
    const scope = draft.funnelScope || '全链路';
    const period = draft.period || '近30天';
    return {
      title: '转化漏斗对比分析',
      summary: `${shop} vs ${rival} · ${scope} · ${period}：本店浏览→加购 12.4%（竞店 14.1%），加购→成交 28.6%（竞店 25.2%），成交环节是本店相对优势。`,
      bullets: [
        '浏览→加购环节落后竞店 1.7pp，主因详情页停留时长偏短',
        '加购→成交转化优于竞店 3.4pp，支付页流失率更低',
        '建议优先优化加购前触达与商品利益点表达'
      ]
    };
  }

  function appendAnalysisInsightCard(profileId, draft) {
    const insight = buildAnalysisInsight(profileId, draft);
    const wrap = document.createElement('div');
    wrap.className = 'product-card analysis-insight-card';
    wrap.innerHTML = `
      <div class="avatar">${EXPERTS[State.currentExpert].avatar}</div>
      <div class="panel">
        <div class="product-header">${escapeHtml(insight.title)}</div>
        <div class="analysis-insight-body">
          <p class="analysis-insight-summary">${escapeHtml(insight.summary)}</p>
          <ul class="analysis-insight-list">
            ${insight.bullets.map(b => '<li>' + escapeHtml(b) + '</li>').join('')}
          </ul>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();
  }

  function runAnalysisInsightSteps(panel, profileId, draft, onDone) {
    const searching = panel.querySelector('.status-row.searching');
    if (searching) searching.remove();
    const steps = profileId === 'gmv_trend'
      ? ['拉取店铺 GMV 时序', '匹配行业基准数据', '计算增速差异', '生成趋势结论']
      : ['拉取本店漏斗数据', '拉取竞店漏斗数据', '对比各环节转化率', '定位关键流失环节'];
    steps.forEach(s => appendStatusStep(panel, s, ''));
    const rows = panel.querySelectorAll('.status-row');
    let i = 0;
    function next() {
      if (i >= rows.length) {
        if (onDone) onDone();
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
      }, 360 + Math.random() * 200);
    }
    next();
  }

  function finishAnalysisClarifyFlow(profileId, draft) {
    State.clarifyActive = false;
    State.clarifyDraft = null;
    appendBotText('信息已确认，正在为您分析…');
    State.pipelineRunning = true;
    setTimeout(() => {
      const panel = appendStatusBlock();
      runAnalysisInsightSteps(panel, profileId, draft, () => {
        appendAnalysisInsightCard(profileId, draft);
        State.reportDone = true;
        State.pipelineRunning = false;
      });
    }, 400);
  }

  function finishClarifyFlow() {
    const profileId = State.clarifyProfile || 'strategy';
    const draft = State.clarifyDraft;
    if (profileId !== 'strategy') {
      finishAnalysisClarifyFlow(profileId, draft);
      return;
    }

    State.clarifyActive = false;
    State.config = JSON.parse(JSON.stringify(draft));
    State.clarifyDraft = null;
    State.configApplied = true;
    renderConfigChip();
    saveLearnHistory(State.config);
    const matched = matchPresetFromConfig(State.config);
    if (matched) applyMatchedPreset(matched);
    appendBotText('信息已确认，开始为您生成策略方案…');
    State.pipelineRunning = true;
    setTimeout(() => startStrategyPipeline(), 400);
  }

  function bindAutoComplete() {
    /* 智能补全已改为发送后多轮澄清，不再绑定输入框浮层 */
  }

  // -----------------------------------------------------------------
  // 12. 任务执行流程（对话式）
  // -----------------------------------------------------------------
  function updateDialogDockHeight() {
    const dock = $('#dialogDock');
    const content = $('#mainContent');
    if (!dock || !content) return;
    if (content.classList.contains('dialog-docked')) {
      content.style.setProperty('--dialog-dock-h', dock.offsetHeight + 'px');
    } else {
      content.style.removeProperty('--dialog-dock-h');
    }
  }

  function dockDialog() {
    if (State.chatMode) return;
    State.chatMode = true;
    const content = $('#mainContent');
    if (content) content.classList.add('dialog-docked');
    const stream = $('#chatStream');
    if (stream) stream.classList.add('show');
    requestAnimationFrame(updateDialogDockHeight);
  }

  function undockDialog() {
    const content = $('#mainContent');
    if (content) {
      content.classList.remove('dialog-docked');
      content.style.removeProperty('--dialog-dock-h');
    }
    const stream = $('#chatStream');
    if (stream) {
      stream.classList.remove('show');
      stream.innerHTML = '';
    }
  }

  function switchToChat() {
    dockDialog();
  }

  function switchToHome() {
    State.chatMode = false;
    State.reportDone = false;
    State.pipelineRunning = false;
    resetClarifyFlow();
    closeInlineReport();
    undockDialog();
    closeLearnInline();
    clearPresetDataset();
    const nl = $('#nlInput');
    if (nl) nl.value = '';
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

  function handleFollowUpMessage(text) {
    if (State.presetDataset || State.analysisResult) {
      appendBotText('好的，我已收到您的补充。如需调整策略池占比或更换竞店，可重新打开「竞品学习模式」修改后再次发送。');
    } else {
      appendBotText('收到。请继续描述您的需求，或补充店铺、节点、预算与策略配比信息。');
    }
  }

  function startStrategyPipeline() {
    setTimeout(() => {
      const panel = appendStatusBlock();
      setTimeout(() => {
        startExecutionSteps(panel);
        State.pipelineRunning = false;
      }, 1500);
    }, 300);
  }

  function runStrategyFlow() {
    const userText = ($('#nlInput').value || '').trim() || '请帮我做一份营销策略规划';

    if (State.configApplied && !State.presetDataset) {
      const matched = matchPresetFromConfig(State.config);
      if (matched) applyMatchedPreset(matched);
    }

    if (State.chatMode && (State.reportDone || State.pipelineRunning)) {
      appendUserMsg(userText);
      $('#nlInput').value = '';
      handleFollowUpMessage(userText);
      return;
    }

    if (State.clarifyActive) {
      appendUserMsg(userText);
      $('#nlInput').value = '';
      handleClarifyTextInput(userText);
      return;
    }

    dockDialog();
    appendUserMsg(userText);
    $('#nlInput').value = '';
    if (State.currentExpert !== 'strategy') State.currentExpert = 'strategy';

    if (State.configApplied || State.presetDataset) {
      State.pipelineRunning = true;
      startStrategyPipeline();
      return;
    }

    startClarifyFlow(userText);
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
        <div class="product-header">报告生成完成</div>
        <div class="product-list">
          <div class="product-row" data-act="open-split">
            <div class="ico">${iconFileSvg()}</div>
            <div class="name">报告_${escapeHtml(fileName)}</div>
            <div class="actions">
              <button class="act-btn" data-act="open-split" title="分栏查看">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/></svg>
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
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (el.dataset.act === 'open-split') openInlineReport(res);
      });
    });
    wrap.querySelector('.product-row')?.addEventListener('click', () => openInlineReport(res));
  }

  function scrollChat() {
    const stream = $('#chatStream');
    const c = (stream && stream.classList.contains('show')) ? stream : ($('#sessionBody') || $('#mainContent'));
    if (c) c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' });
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
    State.reportDone = true;
    State.pipelineRunning = false;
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
  function getReportTitle(res) {
    const target = res?.cfg?.target || (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.target : '');
    const timing = res?.cfg?.timing || (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.timing : '');
    return (target || '营销策略').replace('京东自营旗舰店', '') + ' · ' + (timing || '大促节点') + ' 策略方案';
  }

  function buildReportIframeHtml(file) {
    return `<div class="report-pane-frame-wrap"><iframe data-resizable src="${file}" style="width:100%;min-height:640px;height:640px;border:none;background:#fff;display:block;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.08);"></iframe></div>`;
  }

  function renderReportContent(res, container) {
    if (!container) return;
    if (res?.presetDataset) {
      const file = PRESET_REPORTS[res.presetDataset].file;
      container.innerHTML = buildReportIframeHtml(file);
    } else {
      container.innerHTML = `<div class="report-pane-frame-wrap">${buildReportHtml(res)}</div>`;
    }
  }

  const SPLIT_LAYOUT = {
    sidebarWidth: 248,
    minChatWidth: 300,
    maxChatWidth: 640,
    resizerWidth: 6
  };

  function getMaxChatSplitWidth() {
    return SPLIT_LAYOUT.maxChatWidth;
  }

  function clampChatSplitWidth(w) {
    return Math.min(SPLIT_LAYOUT.maxChatWidth, Math.max(SPLIT_LAYOUT.minChatWidth, w));
  }

  function openInlineReport(res) {
    State.lastReportResult = res;
    const title = getReportTitle(res);
    const titleEl = $('#inlineReportTitle');
    if (titleEl) titleEl.textContent = title;
    renderReportContent(res, $('#inlineReportBody'));
    const root = $('#mainRoot');
    if (root) {
      root.classList.add('report-split');
      root.style.setProperty('--chat-split-width', getMaxChatSplitWidth() + 'px');
    }
    State.reportSplitOpen = true;
    requestAnimationFrame(updateDialogDockHeight);
    scrollChat();
  }

  function closeInlineReport() {
    closeFullscreenReport();
    const root = $('#mainRoot');
    if (root) root.classList.remove('report-split');
    State.reportSplitOpen = false;
    const body = $('#inlineReportBody');
    if (body) body.innerHTML = '';
    requestAnimationFrame(updateDialogDockHeight);
    Object.values(charts).forEach(c => c && c.dispose && c.dispose());
  }

  function openFullscreenReport(res, opts) {
    const returnToSplit = opts && opts.returnToSplit;
    State.fullscreenReturnToSplit = !!returnToSplit;
    State.lastReportResult = res || State.lastReportResult;
    const title = getReportTitle(State.lastReportResult);
    $('#fullscreenTitle').textContent = title;
    renderReportContent(State.lastReportResult, $('#fullscreenBody'));
    updateFullscreenCloseLabel();
    $('#fullscreenOverlay').classList.add('show');
  }

  function closeFullscreenReport() {
    $('#fullscreenOverlay').classList.remove('show');
    State.fullscreenReturnToSplit = false;
    updateFullscreenCloseLabel();
  }

  function updateFullscreenCloseLabel() {
    const btn = $('#fullscreenCloseBtn');
    if (!btn) return;
    const backToSplit = State.fullscreenReturnToSplit;
    btn.innerHTML = backToSplit
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" style="vertical-align:-2px;margin-right:4px"><path d="M9 3v4H5M21 9h-4V5M3 15h4v4M15 21v-4h4"/></svg>返回分栏'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" style="vertical-align:-2px;margin-right:4px"><path d="M9 3v4H5M21 9h-4V5M3 15h4v4M15 21v-4h4"/></svg>退出全屏';
  }

  /** @deprecated 保留兼容；默认走内嵌分栏 */
  function renderSplitView(res, fullscreen) {
    if (fullscreen) openFullscreenReport(res);
    else openInlineReport(res);
  }

  // 报告样式（与 reports/*.html 同一套：主页风格 + PDF 信息结构）
  const PDF_REPORT_CSS = `
    .pdf-report { color:#111827; font-size:13.5px; line-height:1.65; padding:4px 2px 20px; max-width:1180px; }
    .pdf-report .header { position:relative; isolation:isolate; overflow:hidden; background:radial-gradient(ellipse 90% 80% at 8% 0%,rgba(196,181,253,.42) 0%,transparent 55%),radial-gradient(ellipse 70% 70% at 92% 10%,rgba(147,197,253,.38) 0%,transparent 50%),radial-gradient(ellipse 60% 50% at 70% 100%,rgba(253,230,210,.35) 0%,transparent 55%),radial-gradient(ellipse 50% 45% at 40% 60%,rgba(255,255,255,.7) 0%,transparent 60%),linear-gradient(165deg,#f8f7ff 0%,#f5f9ff 42%,#faf8f5 100%); color:#111827; padding:24px 26px 22px; border-radius:16px; margin-bottom:16px; border:1px solid rgba(199,210,254,.45); box-shadow:0 1px 2px rgba(15,23,42,.03); }
    .pdf-report .header h1 { margin:0 0 6px; font-size:22px; font-weight:700; color:#0f172a; letter-spacing:.2px; }
    .pdf-report .header .desc { margin:0 0 14px; font-size:13px; line-height:1.7; font-weight:400; color:#475569; }
    .pdf-report .header .config { display:grid; grid-template-columns:repeat(auto-fill,minmax(168px,1fr)); gap:8px; }
    .pdf-report .header .config .kv { background:rgba(255,255,255,.72); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); border:1px solid rgba(255,255,255,.85); border-radius:10px; padding:8px 12px; display:flex; flex-direction:column; gap:2px; min-width:0; }
    .pdf-report .header .config .kv .k { font-size:11px; font-weight:400; color:#64748b; line-height:1.4; }
    .pdf-report .header .config .kv .v { font-size:13px; font-weight:600; color:#0f172a; line-height:1.4; word-break:break-all; }
    .pdf-report section { background:#fff; border:1px solid #e5e7eb; border-radius:14px; padding:18px 22px; margin-bottom:14px; box-shadow:0 1px 2px rgba(15,23,42,.04); }
    .pdf-report section h2 { margin:0 0 6px; font-size:22px; font-weight:700; color:#0f172a; display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .pdf-report section h2 .num { background:#4f46e5; color:#fff; border-radius:6px; padding:2px 8px; font-size:13px; font-weight:600; }
    .pdf-report .desc { margin:0 0 12px; font-size:13px; line-height:1.7; font-weight:400; color:#6b7280; }
    .pdf-report .desc.desc-lead { border-left:3px solid #e5e7eb; padding-left:12px; }
    .pdf-report .tbl { width:100%; border-collapse:separate; border-spacing:0; border:1px solid #e5e7eb; border-radius:10px; overflow:hidden; font-size:12.5px; background:#fff; }
    .pdf-report .tbl thead { background-color:#eef2ff; background-image:linear-gradient(to right, transparent 14px, #e5e7eb 14px, #e5e7eb calc(100% - 14px), transparent calc(100% - 14px)); background-size:100% 1px; background-repeat:no-repeat; background-position:left bottom; }
    .pdf-report .tbl th { background:transparent; color:#3730a3; font-weight:600; text-align:left; padding:10px 12px; border-bottom:none; white-space:nowrap; }
    .pdf-report .tbl td { padding:10px 12px; border-top:none; vertical-align:top; text-align:left; background:transparent; }
    .pdf-report .tbl tbody tr { background-image:linear-gradient(to right, transparent 14px, #e5e7eb 14px, #e5e7eb calc(100% - 14px), transparent calc(100% - 14px)); background-size:100% 1px; background-repeat:no-repeat; background-position:left top; }
    .pdf-report .tbl tbody tr:first-child { background-image:none; }
    .pdf-report .tbl tr.pool-split-row { background-image:none; background-color:transparent; }
    .pdf-report .tbl tr.pool-split-row td { padding:8px 14px; border-top:none; background:transparent !important; }
    .pdf-report .tbl tr.pool-split-row .pool-split-line { height:0; background:transparent; border-top:1.7px solid #d1d5db; }
    .pdf-report .tbl tr.pool-split-row + tr { background-image:none; }
    .pdf-report .tbl tr.exec-total { background-color:#f8fafc; background-image:linear-gradient(to right, transparent 14px, #e5e7eb 14px, #e5e7eb calc(100% - 14px), transparent calc(100% - 14px)); background-size:100% 1px; background-repeat:no-repeat; background-position:left top; }
    .pdf-report .tbl tr.exec-total td { background:#f8fafc; font-weight:600; color:#111827; border-top:none; }
    .pdf-report .num-hl,
    .pdf-report .hl-red { color:#4f46e5; font-weight:700; }
    .pdf-report .goal-cell { vertical-align:middle; text-align:left; white-space:nowrap; background:transparent !important; }
    .pdf-report .col-action { white-space:nowrap; width:1%; }
    .pdf-report .col-analysis { min-width:180px; max-width:300px; }
    .pdf-report .tag { display:inline-flex; align-items:center; padding:2px 9px; border-radius:10px; font-size:11.5px; font-weight:600; line-height:1.55; white-space:nowrap; }
    .pdf-report .tag-keep { background:#ecfdf5; color:#047857; }
    .pdf-report .tag-fill { background:#fff7ed; color:#c2410c; }
    .pdf-report .tag-test { background:#e0f2fe; color:#0369a1; }
    .pdf-report .tag-skip { background:#f3f4f6; color:#374151; font-weight:500; }
    .pdf-report .tag-purple { background:#eef2ff; color:#3730a3; }
    .pdf-report .tag-blue { background:#eff6ff; color:#1e40af; }
    .pdf-report .tag-goal { background:#eef2ff; color:#3730a3; }
    .pdf-report .goal-cell .tag-goal { display:inline; background:transparent; color:#0f172a; font-size:15px; font-weight:700; padding:0; border-radius:0; line-height:1.4; }
    .pdf-report .tbl-overview .tag-goal { display:inline; background:transparent; color:inherit; font-size:inherit; font-weight:inherit; padding:0; border-radius:0; line-height:inherit; }
    .pdf-report .tag-orange { background:#fffbeb; color:#92400e; }
    .pdf-report .tag-src-own { background:#eef2ff; color:#4338ca; }
    .pdf-report .tag-src-rival { background:#fdf2f8; color:#9d174d; }
    .pdf-report .summary { margin-top:12px; font-size:13px; line-height:1.75; color:#111827; }
    .pdf-report .sum-label { font-weight:400; margin-bottom:8px; }
    .pdf-report .sum-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .pdf-report .sum-block { margin:0; padding:12px 14px; background:#f8fafc; border:1px solid #eef2f7; border-radius:10px; }
    .pdf-report .sum-head { font-size:15px; font-weight:700; color:#4f46e5; margin-bottom:6px; line-height:1.4; }
    .pdf-report .sum-list { margin:0; padding-left:1.15em; color:#111827; }
    .pdf-report .sum-list li { margin:3px 0; display:grid; grid-template-columns:4.5em 1fr; column-gap:6px; align-items:start; }
    .pdf-report .sum-list .sum-act { font-weight:700; color:#111827; margin-right:0; white-space:nowrap; }
    @media (max-width:800px) { .pdf-report .sum-grid { grid-template-columns:1fr; } }
    .pdf-report .sum-line { display:flex; align-items:baseline; gap:0; margin:2px 0; }
    .pdf-report .sum-crowd { color:#4f46e5; font-weight:400; }
    .pdf-report .tbl-strat { table-layout:fixed; width:100%; }
    .pdf-report .tbl-strat col.col-goal { width:64px; }
    .pdf-report .tbl-strat col.col-crowd { width:210px; }
    .pdf-report .tbl-strat col.col-strat { width:auto; min-width:280px; }
    .pdf-report .tbl-strat col.col-num { width:90px; }
    .pdf-report .tbl-strat .goal-cell { white-space:nowrap; }
    .pdf-report .tbl-strat .crowd-name { max-width:none; min-width:0; white-space:normal; }
    .pdf-report .crowd-name-main { white-space:nowrap; word-break:keep-all; font-size:12.5px; font-weight:500; }
    .pdf-report .crowd-src-meta { margin-top:8px; display:flex; flex-direction:column; flex-wrap:nowrap; gap:5px; align-items:flex-start; }
    .pdf-report .crowd-src-meta .tag { font-size:11px; font-weight:600; padding:2px 8px; border-radius:6px; }
    .pdf-report .crowd-src-meta .tag-src-own,
    .pdf-report .crowd-src-meta .tag-src-rival { font-weight:500; }
    .pdf-report .tbl-strat-extra { table-layout:auto; width:auto; max-width:100%; }
    .pdf-report .tbl-strat-extra col.col-goal { width:64px; }
    .pdf-report .tbl-strat-extra col.col-crowd { width:210px; }
    .pdf-report .tbl-strat-extra col.col-reach { width:120px; }
    .pdf-report .tbl-strat-extra col.col-rate { width:90px; }
    .pdf-report .tbl-strat-extra .goal-cell { white-space:nowrap; }
    .pdf-report .tbl-strat-extra .crowd-name { max-width:none; min-width:0; white-space:normal; }
    .pdf-report .strat-struct { font-size:12.5px; line-height:1.7; color:#4b5563; width:100%; min-width:0; max-width:none; }
    .pdf-report .strat-struct .ss-line { display:grid; grid-template-columns:2.75em 1fr; column-gap:4px; align-items:start; margin:0 0 4px; }
    .pdf-report .strat-struct .ss-k { font-weight:600; color:#0f172a; white-space:nowrap; }
    .pdf-report .reason-fold { margin-top:6px; font-size:12px; color:#6b7280; }
    .pdf-report .reason-fold > summary { cursor:pointer; list-style:none; color:#3730a3; font-weight:500; user-select:none; }
    .pdf-report .reason-fold > summary::-webkit-details-marker { display:none; }
    .pdf-report .reason-fold > summary::before { content:'▸ '; color:#4f46e5; }
    .pdf-report .reason-fold[open] > summary::before { content:'▾ '; }
    .pdf-report .reason-fold ul { margin:6px 0 0; padding-left:1.15em; color:#4b5563; line-height:1.7; }
    .pdf-report .reason-fold .reason-em { color:#991b1b; font-weight:600; }
    .pdf-report .reason-fold strong { font-weight:700; color:#4f46e5; }
    .pdf-report .plan-num,
    .pdf-report .exec-num,
    .pdf-report .col-action { text-align:left; white-space:nowrap; font-variant-numeric:tabular-nums; }
    .pdf-report .col-action { font-variant-numeric:normal; }
    .pdf-report .tbl tr.plan-total td { font-weight:600; background:#f8fafc; }
    .pdf-report .pool-h { margin:18px 0 8px; font-size:18px; font-weight:600; color:#0f172a; letter-spacing:.02em; display:flex; align-items:center; gap:8px; }
    .pdf-report .pool-h::before { content:''; width:3px; height:17px; background:#4f46e5; border-radius:2px; }
    .pdf-report .pool-main { margin:0 0 12px; font-size:13px; line-height:1.7; color:#6b7280; }
    .pdf-report .crowd-card { border:1px solid #e5e7eb; border-radius:12px; padding:14px 16px; margin-bottom:12px; background:#fff; }
    .pdf-report .crowd-h { margin:0 0 12px; padding-bottom:10px; border-bottom:1px solid #f1f5f9; font-size:14px; font-weight:500; color:#0f172a; display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
    .pdf-report .crowd-meta { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:500; color:#64748b; line-height:1.4; }
    .pdf-report .crowd-meta::before { content:''; width:1px; height:12px; background:#cbd5e1; flex-shrink:0; }
    .pdf-report .crowd-meta .meta-act { font-weight:600; color:#0f172a; }
    .pdf-report .crowd-meta.meta-keep .meta-act { color:#065f46; }
    .pdf-report .crowd-meta.meta-fill .meta-act { color:#92400e; }
    .pdf-report .crowd-meta .meta-sep { color:#cbd5e1; font-weight:400; }
    .pdf-report .crowd-meta .meta-rate { color:#64748b; font-weight:400; }
    .pdf-report .note-plain { margin:0 0 12px; font-size:12.5px; color:#64748b; line-height:1.7; font-weight:400; }
    .pdf-report .note-plain .note-title { font-weight:600; font-size:12.5px; color:#475569; margin-bottom:4px; }
    .pdf-report .note-plain ul { margin:0; padding-left:18px; }
    .pdf-report .note-plain .em { color:#4f46e5; font-weight:700; }
    .pdf-report .pair-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .pdf-report .pair-grid.single { grid-template-columns:1fr; }
    .pdf-report .pair-card { border:none; border-radius:10px; overflow:hidden; background:#F1F5F9; }
    .pdf-report .pair-h { padding:8px 12px 0; font-size:13px; font-weight:600; color:#111827; display:flex; align-items:center; gap:8px; flex-wrap:wrap; border-bottom:none; background:transparent; }
    .pdf-report .pair-body { padding:6px 12px 10px; }
    .pdf-report .metric-row { margin-bottom:6px; font-size:12.5px; font-weight:400; line-height:1.65; color:#4b5563; }
    .pdf-report .metric-row .metric-label { font-weight:400; color:#6b7280; }
    .pdf-report .metric-row .metric-val { font-size:18px; font-weight:700; color:#4f46e5; line-height:1.1; }
    .pdf-report .metric-row .metric-sep { font-weight:400; color:#4b5563; }
    .pdf-report .crowd-block { margin-top:8px; padding:10px 12px; background:#fff; border-radius:8px; }
    .pdf-report .crowd-logic { font-size:12px; line-height:1.75; color:#6b7280; font-weight:400; }
    .pdf-report .crowd-logic b, .pdf-report .crowd-logic strong { font-weight:400; color:inherit; }
    .pdf-report .exec-src { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px; }
    .pdf-report .exec-num { white-space:nowrap; font-weight:400; color:#111827; }
    .pdf-report .tbl tr.exec-total .num-hl { font-weight:700; }
    .pdf-report .empty { color:#6b7280; padding:12px; background:#f9fafb; border:1px dashed #e5e7eb; border-radius:8px; }
    .pdf-report .sum-pool-h { margin:18px 0 8px; font-size:18px; font-weight:600; color:#0f172a; letter-spacing:.02em; display:flex; align-items:center; gap:8px; }
    .pdf-report .sum-pool-h::before { content:''; width:3px; height:17px; background:#f59e0b; border-radius:2px; }
    .pdf-report .tbl .crowd-cell { min-width:260px; max-width:440px; }
    .pdf-report .tbl .crowd-cell .crowd-logic { font-size:12px; line-height:1.7; color:#4b5563; font-weight:400; }
    @media (max-width:800px) { .pdf-report .pair-grid { grid-template-columns:1fr; } }
  `;

  function pdfRecAction(cat, cConv) {
    if (cat === '人有我优' || cat === '人无我有' || cat === '基本持平') return '保持投放';
    if (cat === '人有我弱') return '补齐投放';
    if (cat === '人有我无') {
      if (cConv !== null && cConv >= 0.01) return '补齐投放';
      if (cConv !== null && cConv > 0) return '测试投放';
      return '不予投放';
    }
    return '不予投放';
  }

  function pdfActionTag(act) {
    if (act === '保持投放') return '<span class="tag tag-keep">保持投放</span>';
    if (act === '补齐投放') return '<span class="tag tag-fill">补齐投放</span>';
    if (act === '测试投放') return '<span class="tag tag-test">测试投放</span>';
    return '<span class="tag tag-skip">' + escapeHtml(act) + '</span>';
  }

  function pdfAnalysisText(m) {
    const act = pdfRecAction(m.category, m.cConv);
    if (m.category === '人有我优') {
      return `本店转化优于竞店（${pct(m.tConv)} vs ${pct(m.cConv)}），<span class="num-hl">投放优势显著</span>`;
    }
    if (m.category === '人有我弱') {
      return `本店转化弱于竞店（${pct(m.tConv)} vs ${pct(m.cConv)}），存在<span class="num-hl">借鉴补齐空间</span>`;
    }
    if (m.category === '人无我有') {
      return `竞店无对应数据，属本店<span class="num-hl">独家资产</span>`;
    }
    if (m.category === '人有我无') {
      if (act === '补齐投放') return `竞品已有落地投放，成效突出，人群存在<span class="num-hl">增量空间</span>`;
      if (act === '测试投放') return `竞品已落地投放，人群具备测试价值`;
      return `竞品已有落地投放，但效果不佳`;
    }
    return `本店与竞店整体转化率基本持平`;
  }

  function crowdLogicHtml(crowdId, crowdDesc) {
    const id = escapeHtml(String(crowdId || '—'));
    const raw = String(crowdDesc || '').trim();
    if (!raw || raw === '无规则描述') {
      return `<div class="crowd-logic"><div>人群包 ${id}</div></div>`;
    }
    const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const head = lines[0].startsWith('人群包')
      ? escapeHtml(lines[0])
      : `人群包 ${id}：${escapeHtml(lines[0])}`;
    const rest = lines.slice(1).map(l => `<div>${escapeHtml(l)}</div>`).join('');
    return `<div class="crowd-logic"><div>${head}</div>${rest}</div>`;
  }

  function pdfStrategyCard(s, side, opts) {
    opts = opts || {};
    const abValid = isFiniteNum(s.exp_sent) && s.exp_sent >= EXP_MIN && isFiniteNum(s.ctrl_size) && s.ctrl_size >= CTRL_MIN && isFiniteNum(s.inc_conv);
    const conv = pct(s.exp_conv);
    let metricLine = `<span class="metric-label">转化率</span> <span class="metric-val">${conv}</span>`;
    if (abValid) {
      metricLine += `；有效AB：是；增量转化率${pct(s.inc_conv)}`;
    }
    if (isFiniteNum(s.exp_sent)) {
      metricLine += `<span class="metric-sep">｜</span>预估覆盖人群数：${fmtInt(s.exp_sent).replace(/,/g, '')}`;
    }
    let actTag = '';
    if (side === 'own') {
      actTag = ' <span class="tag tag-keep">可选择沿用</span>';
    } else if (!opts.hideRivalTag) {
      actTag = ' <span class="tag tag-fill">推荐参考</span>';
    }
    const title = side === 'rival' ? '竞店策略' : '本店最优策略';
    return `<div class="pair-card">
      <div class="pair-h">${title}${actTag}</div>
      <div class="pair-body">
        <div class="metric-row">${metricLine}</div>
        <div class="crowd-block">
          ${crowdLogicHtml(s.crowd_id, s.crowd_desc)}
        </div>
      </div>
    </div>`;
  }

  function buildReportHtml(res) {
    const cfg = res.cfg;
    const competitors = (cfg.competitors || []).join('、') || '—';
    const poolGoal = (cfg.pools || []).map(p => `${displayPoolType(p.type)}${p.ratio}%`).join(' + ');
    const brandShort = (cfg.target || '').replace(/京东自营旗舰店/g, '').replace(/旗舰店/g, '') || '营销';

    let html = `<style>${PDF_REPORT_CSS}</style><div class="pdf-report">`;
    html += `<div class="header">
      <h1>${escapeHtml(brandShort)}营销策略规划</h1>
      <div class="config">
        <div class="kv"><span class="k">竞店</span><span class="v">${escapeHtml(competitors)}</span></div>
        <div class="kv"><span class="k">节点</span><span class="v">${escapeHtml(formatTimingLabel(cfg) || cfg.timing || '—')}</span></div>
        <div class="kv"><span class="k">目标</span><span class="v">${escapeHtml(poolGoal)}</span></div>
        <div class="kv"><span class="k">总预算</span><span class="v">${fmtMoney(cfg.budget)}</span></div>
        <div class="kv"><span class="k">刊例价</span><span class="v">${SMS_PRICE} 元/条</span></div>
      </div>
    </div>`;

    // 01 预算规划及收益预估
    html += `<section>
      <h2><span class="num">01</span> 预算规划及收益预估</h2>
      <p class="desc">按投放目标分配预算，预估转化人数</p>
      <table class="tbl tbl-overview"><thead><tr>
        <th>一级目标</th><th>预算</th><th>预估投放人数</th><th>预估转化率</th><th>预估转化人数</th>
      </tr></thead><tbody>`;
    res.pools.forEach(p => {
      let wSent = 0, wPaid = 0;
      p.candidates.filter(c => c.selected && c.finalPeople > 0).forEach(c => {
        const s = c.strategy;
        if (isFiniteNum(s.exp_conv) && c.finalPeople > 0) {
          wSent += c.finalPeople;
          wPaid += c.finalPeople * s.exp_conv;
        }
      });
      const estConv = wSent > 0 ? wPaid / wSent : null;
      const estPeople = estConv !== null ? Math.round(p.coveredPeople * estConv) : '—';
      html += `<tr>
        <td><span class="tag tag-goal">${escapeHtml(p.pool.type)}</span></td>
        <td>${fmtMoney(p.targetBudget)}</td>
        <td>${fmtInt(p.coveredPeople || p.targetCount)}</td>
        <td>${estConv !== null ? pct(estConv) : '—'}</td>
        <td>${estPeople}</td>
      </tr>`;
    });
    html += `</tbody></table>
    </section>`;

    // 02 人群投放建议
    html += `<section>
      <h2><span class="num">02</span> 人群投放建议</h2>
      <p class="desc">围绕投放目标，基于本店历史投放表现，进行店铺诊断，同时参考行业竞品投放表现，推荐人群投放方向</p>`;

    const diagRows = [];
    const summaryBuckets = {};
    res.pools.forEach(p => {
      summaryBuckets[p.pool.type] = { '保持投放': [], '补齐投放': [], '测试投放': [] };
      p.modules.forEach(m => {
        const act = pdfRecAction(m.category, m.cConv);
        diagRows.push({
          pool: p.pool.type,
          tag3: m.tag3,
          tConv: m.tConv,
          cConv: m.cConv,
          analysis: pdfAnalysisText(m),
          action: act,
          category: m.category
        });
        if (summaryBuckets[p.pool.type][act]) {
          summaryBuckets[p.pool.type][act].push(m.tag3);
        }
      });
    });

    if (!diagRows.length) {
      html += `<div class="empty">暂无诊断数据</div>`;
    } else {
      html += `<div style="overflow-x:auto;"><table class="tbl"><thead><tr>
        <th>一级目标</th><th>投放人群</th><th>本店平均转化率</th><th>本店历史投放占比</th><th>竞店平均转化率</th><th>分析结果</th><th class="col-action">推荐动作</th>
      </tr></thead><tbody>`;
      const byPool = {};
      diagRows.forEach(r => {
        if (!byPool[r.pool]) byPool[r.pool] = [];
        byPool[r.pool].push(r);
      });
      Object.keys(byPool).forEach((poolName, poolIdx) => {
        const rows = byPool[poolName];
        const maxT = rows.reduce((m, r) => (r.tConv !== null && (m === null || r.tConv > m) ? r.tConv : m), null);
        const maxC = rows.reduce((m, r) => (r.cConv !== null && (m === null || r.cConv > m) ? r.cConv : m), null);
        if (poolIdx > 0) {
          html += `<tr class="pool-split-row"><td colspan="7"><div class="pool-split-line"></div></td></tr>`;
        }
        rows.forEach((r, i) => {
          const tHtml = r.tConv !== null
            ? (maxT !== null && r.tConv === maxT ? `<td class="num-hl">${pct(r.tConv)}</td>` : `<td>${pct(r.tConv)}</td>`)
            : `<td>-</td>`;
          const cHtml = r.cConv !== null
            ? (maxC !== null && r.cConv === maxC ? `<td class="num-hl">${pct(r.cConv)}</td>` : `<td>${pct(r.cConv)}</td>`)
            : `<td>-</td>`;
          html += `<tr>`;
          if (i === 0) html += `<td class="goal-cell" rowspan="${rows.length}"><span class="tag tag-goal">${escapeHtml(poolName)}</span></td>`;
          html += `<td>${escapeHtml(r.tag3)}</td>`;
          html += tHtml;
          html += `<td>-</td>`;
          html += cHtml;
          html += `<td class="col-analysis">${r.analysis}</td>`;
          html += `<td class="col-action">${pdfActionTag(r.action)}</td>`;
          html += `</tr>`;
        });
      });
      html += `</tbody></table></div>`;
    }

    const sumBlocks = [];
    Object.keys(summaryBuckets).forEach(poolName => {
      const bucket = summaryBuckets[poolName];
      const lines = [];
      ['保持投放', '补齐投放', '测试投放'].forEach(act => {
        const list = bucket[act] || [];
        if (!list.length) return;
        lines.push(`<li><span class="sum-act">${escapeHtml(act)}</span><span>${escapeHtml(list.join('、'))}</span></li>`);
      });
      if (!lines.length) return;
      sumBlocks.push(`<div class="sum-block"><div class="sum-head">${escapeHtml(poolName)}人群策略：</div><ul class="sum-list">${lines.join('')}</ul></div>`);
    });
    if (sumBlocks.length) {
      html += `<div class="summary"><div class="sum-label">结合上表分析，可针对以下人群类型开展投放：</div><div class="sum-grid">${sumBlocks.join('')}</div></div>`;
    } else {
      html += `<div class="summary">暂无推荐投放人群</div>`;
    }
    html += `</section>`;

    // 03 人群策略规划
    html += `<section>
      <h2><span class="num">03</span> 人群策略规划</h2>
      <p class="desc">结合本次推广目标、预算额度，各策略历史转化效果与预估消耗，编排策略包，输出可落地的投放执行方案</p>`;

    const planByPool = {};
    let planBudgetSum = 0, planPeopleSum = 0, planSuccessSum = 0;
    res.pools.forEach(p => {
      const rows = p.candidates.filter(c => c.selected && c.finalPeople > 0);
      if (rows.length) planByPool[p.pool.type] = rows;
    });
    if (!Object.keys(planByPool).length) {
      html += `<div class="empty">暂无策略规划</div>`;
    } else {
      html += `<div style="overflow-x:auto;"><table class="tbl tbl-strat"><colgroup>
        <col class="col-goal"><col class="col-crowd"><col class="col-strat">
        <col class="col-num"><col class="col-num"><col class="col-num"><col class="col-num">
      </colgroup><thead><tr>
        <th>一级目标</th><th>人群</th><th>策略结构</th><th>预估投放人数</th><th>预计成功人数</th><th>预算投入</th><th>投入占比</th>
      </tr></thead><tbody>`;
      Object.keys(planByPool).forEach((poolName, poolIdx) => {
        const rows = planByPool[poolName];
        if (poolIdx > 0) {
          html += `<tr class="pool-split-row"><td colspan="7"><div class="pool-split-line"></div></td></tr>`;
        }
        rows.forEach((c, i) => {
          const s = c.strategy;
          const people = c.finalPeople || 0;
          const success = Math.round(people * 0.3);
          const cost = success * SMS_PRICE;
          planPeopleSum += people;
          planSuccessSum += success;
          planBudgetSum += cost;
          const share = cfg.budget > 0 ? ((cost / cfg.budget) * 100).toFixed(2).replace(/\.00$/, '') + '%' : '—';
          const costStr = Number.isInteger(cost) ? fmtInt(cost) : Number(cost).toLocaleString(undefined, { maximumFractionDigits: 2 });
          const reasonLis = buildNoteLis(c.module, s.shop_name === cfg.target ? s : null, s.shop_name !== cfg.target ? s : null);
          html += `<tr>`;
          if (i === 0) html += `<td class="goal-cell" rowspan="${rows.length}"><span class="tag tag-goal">${escapeHtml(poolName)}</span></td>`;
          const srcLabel = s.shop_name === cfg.target ? '本店' : '竞店';
          const srcCls = srcLabel === '本店' ? 'tag-src-own' : 'tag-src-rival';
          const actLabel = pdfRecAction(c.module.category, c.module.cConv);
          const judgeCls = actLabel === '保持投放' ? 'tag-keep' : (actLabel === '补齐投放' ? 'tag-fill' : (actLabel === '测试投放' ? 'tag-test' : 'tag-skip'));
          html += `<td class="crowd-name"><div class="crowd-name-main">${escapeHtml(c.module.tag3)}</div><div class="crowd-src-meta"><span class="tag ${srcCls}">来源：${srcLabel}</span><span class="tag ${judgeCls}">${escapeHtml(c.module.category)} ${escapeHtml(actLabel)}</span></div></td>`;
          html += `<td><div class="strat-struct">
            <div class="crowd-block">${crowdLogicHtml(s.crowd_id, s.crowd_desc)}</div>
            <details class="reason-fold"><summary>选择理由</summary><ul>${reasonLis}</ul></details>
          </div></td>`;
          html += `<td class="plan-num">${fmtInt(people)}</td>`;
          html += `<td class="plan-num">${fmtInt(success)}</td>`;
          html += `<td class="plan-num">${costStr}</td>`;
          html += `<td class="plan-num">${share}</td>`;
          html += `</tr>`;
        });
      });
      const totalShare = cfg.budget > 0 ? ((planBudgetSum / cfg.budget) * 100).toFixed(0) + '%' : '—';
      const totalCostStr = Number.isInteger(planBudgetSum) ? fmtInt(planBudgetSum) : Number(planBudgetSum).toLocaleString(undefined, { maximumFractionDigits: 2 });
      html += `<tr class="plan-total"><td colspan="3">合计</td><td class="plan-num">${fmtInt(planPeopleSum)}</td><td class="plan-num">${fmtInt(planSuccessSum)}</td><td class="plan-num">${totalCostStr}</td><td class="plan-num">${totalShare}</td></tr>`;
      html += `</tbody></table></div>`;
    }
    html += `</section>`;

    // 04 其他策略建议
    html += `<section>
      <h2><span class="num">04</span> 其他策略建议</h2>
      <p class="desc">受预算限制，部分人群未参与投放；同时，人有我优人群存在竞店优质策略可供参考。若需要扩大投放覆盖范围，可追加预算，实现更多人群投放。</p>`;

    const extraRows = [];
    res.pools.forEach(p => {
      p.modules.forEach(m => {
        if (m.category !== '人有我优') return;
        const own = (m.execSide || []).filter(s => s.shop_name === cfg.target)
          .concat((m.explSide || []).filter(s => s.shop_name === cfg.target));
        const rival = (m.execSide || []).filter(s => s.shop_name !== cfg.target)
          .concat((m.explSide || []).filter(s => s.shop_name !== cfg.target));
        const seen = new Set();
        const uniq = list => list.filter(s => {
          const k = String(s.crowd_id || s.task_id || Math.random());
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        const ownU = uniq(own)[0];
        const rivalU = uniq(rival)[0];
        if (!ownU || !rivalU) return;
        extraRows.push({ pool: p.pool.type, tag3: m.tag3, s: rivalU });
      });
    });

    if (!extraRows.length) {
      html += `<div class="empty">暂无其他策略建议</div>`;
    } else {
      html += `<div style="overflow-x:auto;"><table class="tbl tbl-strat-extra"><colgroup>
        <col class="col-goal"><col class="col-crowd"><col class="col-strat"><col class="col-reach"><col class="col-rate">
      </colgroup><thead><tr>
        <th>目标</th><th>建议人群</th><th>推荐策略</th><th>预估可触达人数</th><th>预估转化率</th>
      </tr></thead><tbody>`;
      const byPool = {};
      extraRows.forEach(r => {
        if (!byPool[r.pool]) byPool[r.pool] = [];
        byPool[r.pool].push(r);
      });
      Object.keys(byPool).forEach(poolName => {
        const rows = byPool[poolName];
        rows.forEach((r, i) => {
          const reach = isFiniteNum(r.s.crowd_count) ? fmtInt(r.s.crowd_count) : (isFiniteNum(r.s.exp_sent) ? fmtInt(r.s.exp_sent) : '—');
          html += `<tr>`;
          if (i === 0) html += `<td class="goal-cell" rowspan="${rows.length}"><span class="tag tag-goal">${escapeHtml(poolName)}</span></td>`;
          const extraSrc = r.s.shop_name === cfg.target ? '本店' : '竞店';
          const extraSrcCls = extraSrc === '本店' ? 'tag-src-own' : 'tag-src-rival';
          html += `<td class="crowd-name"><div class="crowd-name-main">${escapeHtml(r.tag3)}</div><div class="crowd-src-meta"><span class="tag ${extraSrcCls}">来源：${extraSrc}</span></div></td>`;
          html += `<td><div class="strat-struct">
            <div class="crowd-block">${crowdLogicHtml(r.s.crowd_id, r.s.crowd_desc)}</div>
            <details class="reason-fold"><summary>选择理由</summary><ul>
              <li>该人群方向本店整体转化率高于竞店，但<strong>竞店存在高转化率策略</strong>，与本店最优策略具备差异化，可覆盖更多潜在客户，予以推荐。</li>
            </ul></details>
          </div></td>`;
          html += `<td class="plan-num">${reach}</td>`;
          html += `<td class="plan-num">${pct(r.s.exp_conv)}</td>`;
          html += `</tr>`;
        });
      });
      html += `</tbody></table></div>`;
    }
    html += `</section></div>`;
    return html;
  }

  function buildNoteLis(m, ownS, rivalS) {
    const lines = [];
    if (ownS && rivalS) {
      lines.push(`该人群下本店最优策略转化率为 <span class="em">${pct(ownS.exp_conv)}</span>，可选择沿用该策略；`);
      lines.push(`竞店存在转化率 <span class="em">${pct(rivalS.exp_conv)}</span> 的高转化策略，与本店最优策略具备差异化，可覆盖更多潜在客户，予以推荐。`);
    } else if (ownS) {
      const abValid = isFiniteNum(ownS.exp_sent) && ownS.exp_sent >= EXP_MIN && isFiniteNum(ownS.ctrl_size) && ownS.ctrl_size >= CTRL_MIN && isFiniteNum(ownS.inc_conv);
      if (abValid) {
        lines.push(`该人群下本店最优策略转化率为 <span class="em">${pct(ownS.exp_conv)}</span>（有效AB，增量转化率 ${pct(ownS.inc_conv)}），可选择沿用该策略。`);
      } else {
        lines.push(`该人群下本店最优策略转化率为 <span class="em">${pct(ownS.exp_conv)}</span>，可选择沿用该策略。`);
      }
    } else if (rivalS || m.category === '人有我无') {
      const cRate = rivalS ? pct(rivalS.exp_conv) : pct(m.cConv);
      lines.push(`本店暂无该人群历史投放记录，可参考竞店投放经验；竞店历史最优策略转化率为 <span class="em">${cRate}</span>。`);
    } else if (m.category === '人有我弱') {
      lines.push(`该人群下本店基准转化率为 <span class="em">${pct(m.tConv)}</span>，竞店转化率 <span class="em">${pct(m.cConv)}</span>，建议参考竞店高转化策略补齐；`);
    } else {
      lines.push(escapeHtml(whyExplain(m)));
    }
    return lines.map(t => `<li>${t}</li>`).join('');
  }

  function whyExplain(m) {
    const d = m.tConv !== null && m.cConv !== null ? m.tConv - m.cConv : null;
    const dp = d !== null ? (d * 100).toFixed(2) : '—';
    if (m.category === '人有我优') return `该人群下本店最优策略转化率为 ${pct(m.tConv)}，可选择沿用该策略。`;
    if (m.category === '人有我弱') return `该人群下本店基准转化率为 ${pct(m.tConv)}，竞店转化率 ${pct(m.cConv)}，建议参考竞店高转化策略补齐；`;
    if (m.category === '人无我有') return `该人群下本店最优策略转化率为 ${pct(m.tConv)}，可选择沿用该策略。`;
    if (m.category === '人有我无') return `本店暂无该人群历史投放记录，可参考竞店投放经验；竞店历史最优策略转化率为 ${pct(m.cConv)}。`;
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
    const inlineClose = $('#inlineReportCloseBtn');
    if (inlineClose) inlineClose.onclick = closeInlineReport;
    const inlineFull = $('#inlineReportFullscreenBtn');
    if (inlineFull) inlineFull.onclick = () => {
      if (State.lastReportResult) openFullscreenReport(State.lastReportResult, { returnToSplit: true });
    };
    $('#splitCloseBtn')?.addEventListener('click', () => {
      $('#splitOverlay').classList.remove('show');
      Object.values(charts).forEach(c => c && c.dispose && c.dispose());
    });
    $('#splitFullscreenBtn')?.addEventListener('click', () => {
      $('#splitOverlay').classList.remove('show');
      if (State.lastReportResult) openFullscreenReport(State.lastReportResult, { returnToSplit: true });
    });
    $('#fullscreenCloseBtn').onclick = closeFullscreenReport;
    bindSplitResizer();
  }

  function bindSplitResizer() {
    const resizer = $('#splitResizer');
    const root = $('#mainRoot');
    if (!resizer || !root) return;
    let dragging = false;

    resizer.addEventListener('mousedown', (e) => {
      if (!root.classList.contains('report-split')) return;
      dragging = true;
      resizer.classList.add('active');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const w = clampChatSplitWidth(e.clientX - SPLIT_LAYOUT.sidebarWidth);
      root.style.setProperty('--chat-split-width', w + 'px');
    });

    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      resizer.classList.remove('active');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      updateDialogDockHeight();
    });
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
    const newChatBtn = $('#newChatBtn');
    if (newChatBtn) newChatBtn.onclick = switchToHome;
  }

  // -----------------------------------------------------------------
  // 18. 初始化
  // -----------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    bindExperts();
    bindGuideQuestions();
    bindTemplates();
    bindUpload();
    bindAttachMenu();
    bindPresetChip();
    bindLoadedFileChip();
    bindConfigChip();
    bindLearnModal();
    bindAssets();
    bindAutoComplete();
    bindSidebarNav();
    bindSplitOverlay();
    bindReportIframeAutoHeight();
    ensureLearnHistorySeed();

    window.addEventListener('resize', () => {
      if ($('#mainContent')?.classList.contains('dialog-docked')) updateDialogDockHeight();
    });

    $('#sendBtn').onclick = () => {
      if (isLearnInlineOpen()) generateFromLearn();
      else runStrategyFlow();
    };
    // 允许 Ctrl/Cmd + Enter 发送
    $('#nlInput').addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (isLearnInlineOpen()) generateFromLearn();
        else runStrategyFlow();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isLearnInlineOpen()) closeLearnInline();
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
  window.__openLearnInline__ = openLearnInline;
  window.__runStrategyFlow__ = runStrategyFlow;
})();
