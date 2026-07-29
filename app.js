/* ==========================================================================
   超级营销数字员工 · 营销策略规划 - 应用逻辑
   实现自「一期四品牌策略规划HTML工具逻辑.md」全部核心规则
   ========================================================================== */

(function () {
  'use strict';

  // -----------------------------------------------------------------
  // 1. 常量与配置
  // -----------------------------------------------------------------
  const SMS_PRICE = 0.23;          // 短信单价 元/条
  const EXP_MIN = 1000;            // 基础过滤：实验发送人数最小值
  const CTRL_MIN = 1000;           // 有效 AB：对照组人数最小值
  const TOL = 0.0002;              // 基本持平容差 = 0.02 个百分点
  const MAX_MODULES_PER_POOL = 5;  // 每个策略池最多 5 个三级策略模块
  const MAX_STRATS_PER_SIDE = 5;   // 每侧最多 5 条具体策略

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
        timing: '大促节点',
        budget: 50000,
        pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }]
      }
    },
    iqoo: {
      label: '一加 VS IQOO',
      file: 'reports/iqoo.html',
      tagline: '一加 VS IQOO · 大促节点',
      config: {
        target: 'iQOO京东自营旗舰店',
        competitors: ['一加手机京东自营旗舰店'],
        timing: '大促节点',
        budget: 50000,
        pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }]
      }
    }
  };

  // 5 个一级任务标签
  const TAGS = ['forecast', 'execute', 'strategy', 'review', 'content'];
  const TAG_NAMES = {
    forecast: '投前分析', execute: '营销执行', strategy: '营销策略',
    review: '投后复盘', content: '内容生成'
  };

  // 目标层级
  const TARGET_OPTIONS = [
    { v: '促转', layer: 'L1' },
    { v: '拉新', layer: 'L1' },
    { v: '老客', layer: 'L1' },
    { v: '定向场景', layer: 'L1' },
    { v: '竞品拉新', layer: 'AGG' },     // 业务聚合：一级=拉新 AND 二级以「拉新-竞品」开头
    { v: '店铺高潜促转', layer: 'L2' },
    { v: '品牌高潜促转', layer: 'L2' },
    { v: '竞品拉新-摇摆', layer: 'L2' },
    { v: '竞品拉新-全新', layer: 'L2' },
    { v: '品类摇摆拉新', layer: 'L2' }
  ];

  // 引导提问
  const GUIDE_QUESTIONS = [
    '如何在预算有限的情况下提升大促转化率？',
    '我和竞店相比应该优先抢哪些人群？',
    '今年双 11 怎么分配预算？',
    '新品上市怎么做冷启动？',
    '如何提升老客复购率？'
  ];

  // 报告模板
  const TEMPLATES = {
    '增长': '请帮我做一份「增长密码」诊断：从 GMV / 流量 / 转化 / 客单价四个维度看自己当前的健康度，找出最该先补的板块。',
    '竞品': '请做一份「知己知彼」分析：拆解核心竞店的活动节奏、价格策略、内容打法，找出可借鉴与差异化点。',
    '大促': '请围绕今年大促做一份「预算最优解」方案：分阶段、分目标（拉新 / 促转 / 老客）的人群与预算分配。',
    '新品': '请为新品上市做一份「从 0 到 1」冷启动方案：上市前后的拉新、种草、转化节奏与触达策略。',
    '老客': '请做一份「唤醒沉睡」复购方案：老客召回、权益设计、复购提升的具体人群与触达节奏。'
  };

  // -----------------------------------------------------------------
  // 2. 全局状态
  // -----------------------------------------------------------------
  const State = {
    currentTag: 'strategy',
    rawRows: [],                // 已加载的原始数据
    fileMeta: { name: '', size: 0, source: '' },
    presetDataset: null,        // 'fotile' | 'iqoo' | null
    config: {
      target: 'OPPO京东自营旗舰店',
      competitors: ['vivo京东自营旗舰店'],
      timing: '大促节点',
      budget: 500000,
      pools: [
        { type: '促转', ratio: 70 },
        { type: '竞品拉新', ratio: 30 }
      ],
      natural: ''
    },
    configApplied: false,       // 是否已点过「应用配置」
    analysisResult: null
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
  function intNum(v) {
    return Math.round(Number(v) || 0);
  }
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

  // 把任意来源的字段归一化成内部结构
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
  // 5. 标签 & 弹窗
  // -----------------------------------------------------------------
  function bindTags() {
    $$('.tag').forEach(el => {
      el.onclick = () => {
        $$('.tag').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        State.currentTag = el.dataset.tag;
        const tagName = TAG_NAMES[State.currentTag] || '';
        $('#nlInput').placeholder = State.currentTag === 'strategy'
          ? '在这里问任何营销相关的问题…'
          : '请描述你的' + tagName + '需求（数据 / 时段 / 目标等），可点击下方「竞品学习模式」配置详细参数';
      };
    });
  }

  // 竞品学习模式 弹窗
  function bindLearnModal() {
    // 触发按钮
    $('#learnBtn').onclick = () => {
      openLearnModal();
    };
    // 关闭按钮
    $('#modalClose').onclick = () => closeLearnModal();
    // 点击背景关闭
    $('#learnModal').addEventListener('click', (e) => {
      if (e.target.id === 'learnModal') closeLearnModal();
    });
    // ESC 关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#learnModal').classList.contains('show')) closeLearnModal();
    });
    // 重置
    $('#resetBtn').onclick = resetStrategyForm;
    // 应用配置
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
    // 校验
    const total = State.config.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    if (total !== 100) { toast('策略池占比合计必须等于 100%', 'error'); return; }
    if (!State.config.target) { toast('请选择目标店铺', 'error'); return; }
    if (!State.config.competitors.length) { toast('请至少选择 1 家竞店', 'error'); return; }
    if (!(State.config.budget > 0)) { toast('预算必须大于 0', 'error'); return; }
    State.configApplied = true;
    closeLearnModal();
    renderConfigChip();
    toast('已应用配置', 'success');
    // 自动滚回主区
    document.querySelector('.content').scrollTo({ top: 0, behavior: 'smooth' });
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
    // 目标店铺
    const targetSel = $('#fTarget');
    targetSel.innerHTML = BRAND_SHOPS.map(s => `<option value="${s}" ${s === State.config.target ? 'selected' : ''}>${s}</option>`).join('');
    targetSel.onchange = () => {
      State.config.target = targetSel.value;
      // 自动设置默认竞店
      const def = DEFAULT_COMPETITORS[State.config.target] || [];
      State.config.competitors = def.slice();
      renderCompetitors();
    };
    // 时机
    $('#fTiming').value = State.config.timing;
    $('#fTiming').onchange = (e) => State.config.timing = e.target.value;
    // 预算
    $('#fBudget').value = State.config.budget;
    $('#fBudget').onchange = (e) => State.config.budget = Number(e.target.value) || 0;
    // 竞店
    renderCompetitors();
    // 策略池
    renderPools();
    // 自然语言
    $('#fNatural').value = State.config.natural;
    $('#fNatural').oninput = (e) => State.config.natural = e.target.value;
    // 按钮
    $('#addPoolBtn').onclick = addPool;
  }

  function renderCompetitors() {
    const wrap = $('#fCompetitors');
    const opts = BRAND_SHOPS.filter(s => s !== State.config.target);
    wrap.innerHTML = '';
    // 已选 chips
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
    // 下拉添加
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
    State.config.pools.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'pool-row';
      row.innerHTML = `
        <select>
          ${TARGET_OPTIONS.map(o => `<option value="${o.v}" ${o.v === p.type ? 'selected' : ''}>${o.v}${o.layer === 'AGG' ? '（聚合）' : ''}</option>`).join('')}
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

  function addPool() {
    State.config.pools.push({ type: '老客', ratio: 0 });
    renderPools();
  }
  function resetStrategyForm() {
    State.config = {
      target: 'OPPO京东自营旗舰店',
      competitors: ['vivo京东自营旗舰店'],
      timing: '大促节点',
      budget: 500000,
      pools: [{ type: '促转', ratio: 70 }, { type: '竞品拉新', ratio: 30 }],
      natural: ''
    };
    renderStrategyForm();
  }
  function updateRatioHint() {
    const total = State.config.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    const h = $('#ratioHint');
    h.textContent = '占比合计 ' + total + '%';
    h.className = 'ratio-hint ' + (total === 100 ? 'ok' : 'warn');
  }

  // -----------------------------------------------------------------
  // 6. 模板 / 引导提问
  // -----------------------------------------------------------------
  function bindTemplates() {
    $$('.tpl-card').forEach(t => {
      t.onclick = () => {
        const tplKey = t.dataset.tpl;
        const tplName = t.querySelector('.tpl-name').textContent;
        const input = $('#nlInput');
        input.value = TEMPLATES[tplKey] || ('请使用「' + tplName + '」模板生成策略');
        input.focus();
        toast('已带入模板：' + tplName);
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });
  }
  function bindGuideQuestions() {
    $$('#guideFloat .guide-chip').forEach(g => {
      g.onclick = () => {
        // 自动切换到营销策略
        if (State.currentTag !== 'strategy') {
          $$('.tag').forEach(t => t.classList.remove('active'));
          document.querySelector('.tag[data-tag="strategy"]').classList.add('active');
          State.currentTag = 'strategy';
        }
        const input = $('#nlInput');
        input.value = g.dataset.q;
        input.focus();
        toast('已带入问题，可继续编辑');
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });
  }

  // -----------------------------------------------------------------
  // 7. 文件上传交互 + 数据源选择
  // -----------------------------------------------------------------
  function bindUpload() {
    const input = $('#fileInput');
    const uploadBtn = $('#uploadBtn');
    const select = $('#dataSourceSelect');

    // 数据源下拉
    select.onchange = (e) => {
      const val = e.target.value;
      if (val === 'local') {
        clearPresetDataset();
        uploadBtn.style.display = 'inline-flex';
      } else {
        selectPresetDataset(val);
        uploadBtn.style.display = 'none';
      }
    };

    uploadBtn.onclick = () => input.click();
    input.onchange = (e) => {
      const f = e.target.files[0];
      if (f) loadUploadedFile(f);
      e.target.value = ''; // 允许重复上传同名文件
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
    toast('已选择：' + preset.label, 'success');
  }

  function clearPresetDataset() {
    State.presetDataset = null;
    $('#dataSourceSelect').value = 'local';
    renderPresetChip();
    uploadBtn.style.display = 'inline-flex';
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
  // 8. 任务执行流程
  // -----------------------------------------------------------------
  const EXEC_STEPS = [
    '正在理解你的营销目标',
    '正在校验数据完整性',
    '正在按三级策略分组并计算整体转化率',
    '正在判断「人有我优/弱/无/有/基本持平」',
    '正在挑选每侧的优秀策略并生成策略指纹',
    '正在按策略池分配预算与人数',
    '正在生成可视化报告'
  ];
  function runStrategyFlow() {
    // 预设数据集模式：跳过数据校验，直接执行
    if (State.presetDataset) {
      const p = PRESET_REPORTS[State.presetDataset];
      showExec(p.label);
      setTimeout(() => stepExec(0), 300);
      return;
    }

    // 校验
    if (!State.rawRows.length) {
      toast('请先上传数据', 'error');
      $('#fileInput').click();
      return;
    }
    if (!State.configApplied) {
      toast('请先点击「竞品学习模式」完成配置', 'error');
      openLearnModal();
      return;
    }
    const total = State.config.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    if (total !== 100) { toast('策略池占比合计必须等于 100%', 'error'); openLearnModal(); return; }
    if (!State.config.target) { toast('请选择目标店铺', 'error'); openLearnModal(); return; }
    if (!State.config.competitors.length) { toast('请至少选择 1 家竞店', 'error'); openLearnModal(); return; }
    if (!(State.config.budget > 0)) { toast('预算必须大于 0', 'error'); openLearnModal(); return; }

    showExec();
    setTimeout(() => stepExec(0), 300);
  }

  function showExec(presetLabel) {
    $('#execOverlay').classList.add('show');
    if (presetLabel) {
      $('#execTaskTitle').textContent = '正在生成「' + presetLabel + '」策略报告…';
    } else {
      $('#execTaskTitle').textContent = '为「' + State.config.target + '」生成' + State.config.timing + '营销策略方案…';
    }
    $('#execBar').style.width = '0%';
    $('#execBar').style.width = '0%';
    const steps = $('#execSteps');
    steps.innerHTML = EXEC_STEPS.map((s, i) => `
      <div class="exec-step" data-step="${i}">
        <div class="dot"></div>
        <div>${s}</div>
      </div>`).join('');
  }
  function stepExec(i) {
    if (i >= EXEC_STEPS.length) {
      finishExec();
      return;
    }
    const steps = $$('.exec-step');
    if (i > 0) {
      steps[i - 1].classList.remove('active');
      steps[i - 1].classList.add('done');
    }
    steps[i].classList.add('active');
    $('#execBar').style.width = (((i + 1) / EXEC_STEPS.length) * 100) + '%';
    setTimeout(() => stepExec(i + 1), 350 + Math.random() * 250);
  }
  function finishExec() {
    try {
      if (State.presetDataset) {
        renderPresetReport(State.presetDataset);
      } else {
        State.analysisResult = analyze();
        renderReport(State.analysisResult);
      }
      $('#execOverlay').classList.remove('show');
      $('#reportOverlay').classList.add('show');
    } catch (e) {
      console.error(e);
      toast('分析过程出错：' + e.message, 'error');
      $('#execOverlay').classList.remove('show');
    }
  }
  window.cancelExec = function () {
    $('#execOverlay').classList.remove('show');
  };

  // -----------------------------------------------------------------
  // 9. 分析引擎（核心）
  // -----------------------------------------------------------------
  function analyze() {
    const cfg = State.config;
    const rows = State.rawRows;

    // 9.1 标准化时机
    function normTiming(t) {
      if (!t) return null;
      if (String(t).includes('非大促')) return '非大促节点';
      return '大促节点';
    }
    const normedRows = rows.map(r => ({ ...r, _timing: normTiming(r.timing) }));

    // 9.2 标签完整性
    const tagComplete = normedRows.filter(r =>
      r.tag1 && r.tag2 && r.tag3 && !String(r.tag1).includes('无法判断')
    );

    // 9.3 手机品类判断
    const phoneRows = tagComplete.filter(r => {
      if (r.cat3) return r.cat3 === '手机';
      if (r.cat2) return r.cat2 === '手机';
      return r.cat1 === '手机通讯';
    });

    // 9.4 整体基础过滤
    const allPoolRows = phoneRows.filter(r =>
      isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN &&
      r._timing === cfg.timing
    );

    // 9.5 检查策略池目标重叠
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

    // 9.6 总人数
    const totalSent = Math.floor(cfg.budget / SMS_PRICE);

    // 9.7 逐个策略池分析
    const poolResults = cfg.pools.map((pool, idx) => {
      // 策略池人数 = 最后一池承接余数
      let targetCount;
      if (idx < cfg.pools.length - 1) {
        targetCount = Math.floor(totalSent * pool.ratio / 100);
      } else {
        const usedSoFar = cfg.pools.slice(0, -1).reduce((s, p) => s + Math.floor(totalSent * p.ratio / 100), 0);
        targetCount = totalSent - usedSoFar;
      }
      const targetBudget = targetCount * SMS_PRICE;

      // 基础过滤：目标匹配
      const baseRows = allPoolRows.filter(r =>
        targetMatches(pool)(r) &&
        (r.shop_name === cfg.target || cfg.competitors.includes(r.shop_name))
      );

      // 按三级策略分组
      const byTag3 = {};
      for (const r of baseRows) {
        const k = r.tag3;
        if (!byTag3[k]) byTag3[k] = { tag3: k, targetRows: [], compRows: [] };
        if (r.shop_name === cfg.target) byTag3[k].targetRows.push(r);
        else byTag3[k].compRows.push(r);
      }

      // 每个三级策略：分类 + 优秀/较差策略
      const modules = Object.values(byTag3).map(group => buildModule(group, cfg)).filter(m => m !== null);

      // 排序：模块分降序 → 三级策略名升序
      modules.sort((a, b) => b.moduleScore - a.moduleScore || a.tag3.localeCompare(b.tag3, 'zh'));
      // 截前 5
      const topModules = modules.slice(0, MAX_MODULES_PER_POOL);

      // 展平执行侧 + 默认人数
      const candidates = [];
      topModules.forEach((m, mi) => {
        m.execSide.forEach((s, si) => {
          candidates.push({
            moduleIdx: mi,
            sideIdx: si,
            module: m,
            strategy: s
          });
        });
      });
      // 默认模拟人数
      const defaultRatios = [0.45, 0.35, 0.30, 0.25, 0.20];
      candidates.forEach((c, i) => {
        c.defaultPeople = Math.round(targetCount * (defaultRatios[Math.min(i, 4)] || 0.20));
        c.simulatedPeople = c.defaultPeople;
        c.selected = true;
      });

      // 人数承接
      let remaining = targetCount;
      candidates.forEach(c => {
        if (!c.selected) { c.finalPeople = 0; return; }
        c.finalPeople = Math.min(c.simulatedPeople, Math.max(0, remaining));
        remaining -= c.finalPeople;
      });
      const coveredPeople = targetCount - remaining;
      const usedBudget = coveredPeople * SMS_PRICE;
      const gap = remaining;

      return {
        pool, targetCount, targetBudget,
        modules: topModules,
        candidates,
        coveredPeople, usedBudget, gap
      };
    });

    return {
      cfg,
      totalSent,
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

  // 单个三级策略模块分析
  function buildModule(group, cfg) {
    const { tag3, targetRows, compRows } = group;

    // 整体转化率 = 实验组付费人数合计 / 实验发送人数合计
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

    // 多竞店单店范围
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

    // 5 类判断
    const hasT = targetRows.length > 0;
    const hasC = compRows.length > 0;
    let category, action;
    if (hasT && !hasC) {
      category = '人无我有'; action = '巩固-人无我有';
    } else if (!hasT && hasC) {
      category = '人有我无'; action = '补齐-人有我无';
    } else {
      // 双方都有，比较整体转化率
      if (tConv === null || cConv === null) {
        // 数据不足：保守归为基本持平
        category = '基本持平'; action = '巩固-基本持平';
      } else {
        const d = tConv - cConv;
        if (d > TOL) { category = '人有我优'; action = '巩固-人有我优'; }
        else if (d < -TOL) { category = '人有我弱'; action = '优化-人有我弱'; }
        else { category = '基本持平'; action = '巩固-基本持平'; }
      }
    }

    // 有效 AB
    const isValidAB = (r) => isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN
      && isFiniteNum(r.ctrl_size) && r.ctrl_size >= CTRL_MIN
      && isFiniteNum(r.inc_conv);

    // 优秀策略基准
    let tBench, cBench;
    if (hasT && hasC) {
      tBench = tConv;
      cBench = Math.max(tConv || 0, cConv || 0);
    } else if (hasT) {
      tBench = tConv;
      cBench = null;
    } else {
      tBench = null;
      cBench = cConv;
    }

    // 选优秀
    function pickExcellent(rows, bench) {
      if (bench === null || bench === undefined) return [];
      // 过滤：发送人数、转化率高于基准、有效AB不取负增量
      const eligible = rows.filter(r =>
        isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN &&
        isFiniteNum(r.exp_conv) &&
        r.exp_conv > bench &&
        (!isValidAB(r) || (isFiniteNum(r.inc_conv) && r.inc_conv >= 0))
      );
      // 分层排序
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
          // 增量降序
          const da = isFiniteNum(a.inc_conv) ? a.inc_conv : 0;
          const db = isFiniteNum(b.inc_conv) ? b.inc_conv : 0;
          if (db !== da) return db - da;
        }
        // 转化率降序、发送人数降序
        if (b.exp_conv !== a.exp_conv) return b.exp_conv - a.exp_conv;
        return b.exp_sent - a.exp_sent;
      });
      // 指纹去重取 5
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

    // 选较差（只给「人有我优/弱」的解释侧用）
    function pickPoor(rows, excellentRows) {
      if (!excellentRows.length) return [];
      // 计算优秀最低线
      const exValid = excellentRows.filter(r => isValidAB(r) && isFiniteNum(r.inc_conv));
      const exAny = excellentRows.filter(r => isFiniteNum(r.exp_conv));
      let exMinInc = exValid.length ? Math.min(...exValid.map(r => r.inc_conv)) : null;
      let exMinConv = exAny.length ? Math.min(...exAny.map(r => r.exp_conv)) : null;
      // 候选：发送人数 + 有效AB优先
      const cands = rows.filter(r => isFiniteNum(r.exp_sent) && r.exp_sent >= EXP_MIN && isFiniteNum(r.exp_conv));
      function tier(r) { return isValidAB(r) ? 0 : 1; }
      cands.sort((a, b) => {
        const ta = tier(a), tb = tier(b);
        if (ta !== tb) return ta - tb;
        if (ta === 0) {
          // 增量升序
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
        // 「确实较弱」判断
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

    // 决定执行侧
    let execSide, explSide;
    if (category === '人有我优') { execSide = tExcellent; explSide = cPoor; }
    else if (category === '人有我弱') { execSide = cExcellent; explSide = tPoor; }
    else if (category === '人无我有') { execSide = tExcellent; explSide = []; }
    else if (category === '人有我无') { execSide = cExcellent; explSide = []; }
    else { execSide = tExcellent; explSide = cExcellent; } // 基本持平

    if (!execSide.length) return null; // 没有可执行候选，整个模块丢弃

    // 候选分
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
      tag3,
      category, action,
      tConv, cConv, compRange,
      tRowsCount: targetRows.length, cRowsCount: compRows.length,
      execSide, explSide,
      moduleScore
    };
  }

  // 策略指纹：基于人群描述做结构化识别
  function fingerprint(r) {
    if (!r.crowd_desc) return 'STRUCTURE_UNKNOWN';
    const desc = String(r.crowd_desc);
    // 简化为：组合集角色 + 主要时间窗 + 主要阈值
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
    // 时间窗
    const tparams = [];
    const windows = desc.match(/(\d+)\s*日|实时/g) || [];
    windows.forEach(w => tparams.push(w));
    // 阈值
    const thresh = desc.match(/(大于等于|小于|大于|<=|>=|<|>)\s*\d+/g) || [];
    thresh.forEach(t => tparams.push(t));
    if (tparams.length) parts.push('PARAM:' + tparams.sort().join('+'));
    return parts.join('|') || 'STRUCTURE_UNPARSED';
  }

  // -----------------------------------------------------------------
  // 10. 报告渲染
  // -----------------------------------------------------------------
  function renderReport(res) {
    // 左侧元信息
    const meta = $('#metaInfo');
    meta.innerHTML = `
      <li>目标店铺：<b>${escapeHtml(res.cfg.target)}</b></li>
      <li>竞店：${res.cfg.competitors.map(escapeHtml).join('、')}</li>
      <li>时机：${escapeHtml(res.cfg.timing)}</li>
      <li>渠道：短信（0.23元/条）</li>
      <li>总预算：${fmtMoney(res.cfg.budget)}</li>
      <li>目标发送人数：${fmtInt(res.totalSent)}</li>`;
    $('#metaProcess').innerHTML = res.cfg.pools.map((p, i) =>
      `<li>${i + 1}. ${escapeHtml(p.type)} · ${p.ratio}%</li>`).join('');
    $('#metaSource').textContent = (res.fileMeta.name || '未命名数据源') +
      '（' + res.fileMeta.source + '，' + res.dataStats.raw + ' 行）';
    $('#metaTime').textContent = res.time;
    $('#reportTopTitle').textContent = res.cfg.target + ' · ' + res.cfg.timing + ' 策略方案';

    // 右侧报告
    const rc = $('#reportContent');
    const usedPeople = res.pools.reduce((s, p) => s + p.coveredPeople, 0);
    const usedBudget = res.pools.reduce((s, p) => s + p.usedBudget, 0);
    const totalGap = res.pools.reduce((s, p) => s + p.gap, 0);

    let html = '';
    // 标题
    html += `<h1 class="report-h1">${escapeHtml(res.cfg.target)} · ${escapeHtml(res.cfg.timing)} 营销策略规划</h1>
      <div class="report-subtitle">基于「${escapeHtml(res.fileMeta.name || '示例数据')}」共 ${res.dataStats.raw} 行历史策略，标签完整 ${res.dataStats.complete} 行，手机品类 ${res.dataStats.phone} 行，命中基础过滤 ${res.dataStats.base} 行</div>`;

    // 概览 KPI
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

    // 预算分配饼图
    html += `<div class="chart-card">
        <div class="chart-title">各策略池预算分配</div>
        <div class="chart" id="chartBudget"></div>
      </div>`;

    // 每个池的概览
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

      // 该池的三级策略模块（按分类聚合）
      if (!p.modules.length) {
        html += `<div class="empty">本策略池下未找到任何可执行的三级策略模块</div>`;
        return;
      }

      // 分类汇总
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
          // 找到该模块在 p.modules 中的真实索引
          const realIdx = p.modules.indexOf(m);
          html += renderModule(m, p, realIdx);
        });
      });

      // 转化率对比图
      if (p.modules.length) {
        html += `<div class="chart-card">
          <div class="chart-title">本池三级策略 · 本店 vs 竞店 整体转化率</div>
          <div class="chart" id="chartComp_${i}"></div>
        </div>`;
      }
    });

    // 解释为什么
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

    rc.innerHTML = html;

    // 渲染图表
    renderBudgetChart(res);
    res.pools.forEach((p, i) => renderCompareChart(p, i));
  }

  // -----------------------------------------------------------------
  // 10.5 预设报告渲染（iframe 嵌入离线报告）
  // -----------------------------------------------------------------
  function renderPresetReport(dataset) {
    const preset = PRESET_REPORTS[dataset];
    const cfg = preset.config;

    // 左侧元信息
    const meta = $('#metaInfo');
    meta.innerHTML = `
      <li>目标店铺：<b>${escapeHtml(cfg.target)}</b></li>
      <li>竞店：${cfg.competitors.map(escapeHtml).join('、')}</li>
      <li>时机：${escapeHtml(cfg.timing)}</li>
      <li>渠道：短信（0.23元/条）</li>
      <li>总预算：${fmtMoney(cfg.budget)}</li>
      <li>数据来源：预设数据集</li>`;
    $('#metaProcess').innerHTML = cfg.pools.map((p, i) =>
      `<li>${i + 1}. ${escapeHtml(p.type)} · ${p.ratio}%</li>`).join('');
    $('#metaSource').textContent = '预设数据集：' + preset.label + '（后端 v8 分析引擎生成）';
    $('#metaTime').textContent = new Date().toLocaleString('zh-CN');
    $('#reportTopTitle').textContent = preset.tagline + ' 策略方案';

    // 右侧报告：用 iframe 加载预生成的离线报告
    const rc = $('#reportContent');
    rc.innerHTML = `<iframe src="${preset.file}" style="width:100%; min-height:800px; border:none; border-radius:10px; background:#fff;"></iframe>`;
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

    // 执行侧
    if (m.execSide.length) {
      html += `<div style="margin-top:10px; font-size:12px; color:var(--text-mute); font-weight:500">✅ 执行侧（${m.execSide.length} 条，将按全局顺序承接人数）</div>`;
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

    // 解释侧
    if (m.explSide.length) {
      html += `<div style="margin-top:10px; font-size:12px; color:var(--text-mute); font-weight:500">ℹ️ 解释侧（${m.explSide.length} 条 · 仅用于说明差异，不参与组合）</div>`;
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

    // 解释为什么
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
  // 11. 图表
  // -----------------------------------------------------------------
  const charts = {};
  function renderBudgetChart(res) {
    const dom = document.getElementById('chartBudget');
    if (!dom) return;
    const c = echarts.init(dom, null, { renderer: 'canvas' });
    charts.budget = c;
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
        data: res.pools.map(p => ({
          name: p.pool.type,
          value: Math.round(p.targetBudget)
        }))
      }],
      color: ['#4f46e5', '#0ea5e9', '#f97316', '#10b981', '#ec4899', '#a855f7']
    });
    // Force resize to ensure proper dimensions
    setTimeout(() => c.resize(), 50);
  }
  function renderCompareChart(pool, idx) {
    const dom = document.getElementById('chartComp_' + idx);
    if (!dom) return;
    const c = echarts.init(dom);
    charts['comp_' + idx] = c;
    const data = pool.modules.map(m => {
      // 简化标签：去掉常见前缀
      let n = m.tag3.replace('促转-', '').replace('拉新-', '').replace('老客-', '').replace('定向场景-', '');
      if (n.length > 5) n = n.slice(0, 5) + '…';
      return {
        name: n,
        full: m.tag3,
        t: m.tConv !== null ? +(m.tConv * 100).toFixed(2) : null,
        c: m.cConv !== null ? +(m.cConv * 100).toFixed(2) : null,
        cat: m.category
      };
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
  // 12. 报告页关闭
  // -----------------------------------------------------------------
  window.closeReport = function () {
    $('#reportOverlay').classList.remove('show');
    // 销毁图表
    Object.values(charts).forEach(c => c && c.dispose && c.dispose());
  };

  // -----------------------------------------------------------------
  // 13. 工具：HTML 转义
  // -----------------------------------------------------------------
  function escapeHtml(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // -----------------------------------------------------------------
  // 14. 初始化
  // -----------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    bindTags();
    bindUpload();
    bindLearnModal();
    bindLoadedFileChip();
    bindPresetChip();
    bindConfigChip();
    bindTemplates();
    bindGuideQuestions();
    // 发送按钮：检查数据 + 配置 → 跑分析
    $('#sendBtn').onclick = runStrategyFlow;
  });

  // 暴露到 window 方便调试 + 开发者手动加载示例
  window.__STATE__ = State;
  window.__ANALYZE__ = analyze;
  window.__loadSample__ = loadSampleData;
  window.__loadUploadedFile__ = loadUploadedFile;
  window.__openLearnModal__ = openLearnModal;
  window.__runStrategyFlow__ = runStrategyFlow;
})();
