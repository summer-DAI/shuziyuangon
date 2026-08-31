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

  const FIXED_STRATEGY_TARGET = '达霏欣京东自营旗舰店';
  const BRAND_SHOPS = [
    '达霏欣京东自营旗舰店',
    '蔓迪京东自营旗舰店',
    '蔓迪洗护京东自营旗舰店'
  ];
  const DEFAULT_COMPETITORS = {
    '达霏欣京东自营旗舰店': ['蔓迪京东自营旗舰店', '蔓迪洗护京东自营旗舰店']
  };

  const PRESET_REPORTS = {
    dafeixin: {
      label: '达霏欣 VS 蔓迪',
      file: 'reports/dafeixin.html',
      reviewFile: 'reports/dafeixin-review.html',
      reviewLabel: '达霏欣_投后复盘分析',
      tagline: '达霏欣 VS 蔓迪 · 非大促节点',
      histRoi: { own: 4.9, rival: 5.7, industry: 5.6 },
      config: {
        target: '达霏欣京东自营旗舰店',
        competitors: ['蔓迪京东自营旗舰店', '蔓迪洗护京东自营旗舰店'],
        timing: '非大促节点',
        timingRange: { start: '2026-08-15', end: '2026-09-15' },
        budget: 20000,
        pools: [{ type: '拉新', ratio: 80 }, { type: '促转', ratio: 20 }],
        targetRoi: 5,
        touchpoints: ['短信'],
        touchpointSubtypes: { '短信': '普通短信' },
        brandSign: '【达霏欣】',
        marketingScene: '拉新',
        benefitPoints: '',
        marketingDimension: 'category',
        categorySelections: [{
          key: '医药保健/非处方药/防脱生发',
          label: '医药保健 / 非处方药 / 防脱生发',
          leafLabel: '防脱生发',
          l1: '医药保健',
          l2: '非处方药',
          l3: '防脱生发',
          l4: ''
        }],
        categoryL1: '医药保健',
        categoryL2: '非处方药',
        categoryL3: '防脱生发',
        category: '医药保健 / 非处方药 / 防脱生发',
        sku: '100027803875',
        competitorSku: '',
        aov: 329
      },
      crowdTags: [
        '拉新-竞品摇摆-浏览用户',
        '拉新-竞品摇摆-加购用户',
        '拉新-品类摇摆-浏览用户',
        '拉新-搜索词-竞品词搜索',
        '促转-品牌高潜-浏览用户',
        '促转-店铺高潜-浏览用户'
      ]
    }
  };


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
  function injectSendContentIntoReportHtml(html, res) {
    if (!html) return html;
    const section = buildTouchpointCopySectionHtml(res);
    if (!section) return html;
    // 去掉可能残留的静态 05，再按当前触点注入
    let out = html.replace(/<section>\s*<h2><span class="num">05<\/span>[\s\S]*?<\/section>/, '');
    const anchor = out.lastIndexOf('</section>');
    if (anchor < 0) return out + section;
    const at = anchor + '</section>'.length;
    return out.slice(0, at) + '\n\n  ' + section + out.slice(at);
  }
  function getDynamicPresetReportBlobUrl(embedKey, res) {
    const html = getEmbeddedReportHtml(embedKey);
    if (!html) return null;
    const merged = injectSendContentIntoReportHtml(html, res);
    return URL.createObjectURL(new Blob([merged], { type: 'text/html;charset=utf-8' }));
  }
  function getReportEmbedKey(res) {
    const key = res?.presetDataset || State.presetDataset || 'dafeixin';
    return res?.reportType === 'review' ? key + '-review' : key;
  }

  const ALL_SHOPS = BRAND_SHOPS.slice();

  // 5 个专家
  const EXPERTS = {
    forecast: {
      name: '投前分析专家',
      role: '投前分析专家',
      avatar: '投',
      brand: '投前通',
      desc: '擅长转化瓶颈诊断｜竞对爆款监控｜客源流失排查',
      intro: '诊断店铺转化漏斗与客流流失，监控竞对爆款与经营动态，定位可投入的增长瓶颈。',
      tags: ['漏斗诊断', '竞店监控', '流失排查']
    },
    strategy: {
      name: '营销策略专家',
      role: '营销策略专家',
      avatar: '策',
      brand: '营销通',
      desc: '结合本店、竞店和行业数据发现机会，帮你制定营销策略',
      intro: '结合本店、竞店与行业投放数据发现增长机会，输出可执行策略包、人群配比与 ROI 预估。',
      tags: ['策略规划', 'ROI 预估', '竞店对标']
    },
    execute: {
      name: '营销执行专家',
      role: '营销执行专家',
      avatar: '执',
      brand: '执行通',
      desc: '自动执行交给系统，精力留给策略',
      intro: '承接策略方案一键投放，联动短信、咚咚等触点完成触达提交与回执跟踪。',
      tags: ['一键投放', '短信执行', '任务回执']
    },
    review: {
      name: '投后复盘专家',
      role: '投后复盘专家',
      avatar: '复',
      brand: '复盘通',
      desc: '搞定数据提取、处理、分析，为您提供专业、准确的复盘报告',
      intro: '提取投放触达与转化数据，完成归因分析与效果评估，输出专业复盘报告。',
      tags: ['投后复盘', '归因分析', '效果报告']
    },
    content: {
      name: '内容生成专家',
      role: '内容生成专家',
      avatar: '文',
      brand: '内容通',
      desc: '帮你生成符合品牌调性、合规的文案，一键即用',
      intro: '生成符合品牌调性与品类特征的营销文案，支持合规校验后一键可用。',
      tags: ['文案生成', '品牌调性', '合规校验']
    }
  };

  // 专家能力模板
  const TEMPLATES = {
    budget:            '请帮我做一份「预算不知如何分配」分析：从店铺增长趋势、转化漏斗、流入流出三个角度，挖掘可投入的增长点。',
    new:               '请帮我做一份「新品启航」分析：分析品类品牌相关度，挖掘适合我的新品类机会。',
    comp:              '请帮我做一份「知己知彼」分析：拆解竞对新品态势、流入流出分析。',
    content:           '请帮我批量生成一批「内容生成」文案：符合品牌调性、品类特征，合规可用。',
    daily:             '请帮我做一份「日常复盘」分析：寻求营销策略优化方向。',
    bigpromo:          '请帮我做一份「大促多波次复盘」：识别异常波动、智能归因。',
    flowAnalysis:      '请帮我做「店铺/SKU 流入流出分析」：拆解客流来源与去向，定位流失与机会点。',
    categoryRelevance: '请帮我做「行业/品类相关度分析」：评估品牌与品类相关度，挖掘可拓展类目机会。',
    gmvTrend:          '我的店铺对比行业的GMV增长趋势如何？',
    funnelCompare:     '店铺对比竞对的用户转化漏斗分析表现如何？',
    compMonitor:       '请帮我做「竞品动态监控」：跟踪竞品投放与经营动态，及时捕捉变化。',
    keywordConv:       '请帮我做「高转化关键词分析」：筛选高转化词，优化买词与投放结构。',
    review:            '请帮我做「投后分析」：提取投放数据、完成复盘归因，输出复盘报告。'
  };

  // 执行步骤（阿里小万风格：标题 + 可展开推理细节）
  const ROI_RECALC_STEP_DEFS = [
    {
      id: 'reassess',
      title: '按调整后的目标 ROI 重新评估可达性口径',
      details(cfg) {
        return [
          '已接收新的目标 ROI = ' + (cfg.targetRoi || '—') + '，替换原预期作为可达性判断阈值',
          '仍按「外部参照任一 ≥ 目标 ROI」判为可达；本店仅作对照，不单独作为可达依据',
          '若仍不可达，将再次澄清：继续下调或仍按当前目标生成'
        ];
      }
    },
    {
      id: 'own',
      title: '对比本店历史投放水平，校准成本加权 ROI',
      details(cfg) {
        const hist = getRoiHist({ presetDataset: State.presetDataset || matchPresetFromConfig(cfg) });
        return [
          '拉取本店同类节点、同触点口径下的历史策略样本',
          '按成本加权计算本店历史 ROI（当前参照约 ' + fmtHistRoi(hist.own) + '）',
          '用于解释「离目标还有多远」，并作为后续策略包预估的本店基线'
        ];
      }
    },
    {
      id: 'rival',
      title: '对比竞店历史投放水平，判断外部参照是否达标',
      details(cfg) {
        const hist = getRoiHist({ presetDataset: State.presetDataset || matchPresetFromConfig(cfg) });
        const rivals = (cfg.competitors || []).map(shopShortName).filter(Boolean).join('、') || '指定竞店';
        return [
          '对齐同一窗口，计算「' + rivals + '」成本加权历史 ROI（当前参照约 ' + fmtHistRoi(hist.rival) + '）',
          '若竞店 ROI ≥ 目标 ' + (cfg.targetRoi || '—') + '，则判定新预期可达',
          '竞店达标样本也会优先进入后续补齐 / 测试位策略候选'
        ];
      }
    },
    {
      id: 'industry',
      title: '用本店与竞店全部策略测算模拟行业 ROI',
      details(cfg) {
        const hist = getRoiHist({ presetDataset: State.presetDataset || matchPresetFromConfig(cfg) });
        return [
          '在仅覆盖本店 + 竞店数据时，行业 ROI = 双方全部可用策略的成本加权结果',
          '当前模拟行业 ROI 约 ' + fmtHistRoi(hist.industry) + '，与目标 ' + (cfg.targetRoi || '—') + ' 对照',
          '综合本店 / 竞店 / 行业三侧结论，输出本次重估是否可达'
        ];
      }
    }
  ];
  const ROI_RECALC_STEPS = ROI_RECALC_STEP_DEFS.map(s => s.title);
  const EXEC_STEP_DEFS = [
    {
      id: 'goal',
      title: '分析理解你的营销目标与投放约束，明确策略筛选口径',
      pauseOnRoi: false,
      details(cfg) {
        const pools = (cfg.pools || []).map(p => {
          const name = displayPoolType(p.type || p.name || p);
          return p.ratio != null && p.ratio !== '' ? (name + ' ' + p.ratio + '%') : name;
        }).join('、') || '未指定';
        return [
          '目标店铺「' + (shopShortName(cfg.target) || cfg.target || '待确认') + '」，投放节点「' + (cfg.timing || '待确认') + '」',
          '总预算 ' + fmtMoney(cfg.budget) + '，策略方向：' + pools + '，目标 ROI ' + (cfg.targetRoi || '—'),
          '仅保留声明触点、发送量达标且增量转化率为正的历史策略样本'
        ];
      }
    },
    {
      id: 'roi',
      title: '诊断目标 ROI 可达性，对比本店 / 竞店 / 行业历史水平',
      pauseOnRoi: true,
      details(cfg) {
        return [
          '按本店历史投放窗口计算成本加权 ROI，并与竞店、行业参照对齐同一窗口',
          '当前目标 ROI 为 ' + (cfg.targetRoi || '—') + '；外部参照任一达标即判为可达',
          '若均未达标，将暂停并向你澄清：下调预期或仍按当前目标继续生成'
        ];
      }
    },
    {
      id: 'group',
      title: '按三级策略分组并计算整体转化率，沉淀可比的策略池',
      pauseOnRoi: false,
      details() {
        return [
          '将本店与竞店历史策略按三级标签归并，剔除噪声与低样本单元',
          '以成本加权方式计算各组转化率与消耗效率，形成后续对比底座',
          '为「人有我优 / 弱 / 无 / 有 / 基本持平」矩阵准备输入'
        ];
      }
    },
    {
      id: 'matrix',
      title: '判断竞争格局：人有我优 / 弱 / 无 / 有 / 基本持平',
      pauseOnRoi: false,
      details(cfg) {
        const rivals = (cfg.competitors || []).map(shopShortName).filter(Boolean).join('、') || '指定竞店';
        return [
          '对照本店与「' + rivals + '」在同类三级策略上的表现差异',
          '优侧优先保留可放大的本店优势策略，弱/无侧用于补齐与测试',
          '输出矩阵结论，作为策略包组装的主叙事框架'
        ];
      }
    },
    {
      id: 'pick',
      title: '挑选每侧优秀策略并生成策略指纹，组装候选策略包',
      pauseOnRoi: false,
      details() {
        return [
          '各象限取头部策略，生成本店 / 竞店策略指纹便于追踪与复用',
          '保持位优先本店最优；优化 / 补齐 / 测试位优先竞店可迁移样本',
          '过滤触点与目标人群冲突项，保证方案可落地执行'
        ];
      }
    },
    {
      id: 'alloc',
      title: '按策略池分配预算与人数，测算预估 ROI',
      pauseOnRoi: false,
      details(cfg) {
        return [
          '按策略池占比切分预算 ' + fmtMoney(cfg.budget) + '，并回推可覆盖人数',
          '预估转化率 = 历史转化率 × K（本店 1.0 / 竞店 0.8），结合客单价与刊例价',
          '汇总策略包整体预估 ROI，并与目标 ROI 对照标注'
        ];
      }
    },
    {
      id: 'report',
      title: '汇总诊断结论与策略包，生成可视化营销策略报告',
      pauseOnRoi: false,
      details() {
        return [
          '组装投放结论、店铺诊断、优秀策略池与拟执行策略表',
          '补齐预估人数、预算分配与 ROI 说明，形成可讲解的一页方案',
          '输出分栏可视化报告，便于你继续微调后落地'
        ];
      }
    }
  ];
  const EXEC_STEPS = EXEC_STEP_DEFS.map(s => s.title);

  // 资产库 mock 数据
  const ASSETS_INIT = {
    kb: [
      { id: 'kb1', name: '达霏欣品牌调性手册', meta: '知识库 · 生发防脱 · 2 天前' },
      { id: 'kb2', name: '京东个护大促节奏', meta: '知识库 · 8 篇 · 1 周前' }
    ],
    memory: [
      { id: 'mem1', name: '上次非大促投放要点', meta: '记忆库 · 达霏欣 vs 蔓迪 · 3 天前' },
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
      extra: '',
      targetRoi: 5,
      touchpoints: [],
      touchpointSubtypes: {},
      brandSign: '',
      marketingScene: '拉新',
      benefitPoints: '',
      marketingDimension: 'shop',
      categorySelections: [],
      categoryL1: '',
      categoryL2: '',
      categoryL3: '',
      category: '',
      sku: '',
      competitorSku: '',
      aov: 0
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
    launchPhase: 'idle', // idle | launching | done
    reportTouchpointCopy: {},
    touchpointCopyPickerChannel: null,
    reviewDelivered: false,
    reviewFoldCollapsed: false,
    lastReviewResult: null,
    hubTab: 'experts',
    hubReturnContext: 'home',
    clarifyActive: false,
    clarifyProfile: 'strategy',
    clarifyDraft: null,
    clarifyManualStep: null,
    roiClarifyActive: false,
    roiClarifyResolved: false,
    roiClarifyManual: false,
    roiClarifyWrap: null,
    pipelinePanel: null,
    pipelineResumeIndex: 0,
    sidebarCollapsed: false,
    loggedIn: true,
    // 附件菜单·连接器：已加入 / 已连接 & 当前勾选调用
    joinedConnectorIds: [],
    connectedConnectorIds: [],
    activeConnectorIds: [],
    strategyExpertActive: false,
    strategyConfigPending: false,
    learnHistoryExpanded: true,
    joinedExpertIds: ['strategy'],
    joinedSkillIds: [],
    activeSkillIds: [],
    activeSkuIds: []
  };

  const AuthGate = { openLogin: null };

  function ensureLoggedIn(message) {
    if (State.loggedIn) return true;
    toast(message || '请先登录后再操作', 'error');
    if (typeof AuthGate.openLogin === 'function') AuthGate.openLogin();
    return false;
  }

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

  function iconSmsSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  }

  function toast(msg, type) {
    const t = $('#toast');
    if (!t) return;
    const kind = type === 'success' ? 'success' : (type === 'error' ? 'error' : 'info');
    const icons = {
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 10v6M12 7.5h.01"/></svg>',
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg>',
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></svg>'
    };
    t.innerHTML = '<span class="toast-ico" aria-hidden="true">' + icons[kind] + '</span><span class="toast-msg">' + escapeHtml(msg) + '</span>';
    t.className = 'toast show' + (kind === 'info' ? '' : ' ' + kind);
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => t.classList.remove('show'), 2500);
  }

  // -----------------------------------------------------------------
  // 4. 数据加载（离线 demo 使用预设报告，不支持上传 Excel）
  // -----------------------------------------------------------------
  async function loadSampleData() {
    toast('离线版未内置示例数据，请使用营销策略专家', 'error');
  }

  // -----------------------------------------------------------------
  // 5. 侧栏主入口：新建任务 / 专家·技能·连接器
  // -----------------------------------------------------------------
  const HUB_SKILLS = [
    { id: 'flowAnalysis', name: '店铺/SKU 流入流出分析', desc: '拆解店铺与 SKU 客流来源去向，定位流失与机会点', available: false },
    { id: 'categoryRelevance', name: '行业/品类相关度分析', desc: '评估品牌与品类相关度，挖掘可拓展类目机会', available: false },
    { id: 'gmvTrend', name: '本店与行业 GMV 趋势分析', desc: '对比本店与行业 GMV 走势，判断增长强弱', available: true },
    { id: 'funnelCompare', name: '本店与竞对转化漏斗分析', desc: '对照竞店漏斗各环节转化，定位瓶颈环节', available: true },
    { id: 'compMonitor', name: '竞品动态监控', desc: '跟踪竞品投放与经营动态，及时捕捉变化', available: false },
    { id: 'keywordConv', name: '高转化关键词分析', desc: '筛选高转化词，优化买词与投放结构', available: false },
    { id: 'review', name: '投后分析', desc: '提取投放数据、完成复盘归因，输出复盘报告', available: false }
  ];

  const SKU_CATALOG = [
    { id: '100027803875', name: '达霏欣米诺地尔搽剂 60ml', shop: '达霏欣京东自营旗舰店', badge: '主推' },
    { id: '100027803885', name: '达霏欣米诺地尔搽剂 90ml', shop: '达霏欣京东自营旗舰店' },
    { id: '5152106', name: '达霏欣关联商品', shop: '达霏欣京东自营旗舰店' },
    { id: '100311604208', name: '达霏欣洗护系列', shop: '达霏欣京东自营旗舰店' },
    { id: '100012973400', name: '达霏欣系列 SKU', shop: '达霏欣京东自营旗舰店' }
  ];

  const CATEGORY_CASCADE = [
    {
      value: '医药保健', label: '医药保健', children: [
        {
          value: '非处方药', label: '非处方药', children: [
            { value: '防脱生发', label: '防脱生发' },
            { value: '皮肤用药', label: '皮肤用药' }
          ]
        }
      ]
    },
    {
      value: '个护美容', label: '个护美容', children: [
        {
          value: '洗发护发', label: '洗发护发', children: [
            { value: '防脱生发', label: '防脱生发' },
            { value: '头皮护理', label: '头皮护理' }
          ]
        }
      ]
    },
    {
      value: '家用电器', label: '家用电器', children: [
        {
          value: '大家电', label: '大家电', children: [
            { value: '平板电视', label: '平板电视' },
            {
              value: '空调', label: '空调', children: [
                { value: '中央空调', label: '中央空调' },
                { value: '壁挂式空调', label: '壁挂式空调' }
              ]
            },
            { value: '冰箱', label: '冰箱' }
          ]
        },
        {
          value: '厨卫大电', label: '厨卫大电', children: [
            { value: '油烟机', label: '油烟机' },
            { value: '燃气灶', label: '燃气灶' }
          ]
        }
      ]
    },
    {
      value: '图书', label: '图书', children: [
        {
          value: '经管', label: '经管', children: [
            { value: '市场营销', label: '市场营销' }
          ]
        }
      ]
    }
  ];

  const CATEGORY_PICKER_MAX = 50;
  let categoryPickerCtx = null;

  const SKILL_TAG_ICONS = {
    analysis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>',
    sku: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7l8.7 5 8.7-5M12 22V12"/></svg>',
    connector: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.07 0l1.41-1.41a5 5 0 0 0-7.07-7.07L10 5.93"/><path d="M14 11a5 5 0 0 0-7.07 0L5.52 12.4a5 5 0 0 0 7.07 7.07L14 18.07"/></svg>'
  };

  const HUB_CONNECTORS = [
    { id: 'mcp-sms', name: '短信投放 MCP', desc: '创建短信任务、提交触达与回执查询', status: '已连接' },
    { id: 'mcp-jd-data', name: '京东营销数据 MCP', desc: '拉取本店/竞店历史投放、转化与人群包数据', status: '已连接' },
    { id: 'mcp-crowd', name: '人群包 MCP', desc: '查询与组装人群包描述、圈选排除逻辑', status: '已连接' },
    { id: 'mcp-joyspace', name: 'JoySpace MCP', desc: '沉淀策略报告与复盘文档到团队知识库', status: '可连接' },
    { id: 'mcp-crm', name: '星海 CRM MCP', desc: '商机信息读写与投放任务回写', status: '可连接' },
    { id: 'mcp-content', name: '内容合规 MCP', desc: '文案合规校验与敏感词过滤', status: '可连接' }
  ];

  function isConnectorConnected(id) {
    if ((State.connectedConnectorIds || []).indexOf(id) >= 0) return true;
    const found = HUB_CONNECTORS.find((c) => c.id === id);
    return !!(found && found.status === '已连接');
  }
  function isConnectorActive(id) {
    return (State.activeConnectorIds || []).indexOf(id) >= 0;
  }
  function setConnectorActive(id, on) {
    const list = Array.isArray(State.activeConnectorIds) ? State.activeConnectorIds.slice() : [];
    const idx = list.indexOf(id);
    if (on && idx < 0) list.push(id);
    if (!on && idx >= 0) list.splice(idx, 1);
    State.activeConnectorIds = list;
    if (on) {
      ensureConnectorJoined(id);
    } else {
      State.joinedConnectorIds = (State.joinedConnectorIds || []).filter((x) => x !== id);
    }
    renderSuperInputTags();
    renderHubConnectors();
  }
  function ensureConnectorConnected(id) {
    const list = Array.isArray(State.connectedConnectorIds) ? State.connectedConnectorIds.slice() : [];
    if (list.indexOf(id) < 0) list.push(id);
    State.connectedConnectorIds = list;
  }
  function connectorStatusLabel(id) {
    return isConnectorConnected(id) ? '已连接' : '可连接';
  }

  function isConnectorJoined(id) {
    return (State.joinedConnectorIds || []).indexOf(id) >= 0;
  }

  function ensureConnectorJoined(id) {
    const list = Array.isArray(State.joinedConnectorIds) ? State.joinedConnectorIds.slice() : [];
    if (list.indexOf(id) < 0) list.push(id);
    State.joinedConnectorIds = list;
  }

  function toggleConnectorJoined(id) {
    const conn = HUB_CONNECTORS.find((c) => c.id === id);
    if (!conn) return false;
    if (isConnectorJoined(id)) {
      State.joinedConnectorIds = (State.joinedConnectorIds || []).filter((x) => x !== id);
      State.activeConnectorIds = (State.activeConnectorIds || []).filter((x) => x !== id);
      State.connectedConnectorIds = (State.connectedConnectorIds || []).filter((x) => x !== id);
      renderSuperInputTags();
      return true;
    }
    ensureConnectorJoined(id);
    ensureConnectorConnected(id);
    if (!isConnectorActive(id)) {
      State.activeConnectorIds = [...(State.activeConnectorIds || []), id];
    }
    renderSuperInputTags();
    return true;
  }

  function getJoinedConnectors(q) {
    const query = String(q || '').trim().toLowerCase();
    return (State.joinedConnectorIds || [])
      .map((id) => HUB_CONNECTORS.find((c) => c.id === id))
      .filter(Boolean)
      .filter((c) => {
        if (!query) return true;
        const status = connectorStatusLabel(c.id);
        return (c.name + ' ' + c.desc + ' ' + status).toLowerCase().indexOf(query) >= 0;
      });
  }

  function openConnectorChatFromHub(id) {
    const conn = HUB_CONNECTORS.find((c) => c.id === id);
    if (!conn) return;
    if (!isConnectorJoined(id)) ensureConnectorJoined(id);
    returnToSuperDialogFromHub();
    ensureConnectorConnected(id);
    setConnectorActive(id, true);
    renderAttachConnectorList($('#attachConnectorSearch')?.value);
    const input = $('#nlInput');
    if (input) input.focus();
    toast('已进入对话，已开启：' + conn.name);
  }

  function removeConnectorFromHub(id) {
    const conn = HUB_CONNECTORS.find((c) => c.id === id);
    if (!conn || !isConnectorJoined(id)) return;
    toggleConnectorJoined(id);
    renderHubConnectors();
    renderAttachConnectorList($('#attachConnectorSearch')?.value);
    toast('已卸载：' + conn.name);
  }

  const HUB_EXPERT_IDS = ['strategy', 'forecast', 'execute', 'review', 'content'];
  const LANDING_EXPERT_IDS = ['strategy', 'forecast', 'execute', 'review'];

  function isExpertAvailable(id) {
    return id === 'strategy';
  }

  function getExpertMeta(id) {
    const e = EXPERTS[id];
    if (!e) return null;
    return {
      id,
      name: e.name,
      brand: e.brand || '',
      desc: e.desc,
      intro: e.intro || e.desc,
      tags: e.tags || [],
      avatar: e.avatar,
      available: isExpertAvailable(id)
    };
  }

  function isExpertJoined(id) {
    return (State.joinedExpertIds || []).indexOf(id) >= 0;
  }

  function ensureExpertJoined(id) {
    const list = Array.isArray(State.joinedExpertIds) ? State.joinedExpertIds.slice() : [];
    if (list.indexOf(id) < 0) list.push(id);
    State.joinedExpertIds = list;
  }

  function toggleExpertJoined(id) {
    if (isExpertJoined(id)) {
      if ((State.joinedExpertIds || []).length <= 1) {
        toast('至少保留一位已加入的专家', 'error');
        return false;
      }
      State.joinedExpertIds = State.joinedExpertIds.filter((x) => x !== id);
      if (State.currentExpert === id) State.currentExpert = State.joinedExpertIds[0] || 'strategy';
      return true;
    }
    ensureExpertJoined(id);
    return true;
  }

  function getActiveExpertId() {
    if (State.strategyExpertActive) return 'strategy';
    return State.currentExpert || 'strategy';
  }

  function getJoinedExperts(q) {
    const query = String(q || '').trim().toLowerCase();
    return (State.joinedExpertIds || [])
      .map((id) => getExpertMeta(id))
      .filter(Boolean)
      .filter((e) => !query || (e.name + ' ' + e.desc).toLowerCase().indexOf(query) >= 0);
  }

  function isSkillJoined(id) {
    return (State.joinedSkillIds || []).indexOf(id) >= 0;
  }

  function ensureSkillJoined(id) {
    const list = Array.isArray(State.joinedSkillIds) ? State.joinedSkillIds.slice() : [];
    if (list.indexOf(id) < 0) list.push(id);
    State.joinedSkillIds = list;
  }

  function toggleSkillJoined(id) {
    const skill = HUB_SKILLS.find((s) => s.id === id);
    if (!skill) return false;
    if (isSkillJoined(id)) {
      State.joinedSkillIds = (State.joinedSkillIds || []).filter((x) => x !== id);
      State.activeSkillIds = (State.activeSkillIds || []).filter((x) => x !== id);
      renderSuperInputTags();
      return true;
    }
    ensureSkillJoined(id);
    if (!isAnalysisSkillActive(id)) {
      State.activeSkillIds = [...(State.activeSkillIds || []), id];
    }
    renderSuperInputTags();
    return true;
  }

  function openSkillChatFromHub(id) {
    const skill = HUB_SKILLS.find((s) => s.id === id);
    if (!skill) return;
    if (!isSkillJoined(id)) ensureSkillJoined(id);
    returnToSuperDialogFromHub();
    renderHubSkills();
    renderAttachSkillList();
    if (!skill.available) {
      const input = $('#nlInput');
      if (input) input.focus();
      toast('功能待补充，敬请期待');
      return;
    }
    if (!isAnalysisSkillActive(id)) {
      State.activeSkillIds = [...(State.activeSkillIds || []), id];
      renderSuperInputTags();
    }
    const prompt = TEMPLATES[id];
    const input = $('#nlInput');
    if (input && prompt) {
      input.value = prompt;
      input.focus();
    } else if (input) {
      input.focus();
    }
    toast('已进入对话：' + skill.name);
  }

  function removeSkillFromHub(id) {
    const skill = HUB_SKILLS.find((s) => s.id === id);
    if (!skill || !isSkillJoined(id)) return;
    toggleSkillJoined(id);
    renderHubSkills();
    renderAttachSkillList();
    toast('已卸载：' + skill.name);
  }

  function getJoinedSkills(q) {
    const query = String(q || '').trim().toLowerCase();
    return (State.joinedSkillIds || [])
      .map((id) => HUB_SKILLS.find((s) => s.id === id))
      .filter(Boolean)
      .filter((s) => !query || (s.name + ' ' + s.desc).toLowerCase().indexOf(query) >= 0);
  }

  function renderJoinedExpertList(listEl, q, activeId) {
    if (!listEl) return;
    const experts = getJoinedExperts(q);
    if (!experts.length) {
      listEl.innerHTML = '<div class="hub-empty" style="padding:24px 12px">暂无已加入专家，请前往管理</div>';
      return;
    }
    listEl.innerHTML = experts.map((e) => {
      const active = e.id === activeId;
      const disabled = !e.available;
      const tagText = (e.tags || []).slice(0, 3).join(' · ');
      return `
        <button type="button" class="attach-expert-item${active ? ' is-active' : ''}${disabled ? ' is-disabled' : ''}"
          data-expert-id="${escapeHtml(e.id)}"${disabled ? ' disabled' : ''} role="option" aria-selected="${active ? 'true' : 'false'}">
          <span class="attach-expert-ico">${escapeHtml(e.avatar)}</span>
          <span class="attach-expert-body">
            <span class="attach-expert-name">${escapeHtml(e.name)}</span>
            <span class="attach-expert-desc">${escapeHtml(tagText || e.intro || e.desc)}</span>
          </span>
          ${disabled
            ? '<span class="attach-expert-badge">待补充</span>'
            : (active ? '<span class="attach-expert-check" aria-hidden="true">✓</span>' : '<span class="attach-expert-check" aria-hidden="true"></span>')}
        </button>`;
    }).join('');
  }

  function updateExpertPickerUI() {
    const id = getActiveExpertId();
    const meta = getExpertMeta(id) || getExpertMeta('strategy');
    if (!meta) return;
    const avatar = $('#expertPickerAvatar');
    const name = $('#expertPickerName');
    const desc = $('#expertPickerDesc');
    if (avatar) avatar.textContent = meta.avatar;
    if (name) name.textContent = meta.brand ? `${meta.name} · ${meta.brand}` : meta.name;
    if (desc) desc.textContent = meta.intro || meta.desc;
  }

  function activateExpert(id) {
    if (!ensureLoggedIn('请先登录后再选择专家')) return;
    const meta = getExpertMeta(id);
    if (!meta) return;
    if (!isExpertJoined(id)) ensureExpertJoined(id);
    if (!meta.available) {
      toast('功能待补充，敬请期待');
      return;
    }
    if (id === 'strategy') {
      openStrategyExpertFromHub();
      updateExpertPickerUI();
      renderLandingExpertModules();
      return;
    }
    toast('功能待补充，敬请期待');
  }

  function getSkuMeta(id) {
    return SKU_CATALOG.find((s) => s.id === id) || null;
  }

  function isAnalysisSkillActive(id) {
    return (State.activeSkillIds || []).indexOf(id) >= 0;
  }

  function isSkuTagActive(id) {
    return (State.activeSkuIds || []).indexOf(id) >= 0;
  }

  function syncConfigSkuFromTags() {
    const ids = State.activeSkuIds || [];
    State.config.sku = ids.length ? ids[0] : '';
    const pendingCard = document.querySelector('.strategy-config-card[data-state="pending"]');
    if (pendingCard) bindConfigCardSkuPicker(pendingCard, false);
  }

  function toggleAnalysisSkill(id) {
    const skill = HUB_SKILLS.find((s) => s.id === id);
    if (!skill) return false;
    if (!skill.available) {
      toast('功能待补充，敬请期待');
      return false;
    }
    const list = Array.isArray(State.activeSkillIds) ? State.activeSkillIds.slice() : [];
    const idx = list.indexOf(id);
    if (idx >= 0) {
      list.splice(idx, 1);
      State.activeSkillIds = list;
      State.joinedSkillIds = (State.joinedSkillIds || []).filter((x) => x !== id);
      renderSuperInputTags();
      renderHubSkills();
      return true;
    }
    list.push(id);
    State.activeSkillIds = list;
    ensureSkillJoined(id);
    const prompt = TEMPLATES[id];
    const nl = $('#nlInput');
    if (prompt && nl && !String(nl.value || '').trim()) {
      nl.value = prompt;
    }
    renderSuperInputTags();
    renderHubSkills();
    toast('已添加技能：' + skill.name, 'success');
    return true;
  }

  function toggleSkuTag(id) {
    const sku = getSkuMeta(id);
    if (!sku) return false;
    const list = Array.isArray(State.activeSkuIds) ? State.activeSkuIds.slice() : [];
    const idx = list.indexOf(id);
    if (idx >= 0) {
      list.splice(idx, 1);
      State.activeSkuIds = list;
    } else {
      list.push(id);
      State.activeSkuIds = list;
    }
    State.activeSkuIds = list;
    syncConfigSkuFromTags();
    renderSuperInputTags();
    toast(idx >= 0 ? ('已移除 SKU：' + sku.name) : ('已添加 SKU：' + sku.name), idx < 0 ? 'success' : undefined);
    return true;
  }

  function removeAnalysisSkill(id) {
    State.activeSkillIds = (State.activeSkillIds || []).filter((x) => x !== id);
    State.joinedSkillIds = (State.joinedSkillIds || []).filter((x) => x !== id);
    renderSuperInputTags();
    renderHubSkills();
    renderAttachSkillList();
  }

  function removeSkuTag(id) {
    State.activeSkuIds = (State.activeSkuIds || []).filter((x) => x !== id);
    syncConfigSkuFromTags();
    renderSuperInputTags();
  }

  function removeConnectorTag(id) {
    setConnectorActive(id, false);
    renderAttachConnectorList($('#attachConnectorSearch')?.value || '');
  }

  function isInlineChipVisible(el) {
    if (!el) return false;
    if (el.style.display === 'none') return false;
    return getComputedStyle(el).display !== 'none';
  }

  function updateSuperInputTagRowVisibility() {
    const row = $('#superInputTagRow');
    if (!row) return;
    const tags = $('#superInputTags');
    const hasTags = tags && tags.children.length > 0;
    const hasChips = isInlineChipVisible($('#presetChip'))
      || isInlineChipVisible($('#configChip'));
    row.classList.toggle('is-empty', !hasTags && !hasChips);
  }

  function renderSuperInputTags() {
    const wrap = $('#superInputTags');
    if (!wrap) return;
    const parts = [];
    const expertContext = $('#dialogExpertContext');
    if (expertContext) {
      expertContext.hidden = !(State.chatMode &&
        (State.strategyExpertActive || State.strategyConfigPending || State.currentExpert === 'strategy' || State.reportDone));
    }
    (State.activeSkillIds || []).forEach((id) => {
      const skill = HUB_SKILLS.find((s) => s.id === id);
      if (!skill) return;
      parts.push(`
        <span class="input-skill-tag input-skill-tag--analysis" data-skill-type="analysis" data-skill-id="${escapeHtml(id)}">
          <span class="tag-ico">${SKILL_TAG_ICONS.analysis}</span>
          <span class="tag-label">${escapeHtml(skill.name)}</span>
          <button type="button" class="tag-close" title="移除">×</button>
        </span>`);
    });
    (State.activeConnectorIds || []).forEach((id) => {
      const conn = HUB_CONNECTORS.find((c) => c.id === id);
      if (!conn) return;
      parts.push(`
        <span class="input-skill-tag input-skill-tag--connector" data-skill-type="connector" data-skill-id="${escapeHtml(id)}">
          <span class="tag-ico">${SKILL_TAG_ICONS.connector}</span>
          <span class="tag-label">${escapeHtml(conn.name)}</span>
          <button type="button" class="tag-close" title="移除">×</button>
        </span>`);
    });
    wrap.innerHTML = parts.join('');
    wrap.querySelectorAll('.tag-close').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const tag = btn.closest('[data-skill-id]');
        if (!tag) return;
        const type = tag.dataset.skillType;
        const sid = tag.dataset.skillId;
        if (type === 'analysis') removeAnalysisSkill(sid);
        else if (type === 'connector') removeConnectorTag(sid);
      };
    });
    updateSuperInputTagRowVisibility();
  }

  function renderAttachSkillList() {
    const listEl = $('#attachSkillList');
    if (!listEl) return;
    const skills = getJoinedSkills();
    if (!skills.length) {
      listEl.innerHTML = '<div class="hub-empty" style="padding:24px 12px">暂无已加入技能，请前往技能管理点击 + 加入</div>';
      return;
    }
    listEl.innerHTML = skills.map((s) => {
      const active = isAnalysisSkillActive(s.id);
      const disabled = !s.available;
      return `
        <button type="button" class="attach-skill-item attach-skill-item--analysis${active ? ' is-active' : ''}"
          data-skill-kind="analysis" data-skill-id="${escapeHtml(s.id)}"${disabled ? ' disabled' : ''}>
          <span class="attach-skill-ico">析</span>
          <span class="attach-skill-body">
            <span class="attach-skill-name">${escapeHtml(s.name)}</span>
            <span class="attach-skill-desc">${escapeHtml(s.desc)}</span>
          </span>
          ${disabled
            ? '<span class="attach-expert-badge">待补充</span>'
            : (active ? '<span class="attach-skill-check">✓</span>' : '<span class="attach-skill-check"></span>')}
        </button>`;
    }).join('');
  }

  function renderAttachConnectorList(q) {
    const listEl = $('#attachConnectorList');
    if (!listEl) return;
    const query = String(q || '').trim().toLowerCase();
    let list = getJoinedConnectors(query);
    list = list.slice().sort((a, b) => {
      const aActive = isConnectorActive(a.id) ? 0 : 1;
      const bActive = isConnectorActive(b.id) ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      const aConn = isConnectorConnected(a.id) ? 0 : 1;
      const bConn = isConnectorConnected(b.id) ? 0 : 1;
      return aConn - bConn;
    });
    if (!list.length) {
      const emptyMsg = query
        ? '未找到匹配的连接器'
        : '暂无已加入连接器，请前往连接器管理点击 + 加入';
      listEl.innerHTML = '<div class="hub-empty" style="padding:24px 12px">' + emptyMsg + '</div>';
      return;
    }
    listEl.innerHTML = list.map((c) => {
      const connected = isConnectorConnected(c.id);
      const active = connected && isConnectorActive(c.id);
      if (connected) {
        return `
          <button type="button" class="attach-conn-item${active ? ' is-active' : ''}" data-mcp-id="${escapeHtml(c.id)}" data-conn-action="toggle" aria-pressed="${active ? 'true' : 'false'}">
            <span class="attach-conn-ico">MCP</span>
            <span class="attach-conn-name">${escapeHtml(c.name)}</span>
            <span class="attach-conn-switch${active ? ' is-on' : ''}" role="switch" aria-checked="${active ? 'true' : 'false'}" aria-label="${active ? '关闭调用' : '开启调用'}"></span>
          </button>
        `;
      }
      return `
        <button type="button" class="attach-conn-item" data-mcp-id="${escapeHtml(c.id)}" data-conn-action="connect">
          <span class="attach-conn-ico">MCP</span>
          <span class="attach-conn-name">${escapeHtml(c.name)}</span>
          <span class="attach-conn-link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.07 0l1.41-1.41a5 5 0 0 0-7.07-7.07L10 5.93"/><path d="M14 11a5 5 0 0 0-7.07 0L5.52 12.4a5 5 0 0 0 7.07 7.07L14 18.07"/></svg>
            连接
          </span>
        </button>
      `;
    }).join('');
  }

  function bindSuperInputTags() {
    renderSuperInputTags();
  }

  function setSidebarEntryActive(entry) {
    $$('#sidebarEntries .nav-item').forEach((item) => {
      item.classList.toggle('active', item.dataset.entry === entry);
    });
  }

  function showHubView(tab) {
    State.hubReturnContext = State.chatMode ? 'chat' : 'home';
    const hub = $('#hubView');
    const home = $('#homeView');
    const body = $('#sessionBody');
    if (hub) hub.classList.add('show');
    if (home) home.classList.add('hide');
    if (body) body.classList.add('hub-mode');
    closeInlineReport();
    if (tab) setHubTab(tab);
    else setHubTab(State.hubTab || 'experts');
    renderHubPanels();
  }

  function showHomeWorkspace() {
    const hub = $('#hubView');
    const home = $('#homeView');
    const body = $('#sessionBody');
    if (hub) hub.classList.remove('show');
    if (home) home.classList.remove('hide');
    if (body) body.classList.remove('hub-mode');
  }

  function returnToSuperDialogFromHub() {
    showHomeWorkspace();
    setSidebarEntryActive('new-task');
    const ctx = State.hubReturnContext || 'home';
    if (ctx === 'chat') {
      dockDialog();
    } else if (State.chatMode) {
      State.chatMode = false;
      undockDialog();
    }
    requestAnimationFrame(updateDialogDockHeight);
  }

  function updateHubActionBtn() {
    const btn = $('#hubActionBtn');
    const label = $('#hubActionLabel');
    if (!btn || !label) return;
    const tab = State.hubTab || 'experts';
    if (tab === 'connectors') {
      label.textContent = '自定义连接器';
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg><span id="hubActionLabel">自定义连接器</span>';
    } else if (tab === 'skills') {
      label.textContent = '自定义技能';
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 4l5 5-9.5 9.5H5.5v-5L15 4z"/><path d="M12.5 6.5l5 5"/></svg><span id="hubActionLabel">自定义技能</span>';
    } else {
      label.textContent = '自定义专家';
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="3.5"/><path d="M5 19c1.5-3.5 4-5 7-5s5.5 1.5 7 5"/></svg><span id="hubActionLabel">自定义专家</span>';
    }
  }

  function setHubTab(tab) {
    State.hubTab = tab || 'experts';
    $$('.hub-tab').forEach((btn) => {
      const on = btn.dataset.hubTab === State.hubTab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.hub-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.dataset.hubPanel === State.hubTab);
    });
    updateHubActionBtn();
    renderHubPanels();
  }

  function renderHubPanels() {
    renderHubExperts();
    renderHubSkills();
    renderHubConnectors();
  }

  function renderHubExperts() {
    const grid = $('#hubExpertsGrid');
    if (!grid) return;
    const experts = HUB_EXPERT_IDS.map((key) => {
      const e = EXPERTS[key];
      if (!e) return null;
      return {
        key,
        name: e.name,
        brand: e.brand || '',
        intro: e.intro || e.desc,
        desc: e.desc,
        avatar: e.avatar,
        tags: e.tags || [],
        badge: isExpertAvailable(key) ? '' : '待补充',
        available: isExpertAvailable(key)
      };
    }).filter(Boolean);

    if (!experts.length) {
      grid.innerHTML = '<div class="hub-empty">暂无专家</div>';
      return;
    }
    grid.innerHTML = experts.map((e) => {
      const joined = isExpertJoined(e.key);
      const tagHtml = (e.tags || []).map((t) =>
        `<span class="hub-cap-tag">${escapeHtml(t)}</span>`
      ).join('');
      return `
      <div class="hub-card hub-card-expert${e.available ? '' : ' disabled'}${joined ? ' is-joined' : ''}" data-hub-expert="${escapeHtml(e.key)}">
        <button type="button" class="hub-card-summon" data-hub-expert-summon="${escapeHtml(e.key)}">召唤</button>
        <div class="hub-card-head">
          <div class="hub-card-avatar" aria-hidden="true">${escapeHtml(e.avatar)}</div>
          <div class="hub-card-title-wrap">
            <div class="hub-card-name">${escapeHtml(e.name)}</div>
            ${e.brand ? `<div class="hub-card-sub">${escapeHtml(e.brand)}</div>` : ''}
            ${e.badge ? `<span class="hub-card-badge muted">${escapeHtml(e.badge)}</span>` : ''}
          </div>
        </div>
        <p class="hub-card-desc">${escapeHtml(e.intro)}</p>
        ${tagHtml ? `<div class="hub-card-tags">${tagHtml}</div>` : ''}
      </div>
    `;
    }).join('');
  }

  function renderHubSkills() {
    const grid = $('#hubSkillsGrid');
    if (!grid) return;
    const skills = HUB_SKILLS.slice();
    if (!skills.length) {
      grid.innerHTML = '<div class="hub-empty">暂无技能</div>';
      return;
    }
    grid.innerHTML = skills.map((s) => {
      const joined = isSkillJoined(s.id);
      const actionsHtml = joined
        ? `
        <div class="hub-card-skill-actions">
          <button type="button" class="hub-card-skill-act hub-card-skill-act--remove" data-hub-skill-remove="${escapeHtml(s.id)}" title="卸载技能" aria-label="卸载技能">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
          </button>
          <button type="button" class="hub-card-skill-act hub-card-skill-chat" data-hub-skill-chat="${escapeHtml(s.id)}" title="进入超级对话框" aria-label="进入超级对话框">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          </button>
        </div>`
        : `
        <button type="button" class="hub-card-skill-join" data-hub-skill-join="${escapeHtml(s.id)}" title="加入我的技能" aria-label="加入我的技能">+</button>`;
      return `
      <div class="hub-card hub-card-skill${s.available ? '' : ' disabled'}${joined ? ' is-joined' : ''}" data-hub-skill="${escapeHtml(s.id)}">
        ${actionsHtml}
        <div class="hub-card-skill-name">${escapeHtml(s.name)}</div>
        <p class="hub-card-desc">${escapeHtml(s.desc)}</p>
      </div>
    `;
    }).join('');
  }

  function renderHubConnectors() {
    const grid = $('#hubConnectorsGrid');
    if (!grid) return;
    const list = HUB_CONNECTORS.slice();
    if (!list.length) {
      grid.innerHTML = '<div class="hub-empty">暂无连接器</div>';
      return;
    }
    grid.innerHTML = list.map((c) => {
      const joined = isConnectorJoined(c.id);
      const actionsHtml = joined
        ? `
        <div class="hub-card-skill-actions">
          <button type="button" class="hub-card-skill-act hub-card-skill-act--remove" data-hub-connector-remove="${escapeHtml(c.id)}" title="卸载连接器" aria-label="卸载连接器">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
          </button>
          <button type="button" class="hub-card-skill-act hub-card-skill-chat" data-hub-connector-chat="${escapeHtml(c.id)}" title="进入超级对话框" aria-label="进入超级对话框">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          </button>
        </div>`
        : `
        <button type="button" class="hub-card-skill-join" data-hub-connector-join="${escapeHtml(c.id)}" title="加入我的连接器" aria-label="加入我的连接器">+</button>`;
      return `
      <div class="hub-card hub-card-connector${joined ? ' is-joined' : ''}" data-hub-connector="${escapeHtml(c.id)}">
        ${actionsHtml}
        <div class="hub-card-skill-name">${escapeHtml(c.name)}</div>
        <p class="hub-card-desc">${escapeHtml(c.desc)}</p>
      </div>
    `;
    }).join('');
  }

  function openStrategyExpertFromHub() {
    if (!ensureLoggedIn('请先登录后再使用营销策略专家')) return;
    State.currentExpert = 'strategy';
    setSidebarEntryActive('experts');
    showHomeWorkspace();
    State.chatMode = false;
    State.reportDone = false;
    State.pipelineRunning = false;
    resetClarifyFlow();
    closeInlineReport();
    undockDialog();
    clearPresetDataset();
    const nl = $('#nlInput');
    if (nl) nl.value = '';
    openStrategyExpertMode();
    updateExpertPickerUI();
    renderLandingExpertModules();
    toast('已打开营销策略专家');
  }

  function bindHub() {
    $$('.hub-tab').forEach((btn) => {
      btn.addEventListener('click', () => setHubTab(btn.dataset.hubTab));
    });
    const action = $('#hubActionBtn');
    if (action) {
      action.addEventListener('click', () => {
        const tab = State.hubTab || 'experts';
        if (tab === 'connectors') toast('自定义连接器功能待补充');
        else if (tab === 'skills') toast('自定义技能功能待补充');
        else toast('自定义专家功能待补充');
      });
    }
    const hub = $('#hubView');
    if (!hub) return;
    hub.addEventListener('click', (e) => {
      const summonBtn = e.target.closest('[data-hub-expert-summon]');
      if (summonBtn) {
        e.stopPropagation();
        const id = summonBtn.dataset.hubExpertSummon;
        if (!isExpertJoined(id)) ensureExpertJoined(id);
        activateExpert(id);
        return;
      }
      const skillJoinBtn = e.target.closest('[data-hub-skill-join]');
      if (skillJoinBtn) {
        e.stopPropagation();
        const id = skillJoinBtn.dataset.hubSkillJoin;
        const skill = HUB_SKILLS.find((s) => s.id === id);
        if (!toggleSkillJoined(id)) return;
        renderHubSkills();
        renderAttachSkillList();
        toast('已加入：' + (skill ? skill.name : '技能'), 'success');
        return;
      }
      const skillChatBtn = e.target.closest('[data-hub-skill-chat]');
      if (skillChatBtn) {
        e.stopPropagation();
        openSkillChatFromHub(skillChatBtn.dataset.hubSkillChat);
        return;
      }
      const skillRemoveBtn = e.target.closest('[data-hub-skill-remove]');
      if (skillRemoveBtn) {
        e.stopPropagation();
        removeSkillFromHub(skillRemoveBtn.dataset.hubSkillRemove);
        return;
      }
      const connectorJoinBtn = e.target.closest('[data-hub-connector-join]');
      if (connectorJoinBtn) {
        e.stopPropagation();
        const id = connectorJoinBtn.dataset.hubConnectorJoin;
        const conn = HUB_CONNECTORS.find((c) => c.id === id);
        if (!toggleConnectorJoined(id)) return;
        renderHubConnectors();
        renderAttachConnectorList($('#attachConnectorSearch')?.value);
        toast('已加入：' + (conn ? conn.name : '连接器'), 'success');
        return;
      }
      const connectorChatBtn = e.target.closest('[data-hub-connector-chat]');
      if (connectorChatBtn) {
        e.stopPropagation();
        openConnectorChatFromHub(connectorChatBtn.dataset.hubConnectorChat);
        return;
      }
      const connectorRemoveBtn = e.target.closest('[data-hub-connector-remove]');
      if (connectorRemoveBtn) {
        e.stopPropagation();
        removeConnectorFromHub(connectorRemoveBtn.dataset.hubConnectorRemove);
        return;
      }
    });
  }

  function bindSidebarEntries() {
    $$('#sidebarEntries .nav-item').forEach((item) => {
      const go = () => activateSidebarEntry(item.dataset.entry);
      item.addEventListener('click', go);
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      });
    });
  }

  function activateSidebarEntry(entry) {
    State.currentExpert = 'strategy';
    setSidebarEntryActive(entry);

    if (entry === 'new-task') {
      showHomeWorkspace();
      switchToHome();
      const input = $('#nlInput');
      if (input) {
        input.value = '';
        input.focus();
      }
      toast('已进入新建任务');
      return;
    }

    // 专家·技能·连接器：进入三 Tab 枢纽
    showHubView('experts');
    toast('已进入专家·技能·连接器');
  }

  /** @deprecated 兼容旧调用名 */
  function bindExperts() {
    bindSidebarEntries();
    bindHub();
  }

  function renderLandingExpertModules() {
    const grid = $('#expertModulesGrid');
    if (!grid) return;
    grid.innerHTML = LANDING_EXPERT_IDS.map((id) => {
      const meta = getExpertMeta(id);
      if (!meta) return '';
      const avail = meta.available;
      return `
        <button type="button" class="expert-mod-card${avail ? ' available' : ''}" data-landing-expert="${escapeHtml(id)}" role="listitem"${avail ? '' : ' aria-disabled="true"'} title="${escapeHtml(meta.intro || meta.desc)}">
          <div class="expert-mod-title-row">
            <div class="expert-mod-name">${escapeHtml(meta.name)}</div>
            ${avail ? '' : '<span class="expert-mod-badge muted">待补充</span>'}
          </div>
          <div class="expert-mod-preview">
            <div class="expert-mod-wire">
              <div class="expert-mod-avatar-wire">${escapeHtml(meta.avatar)}</div>
              <p class="expert-mod-intro">${escapeHtml(meta.intro || meta.desc)}</p>
              <div class="expert-mod-wire-meta">
                <span class="expert-mod-wire-chip"></span>
                <span class="expert-mod-wire-chip"></span>
                <span class="expert-mod-wire-chip"></span>
              </div>
            </div>
          </div>
        </button>`;
    }).join('');
  }

  // -----------------------------------------------------------------
  // 6. 落地专家模块 & 报告模板
  // -----------------------------------------------------------------
  function bindLandingExperts() {
    renderLandingExpertModules();
    const grid = $('#expertModulesGrid');
    if (grid) {
      grid.addEventListener('click', (e) => {
        const card = e.target.closest('[data-landing-expert]');
        if (!card) return;
        activateExpert(card.dataset.landingExpert);
      });
    }
    bindExpertModulesScroll();
  }

  function bindExpertModulesScroll() {
    const track = $('#expertModulesGrid');
    const wrap = $('#expertModulesScrollWrap');
    const nextBtn = $('#expertModulesScrollNext');
    if (!track || !wrap || !nextBtn) return;

    function updateScrollUi() {
      const maxScroll = track.scrollWidth - track.clientWidth;
      const hasOverflow = maxScroll > 12;
      const atEnd = track.scrollLeft >= maxScroll - 4;
      wrap.classList.toggle('has-overflow', hasOverflow && !atEnd);
      nextBtn.classList.toggle('show', hasOverflow && !atEnd);
    }

    nextBtn.onclick = () => {
      const step = Math.max(180, Math.floor(track.clientWidth * 0.7));
      track.scrollBy({ left: step, behavior: 'smooth' });
    };

    track.addEventListener('scroll', updateScrollUi, { passive: true });
    window.addEventListener('resize', updateScrollUi);
    requestAnimationFrame(updateScrollUi);
    setTimeout(updateScrollUi, 120);
  }

  function bindTemplates() {
    $$('.tpl-card').forEach(t => {
      t.onclick = () => {
        if (t.classList.contains('tpl-disabled') || t.dataset.disabled === '1') {
          toast('功能待补充，敬请期待');
          return;
        }
        const tplKey = t.dataset.tpl;
        const tplName = t.querySelector('.tpl-name').textContent;
        const input = $('#nlInput');
        input.value = TEMPLATES[tplKey] || ('请使用「' + tplName + '」能力');
        input.focus();
        toast('已带入：' + tplName);
      };
    });
    bindTemplateScroll();
  }

  function bindTemplateScroll() {
    const track = $('#templateScroll');
    const wrap = $('#templateScrollWrap');
    const nextBtn = $('#templateScrollNext');
    const prevBtn = $('#templateScrollPrev');
    if (!track || !wrap || !nextBtn || !prevBtn) return;

    function updateScrollUi() {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const hasOverflow = maxScroll > 12;
      const atStart = track.scrollLeft <= 4;
      const atEnd = track.scrollLeft >= maxScroll - 4;
      wrap.classList.toggle('has-overflow-start', hasOverflow && !atStart);
      wrap.classList.toggle('has-overflow-end', hasOverflow && !atEnd);
      prevBtn.classList.toggle('show', hasOverflow && !atStart);
      nextBtn.classList.toggle('show', hasOverflow && !atEnd);
    }

    const step = () => Math.max(180, Math.floor(track.clientWidth * 0.7));
    nextBtn.onclick = () => track.scrollBy({ left: step(), behavior: 'smooth' });
    prevBtn.onclick = () => track.scrollBy({ left: -step(), behavior: 'smooth' });

    track.addEventListener('scroll', updateScrollUi, { passive: true });
    window.addEventListener('resize', updateScrollUi);
    requestAnimationFrame(updateScrollUi);
    setTimeout(updateScrollUi, 120);
  }

  // -----------------------------------------------------------------
  // 7. 上传 & 数据源（+ 附件菜单）
  // -----------------------------------------------------------------
  function restoreAttachMenu() {
    const menu = $('#attachMenu');
    const host = menu?._attachHost || $('#attachWrap');
    if (!menu) return;
    menu.classList.remove('is-portal', 'is-above');
    menu.style.position = '';
    menu.style.top = '';
    menu.style.left = '';
    menu.style.bottom = '';
    menu.style.minWidth = '';
    menu.style.maxHeight = '';
    menu.style.overflow = '';
    menu.style.overflowY = '';
    menu.style.zIndex = '';
    if (host && menu.parentElement !== host) host.appendChild(menu);
    menu.querySelectorAll('.attach-flyout').forEach((fly) => {
      fly.classList.remove('is-flip-left');
      fly.style.maxHeight = '';
    });
  }

  function positionAttachFlyouts() {
    const menu = $('#attachMenu');
    if (!menu || !menu.classList.contains('show')) return;
    const menuRect = menu.getBoundingClientRect();
    const flyoutWidth = 300;
    const flipLeft = menuRect.right + flyoutWidth + 8 > window.innerWidth;
    menu.querySelectorAll('.attach-flyout.show').forEach((fly) => {
      fly.classList.toggle('is-flip-left', flipLeft);
      const flyRect = fly.getBoundingClientRect();
      if (flyRect.bottom > window.innerHeight - 8) {
        fly.style.maxHeight = Math.max(120, window.innerHeight - flyRect.top - 12) + 'px';
      } else {
        fly.style.maxHeight = '';
      }
    });
  }

  function placeAttachMenu() {
    const menu = $('#attachMenu');
    const btn = $('#attachBtn');
    const wrap = $('#attachWrap');
    if (!menu || !btn || !menu.classList.contains('show')) return;

    menu._attachHost = wrap;
    menu.classList.add('is-portal');
    if (menu.parentElement !== document.body) document.body.appendChild(menu);

    const rect = btn.getBoundingClientRect();
    const gap = 8;
    menu.style.position = 'fixed';
    menu.style.left = Math.round(rect.left) + 'px';
    menu.style.minWidth = Math.max(220, Math.round(rect.width)) + 'px';
    menu.style.zIndex = '10000';

    const menuHeight = menu.offsetHeight || 200;
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;
    const openAbove = menuHeight > spaceBelow && spaceAbove > spaceBelow;

    if (openAbove) {
      menu.classList.add('is-above');
      menu.style.top = 'auto';
      menu.style.bottom = Math.round(window.innerHeight - rect.top + gap) + 'px';
      menu.style.maxHeight = Math.max(120, spaceAbove - 8) + 'px';
    } else {
      menu.classList.remove('is-above');
      menu.style.top = Math.round(rect.bottom + gap) + 'px';
      menu.style.bottom = 'auto';
      menu.style.maxHeight = Math.max(120, spaceBelow - 8) + 'px';
    }
    menu.style.overflow = 'visible';

    const menuRect = menu.getBoundingClientRect();
    if (menuRect.right > window.innerWidth - 8) {
      menu.style.left = Math.round(window.innerWidth - menu.offsetWidth - 8) + 'px';
    }
    if (menuRect.left < 8) menu.style.left = '8px';

    positionAttachFlyouts();
  }

  function bindAttachMenu() {
    const wrap = $('#attachWrap');
    const btn = $('#attachBtn');
    const menu = $('#attachMenu');
    const flyout = $('#attachFlyoutConnectors');
    const flyoutSearch = $('#attachConnectorSearch');
    const flyoutList = $('#attachConnectorList');
    const manageBtn = $('#attachManageConnectors');
    const expertFlyout = $('#attachFlyoutExperts');
    const expertFlyoutSearch = $('#attachExpertSearch');
    const expertFlyoutList = $('#attachExpertList');
    const manageExpertsBtn = $('#attachManageExperts');
    const skillFlyout = $('#attachFlyoutSkills');
    const skillFlyoutList = $('#attachSkillList');
    const manageSkillsBtn = $('#attachManageSkills');
    if (!btn || !menu) return;

    function hideAttachFlyouts() {
      if (flyout) {
        flyout.classList.remove('show');
        flyout.hidden = true;
      }
      if (expertFlyout) {
        expertFlyout.classList.remove('show');
        expertFlyout.hidden = true;
      }
      if (skillFlyout) {
        skillFlyout.classList.remove('show');
        skillFlyout.hidden = true;
      }
      menu.querySelectorAll('.attach-item').forEach((el) => el.classList.remove('active'));
      if (flyoutSearch) flyoutSearch.value = '';
      if (expertFlyoutSearch) expertFlyoutSearch.value = '';
    }

    function closeMenu() {
      hideAttachFlyouts();
      menu.classList.remove('show');
      btn.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      restoreAttachMenu();
    }

    function toggleMenu(e) {
      e.stopPropagation();
      const open = !menu.classList.contains('show');
      if (!open) {
        closeMenu();
        return;
      }
      menu.classList.add('show');
      btn.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => {
        placeAttachMenu();
        requestAnimationFrame(placeAttachMenu);
      });
    }

    function showConnectorFlyout() {
      hideAttachFlyouts();
      menu.querySelectorAll('.attach-item').forEach((el) => {
        el.classList.toggle('active', el.dataset.attachAction === 'connectors');
      });
      renderAttachConnectorList(flyoutSearch ? flyoutSearch.value : '');
      if (flyout) {
        flyout.hidden = false;
        flyout.classList.add('show');
      }
      if (flyoutSearch) setTimeout(() => flyoutSearch.focus(), 0);
      requestAnimationFrame(positionAttachFlyouts);
    }

    function showExpertFlyout() {
      hideAttachFlyouts();
      menu.querySelectorAll('.attach-item').forEach((el) => {
        el.classList.toggle('active', el.dataset.attachAction === 'experts');
      });
      renderJoinedExpertList(expertFlyoutList, expertFlyoutSearch ? expertFlyoutSearch.value : '', getActiveExpertId());
      if (expertFlyout) {
        expertFlyout.hidden = false;
        expertFlyout.classList.add('show');
      }
      if (expertFlyoutSearch) setTimeout(() => expertFlyoutSearch.focus(), 0);
      requestAnimationFrame(positionAttachFlyouts);
    }

    function showSkillsFlyout() {
      hideAttachFlyouts();
      menu.querySelectorAll('.attach-item').forEach((el) => {
        el.classList.toggle('active', el.dataset.attachAction === 'skills');
      });
      renderAttachSkillList();
      if (skillFlyout) {
        skillFlyout.hidden = false;
        skillFlyout.classList.add('show');
      }
      requestAnimationFrame(positionAttachFlyouts);
    }

    btn.addEventListener('click', toggleMenu);
    document.addEventListener('click', (e) => {
      if (wrap && wrap.contains(e.target)) return;
      if (menu && menu.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
    window.addEventListener('resize', () => {
      if (menu.classList.contains('show')) placeAttachMenu();
    });

    if (flyoutSearch) {
      flyoutSearch.addEventListener('input', () => renderAttachConnectorList(flyoutSearch.value));
      flyoutSearch.addEventListener('click', (e) => e.stopPropagation());
    }
    if (expertFlyoutSearch) {
      expertFlyoutSearch.addEventListener('input', () => renderJoinedExpertList(
        expertFlyoutList, expertFlyoutSearch.value, getActiveExpertId()
      ));
      expertFlyoutSearch.addEventListener('click', (e) => e.stopPropagation());
    }
    if (skillFlyoutList) {
      skillFlyoutList.addEventListener('click', (e) => {
        const item = e.target.closest('[data-skill-id]');
        if (!item || item.disabled) return;
        e.stopPropagation();
        if (item.dataset.skillKind === 'analysis') {
          toggleAnalysisSkill(item.dataset.skillId);
        }
        renderAttachSkillList();
      });
    }
    if (expertFlyoutList) {
      expertFlyoutList.addEventListener('click', (e) => {
        const item = e.target.closest('[data-expert-id]');
        if (!item || item.disabled) return;
        e.stopPropagation();
        closeMenu();
        activateExpert(item.dataset.expertId);
      });
    }
    if (flyoutList) {
      flyoutList.addEventListener('click', (e) => {
        const item = e.target.closest('[data-mcp-id]');
        if (!item) return;
        e.stopPropagation();
        const id = item.dataset.mcpId;
        const found = HUB_CONNECTORS.find((c) => c.id === id);
        const name = found ? found.name : '连接器';
        const action = item.dataset.connAction;

        if (action === 'connect') {
          ensureConnectorConnected(id);
          setConnectorActive(id, true);
        renderAttachConnectorList(flyoutSearch ? flyoutSearch.value : '');
        renderHubConnectors();
        toast('已连接并开启调用：' + name, 'success');
          return;
        }

        // toggle 勾选调用
        const next = !isConnectorActive(id);
        if (next) ensureConnectorConnected(id);
        setConnectorActive(id, next);
        renderAttachConnectorList(flyoutSearch ? flyoutSearch.value : '');
        renderHubConnectors();
        toast(next ? ('已开启调用：' + name) : ('已关闭调用：' + name), next ? 'success' : undefined);
      });
    }
    if (manageBtn) {
      manageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMenu();
        setSidebarEntryActive('experts');
        showHubView('connectors');
        toast('已打开连接器管理');
      });
    }

    if (manageExpertsBtn) {
      manageExpertsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMenu();
        setSidebarEntryActive('experts');
        showHubView('experts');
        toast('已打开专家管理');
      });
    }
    if (manageSkillsBtn) {
      manageSkillsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMenu();
        setSidebarEntryActive('experts');
        showHubView('skills');
        toast('已打开技能管理');
      });
    }

    menu.querySelectorAll('[data-attach-action]').forEach(it => {
      it.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = it.dataset.attachAction;
        if (action === 'connectors') {
          showConnectorFlyout();
          return;
        }
        if (action === 'experts') {
          showExpertFlyout();
          return;
        }
        if (action === 'skills') {
          showSkillsFlyout();
          return;
        }
        closeMenu();
        if (action === 'assets') {
          if (typeof openAssetsModal === 'function') openAssetsModal();
          else if ($('#assetsNavItem')) $('#assetsNavItem').click();
        }
      });
    });
  }

  function selectPresetDataset(key) {
    State.presetDataset = key;
    const preset = PRESET_REPORTS[key];
    State.config = JSON.parse(JSON.stringify(preset.config));
    State.configApplied = true;
    renderPresetChip();
    renderConfigChip();
    openStrategyExpertMode();
    toast('已选择：' + preset.label + '，已自动配置营销策略专家参数', 'success');
  }

  function clearSuperInputAttachmentTags() {
    State.activeSkillIds = [];
    State.activeSkuIds = [];
    State.activeConnectorIds = [];
    renderSuperInputTags();
    renderAttachSkillList();
    renderAttachConnectorList($('#attachConnectorSearch')?.value || '');
  }

  function clearPresetDataset() {
    State.presetDataset = null;
    State.configApplied = false;
    State.config = {
      target: '', competitors: [], timing: '', timingRange: { start: '', end: '' },
      budget: 0, pools: [], extra: '', targetRoi: 5, touchpoints: [], touchpointSubtypes: {}, brandSign: '', marketingScene: '拉新', benefitPoints: '', marketingDimension: 'shop', categorySelections: [], categoryL1: '', categoryL2: '', categoryL3: '', category: '', sku: '', competitorSku: '', aov: 0
    };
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
    if (String(cfg.target).includes('达霏欣')) return 'dafeixin';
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
      updateSuperInputTagRowVisibility();
      return;
    }
    const preset = PRESET_REPORTS[State.presetDataset];
    chip.style.display = 'inline-flex';
    chip.querySelector('.name').textContent = preset.label;
    updateSuperInputTagRowVisibility();
  }

  function bindPresetChip() {
    const clear = $('#presetChip .clear');
    if (clear) clear.onclick = clearPresetDataset;
  }
  function bindConfigChip() {
    const edit = $('#configChip .edit');
    if (edit) edit.onclick = () => openStrategyConfigEditor();
  }

  // -----------------------------------------------------------------
  // 8. 竞品学习模式（一句话填空）
  // -----------------------------------------------------------------
  function bindLearnModal() {
    const tagClose = $('#learnTagClose');
    if (tagClose) tagClose.onclick = () => closeStrategyExpertMode();
    const historyToggle = $('#learnHistoryToggle');
    if (historyToggle) {
      historyToggle.onclick = () => toggleLearnHistoryPanel();
    }
  }

  function toggleLearnHistoryPanel() {
    State.learnHistoryExpanded = !State.learnHistoryExpanded;
    applyLearnHistoryCollapseState();
  }

  function applyLearnHistoryCollapseState() {
    const panel = $('#learnHistoryPanel');
    const toggle = $('#learnHistoryToggle');
    const expanded = !!State.learnHistoryExpanded;
    if (panel) panel.classList.toggle('collapsed', !expanded);
    if (toggle) toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  }

  function stabilizeLandingScroll() {
    const body = $('#sessionBody');
    const content = $('#mainContent');
    if (body && content && !content.classList.contains('dialog-docked')) {
      body.scrollTop = 0;
    }
  }

  function updateLearnModeUI(open) {
    const history = $('#learnHistoryPanel');
    const experts = $('#expertModules');
    const templates = $('#templateSection');
    if (history) {
      history.classList.toggle('show', open);
      if (open) applyLearnHistoryCollapseState();
    }
    if (experts) experts.classList.toggle('learn-hidden', open);
    if (templates) templates.classList.toggle('learn-hidden', open);
  }

  const LEARN_POOL_TYPES = ['拉新', '促转', '老客'];
  const STRATEGY_TOUCHPOINT_OPTIONS = ['短信', '咚咚'];
  const TOUCHPOINT_SUBTYPE_OPTIONS = {
    '短信': ['普通短信'],
    '咚咚': ['文本咚咚-链接', '文本咚咚-图文']
  };
  const BRAND_SIGNS_BY_SHOP = {
    '达霏欣京东自营旗舰店': '【达霏欣】'
  };

  function getBrandSignForShop(shop) {
    if (!shop) return '';
    if (BRAND_SIGNS_BY_SHOP[shop]) return BRAND_SIGNS_BY_SHOP[shop];
    const short = shopShortName(shop);
    return short ? `【${short}】` : '';
  }

  function ensureTouchpointSubtypes() {
    if (!State.config.touchpointSubtypes) State.config.touchpointSubtypes = {};
    (State.config.touchpoints || []).forEach((tp) => {
      const opts = TOUCHPOINT_SUBTYPE_OPTIONS[tp];
      if (!opts) return;
      if (!State.config.touchpointSubtypes[tp] || !opts.includes(State.config.touchpointSubtypes[tp])) {
        State.config.touchpointSubtypes[tp] = opts[0];
      }
    });
    Object.keys(State.config.touchpointSubtypes).forEach((tp) => {
      if (!(State.config.touchpoints || []).includes(tp)) delete State.config.touchpointSubtypes[tp];
    });
  }

  const SEND_CONTENT_DEFAULTS = {
    咚咚: {
      id: 'dd-text-01',
      name: '文本咚咚-限时特惠',
      tag: '文本咚咚',
      content: 'iPhone15模型限时特惠\n✨AndyRui苹果iPhone15 plus 3D模型，精致还原每一处细节！\n🔸高精度建模，黄色款时尚亮眼\n★满100减20，新人专享福利\n★手慢无，速戳下单→\n/商品/',
      modified: '2026-08-28 21:00:00',
      billing: 1,
      format: '文本咚咚',
      status: 'ok',
      review: '无'
    },
    短信: {
      id: 'sms-text-01',
      name: '文本短信-新客专享',
      tag: '文本短信',
      content: '【京东健康】满500-20，新客专享福利请查收~超值商品限时优惠，速抢 ↓ 3.cn/v/uwA0TT 拒收请回复R',
      modified: '2026-08-28 21:00:00',
      billing: 1,
      format: '文本短信',
      status: 'ok',
      review: '无'
    }
  };

  const TOUCHPOINT_COPY_PRESETS = {
    短信: [
      { ...SEND_CONTENT_DEFAULTS['短信'] },
      {
        id: '3469051',
        name: 'DFX-非大促短信-v1',
        tag: '代运营',
        content: '【达霏欣】非大促专属礼遇已开启，米诺地尔搽剂限时优惠，京仓次日达。点击领取福利 https://u.jd.com/dfxsms01 回T退订',
        modified: '2026-07-24 14:58:14',
        billing: 1,
        format: '文本短信',
        status: 'ok',
        review: '无'
      },
      {
        id: '3469052',
        name: 'BD-155WPHKSD-pop',
        tag: '代运营',
        content: '自营有保障，京仓次日达！价格突破史低！达霏欣米诺地尔搽剂咨询客服评价即赠福利，部分区域享国家补贴优惠。风冷无霜双变频，速戳立享优惠 https://u.jd.com/dfxsms02',
        modified: '2026-06-18 10:20:00',
        billing: 1,
        format: '文本短信',
        status: 'bad',
        review: '无'
      }
    ],
    咚咚: [
      { ...SEND_CONTENT_DEFAULTS['咚咚'] },
      {
        id: '882103',
        name: 'DFX-咚咚卡片-v1',
        tag: '代运营',
        content: '【达霏欣】非大促节点专属推荐：米诺地尔搽剂 60ml 限时直降，点击查看活动详情 → https://u.jd.com/dfxdd01',
        modified: '2026-08-01 09:15:00',
        billing: 1,
        format: '文本咚咚',
        status: 'ok',
        review: '无'
      }
    ]
  };

  function touchpointDisplayName(tp) {
    if (tp === '短信' || tp === '咚咚') return tp;
    if (/短信/.test(String(tp || ''))) return '短信';
    if (/咚咚|富媒体/.test(String(tp || ''))) return '咚咚';
    return tp || '—';
  }

  function normalizeTouchpointLabel(raw) {
    const t = String(raw || '').trim();
    if (!t || t === '—') return '';
    return touchpointDisplayName(t);
  }

  function resolveReportTouchpoint(strategy, cfg) {
    const fromRow = normalizeTouchpointLabel(strategy?.touch);
    if (fromRow && fromRow !== '—') return fromRow;
    const tag3 = strategy?.tag3 || '';
    const tagDefaults = {
      '拉新-搜索词-竞品词搜索': '短信',
      '促转-品牌高潜-浏览用户': '短信'
    };
    if (tagDefaults[tag3]) return tagDefaults[tag3];
    const tps = (cfg && cfg.touchpoints) || [];
    if (tps.length === 1) return touchpointDisplayName(tps[0]);
    if (tps.includes('短信') && !tps.includes('咚咚')) return '短信';
    if (tps.includes('咚咚') && !tps.includes('短信')) return '咚咚';
    return '咚咚';
  }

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

  function getPoolsWrap(container) {
    if (container) {
      return container.querySelector('#cfgPools') || container.querySelector('.cfg-pools-list');
    }
    return $('#fPools');
  }

  function renderLearnPoolsInline(container) {
    ensureLearnPoolSlot();
    const wrap = getPoolsWrap(container);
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
            renderLearnPoolsInline(container);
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
          renderLearnPoolsInline(container);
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
    addBtn.onclick = () => addLearnPool(container);
    wrap.appendChild(addBtn);
  }

  function addLearnPool(container) {
    const last = State.config.pools[State.config.pools.length - 1];
    if (!isPoolSlotFilled(last)) return;
    if (State.config.pools.length >= LEARN_POOL_TYPES.length) return;
    State.config.pools.push({ type: '', ratio: '' });
    renderLearnPoolsInline(container);
  }

  function renderLearnPoolsUI() {
    renderLearnPoolsInline();
  }

  function isStrategyExpertActive() {
    return !!State.strategyExpertActive;
  }

  function isLearnInlineOpen() {
    const panel = $('#learnSentencePanel');
    return State.strategyExpertActive && panel && panel.classList.contains('show');
  }

  const LEARN_HISTORY_KEY = 'wb_learn_config_history_dafeixin';
  const LEARN_HISTORY_MAX = 8;
  const LEARN_HISTORY_SEED = [
    PRESET_REPORTS.dafeixin.config
  ];

  function isNonPromoTiming(timing) {
    return timing === '非大促节点' || /非大促/.test(timing || '');
  }

  function parseSkuField(val) {
    return (val || '').split(/[,，;\s\n\r]+/).map((s) => s.trim()).filter(Boolean)[0] || '';
  }

  function normalizeMarketingDimension(cfg) {
    if (!cfg) return;
    if (cfg.marketingDimension === 'product') cfg.marketingDimension = 'sku';
    if (cfg.marketingDimension === 'shop' || cfg.marketingDimension === 'category' || cfg.marketingDimension === 'sku') return;
    if ((cfg.sku || '').trim()) cfg.marketingDimension = 'sku';
    else if ((cfg.category || cfg.categoryL1 || '').toString().trim()) cfg.marketingDimension = 'category';
    else cfg.marketingDimension = 'shop';
    if (cfg.categoryL1 == null) cfg.categoryL1 = '';
    if (cfg.categoryL2 == null) cfg.categoryL2 = '';
    if (cfg.categoryL3 == null) cfg.categoryL3 = '';
  }

  function getMarketingDimension(cfg) {
    normalizeMarketingDimension(cfg || State.config);
    return cfg?.marketingDimension || State.config.marketingDimension || 'shop';
  }

  function isShopMarketing(cfg) {
    return getMarketingDimension(cfg) === 'shop';
  }

  function isCategoryMarketing(cfg) {
    return getMarketingDimension(cfg) === 'category';
  }

  function isSkuMarketing(cfg) {
    return getMarketingDimension(cfg) === 'sku';
  }

  function makeCategorySelection(pathNodes) {
    const values = pathNodes.map((n) => n.value);
    const labels = pathNodes.map((n) => n.label);
    const leaf = pathNodes[pathNodes.length - 1];
    return {
      key: values.join('/'),
      label: labels.join(' / '),
      leafLabel: leaf.label,
      l1: values[0] || '',
      l2: values[1] || '',
      l3: values[2] || '',
      l4: values[3] || ''
    };
  }

  function collectCategoryLeaves(pathNodes) {
    const node = pathNodes[pathNodes.length - 1];
    if (!node) return [];
    if (!node.children?.length) {
      return pathNodes.length >= 3 ? [makeCategorySelection(pathNodes)] : [];
    }
    return node.children.flatMap((child) => collectCategoryLeaves([...pathNodes, child]));
  }

  function getAllCategoryLeaves() {
    return CATEGORY_CASCADE.flatMap((node) => collectCategoryLeaves([node]));
  }

  function ensureCategorySelections(cfg) {
    const target = cfg || State.config;
    if (!Array.isArray(target.categorySelections)) target.categorySelections = [];
    if (target.categorySelections.length) {
      syncConfigFromCategorySelections(target);
      return;
    }
    if (target.categoryL3 || target.categoryL2 || target.categoryL1) {
      const parts = [target.categoryL1, target.categoryL2, target.categoryL3, target.categoryL4].filter(Boolean);
      target.categorySelections = [{
        key: parts.join('/'),
        label: parts.join(' / '),
        leafLabel: target.categoryL4 || target.categoryL3 || target.categoryL2 || target.categoryL1,
        l1: target.categoryL1 || '',
        l2: target.categoryL2 || '',
        l3: target.categoryL3 || '',
        l4: target.categoryL4 || ''
      }];
    }
    syncConfigFromCategorySelections(target);
  }

  function syncConfigFromCategorySelections(cfg) {
    const target = cfg || State.config;
    const list = target.categorySelections || [];
    if (!list.length) {
      target.category = '';
      target.categoryL1 = '';
      target.categoryL2 = '';
      target.categoryL3 = '';
      target.categoryL4 = '';
      return;
    }
    const first = list[0];
    target.categoryL1 = first.l1 || '';
    target.categoryL2 = first.l2 || '';
    target.categoryL3 = first.l3 || '';
    target.categoryL4 = first.l4 || '';
    target.category = list.map((item) => item.label).join('、');
  }

  function syncCategoryFromCascade(cfg) {
    syncConfigFromCategorySelections(cfg);
  }

  function renderCategoryPickerField(card) {
    const trigger = card?.querySelector('#cfgCategoryPickerBtn');
    const placeholder = card?.querySelector('#cfgCategoryPickerPlaceholder');
    const tagsWrap = card?.querySelector('#cfgCategoryPickerTags');
    if (!trigger || !tagsWrap) return;
    ensureCategorySelections(State.config);
    const list = State.config.categorySelections || [];
    tagsWrap.innerHTML = list.map((item) =>
      `<span class="cfg-category-picker-inline-tag">${escapeHtml(item.leafLabel || item.label)}</span>`
    ).join('');
    if (placeholder) placeholder.hidden = list.length > 0;
  }

  function openCategoryPickerModal(card, locked) {
    if (locked) return;
    ensureCategorySelections(State.config);
    categoryPickerCtx = {
      card,
      locked,
      draft: JSON.parse(JSON.stringify(State.config.categorySelections || [])),
      activeL1: State.config.categoryL1 || CATEGORY_CASCADE[0]?.value || '',
      activeL2: State.config.categoryL2 || CATEGORY_CASCADE[0]?.children?.[0]?.value || '',
      keyword: ''
    };
    $('#categoryPickerSearch').value = '';
    renderCategoryPickerModal();
    $('#categoryPickerModal').classList.add('show');
  }

  function closeCategoryPickerModal() {
    $('#categoryPickerModal')?.classList.remove('show');
    categoryPickerCtx = null;
  }

  function isCategoryDraftSelected(key) {
    return !!(categoryPickerCtx?.draft || []).some((item) => item.key === key);
  }

  function toggleCategoryDraftSelection(item) {
    if (!categoryPickerCtx || !item) return;
    const idx = categoryPickerCtx.draft.findIndex((x) => x.key === item.key);
    if (idx >= 0) {
      categoryPickerCtx.draft.splice(idx, 1);
      return;
    }
    if (categoryPickerCtx.draft.length >= CATEGORY_PICKER_MAX) {
      toast(`最多选择 ${CATEGORY_PICKER_MAX} 个品类`, 'error');
      return;
    }
    categoryPickerCtx.draft.push(item);
  }

  function renderCategoryPickerSelected() {
    const wrap = $('#categoryPickerSelected');
    const count = $('#categoryPickerCount');
    if (!wrap || !categoryPickerCtx) return;
    wrap.innerHTML = categoryPickerCtx.draft.map((item) => `
      <span class="category-picker-chip">
        <span>${escapeHtml(item.leafLabel || item.label)}</span>
        <button type="button" data-key="${escapeHtml(item.key)}" aria-label="移除">×</button>
      </span>
    `).join('');
    if (count) count.textContent = `已选择 ${categoryPickerCtx.draft.length} 个`;
    wrap.querySelectorAll('button[data-key]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.key;
        categoryPickerCtx.draft = categoryPickerCtx.draft.filter((item) => item.key !== key);
        renderCategoryPickerModal();
      };
    });
  }

  function renderCategoryPickerModal() {
    if (!categoryPickerCtx) return;
    const keyword = ($('#categoryPickerSearch')?.value || '').trim().toLowerCase();
    categoryPickerCtx.keyword = keyword;

    const col1 = $('#categoryPickerCol1');
    const col2 = $('#categoryPickerCol2');
    const col3 = $('#categoryPickerCol3');
    if (!col1 || !col2 || !col3) return;

    if (keyword) {
      const matches = getAllCategoryLeaves().filter((item) =>
        item.label.toLowerCase().includes(keyword) || item.leafLabel.toLowerCase().includes(keyword)
      );
      col1.innerHTML = '';
      col2.innerHTML = '';
      col3.innerHTML = matches.map((item) => `
        <div class="category-picker-item is-leaf${isCategoryDraftSelected(item.key) ? ' selected' : ''}" data-key="${escapeHtml(item.key)}">
          <span>${escapeHtml(item.label)}</span>
        </div>
      `).join('') || '<div class="category-picker-item" style="cursor:default;color:#9ca3af">未找到匹配品类</div>';
      col3.querySelectorAll('.category-picker-item[data-key]').forEach((el) => {
        el.onclick = () => {
          const item = matches.find((x) => x.key === el.dataset.key);
          toggleCategoryDraftSelection(item);
          renderCategoryPickerModal();
        };
      });
      renderCategoryPickerSelected();
      return;
    }

    const l1Node = CATEGORY_CASCADE.find((item) => item.value === categoryPickerCtx.activeL1) || CATEGORY_CASCADE[0];
    categoryPickerCtx.activeL1 = l1Node?.value || '';
    const l2Node = (l1Node?.children || []).find((item) => item.value === categoryPickerCtx.activeL2)
      || l1Node?.children?.[0];
    categoryPickerCtx.activeL2 = l2Node?.value || '';

    col1.innerHTML = CATEGORY_CASCADE.map((item) => `
      <div class="category-picker-item${item.value === categoryPickerCtx.activeL1 ? ' active' : ''}" data-l1="${escapeHtml(item.value)}">
        <span>${escapeHtml(item.label)}</span>
        <span class="arrow">›</span>
      </div>
    `).join('');
    col1.querySelectorAll('[data-l1]').forEach((el) => {
      el.onclick = () => {
        categoryPickerCtx.activeL1 = el.dataset.l1;
        categoryPickerCtx.activeL2 = '';
        renderCategoryPickerModal();
      };
    });

    col2.innerHTML = (l1Node?.children || []).map((item) => `
      <div class="category-picker-item${item.value === categoryPickerCtx.activeL2 ? ' active' : ''}" data-l2="${escapeHtml(item.value)}">
        <span>${escapeHtml(item.label)}</span>
        <span class="arrow">›</span>
      </div>
    `).join('') || '<div class="category-picker-item" style="cursor:default;color:#9ca3af">暂无二级品类</div>';
    col2.querySelectorAll('[data-l2]').forEach((el) => {
      el.onclick = () => {
        categoryPickerCtx.activeL2 = el.dataset.l2;
        renderCategoryPickerModal();
      };
    });

    const leaves = l2Node ? collectCategoryLeaves([l1Node, l2Node]) : [];
    col3.innerHTML = leaves.map((item) => `
      <div class="category-picker-item is-leaf${isCategoryDraftSelected(item.key) ? ' selected' : ''}" data-key="${escapeHtml(item.key)}">
        <span>${escapeHtml(item.leafLabel)}</span>
      </div>
    `).join('') || '<div class="category-picker-item" style="cursor:default;color:#9ca3af">请选择二级品类</div>';
    col3.querySelectorAll('.category-picker-item[data-key]').forEach((el) => {
      el.onclick = () => {
        const item = leaves.find((x) => x.key === el.dataset.key);
        toggleCategoryDraftSelection(item);
        renderCategoryPickerModal();
      };
    });

    renderCategoryPickerSelected();
  }

  function confirmCategoryPickerModal() {
    if (!categoryPickerCtx) return;
    State.config.categorySelections = JSON.parse(JSON.stringify(categoryPickerCtx.draft || []));
    syncConfigFromCategorySelections(State.config);
    renderCategoryPickerField(categoryPickerCtx.card);
    closeCategoryPickerModal();
  }

  function bindCategoryPickerModal() {
    $('#categoryPickerClose')?.addEventListener('click', closeCategoryPickerModal);
    $('#categoryPickerConfirm')?.addEventListener('click', confirmCategoryPickerModal);
    $('#categoryPickerSearch')?.addEventListener('input', renderCategoryPickerModal);
    $('#categoryPickerModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'categoryPickerModal') closeCategoryPickerModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#categoryPickerModal')?.classList.contains('show')) closeCategoryPickerModal();
    });
  }

  function bindConfigCardCategoryPicker(card, locked) {
    ensureCategorySelections(State.config);
    renderCategoryPickerField(card);
    const trigger = card.querySelector('#cfgCategoryPickerBtn');
    if (!trigger) return;
    trigger.classList.toggle('is-disabled', locked);
    if (locked) return;
    trigger.onclick = () => openCategoryPickerModal(card, locked);
  }

  function clearMarketingDimensionFields(dim) {
    if (dim !== 'category') {
      State.config.categorySelections = [];
      State.config.categoryL1 = '';
      State.config.categoryL2 = '';
      State.config.categoryL3 = '';
      State.config.categoryL4 = '';
      State.config.category = '';
    }
    if (dim !== 'sku') {
      State.config.sku = '';
      State.config.competitorSku = '';
    }
  }

  function updateMarketingDimensionUI(card) {
    const root = card || document;
    const dim = getMarketingDimension(State.config);
    const shopHintRow = root.querySelector?.('#cfgShopHintRow');
    const categoryRow = root.querySelector?.('#cfgCategoryRow');
    const skuRow = root.querySelector?.('#cfgSkuRow');
    if (shopHintRow) shopHintRow.hidden = dim !== 'shop';
    if (categoryRow) categoryRow.hidden = dim !== 'category';
    if (skuRow) skuRow.hidden = dim !== 'sku';
  }

  function bindMarketingDimensionGroup(card, locked) {
    const group = card.querySelector('#cfgMarketingDimension');
    if (!group) return;
    normalizeMarketingDimension(State.config);
    const syncActive = (val) => {
      State.config.marketingDimension = val;
      group.querySelectorAll('.cfg-seg-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.value === val);
      });
      updateMarketingDimensionUI(card);
    };
    syncActive(State.config.marketingDimension || 'shop');
    group.querySelectorAll('.cfg-seg-btn').forEach((btn) => {
      btn.disabled = locked;
      if (locked) return;
      btn.onclick = () => {
        const next = btn.dataset.value || 'shop';
        if (next === State.config.marketingDimension) return;
        clearMarketingDimensionFields(next);
        State.config.marketingDimension = next;
        if (next === 'sku') {
          const skuWrap = card.querySelector('#cfgSkuWrap');
          const skuIn = card.querySelector('#cfgSkuInput');
          if (skuWrap) skuWrap.dataset.value = '';
          if (skuIn) skuIn.value = '';
        }
        if (next === 'category') renderCategoryPickerField(card);
        syncActive(next);
      };
    });
  }

  function bindConfigCardSkuPicker(card, locked) {
    const wrap = card.querySelector('#cfgSkuWrap');
    const input = card.querySelector('#cfgSkuInput');
    const menu = wrap?.querySelector('.learn-combobox-menu');
    const trigger = wrap?.querySelector('.learn-combobox-trigger');
    if (!wrap || !input || !menu) return;

    const current = SKU_CATALOG.find((item) => item.id === State.config.sku);
    wrap.dataset.value = current?.id || State.config.sku || '';
    input.value = current ? `${current.name}（${current.id}）` : (State.config.sku || '');
    input.disabled = locked;
    if (trigger) trigger.disabled = locked;
    if (locked) return;

    bindLearnCombobox({
      wrap,
      input,
      menu,
      trigger,
      allowCustom: false,
      emptyHint: '暂无可选商品',
      getItems: () => SKU_CATALOG.map((item) => ({
        value: item.id,
        label: `${item.name}（${item.id}）`
      })),
      onPick: (value, label) => {
        wrap.dataset.value = value;
        input.value = label;
        State.config.sku = value;
      },
      onCommit: () => {}
    });
  }

  function bindTimingSegmentGroup(card, locked) {
    const group = card.querySelector('#cfgTimingNode');
    if (!group) return;
    const syncActive = (val) => {
      group.querySelectorAll('.cfg-seg-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.value === val);
      });
    };
    syncActive(State.config.timing || '');
    const isLocked = locked || group.dataset.disabled === '1';
    group.querySelectorAll('.cfg-seg-btn').forEach((btn) => {
      btn.disabled = isLocked;
      if (isLocked) return;
      btn.onclick = () => {
        State.config.timing = btn.dataset.value || '';
        syncActive(State.config.timing);
        updateTimingRangeUI(card);
      };
    });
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

  function updateTimingRangeUI(ctx) {
    const isNonPromo = isNonPromoTiming(State.config.timing);
    // 配置表始终展示非大促日期；不再因命中预设而隐藏/禁用
    const showRange = isNonPromo;
    const root = ctx || document;
    const rangeRow = root.querySelector ? root.querySelector('#cfgTimingRangeWrap') : null;
    const startEl = root.querySelector ? root.querySelector('#cfgTimingStart') : null;
    const endEl = root.querySelector ? root.querySelector('#cfgTimingEnd') : null;
    if (rangeRow) {
      if (rangeRow.hidden !== undefined) rangeRow.hidden = !showRange;
      else rangeRow.style.display = showRange ? '' : 'none';
    }
    if (startEl) {
      startEl.disabled = !showRange;
      if (showRange && !startEl.value) startEl.value = State.config.timingRange?.start || '';
      if (!showRange) startEl.value = '';
    }
    if (endEl) {
      endEl.disabled = !showRange;
      if (showRange && !endEl.value) endEl.value = State.config.timingRange?.end || '';
      if (!showRange) endEl.value = '';
    }
    if (!isNonPromo) State.config.timingRange = { start: '', end: '' };
  }

  function learnConfigSignature(cfg) {
    const pools = normalizePools(cfg.pools || []);
    const comps = (cfg.competitors || []).slice().sort().join('|');
    const touch = (cfg.touchpoints || []).slice().sort().join('|');
    const range = cfg.timingRange || {};
    return [cfg.target, cfg.timing, range.start, range.end, cfg.budget, comps, JSON.stringify(pools), cfg.targetRoi, touch, cfg.marketingDimension || 'shop', JSON.stringify(cfg.categorySelections || []), cfg.category || '', cfg.sku || '', cfg.extra || ''].join('::');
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
    if (!State.config.touchpoints) State.config.touchpoints = [];
    if (State.config.category == null) State.config.category = '';
    if (State.config.categoryL1 == null) State.config.categoryL1 = '';
    if (State.config.categoryL2 == null) State.config.categoryL2 = '';
    if (State.config.categoryL3 == null) State.config.categoryL3 = '';
    if (State.config.categoryL4 == null) State.config.categoryL4 = '';
    if (!Array.isArray(State.config.categorySelections)) State.config.categorySelections = [];
    if (State.config.marketingDimension == null) normalizeMarketingDimension(State.config);
    ensureCategorySelections(State.config);
    if (State.config.extra == null) State.config.extra = '';
    State.configApplied = false;
    State.strategyConfigPending = false;
    const matched = matchPresetFromConfig(State.config);
    if (matched) {
      State.presetDataset = matched;
    } else {
      State.presetDataset = null;
    }
    renderPresetChip();
    renderConfigChip();
    if (isStrategyExpertActive()) renderStrategyShortPrompt();
    const nl = $('#nlInput');
    if (nl && isStrategyExpertActive()) nl.value = State.config.extra || '';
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

  function syncLearnPoolsFromInline(container) {
    const wrap = getPoolsWrap(container);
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

  function ensureFixedStrategyTarget() {
    State.config.target = FIXED_STRATEGY_TARGET;
    if (!State.config.competitors.length && DEFAULT_COMPETITORS[FIXED_STRATEGY_TARGET]) {
      State.config.competitors = DEFAULT_COMPETITORS[FIXED_STRATEGY_TARGET].slice();
    }
    if (State.config.touchpoints?.includes('短信')) {
      State.config.brandSign = getBrandSignForShop(FIXED_STRATEGY_TARGET);
    }
    const fixed = $('#fTargetFixed');
    if (fixed) {
      fixed.textContent = shopShortName(FIXED_STRATEGY_TARGET);
      fixed.title = FIXED_STRATEGY_TARGET;
    }
  }

  function syncStrategyShortPrompt() {
    if (isStrategyExpertActive()) ensureFixedStrategyTarget();
    const timingSel = $('#fTiming');
    if (timingSel) {
      const t = (timingSel.value || '').trim();
      if (!t) State.config.timing = '';
      else if (/非大促/.test(t)) State.config.timing = '非大促节点';
      else if (/大促/.test(t)) State.config.timing = '大促节点';
    }
    const nl = $('#nlInput');
    if (nl && isStrategyExpertActive()) State.config.extra = (nl.value || '').trim();
  }

  function syncLearnConfigFromCard(cardEl) {
    const card = cardEl || document.querySelector('.strategy-config-card[data-state="pending"]');
    if (!card) return;
    const targetWrap = card.querySelector('#cfgTargetWrap');
    const targetIn = card.querySelector('#cfgTarget');
    if (targetWrap) {
      State.config.target = resolveShopInput(targetWrap.dataset.value || targetIn?.value || '');
    } else {
      State.config.target = FIXED_STRATEGY_TARGET;
    }
    const timingNodeSel = card.querySelector('#cfgTimingNode');
    if (timingNodeSel && timingNodeSel.tagName === 'SELECT') {
      State.config.timing = timingNodeSel.value || '';
    } else if (timingNodeSel) {
      const active = timingNodeSel.querySelector('.cfg-seg-btn.is-active');
      State.config.timing = active?.dataset.value || '';
    }
    const budgetIn = card.querySelector('#cfgBudget');
    if (budgetIn) State.config.budget = Number(budgetIn.value) || 0;
    const roiIn = card.querySelector('#cfgRoi');
    if (roiIn) State.config.targetRoi = Number(roiIn.value) || 0;
    const skuWrap = card.querySelector('#cfgSkuWrap');
    if (skuWrap) State.config.sku = skuWrap.dataset.value || '';
    ensureCategorySelections(State.config);
    const dimGroup = card.querySelector('#cfgMarketingDimension');
    if (dimGroup) {
      const active = dimGroup.querySelector('.cfg-seg-btn.is-active');
      State.config.marketingDimension = active?.dataset.value || State.config.marketingDimension || 'category';
    }
    normalizeMarketingDimension(State.config);
    const touchWrap = card.querySelector('#cfgTouchpoints');
    if (touchWrap) {
      State.config.touchpoints = [...touchWrap.querySelectorAll('input[type="checkbox"]:checked')].map((el) => el.value);
    }
    ensureTouchpointSubtypes();
    const brandSignWrap = card.querySelector('#cfgBrandSignWrap');
    const brandSignIn = card.querySelector('#cfgBrandSign');
    if (brandSignWrap && !brandSignWrap.closest('#cfgBrandSignRow')?.hidden) {
      State.config.brandSign = brandSignWrap.dataset.value || brandSignIn?.value || '';
    }
    const benefitIn = card.querySelector('#cfgBenefitPoints');
    if (benefitIn) State.config.benefitPoints = (benefitIn.value || '').trim();
    syncConfigCardPools(card);
    const startEl = card.querySelector('#cfgTimingStart');
    const endEl = card.querySelector('#cfgTimingEnd');
    if (isNonPromoTiming(State.config.timing)) {
      State.config.timingRange = {
        start: startEl?.value || '',
        end: endEl?.value || ''
      };
    } else {
      State.config.timingRange = { start: '', end: '' };
    }
  }

  function syncConfigCardPools(card) {
    if (!card) return;
    const rows = card.querySelectorAll('.cfg-pool-row');
    if (!rows.length) return;
    State.config.pools = [];
    rows.forEach((row) => {
      const typeWrap = row.querySelector('.cfg-pool-type-wrap');
      const type = typeWrap?.dataset.value || row.querySelector('.cfg-pool-type-input')?.value || '';
      const ratioRaw = row.querySelector('.cfg-pool-ratio')?.value;
      State.config.pools.push({
        type,
        ratio: ratioRaw === '' || ratioRaw == null ? '' : Number(ratioRaw) || 0
      });
    });
  }

  function applyConfigTargetChange(card, value) {
    const prev = State.config.target;
    State.config.target = resolveShopInput(value);
    if (State.config.target && State.config.target !== prev
      && DEFAULT_COMPETITORS[State.config.target] && !State.config.competitors.length) {
      State.config.competitors = DEFAULT_COMPETITORS[State.config.target].slice();
    }
    if (State.config.touchpoints?.includes('短信')) {
      State.config.brandSign = getBrandSignForShop(State.config.target);
    }
    renderConfigCardCompetitors(card);
    renderConfigCardBrandSign(card);
  }

  function bindConfigCardTarget(card, locked) {
    State.config.target = FIXED_STRATEGY_TARGET;
    if (State.config.target && DEFAULT_COMPETITORS[State.config.target] && !State.config.competitors.length) {
      State.config.competitors = DEFAULT_COMPETITORS[State.config.target].slice();
    }
  }

  function bindConfigCardCompetitorAdd(card, locked) {
    const wrap = card?.querySelector('#cfgCompetitorAddWrap');
    const input = card?.querySelector('#cfgCompetitorAdd');
    const menu = wrap?.querySelector('.learn-combobox-menu');
    const trigger = wrap?.querySelector('.learn-combobox-trigger');
    if (!wrap || !input || !menu) return;
    input.value = '';
    wrap.dataset.value = '';
    input.disabled = locked;
    if (trigger) trigger.disabled = locked;
    if (locked) return;
    bindLearnCombobox({
      wrap,
      input,
      menu,
      trigger,
      allowCustom: false,
      emptyHint: '暂无可选竞店',
      getItems: () => getShopComboboxItems([State.config.target].concat(State.config.competitors)),
      onPick: (value, label) => {
        addCompetitorFromInput(value, card);
        input.value = '';
        wrap.dataset.value = '';
      },
      onCommit: () => {}
    });
  }

  function renderConfigCardCompetitors(card) {
    const wrap = card?.querySelector('#cfgCompetitors');
    if (!wrap) return;
    const locked = false;
    wrap.innerHTML = '';

    State.config.competitors.forEach((c) => {
      const tag = document.createElement('span');
      tag.className = 'cfg-tag';
      const label = shopInputDisplay(c);
      tag.innerHTML = locked
        ? escapeHtml(label)
        : `${escapeHtml(label)}<button type="button" title="移除">×</button>`;
      if (!locked) {
        tag.querySelector('button').onclick = () => {
          State.config.competitors = State.config.competitors.filter((x) => x !== c);
          renderConfigCardCompetitors(card);
        };
      }
      wrap.appendChild(tag);
    });

    bindConfigCardCompetitorAdd(card, locked);
  }

  function renderConfigCardTouchpoints(card) {
    const wrap = card?.querySelector('#cfgTouchpoints');
    if (!wrap) return;
    const locked = false;
    if (!State.config.touchpoints) State.config.touchpoints = [];
    wrap.innerHTML = STRATEGY_TOUCHPOINT_OPTIONS.map((tp) => {
      const checked = State.config.touchpoints.includes(tp);
      return `<label class="cfg-touch-chip${checked ? ' is-on' : ''}">
        <input type="checkbox" value="${escapeHtml(tp)}"${checked ? ' checked' : ''}${locked ? ' disabled' : ''}>
        ${escapeHtml(tp)}
      </label>`;
    }).join('');
    if (!locked) {
      wrap.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.onchange = () => {
          const v = cb.value;
          if (cb.checked) {
            if (!State.config.touchpoints.includes(v)) State.config.touchpoints.push(v);
            cb.parentElement.classList.add('is-on');
          } else {
            State.config.touchpoints = State.config.touchpoints.filter((x) => x !== v);
            cb.parentElement.classList.remove('is-on');
          }
          ensureTouchpointSubtypes();
          if (!State.config.brandSign && State.config.touchpoints.includes('短信')) {
            State.config.brandSign = getBrandSignForShop(State.config.target);
          }
          renderConfigCardBrandSign(card);
        };
      });
    }
    ensureTouchpointSubtypes();
    renderConfigCardBrandSign(card);
  }

  function renderConfigCardTouchSubtypes(card) {
    ensureTouchpointSubtypes();
  }

  function renderConfigCardBrandSign(card) {
    const row = card?.querySelector('#cfgBrandSignRow');
    const wrap = card?.querySelector('#cfgBrandSignWrap');
    const input = card?.querySelector('#cfgBrandSign');
    const menu = wrap?.querySelector('.learn-combobox-menu');
    const trigger = wrap?.querySelector('.learn-combobox-trigger');
    if (!row || !wrap || !input || !menu) return;
    const locked = false;
    const show = (State.config.touchpoints || []).includes('短信');
    row.hidden = !show;
    if (!show) return;
    const sign = State.config.brandSign || getBrandSignForShop(State.config.target);
    if (!State.config.brandSign && sign) State.config.brandSign = sign;
    const candidates = [];
    const primary = getBrandSignForShop(State.config.target);
    if (primary) candidates.push(primary);
    if (sign && !candidates.includes(sign)) candidates.push(sign);
    if (!candidates.length) candidates.push('【品牌】');
    const current = State.config.brandSign || sign || candidates[0];
    wrap.dataset.value = current;
    input.value = current;
    input.disabled = locked;
    if (trigger) trigger.disabled = locked;
    if (locked) return;
    bindLearnCombobox({
      wrap,
      input,
      menu,
      trigger,
      allowCustom: false,
      emptyHint: '暂无品牌签',
      getItems: () => candidates.map((s) => ({ value: s, label: s })),
      onPick: (value, label) => {
        wrap.dataset.value = value;
        input.value = label;
        State.config.brandSign = value;
      },
      onCommit: () => {}
    });
  }

  function renderConfigCardPools(card) {
    const wrap = card?.querySelector('#cfgPools');
    if (!wrap) return;
    ensureLearnPoolSlot();
    const locked = false;
    wrap.innerHTML = '';

    State.config.pools.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'cfg-pool-row';
      const uiType = p.type ? displayPoolType(p.type) : '';
      const usedTypes = State.config.pools
        .map((pool, i) => (i === idx || !pool.type ? null : displayPoolType(pool.type)))
        .filter(Boolean);
      row.innerHTML = `
        <span class="learn-combobox cfg-pool-type-wrap">
          <input type="text" class="learn-combobox-input cfg-pool-type-input" placeholder="选择方向" title="投放方向" readonly autocomplete="off">
          <button type="button" class="learn-combobox-trigger" tabindex="-1" aria-label="展开方向列表">▾</button>
          <div class="learn-combobox-menu" hidden></div>
        </span>
        <input type="number" class="cfg-pool-ratio" min="0" max="100" step="5" placeholder="比例"${locked ? ' disabled' : ''}>
        <span class="cfg-unit">%</span>
        ${!locked ? '<button type="button" class="cfg-pool-remove" title="移除">×</button>' : ''}`;
      const typeWrap = row.querySelector('.cfg-pool-type-wrap');
      const typeIn = row.querySelector('.cfg-pool-type-input');
      const typeMenu = row.querySelector('.learn-combobox-menu');
      const typeTrigger = row.querySelector('.learn-combobox-trigger');
      if (typeWrap) typeWrap.dataset.value = p.type || '';
      if (typeIn) {
        typeIn.value = uiType;
        typeIn.disabled = locked;
      }
      if (typeTrigger) typeTrigger.disabled = locked;
      const ratioIn = row.querySelector('.cfg-pool-ratio');
      if (typeWrap && typeIn && typeMenu && !locked) {
        bindLearnCombobox({
          wrap: typeWrap,
          input: typeIn,
          menu: typeMenu,
          trigger: typeTrigger,
          allowCustom: false,
          emptyHint: '请选择方向',
          getItems: () => LEARN_POOL_TYPES
            .filter((t) => t === uiType || !usedTypes.includes(t))
            .map((t) => ({ value: t, label: t })),
          onPick: (value, label) => {
            typeWrap.dataset.value = value;
            typeIn.value = label;
            State.config.pools[idx].type = value;
            renderConfigCardPools(card);
          },
          onCommit: () => {}
        });
      }
      if (ratioIn) {
        ratioIn.value = p.ratio === '' || p.ratio == null ? '' : p.ratio;
        if (!locked) {
          ratioIn.oninput = (e) => {
            State.config.pools[idx].ratio = e.target.value === '' ? '' : Number(e.target.value) || 0;
            updateConfigCardPoolAddBtn(card);
          };
        }
      }
      const removeBtn = row.querySelector('.cfg-pool-remove');
      if (removeBtn) {
        removeBtn.onclick = () => {
          State.config.pools.splice(idx, 1);
          if (!State.config.pools.length) State.config.pools.push({ type: '', ratio: '' });
          renderConfigCardPools(card);
        };
      }
      wrap.appendChild(row);
    });

    if (locked) return;

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'cfg-pool-add';
    addBtn.textContent = '+ 添加方向';
    addBtn.onclick = () => {
      const last = State.config.pools[State.config.pools.length - 1];
      if (!isPoolSlotFilled(last)) return;
      if (State.config.pools.length >= LEARN_POOL_TYPES.length) return;
      State.config.pools.push({ type: '', ratio: '' });
      renderConfigCardPools(card);
    };
    wrap.appendChild(addBtn);
    updateConfigCardPoolAddBtn(card);
  }

  function updateConfigCardPoolAddBtn(card) {
    const addBtn = card?.querySelector('.cfg-pool-add');
    if (!addBtn) return;
    const last = State.config.pools[State.config.pools.length - 1];
    addBtn.disabled = State.config.pools.length >= LEARN_POOL_TYPES.length || !isPoolSlotFilled(last);
  }

  function syncLearnFromSentence() {
    syncStrategyShortPrompt();
    syncLearnConfigFromCard();
  }

  function validateStrategyShortPrompt() {
    syncStrategyShortPrompt();
    if (!State.config.timing) { toast('请选择投放节点', 'error'); return false; }
    return true;
  }

  function buildShortPromptText() {
    const target = shopShortName(State.config.target) || State.config.target;
    const timing = timingDisplay(State.config.timing) || (State.config.timing || '').replace('节点', '');
    const extra = (State.config.extra || '').trim();
    let text = `请帮我制定营销策略：我的店铺是${target}，需要在${timing}节点投放`;
    if (extra) text += `。${extra}`;
    else text += '。';
    return text;
  }

  function buildStrategyUserMessage(typed) {
    syncStrategyShortPrompt();
    const extra = (State.config.extra || '').trim();
    const typedText = String(typed || '').trim();
    if (State.config.target && State.config.timing) {
      return buildShortPromptText();
    }
    if (typedText) return typedText;
    if (extra) return extra;
    return '请帮我制定营销策略';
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
    let text = `请帮我制定营销策略：我的店铺是${target}，参考核心竞店${comps}`;
    if (isCategoryMarketing(State.config)) {
      if (State.config.category) text += `，投放品类 ${State.config.category}`;
    } else if (isSkuMarketing(State.config)) {
      if (State.config.sku) text += `，投放商品 SKU ${State.config.sku}`;
    }
    if (State.config.targetRoi) text += `，目标 ROI ${State.config.targetRoi}`;
    text += `，预算总共${budget}元，其中${ratio}，需要在${timing}${timingVerb}投放`;
    if (State.config.touchpoints && State.config.touchpoints.length) {
      text += `，触点 ${State.config.touchpoints.map(touchpointDisplayName).join('、')}`;
    }
    if (State.config.touchpoints?.includes('短信') && State.config.brandSign) {
      text += `，品牌签 ${State.config.brandSign}`;
    }
    if (State.config.benefitPoints) text += `，利益点 ${State.config.benefitPoints}`;
    if (extra) text += `。${extra}`;
    else text += '。';
    return text;
  }

  function openStrategyExpertMode() {
    State.strategyExpertActive = true;
    State.currentExpert = 'strategy';
    if (!State.config.target && !State.presetDataset) {
      State.config = JSON.parse(JSON.stringify(PRESET_REPORTS.dafeixin.config));
    }
    renderStrategyShortPrompt();
    renderLearnHistory();
    renderSuperInputTags();
    const panel = $('#learnSentencePanel');
    const input = $('#superInput');
    if (panel) panel.classList.add('show');
    if (input) input.classList.add('learn-active');
    const nl = $('#nlInput');
    if (nl) {
      nl.value = State.config.extra || '';
      nl.placeholder = '可补充说明，例如主推品类、特殊约束…';
    }
    updateLearnModeUI(true);
    stabilizeLandingScroll();
    updateExpertPickerUI();
  }

  function closeStrategyExpertMode() {
    syncStrategyShortPrompt();
    dismissStrategyShortPromptUI();
  }

  /** 首条消息发送后收起短句填空，保留自由输入 */
  function dismissStrategyShortPromptUI() {
    State.strategyExpertActive = false;
    const panel = $('#learnSentencePanel');
    const input = $('#superInput');
    if (panel) panel.classList.remove('show');
    if (input) input.classList.remove('learn-active');
    const nl = $('#nlInput');
    if (nl) {
      nl.value = '';
      nl.placeholder = State.chatMode
        ? '继续输入或补充说明…'
        : '描述你的店铺、节点、预算与目标，例如：请帮达霏欣制定非大促营销策略…';
    }
    updateLearnModeUI(false);
    updateExpertPickerUI();
    renderSuperInputTags();
    if ($('#mainContent')?.classList.contains('dialog-docked')) updateDialogDockHeight();
  }

  function openLearnInline() {
    openStrategyExpertMode();
  }

  function closeLearnInline() {
    closeStrategyExpertMode();
  }

  function toggleLearnInline() {
    if (isStrategyExpertActive()) closeStrategyExpertMode();
    else openStrategyExpertMode();
  }

  function openStrategyConfigEditor() {
    if (State.strategyConfigPending) {
      toast('请先完成当前配置表格');
      return;
    }
    const doneCard = document.querySelector('.strategy-config-card[data-state="done"]');
    if (doneCard) {
      reopenStrategyConfigCard(doneCard);
      return;
    }
    State.strategyConfigPending = true;
    if (!State.chatMode) {
      dockDialog();
      appendBotText('请修改以下策略配置：');
    }
    appendStrategyConfigCard({ edit: true });
  }

  function reopenStrategyConfigCard(card) {
    if (!card) return;
    card.dataset.state = 'pending';
    card.classList.remove('is-done');
    State.strategyConfigPending = true;
    const title = card.querySelector('.clarify-title');
    if (title) title.textContent = '修改策略配置';
    const q = card.querySelector('.clarify-q p');
    if (q) q.textContent = '更新以下字段后点击确认。';
    card.querySelectorAll('input, select, textarea, button.cfg-pool-add, button.cfg-pool-remove, button.cfg-seg-btn, button.learn-combobox-trigger').forEach((el) => {
      if (el.classList.contains('strategy-config-submit')) return;
      el.disabled = false;
    });
    card.querySelectorAll('.cfg-tag button').forEach((btn) => { btn.disabled = false; });
    const submitBtn = card.querySelector('.strategy-config-submit');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '确认并生成策略';
      submitBtn.onclick = () => submitStrategyConfigCard(card);
    }
    updateTimingRangeUI(card);
    renderConfigCardCompetitors(card);
    renderConfigCardPools(card);
    renderConfigCardTouchpoints(card);
    updateMarketingDimensionUI(card);
    scrollChat();
    toast('可继续修改配置');
  }

  function appendStrategyConfigCard(opts) {
    opts = opts || {};
    const existing = document.querySelector('.strategy-config-card[data-state="pending"]');
    if (existing && !opts.edit) existing.remove();

    renderSuperInputTags();

    // 配置表始终可改；presetDataset 只用于匹配离线报告，不再锁表
    const locked = false;
    const timingVal = State.config.timing || '';
    const card = document.createElement('div');
    card.className = 'strategy-config-card clarify-card';
    card.dataset.state = 'pending';
    card.innerHTML = `
      <div class="avatar">${EXPERTS.strategy.avatar}</div>
      <div class="panel">
        <div class="clarify-title">${opts.edit ? '修改策略配置' : '补充策略配置信息'}</div>
        <div class="clarify-q"><p>${opts.edit ? '更新以下字段后点击确认。' : '请填写必填项（标 <span class="cfg-req">*</span>），选填项可按需补充。'}</p></div>
        <div class="strategy-config-form">
          <div class="strategy-config-section">
            <div class="cfg-row cfg-required">
              <label>本店<span class="cfg-req">*</span></label>
              <div class="cfg-field">
                <span class="cfg-fixed-shop" title="达霏欣京东自营旗舰店">达霏欣</span>
              </div>
            </div>
            <div class="cfg-row cfg-required cfg-row-top">
              <label>竞店<span class="cfg-req">*</span></label>
              <div class="cfg-field">
                <span class="learn-combobox cfg-input-md cfg-multiselect" id="cfgCompetitorAddWrap">
                  <span class="cfg-multiselect-values">
                    <span class="cfg-tags" id="cfgCompetitors"></span>
                    <input type="text" id="cfgCompetitorAdd" class="learn-combobox-input" placeholder="请选择竞店" autocomplete="off"${locked ? ' disabled' : ''}>
                  </span>
                  <button type="button" class="learn-combobox-trigger" tabindex="-1" aria-label="展开竞店列表"${locked ? ' disabled' : ''}>▾</button>
                  <div class="learn-combobox-menu" hidden></div>
                </span>
              </div>
            </div>
            <div class="cfg-row cfg-required">
              <label>投放维度<span class="cfg-req">*</span></label>
              <div class="cfg-field">
                <div class="cfg-seg-group" id="cfgMarketingDimension"${locked ? ' data-disabled="1"' : ''}>
                  <button type="button" class="cfg-seg-btn" data-value="shop">店铺</button>
                  <button type="button" class="cfg-seg-btn" data-value="category">品类</button>
                  <button type="button" class="cfg-seg-btn" data-value="sku">SKU</button>
                </div>
              </div>
            </div>
            <div class="cfg-row" id="cfgShopHintRow" hidden>
              <label></label>
              <div class="cfg-field cfg-dimension-hint-text">以本店整体为投放范围，无需额外选择品类或商品。</div>
            </div>
            <div class="cfg-row cfg-required" id="cfgCategoryRow">
              <label>投放品类<span class="cfg-req">*</span></label>
              <div class="cfg-field cfg-category-picker-field">
                <div class="cfg-category-picker-trigger" id="cfgCategoryPickerBtn" role="button" tabindex="0">
                  <span class="cfg-category-picker-placeholder" id="cfgCategoryPickerPlaceholder">请选择投放品类</span>
                  <div class="cfg-category-picker-inline-tags" id="cfgCategoryPickerTags"></div>
                </div>
              </div>
            </div>
            <div class="cfg-row cfg-required" id="cfgSkuRow">
              <label>投放商品<span class="cfg-req">*</span></label>
              <div class="cfg-field">
                <span class="learn-combobox cfg-input-md" id="cfgSkuWrap">
                  <input type="text" id="cfgSkuInput" class="learn-combobox-input" placeholder="请选择 SKU 商品" readonly autocomplete="off"${locked ? ' disabled' : ''}>
                  <button type="button" class="learn-combobox-trigger" tabindex="-1" aria-label="展开商品列表"${locked ? ' disabled' : ''}>▾</button>
                  <div class="learn-combobox-menu" hidden></div>
                </span>
              </div>
            </div>
            <div class="cfg-row cfg-required">
              <label>目标 ROI<span class="cfg-req">*</span></label>
              <div class="cfg-field">
                <input type="number" id="cfgRoi" class="cfg-input-xs" min="0" step="0.1" placeholder="ROI"${locked ? ' disabled' : ''}>
              </div>
            </div>
            <div class="cfg-row cfg-required">
              <label>预算<span class="cfg-req">*</span></label>
              <div class="cfg-field">
                <input type="number" id="cfgBudget" class="cfg-input-sm" min="1" step="1000" placeholder="请输入金额"${locked ? ' disabled' : ''}>
                <span class="cfg-unit">元</span>
              </div>
            </div>
            <div class="cfg-row cfg-required">
              <label>目标比例<span class="cfg-req">*</span></label>
              <div class="cfg-pools-list" id="cfgPools"></div>
            </div>
            <div class="cfg-row cfg-required">
              <label>投放周期<span class="cfg-req">*</span></label>
              <div class="cfg-field cfg-timing-field">
                <div class="cfg-seg-group" id="cfgTimingNode"${locked ? ' data-disabled="1"' : ''}>
                  <button type="button" class="cfg-seg-btn" data-value="大促节点">大促</button>
                  <button type="button" class="cfg-seg-btn" data-value="非大促节点">非大促</button>
                </div>
                <span id="cfgTimingRangeWrap" class="cfg-date-range" hidden>
                  <input type="date" id="cfgTimingStart" title="开始日期"${locked ? ' disabled' : ''}>
                  <span class="cfg-date-sep">→</span>
                  <input type="date" id="cfgTimingEnd" title="结束日期"${locked ? ' disabled' : ''}>
                </span>
              </div>
            </div>
            <div class="cfg-row cfg-required">
              <label>触点<span class="cfg-req">*</span></label>
              <div class="cfg-touch-options" id="cfgTouchpoints"></div>
            </div>
            <div class="cfg-row cfg-required" id="cfgBrandSignRow" hidden>
              <label>品牌签<span class="cfg-req">*</span></label>
              <div class="cfg-field">
                <span class="learn-combobox cfg-input-md" id="cfgBrandSignWrap">
                  <input type="text" id="cfgBrandSign" class="learn-combobox-input" placeholder="请选择品牌签" readonly autocomplete="off"${locked ? ' disabled' : ''}>
                  <button type="button" class="learn-combobox-trigger" tabindex="-1" aria-label="展开品牌签列表"${locked ? ' disabled' : ''}>▾</button>
                  <div class="learn-combobox-menu" hidden></div>
                </span>
              </div>
            </div>
            <div class="cfg-row cfg-optional">
              <label>利益点</label>
              <div class="cfg-field">
                <input type="text" id="cfgBenefitPoints" class="cfg-input-md" placeholder="建议填写利益点，多个之间用逗号隔开" autocomplete="off"${locked ? ' disabled' : ''}>
              </div>
            </div>
          </div>
        </div>
        <div class="strategy-config-footer">
          <button type="button" class="strategy-config-submit">确认并生成策略</button>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(card);
    bindStrategyConfigCard(card);
    scrollChat();
    return card;
  }

  function bindStrategyConfigCard(card) {
    if (!card) return;
    const locked = false;

    bindConfigCardTarget(card, locked);

    const timingNodeSel = card.querySelector('#cfgTimingNode');
    if (timingNodeSel && timingNodeSel.tagName === 'SELECT') {
      timingNodeSel.value = State.config.timing || '';
      if (!locked) {
        timingNodeSel.onchange = (e) => {
          State.config.timing = e.target.value || '';
          updateTimingRangeUI(card);
        };
      }
    } else {
      bindTimingSegmentGroup(card, locked);
    }

    const budgetIn = card.querySelector('#cfgBudget');
    if (budgetIn) {
      budgetIn.value = State.config.budget || '';
      if (!locked) {
        budgetIn.oninput = (e) => { State.config.budget = Number(e.target.value) || 0; };
        budgetIn.onchange = (e) => { State.config.budget = Number(e.target.value) || 0; };
      }
    }

    const roiIn = card.querySelector('#cfgRoi');
    if (roiIn) {
      roiIn.value = State.config.targetRoi || '';
      if (!locked) {
        roiIn.oninput = (e) => { State.config.targetRoi = Number(e.target.value) || 0; };
        roiIn.onchange = (e) => { State.config.targetRoi = Number(e.target.value) || 0; };
      }
    }

    const benefitIn = card.querySelector('#cfgBenefitPoints');
    if (benefitIn) {
      benefitIn.value = State.config.benefitPoints || '';
      if (!locked) {
        benefitIn.oninput = (e) => { State.config.benefitPoints = (e.target.value || '').trim(); };
        benefitIn.onchange = (e) => { State.config.benefitPoints = (e.target.value || '').trim(); };
      }
    }

    const startEl = card.querySelector('#cfgTimingStart');
    const endEl = card.querySelector('#cfgTimingEnd');
    if (startEl) {
      startEl.value = State.config.timingRange?.start || '';
      if (!locked) {
        startEl.onchange = (e) => {
          State.config.timingRange = State.config.timingRange || { start: '', end: '' };
          State.config.timingRange.start = e.target.value;
        };
      }
    }
    if (endEl) {
      endEl.value = State.config.timingRange?.end || '';
      if (!locked) {
        endEl.onchange = (e) => {
          State.config.timingRange = State.config.timingRange || { start: '', end: '' };
          State.config.timingRange.end = e.target.value;
        };
      }
    }
    updateTimingRangeUI(card);
    renderConfigCardCompetitors(card);
    renderConfigCardPools(card);
    renderConfigCardTouchpoints(card);
    bindConfigCardCategoryPicker(card, locked);
    bindConfigCardSkuPicker(card, locked);
    bindMarketingDimensionGroup(card, locked);
    updateMarketingDimensionUI(card);

    const submitBtn = card.querySelector('.strategy-config-submit');
    if (submitBtn) {
      submitBtn.onclick = () => submitStrategyConfigCard(card);
    }
  }

  function submitStrategyConfigCard(cardEl) {
    const card = cardEl || document.querySelector('.strategy-config-card[data-state="pending"]');
    if (!card) return;
    if (!validateLearnConfig()) return;
    card.dataset.state = 'done';
    card.classList.add('is-done');
    card.querySelectorAll('input, select, textarea, button.cfg-pool-add, button.cfg-pool-remove, button.cfg-seg-btn, button.learn-combobox-trigger').forEach((el) => {
      if (el.classList.contains('strategy-config-submit')) return;
      el.disabled = true;
    });
    card.querySelectorAll('.cfg-tag button').forEach((btn) => { btn.disabled = true; });
    const submitBtn = card.querySelector('.strategy-config-submit');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '修改配置';
      submitBtn.onclick = () => reopenStrategyConfigCard(card);
    }
    State.strategyConfigPending = false;
    commitStrategyConfigAndRun();
  }

  function commitStrategyConfigAndRun() {
    commitLearnConfig();
    saveLearnHistory(State.config);
    const matched = matchPresetFromConfig(State.config);
    if (matched) applyMatchedPreset(matched);
    appendBotText('信息已确认，开始为您生成策略方案…');
    State.pipelineRunning = true;
    setTimeout(() => startStrategyPipeline(), 400);
  }

  function validateLearnConfig() {
    syncLearnFromSentence();
    syncLearnConfigFromCard();
    const total = State.config.pools.reduce((s, p) => s + (Number(p.ratio) || 0), 0);
    if (!State.config.target) { toast('请选择本店', 'error'); return false; }
    if (!State.config.competitors.length) { toast('请至少选择 1 家竞店', 'error'); return false; }
    normalizeMarketingDimension(State.config);
    if (isCategoryMarketing(State.config)) {
      ensureCategorySelections(State.config);
      if (!(State.config.categorySelections || []).length) { toast('请选择投放品类', 'error'); return false; }
    } else if (isSkuMarketing(State.config)) {
      if (!(String(State.config.sku || '').trim())) { toast('请选择投放商品', 'error'); return false; }
    }
    if (!(State.config.budget > 0)) { toast('请填写预算（须大于 0）', 'error'); return false; }
    if (!(State.config.targetRoi > 0)) { toast('请填写目标 ROI', 'error'); return false; }
    if (!State.config.timing) { toast('请选择投放周期', 'error'); return false; }
    if (isNonPromoTiming(State.config.timing)) {
      const { start, end } = State.config.timingRange || {};
      if (!start || !end) { toast('请选择投放周期的起止日期', 'error'); return false; }
      if (start > end) { toast('结束日期不能早于开始日期', 'error'); return false; }
    }
    if (!State.config.pools.length || State.config.pools.every(p => !p.type && (p.ratio === '' || p.ratio == null))) {
      toast('请填写目标比例', 'error'); return false;
    }
    if (State.config.pools.some(p => !p.type)) { toast('请选择目标方向', 'error'); return false; }
    if (State.config.pools.some(p => p.ratio === '' || p.ratio == null)) { toast('请填写目标比例', 'error'); return false; }
    if (total !== 100) { toast('目标比例合计必须等于 100%', 'error'); return false; }
    if (!State.config.touchpoints || !State.config.touchpoints.length) {
      toast('请至少选择 1 个触点', 'error'); return false;
    }
    ensureTouchpointSubtypes();
    if (State.config.touchpoints.includes('短信') && !State.config.brandSign) {
      toast('请选择品牌签', 'error'); return false;
    }
    return true;
  }

  function commitLearnConfig() {
    State.configApplied = true;
    renderConfigChip();
  }

  /** @deprecated 发送统一走 runStrategyFlow */
  function generateFromLearn() {
    runStrategyFlow();
  }

  function renderConfigChip() {
    const chip = $('#configChip');
    if (!chip) return;
    if (!State.configApplied) {
      chip.style.display = 'none';
      updateSuperInputTagRowVisibility();
      return;
    }
    const cfg = State.config;
    const poolsStr = formatPoolsLabel(cfg.pools);
    const summary = cfg.target.replace('京东自营旗舰店', '') +
      ' · ' + formatTimingLabel(cfg) +
      ' · ' + (cfg.budget / 10000).toFixed(0) + '万' +
      ' · ' + poolsStr;
    chip.style.display = 'inline-flex';
    chip.querySelector('.summary').textContent = summary;
    updateSuperInputTagRowVisibility();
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
    menu.style.bottom = '';
    menu.style.minWidth = '';
    menu.style.zIndex = '';
    menu.style.maxHeight = '';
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
    const gap = 4;
    const maxMenuHeight = 220;
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;
    const openAbove = spaceBelow < 140 && spaceAbove > spaceBelow;

    menu.classList.add('learn-combobox-menu-portal');
    menu.style.position = 'fixed';
    menu.style.left = Math.round(rect.left) + 'px';
    menu.style.minWidth = Math.max(120, Math.round(rect.width)) + 'px';
    menu.style.zIndex = '10000';
    if (openAbove) {
      menu.style.top = 'auto';
      menu.style.bottom = Math.round(window.innerHeight - rect.top + gap) + 'px';
      menu.style.maxHeight = Math.min(maxMenuHeight, Math.max(80, spaceAbove - 8)) + 'px';
    } else {
      menu.style.top = Math.round(rect.bottom + gap) + 'px';
      menu.style.bottom = 'auto';
      menu.style.maxHeight = Math.min(maxMenuHeight, Math.max(80, spaceBelow - 8)) + 'px';
    }
    document.body.appendChild(menu);
    menu.hidden = false;

    const menuRect = menu.getBoundingClientRect();
    if (menuRect.right > window.innerWidth - 8) {
      menu.style.left = Math.round(window.innerWidth - menu.offsetWidth - 8) + 'px';
    }
    if (parseInt(menu.style.left, 10) < 8) menu.style.left = '8px';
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

  function addCompetitorFromInput(raw, container) {
    const val = resolveShopInput(raw);
    if (!val) return false;
    if (val === State.config.target) {
      toast('竞店不能与目标店铺相同', 'error');
      return false;
    }
    if (State.config.competitors.includes(val)) return false;
    State.config.competitors.push(val);
    if (container && container.querySelector('#cfgCompetitors')) {
      renderConfigCardCompetitors(container);
      return true;
    }
    renderCompetitors(container);
    if (!container) {
      const pendingCard = document.querySelector('.strategy-config-card[data-state="pending"]');
      if (pendingCard) renderConfigCardCompetitors(pendingCard);
    }
    return true;
  }

  function renderStrategyShortPrompt() {
    ensureFixedStrategyTarget();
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
  }

  function renderLearnSentence() {
    renderStrategyShortPrompt();
  }

  /** @deprecated 保留供重置等内部调用 */
  function renderStrategyForm() {
    renderLearnSentence();
  }

  function getCompetitorsWrap(container) {
    if (container) {
      return container.querySelector('#cfgCompetitors') || container.querySelector('.cfg-tags');
    }
    return $('#fCompetitors');
  }

  function renderCompetitors(container) {
    const wrap = getCompetitorsWrap(container);
    if (!wrap) return;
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
          renderCompetitors(container);
          if (!container) {
            const pendingCard = document.querySelector('.strategy-config-card[data-state="pending"]');
            if (pendingCard) renderCompetitors(pendingCard);
          }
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
      if (addCompetitorFromInput(input.value, container)) input.value = '';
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
        addCompetitorFromInput(value, container);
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
        target: '', competitors: [], timing: '', timingRange: { start: '', end: '' },
        budget: 0, pools: [], extra: '', targetRoi: 5, touchpoints: [], touchpointSubtypes: {}, brandSign: '', marketingScene: '拉新', benefitPoints: '', marketingDimension: 'shop', categorySelections: [], categoryL1: '', categoryL2: '', categoryL3: '', category: '', sku: '', competitorSku: '', aov: 0
      };
    }
    State.configApplied = false;
    renderConfigChip();
    if (isStrategyExpertActive()) renderStrategyShortPrompt();
  }

  // -----------------------------------------------------------------
  // 9. 资产库 弹窗
  // -----------------------------------------------------------------
  function bindAssets() {
    const navItem = $('#assetsNavItem');
    if (!navItem) return;

    navItem.addEventListener('click', () => {
      openAssetsModal('kb');
    });

    // tabs
    $$('.assets-tab').forEach(t => {
      t.addEventListener('click', () => {
        $$('.assets-tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        State.currentAssetsTab = t.dataset.assetsTab;
        $('#assetsSearch').value = '';
        updateAssetsSectionHeader();
        renderAssetsList();
      });
    });

    $('#assetsSearch').addEventListener('input', renderAssetsList);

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
    $('#assetsSearch').value = '';
    updateAssetsSectionHeader();
    renderAssetCounts();
    renderAssetsList();
    $('#assetsModal').classList.add('show');
  }

  function updateAssetsSectionHeader() {
    const content = {
      kb: {
        title: '知识库',
        desc: '管理策略资料、商品知识与业务文档',
        placeholder: '搜索知识库资产…'
      },
      memory: {
        title: '记忆库',
        desc: '管理店铺偏好、历史结论与长期业务记忆',
        placeholder: '搜索记忆库资产…'
      },
      metric: {
        title: '数据指标库',
        desc: '管理经营指标、营销口径与数据定义',
        placeholder: '搜索数据指标…'
      }
    }[State.currentAssetsTab];
    $('#assetsSectionTitle').textContent = content.title;
    $('#assetsSectionDesc').textContent = content.desc;
    $('#assetsSearch').placeholder = content.placeholder;
  }

  function renderAssetCounts() {
    $('#countKb').textContent = State.assets.kb.length;
    $('#countMemory').textContent = State.assets.memory.length;
    $('#countMetric').textContent = State.assets.metric.length;
  }

  function renderAssetsList() {
    const list = $('#assetsList');
    const keyword = ($('#assetsSearch')?.value || '').trim().toLowerCase();
    const sourceItems = State.assets[State.currentAssetsTab] || [];
    const items = keyword
      ? sourceItems.filter(it => (it.name + ' ' + it.meta).toLowerCase().includes(keyword))
      : sourceItems;
    if (!items.length) {
      list.innerHTML = `<div class="assets-empty">
        <div class="assets-empty-icon">${iconFileSvg()}</div>
        <div>${keyword ? '没有找到匹配的资产' : '暂无资产，点击右上角「新增」添加'}</div>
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
    { label: '拉新 80% + 促转 20%', pools: [{ type: '拉新', ratio: 80 }, { type: '促转', ratio: 20 }] },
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
      steps: ['target', 'timing', 'competitor', 'budget', 'pools', 'targetRoi'],
      emptyDraft: () => ({
        target: '', competitors: [], timing: '', timingRange: { start: '', end: '' },
        budget: 0, pools: [], extra: '', targetRoi: 0, touchpoints: [], touchpointSubtypes: {}, brandSign: '', marketingScene: '拉新', benefitPoints: '', category: '', sku: '', competitorSku: '', aov: 0
      })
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
    { intent: 'strategy', match: /投放策略|营销策略|竞店表现|策略规划|制定.*策略|参考竞店|达霏欣/ }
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
    State.roiClarifyActive = false;
    State.roiClarifyResolved = false;
    State.roiClarifyManual = false;
    State.roiClarifyWrap = null;
    State.pipelinePanel = null;
    State.pipelineResumeIndex = 0;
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
    if (draft.target && DEFAULT_COMPETITORS[draft.target] && !(draft.competitors && draft.competitors.length)) {
      draft.competitors = DEFAULT_COMPETITORS[draft.target].slice();
    }

    if (profile === 'strategy') {
      if (/非大促/.test(text)) draft.timing = '非大促节点';
      else if (/大促/.test(text)) draft.timing = '大促节点';

      const wanMatch = text.match(/(\d+(?:\.\d+)?)\s*万/);
      if (wanMatch) draft.budget = Math.round(Number(wanMatch[1]) * 10000);
      else {
        const numMatch = text.match(/(?:预算|总共|共计)?\s*(\d{4,})/);
        if (numMatch) draft.budget = Number(numMatch[1]);
      }

      const roiMatch = text.match(/目标\s*ROI\s*[>＞]?\s*(\d+(?:\.\d+)?)|ROI\s*[>＞]?\s*(\d+(?:\.\d+)?)/i);
      if (roiMatch) draft.targetRoi = Number(roiMatch[1] || roiMatch[2]);
      const skuMatch = text.match(/(?:主推商品|SKU)\s*[:：]?\s*(\d{8,})/i);
      if (skuMatch) draft.sku = skuMatch[1];
      const aovMatch = text.match(/客单价\s*(\d+(?:\.\d+)?)/);
      if (aovMatch) draft.aov = Number(aovMatch[1]);
      const dateMatch = text.match(/(20\d{2}-\d{2}-\d{2}).{1,12}(20\d{2}-\d{2}-\d{2})/);
      if (dateMatch) draft.timingRange = { start: dateMatch[1], end: dateMatch[2] };
      else if (draft.timing && /非大促/.test(draft.timing) && String(draft.target || '').includes('达霏欣')) {
        draft.timingRange = { start: '2026-08-15', end: '2026-09-15' };
      }

      if (/拉新.*80.*促转.*20|80\s*%.*20\s*%/.test(text)) {
        draft.pools = [{ type: '拉新', ratio: 80 }, { type: '促转', ratio: 20 }];
      } else if (/促转.*70.*拉新.*30|70\s*%.*30\s*%|结转\s*70.*拉新\s*30/i.test(text)) {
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
        budget: '好的，请在下方输入框告诉我预算，例如「2万」或「20000」。',
        pools: '好的，请在下方输入框说明策略配比，例如「拉新80%+促转20%」。',
        targetRoi: '好的，请在下方输入框告诉我目标 ROI，例如「5」。'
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
        pools: '策略配比：',
        targetRoi: '目标 ROI：'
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
    if (step === 'targetRoi') return String(value);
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
    else if (step === 'targetRoi') draft.targetRoi = 0;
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
    if (!(draft.targetRoi > 0)) return 'targetRoi';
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

    if (step === 'targetRoi') {
      return {
        question: '本次投放的<b>目标 ROI</b>是多少？',
        options: appendManualClarifyOption([
          { tag: 'A', label: '15', value: 15 },
          { tag: 'B', label: '10', value: 10 },
          { tag: 'C', label: '8', value: 8 }
        ])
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
      targetRoi: /^目标\s*ROI[：:]\s*/,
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
      const xinMatch = val.match(/拉新\s*(\d+)\s*%?\s*[+＋]?\s*促转\s*(\d+)\s*%?/);
      if (xinMatch) {
        return [
          { type: '拉新', ratio: Number(xinMatch[1]) },
          { type: '促转', ratio: Number(xinMatch[2]) }
        ];
      }
    }
    if (step === 'targetRoi') {
      const n = val.match(/(\d+(?:\.\d+)?)/);
      if (n && Number(n[1]) > 0) return Number(n[1]);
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
    if (step === 'target') {
      draft.target = value;
      if (DEFAULT_COMPETITORS[value] && !(draft.competitors && draft.competitors.length)) {
        draft.competitors = DEFAULT_COMPETITORS[value].slice();
      }
    }
    else if (step === 'timing') {
      draft.timing = value;
      if (isNonPromoTiming(value) && String(draft.target || '').includes('达霏欣')) {
        draft.timingRange = { start: '2026-08-15', end: '2026-09-15' };
      }
    }
    else if (step === 'competitor') {
      draft.competitors = DEFAULT_COMPETITORS[draft.target] && String(value).includes('蔓迪')
        ? DEFAULT_COMPETITORS[draft.target].slice()
        : [value];
    }
    else if (step === 'budget') draft.budget = Number(value) || 0;
    else if (step === 'pools') draft.pools = JSON.parse(JSON.stringify(value));
    else if (step === 'targetRoi') draft.targetRoi = Number(value) || 0;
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
    if (!getNextClarifyStep()) {
      finishClarifyFlow();
      return;
    }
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

  function appendAnalysisInsightCard(profileId, draft, replyRoot) {
    const insight = buildAnalysisInsight(profileId, draft);
    const host = replyRoot || document.querySelector('.agent-reply:last-of-type .agent-reply-body');
    const box = document.createElement('div');
    box.className = 'agent-reply-result';
    box.innerHTML = `
      <div class="result-title">${escapeHtml(insight.title)}</div>
      <div class="analysis-insight-body">
        <p class="analysis-insight-summary">${escapeHtml(insight.summary)}</p>
        <ul class="analysis-insight-list">
          ${insight.bullets.map(b => '<li>' + escapeHtml(b) + '</li>').join('')}
        </ul>
      </div>
    `;
    if (host) host.appendChild(box);
    else $('#chatStream').appendChild(box);
    scrollChat();
  }

  function getAnalysisStepDefs(profileId, draft) {
    const shop = shopShortName(draft.target) || '本店';
    if (profileId === 'gmv_trend') {
      const period = draft.period || '近6个月';
      const benchmark = draft.benchmark || '行业整体';
      return [
        {
          id: 'pull',
          title: '拉取店铺 GMV 时序，确认分析窗口与口径',
          details: [
            '目标店铺「' + shop + '」，分析周期「' + period + '」',
            '对齐日/周汇总口径，剔除异常波动日对趋势的干扰',
            '为后续同比 / 环比增速计算准备完整时序'
          ]
        },
        {
          id: 'bench',
          title: '匹配行业基准数据，建立可比参照',
          details: [
            '对照基准：「' + benchmark + '」',
            '按同一周期拉取行业 GMV 增速，避免窗口错位',
            '标记大促与平销区间，便于解释增速差异来源'
          ]
        },
        {
          id: 'diff',
          title: '计算本店与行业增速差异，定位增长贡献',
          details: [
            '计算本店同比增速，并与行业均值做差值对比',
            '拆解大促节点与新品首发对增量的贡献',
            '识别近 3 个月趋势方向，判断是否可持续'
          ]
        },
        {
          id: 'conclude',
          title: '汇总趋势结论，输出可行动建议',
          details: [
            '形成增速结论与主要驱动因素说明',
            '给出可关注的竞品回流与节奏建议',
            '输出结构化洞察卡片，便于继续追问'
          ]
        }
      ];
    }
    const rival = shopShortName((draft.competitors || [])[0]) || '竞店';
    const scope = draft.funnelScope || '全链路';
    const period = draft.period || '近30天';
    return [
      {
        id: 'own',
        title: '拉取本店漏斗数据，锁定分析环节',
        details: [
          '目标店铺「' + shop + '」，环节范围「' + scope + '」，周期「' + period + '」',
          '计算浏览→加购、加购→成交等关键转化率',
          '标注各环节样本量，避免低样本误判'
        ]
      },
      {
        id: 'rival',
        title: '拉取竞店漏斗数据，形成对照基线',
        details: [
          '对照竞店「' + rival + '」，同一环节与同一周期对齐',
          '获取竞店各环节转化率与流失分布',
          '为差距定位准备可并排比较的指标'
        ]
      },
      {
        id: 'compare',
        title: '对比各环节转化率，找出优劣差距',
        details: [
          '逐环对比本店与竞店转化率差值（pp）',
          '识别领先环节与落后环节，区分机会与风险',
          '结合停留时长、支付流失等辅助指标解释差距'
        ]
      },
      {
        id: 'locate',
        title: '定位关键流失环节，给出优化方向',
        details: [
          '优先处理落差最大的前置环节',
          '对优势环节给出可放大建议，对劣势环节给出可补齐动作',
          '输出结构化洞察卡片，便于继续追问'
        ]
      }
    ];
  }

  function buildAnalysisIntentHtml(profileId, draft) {
    const shop = shopShortName(draft.target) || '本店';
    if (profileId === 'gmv_trend') {
      return (
        '已定位到「' + escapeHtml(shop) + '」相对「' + escapeHtml(draft.benchmark || '行业整体') +
        '」在「' + escapeHtml(draft.period || '近6个月') +
        '」的 GMV 对比需求。我先拉取时序与基准，再计算增速差异并给出结论。'
      );
    }
    return (
      '已定位到「' + escapeHtml(shop) + '」与「' +
      escapeHtml(shopShortName((draft.competitors || [])[0]) || '竞店') +
      '」在「' + escapeHtml(draft.funnelScope || '全链路') +
      ' · ' + escapeHtml(draft.period || '近30天') +
      '」的漏斗对比需求。我先拉取双侧数据，再逐环对比并定位关键流失环节。'
    );
  }

  function finishAnalysisClarifyFlow(profileId, draft) {
    State.clarifyActive = false;
    State.clarifyDraft = null;
    appendBotText('信息已确认，正在为您分析…');
    State.pipelineRunning = true;
    setTimeout(() => {
      const panel = appendExecPanel({
        steps: getAnalysisStepDefs(profileId, draft),
        intentHtml: buildAnalysisIntentHtml(profileId, draft)
      });
      startExecutionSteps(panel, 0, () => {
        appendAnalysisInsightCard(profileId, draft, panel._replyBody);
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
    if (State.chatMode) {
      renderSuperInputTags();
      return;
    }
    State.chatMode = true;
    const content = $('#mainContent');
    if (content) content.classList.add('dialog-docked');
    const stream = $('#chatStream');
    if (stream) stream.classList.add('show');
    renderSuperInputTags();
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
    State.reviewDelivered = false;
    State.lastReviewResult = null;
    State.reviewFoldCollapsed = false;
    State.strategyExpertActive = false;
    State.strategyConfigPending = false;
    resetClarifyFlow();
    closeInlineReport();
    undockDialog();
    closeStrategyExpertMode();
    clearPresetDataset();
    clearSuperInputAttachmentTags();
    showHomeWorkspace();
    setSidebarEntryActive('new-task');
    const nl = $('#nlInput');
    if (nl) nl.value = '';
  }

  function appendUserMsg(text) {
    const wrap = document.createElement('div');
    wrap.className = 'msg user';
    wrap.innerHTML = `
      <div class="bubble">${escapeHtml(text)}<div class="meta">${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</div></div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();
  }

  function handleFollowUpMessage(text) {
    if (isViewReviewIntent(text)) {
      handleViewReviewIntent();
      return;
    }
    if (State.presetDataset || State.analysisResult) {
      appendBotText('好的，我已收到您的补充。如需调整竞店、预算或方向比例，可点击输入框下方「已配置」旁的编辑重新填写。');
    } else {
      appendBotText('收到。请继续描述您的需求，或补充店铺、节点、预算与策略配比信息。');
    }
  }

  function isViewReviewIntent(text) {
    const t = String(text || '').trim().replace(/\s+/g, '');
    return /^(查看结果|看结果|查看复盘|看复盘|查看投放结果|看投放结果)$/.test(t);
  }

  function buildReviewResult() {
    const matched = State.presetDataset || matchPresetFromConfig(State.config) || 'dafeixin';
    return {
      presetDataset: PRESET_REPORTS[matched] ? matched : 'dafeixin',
      reportType: 'review',
      cfg: State.config
    };
  }

  function getReviewFileName(res) {
    const key = res?.presetDataset || State.presetDataset || 'dafeixin';
    const preset = PRESET_REPORTS[key] || PRESET_REPORTS.dafeixin;
    const label = preset.reviewLabel || preset.label || '投后复盘';
    return label + '_v1.html';
  }

  function deliverReviewReport(res) {
    res = res || buildReviewResult();
    if (!res.presetDataset || !PRESET_REPORTS[res.presetDataset]) {
      res.presetDataset = 'dafeixin';
    }
    res.reportType = 'review';
    res.cfg = res.cfg || State.config;
    State.reviewDelivered = true;
    State.lastReviewResult = res;
    State.reviewFoldCollapsed = false;

    const cfg = res.cfg || {};
    const shop = shopShortName(cfg.target) || cfg.target || '目标店铺';
    const timing = cfg.timing || '投后复盘';
    const fileName = getReviewFileName(res);
    pushRecentTask(shop + ' · ' + timing + '投后复盘');

    const wrap = document.createElement('div');
    wrap.className = 'agent-reply';
    wrap.innerHTML = `
      <div class="agent-reply-head">
        <div class="brand-mark">营销</div>
        <div class="agent-reply-name">营销数字员工</div>
      </div>
      <div class="agent-reply-body">
        ${buildStatusFoldHtml({
          phase: 'done',
          summaryText: '复盘报告已生成',
          collapsed: State.reviewFoldCollapsed,
          bodyHtml: `
            <p class="status-fold-desc">已完成短信投放触达与转化数据回收，复盘结论已写入报告。</p>
          `
        })}
        <div class="agent-reply-result">
          <div class="agent-reply-summary">
            <p>「${escapeHtml(shop)}」投后复盘完成：触达、点击与转化表现已按策略规划口径统计对齐。</p>
            <p>点击报告卡片可在右侧预览完整复盘分析。</p>
          </div>
          <div class="deliverable-stack">
            <div class="product-row" data-act="open-review-split" role="button" tabindex="0">
              <div class="ico">${iconFileSvg()}</div>
              <div class="meta">
                <div class="name">报告_${escapeHtml(fileName)}</div>
                <div class="sub">复盘分析 · 点击右侧分栏预览</div>
              </div>
              <div class="actions">
                <button class="act-btn" data-act="open-review-split" title="查看复盘报告">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);

    bindStatusFold(wrap, { stateKey: 'reviewFoldCollapsed' });

    const open = () => openInlineReport(res);
    wrap.querySelectorAll('[data-act="open-review-split"]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        open();
      });
    });
    wrap.querySelector('.product-row[data-act="open-review-split"]')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });

    scrollChat();
    openInlineReport(res);
  }

  function handleViewReviewIntent() {
    if (State.launchPhase !== 'done') {
      appendBotText('投放尚未完成，请先在报告卡片下方点击「一键投放」后再查看结果。');
      return;
    }
    if (State.reviewDelivered && State.lastReviewResult) {
      openInlineReport(State.lastReviewResult);
      return;
    }
    deliverReviewReport(buildReviewResult());
  }

  function startStrategyPipeline() {
    State.roiClarifyResolved = false;
    State.roiClarifyActive = false;
    setTimeout(() => {
      const panel = appendExecPanel();
      setTimeout(() => {
        startExecutionSteps(panel, 0);
      }, 600);
    }, 280);
  }

  function runStrategyFlow() {
    if (!ensureLoggedIn('请先登录后再发送任务')) return;
    const typed = ($('#nlInput').value || '').trim();

    if (State.strategyConfigPending) {
      toast('请先在上方表格完成配置', 'error');
      return;
    }

    if (State.configApplied && !State.presetDataset) {
      const matched = matchPresetFromConfig(State.config);
      if (matched) applyMatchedPreset(matched);
    }

    if (State.roiClarifyActive) {
      if (!typed) { toast('请输入调整后的目标 ROI，或点击「仍要生成」'); return; }
      appendUserMsg(typed);
      $('#nlInput').value = '';
      dismissStrategyShortPromptUI();
      handleRoiClarifyText(typed);
      return;
    }

    if (State.chatMode && (State.reportDone || State.pipelineRunning)) {
      appendUserMsg(typed || '请帮我做一份营销策略规划');
      $('#nlInput').value = '';
      const followText = typed || '请帮我做一份营销策略规划';
      if (isViewReviewIntent(followText)) {
        handleViewReviewIntent();
        return;
      }
      handleFollowUpMessage(followText);
      return;
    }

    if (State.clarifyActive) {
      appendUserMsg(typed || '请帮我做一份营销策略规划');
      $('#nlInput').value = '';
      handleClarifyTextInput(typed || '请帮我做一份营销策略规划');
      return;
    }

    if (State.strategyExpertActive && !State.configApplied && !State.presetDataset) {
      syncStrategyShortPrompt();
      const userText = buildStrategyUserMessage(typed);
      dockDialog();
      appendUserMsg(userText);
      $('#nlInput').value = '';
      dismissStrategyShortPromptUI();
      State.currentExpert = 'strategy';
      if (State.config.target && DEFAULT_COMPETITORS[State.config.target] && !State.config.competitors.length) {
        State.config.competitors = DEFAULT_COMPETITORS[State.config.target].slice();
      }
      extractHintsFromText(userText, State.config, 'strategy');
      ensureLearnPoolSlot();
      appendBotText('好的，我来帮您制定营销策略。请补充以下配置信息：');
      appendStrategyConfigCard();
      State.strategyConfigPending = true;
      return;
    }

    const userText = typed || '请帮我做一份营销策略规划';

    dockDialog();
    appendUserMsg(userText);
    $('#nlInput').value = '';
    dismissStrategyShortPromptUI();
    if (State.currentExpert !== 'strategy') State.currentExpert = 'strategy';

    if (State.configApplied || State.presetDataset) {
      State.pipelineRunning = true;
      startStrategyPipeline();
      return;
    }

    const intent = detectClarifyIntent(userText);
    if (intent === 'strategy') {
      syncStrategyShortPrompt();
      extractHintsFromText(userText, State.config, 'strategy');
      if (State.config.target && DEFAULT_COMPETITORS[State.config.target] && !State.config.competitors.length) {
        State.config.competitors = DEFAULT_COMPETITORS[State.config.target].slice();
      }
      ensureLearnPoolSlot();
      appendBotText('好的，我来帮您制定营销策略。请补充以下配置信息：');
      appendStrategyConfigCard();
      State.strategyConfigPending = true;
    } else {
      startClarifyFlow(userText);
    }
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

  function appendProductCard(res, replyBody) {
    const cfg = (res && res.cfg) || State.config || {};
    const shop = shopShortName(cfg.target) || cfg.target || '目标店铺';
    const timing = cfg.timing || '策略规划';
    const fileName = (State.presetDataset ? PRESET_REPORTS[State.presetDataset].label : String(cfg.target || '').replace('京东自营旗舰店', '')) + '_' + (cfg.timing || '大促') + '_v1.html';
    const host = replyBody || (State.pipelinePanel && State.pipelinePanel._replyBody) ||
      document.querySelector('.agent-reply:last-of-type .agent-reply-body');
    State.lastReportResult = res;
    State.launchPhase = 'idle';
    const box = document.createElement('div');
    box.className = 'agent-reply-result';
    box.innerHTML = `
      <div class="agent-reply-summary">
        <p>已完成「${escapeHtml(shop)} · ${escapeHtml(timing)}」营销策略规划，策略包与预算分配已写入报告。</p>
        <p>点击报告卡片可在右侧预览；下方可一键投放，也可在报告底部编辑触点文案。</p>
      </div>
      <div class="deliverable-stack">
        <div class="product-row" data-act="open-split" role="button" tabindex="0">
          <div class="ico">${iconFileSvg()}</div>
          <div class="meta">
            <div class="name">报告_${escapeHtml(fileName)}</div>
            <div class="sub">策略方案 · 点击右侧分栏预览</div>
          </div>
          <div class="actions">
            <button class="act-btn" data-act="open-split" title="查看报告">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/></svg>
            </button>
          </div>
        </div>
        <div class="launch-slot">
          <button type="button" class="launch-mini-btn" data-act="one-click-launch">一键投放</button>
        </div>
      </div>
    `;
    if (host) host.appendChild(box);
    else $('#chatStream').appendChild(box);

    const open = () => openInlineReport(res);
    box.querySelectorAll('[data-act="open-split"]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        open();
      });
    });
    box.querySelector('.product-row[data-act="open-split"]')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
    box.querySelector('[data-act="one-click-launch"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      handleReportLaunchRequest();
    });
    syncChatLaunchButtonState(box);

    scrollChat();
  }

  function syncChatLaunchButtonState(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-act="one-click-launch"]').forEach((btn) => {
      if (State.launchPhase === 'done') {
        btn.disabled = true;
        btn.textContent = '已投放';
      } else if (State.launchPhase === 'launching') {
        btn.disabled = true;
        btn.textContent = '投放中…';
      } else {
        btn.disabled = false;
        btn.textContent = '一键投放';
      }
    });
  }

  function scrollChat() {
    const stream = $('#chatStream');
    const c = (stream && stream.classList.contains('show')) ? stream : ($('#sessionBody') || $('#mainContent'));
    if (c) c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' });
  }

  function buildExecIntentHtml(cfg) {
    cfg = cfg || State.config || {};
    const shop = shopShortName(cfg.target) || cfg.target || '目标店铺';
    const rivals = (cfg.competitors || []).map(shopShortName).filter(Boolean);
    const rivalText = rivals.length ? rivals.join('、') : '核心竞店';
    const timing = cfg.timing || '指定节点';
    const budget = fmtMoney(cfg.budget);
    const roi = cfg.targetRoi || '—';
    return (
      '已收到「' + escapeHtml(shop) + '」在「' + escapeHtml(timing) +
      '」的策略需求（对标 ' + escapeHtml(rivalText) + '，预算 ' + escapeHtml(budget) +
      '，目标 ROI ' + escapeHtml(String(roi)) +
      '）。我先做任务规划与数据诊断，再组装可落地的策略包。'
    );
  }

  function buildRoiRecalcIntentHtml(nextRoi) {
    const cfg = State.config || {};
    const hist = getRoiHist({ presetDataset: State.presetDataset || matchPresetFromConfig(cfg) });
    const shop = shopShortName(cfg.target) || cfg.target || '目标店铺';
    return (
      '已将「' + escapeHtml(shop) + '」目标 ROI 调整为 <strong>' + escapeHtml(String(nextRoi)) +
      '</strong>。先按本店 / 竞店 / 行业参照（' +
      escapeHtml(fmtHistRoi(hist.own)) + ' / ' +
      escapeHtml(fmtHistRoi(hist.rival)) + ' / ' +
      escapeHtml(fmtHistRoi(hist.industry)) +
      '）重估可达性，再决定是否继续生成。'
    );
  }

  function appendExecPanel(opts) {
    opts = opts || {};
    const stepDefs = opts.steps || EXEC_STEP_DEFS;
    const intentHtml = opts.intentHtml || buildExecIntentHtml(State.config);
    const total = stepDefs.length;

    const stepsHtml = stepDefs.map((step, idx) => {
      const details = (typeof step.details === 'function' ? step.details(State.config) : (step.details || []));
      const lis = details.map(d => '<li>' + escapeHtml(d) + '</li>').join('');
      return `
        <div class="exec-step" data-step="${idx}" data-id="${escapeHtml(step.id || String(idx))}" hidden>
          <div class="exec-step-main">
            <div class="exec-step-ico" aria-hidden="true"></div>
            <div class="exec-step-title">${escapeHtml(step.title)}</div>
          </div>
          <div class="exec-step-detail">
            <ul>${lis}</ul>
          </div>
        </div>
      `;
    }).join('');

    const wrap = document.createElement('div');
    wrap.className = 'agent-reply';
    wrap.innerHTML = `
      <div class="agent-reply-head">
        <div class="brand-mark">营销</div>
        <div class="agent-reply-name">营销数字员工</div>
      </div>
      <div class="agent-reply-body">
        <div class="exec-panel is-running" data-total="${total}">
          <button type="button" class="exec-head" title="展开或收起思考过程">
            <div class="exec-summary">
              <span class="exec-summary-ico" aria-hidden="true"></span>
              <span class="exec-summary-text">已完成</span>
            </div>
            <span class="exec-chevron" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>
            </span>
          </button>
          <div class="exec-body">
            <div class="exec-lead">${intentHtml}</div>
            <div class="think-block">
              <div class="think-label">深度思考</div>
              <div class="exec-steps">${stepsHtml}</div>
            </div>
            <div class="exec-foot">
              <span class="exec-foot-dot" aria-hidden="true"></span>
              <span>生成回复中</span>
            </div>
          </div>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    const panel = wrap.querySelector('.exec-panel');
    const replyBody = wrap.querySelector('.agent-reply-body');
    panel._stepDefs = stepDefs;
    panel._startedAt = Date.now();
    panel._elapsedSec = 0;
    panel._replyRoot = wrap;
    panel._replyBody = replyBody;
    State.pipelinePanel = panel;
    wrap.querySelector('.exec-head').addEventListener('click', () => {
      if (!panel.classList.contains('is-done')) return;
      setExecCollapsed(panel, !panel.classList.contains('is-collapsed'));
    });
    scrollChat();
    return panel;
  }

  function getExecElapsedSec(panel) {
    if (!panel || !panel._startedAt) return panel?._elapsedSec || 0;
    return Math.max(1, Math.round((Date.now() - panel._startedAt) / 1000));
  }

  function setExecCollapsed(panel, collapsed) {
    if (!panel) return;
    panel.classList.toggle('is-collapsed', !!collapsed);
    const textEl = panel.querySelector('.exec-summary-text');
    if (!textEl || !panel.classList.contains('is-done')) return;
    const sec = panel._elapsedSec || getExecElapsedSec(panel);
    textEl.textContent = '已完成 ' + sec + 's';
  }

  function updateExecSummary(panel, doneCount, total, finished) {
    /* 运行中不显示顶部胶囊，仅更新底部状态由 is-running 控制 */
    if (!finished) return;
    const textEl = panel.querySelector('.exec-summary-text');
    panel.classList.add('is-done');
    panel.classList.remove('is-running');
    panel._elapsedSec = getExecElapsedSec(panel);
    if (textEl) textEl.textContent = '已完成 ' + panel._elapsedSec + 's';
  }

  function revealExecStep(stepEl) {
    if (!stepEl || !stepEl.hidden) return;
    stepEl.hidden = false;
    // 强制重绘以触发入场动画
    void stepEl.offsetWidth;
    stepEl.classList.add('is-revealed');
  }

  function setExecStepState(stepEl, state) {
    if (!stepEl) return;
    revealExecStep(stepEl);
    stepEl.classList.remove('active', 'done', 'open');
    if (state) stepEl.classList.add(state);
    if (state === 'active' || state === 'done') stepEl.classList.add('open');
  }

  function startExecutionSteps(panel, fromIndex, onComplete) {
    fromIndex = fromIndex || 0;
    const stepDefs = panel._stepDefs || EXEC_STEP_DEFS;
    const steps = panel.querySelectorAll('.exec-step');
    const total = steps.length || stepDefs.length;
    let i = fromIndex;
    if (!panel._startedAt) panel._startedAt = Date.now();
    panel.classList.add('is-running');
    panel.classList.remove('is-done', 'is-collapsed');
    State.pipelinePanel = panel;

    for (let k = 0; k < fromIndex; k++) {
      revealExecStep(steps[k]);
      setExecStepState(steps[k], 'done');
    }

    function markDone(idx) {
      if (idx < 0 || idx >= steps.length) return;
      setExecStepState(steps[idx], 'done');
    }

    function finishAndCollapse() {
      if (steps.length) markDone(steps.length - 1);
      updateExecSummary(panel, total, total, true);
      setTimeout(() => {
        setExecCollapsed(panel, true);
        if (typeof onComplete === 'function') onComplete();
        else finishChatRun();
      }, 380);
    }

    function next() {
      if (i >= steps.length) {
        finishAndCollapse();
        return;
      }
      if (i > 0) markDone(i - 1);
      setExecStepState(steps[i], 'active');
      updateExecSummary(panel, i, total, false);
      scrollChat();

      const def = stepDefs[i];
      const pausedHere = def && def.pauseOnRoi && shouldClarifyRoi({
        presetDataset: State.presetDataset || matchPresetFromConfig(State.config)
      }) && !State.roiClarifyResolved;

      setTimeout(() => {
        if (pausedHere) {
          markDone(i);
          panel.classList.remove('is-running');
          State.pipelinePanel = panel;
          State.pipelineResumeIndex = i + 1;
          State.pipelineRunning = false;
          showRoiClarifyCard();
          return;
        }
        i++;
        next();
      }, 720 + Math.random() * 380);
    }
    next();
  }

  function finishChatRun() {
    State.reportDone = true;
    State.pipelineRunning = false;
    try {
      const matched = State.presetDataset || matchPresetFromConfig(State.config) || 'dafeixin';
      applyMatchedPreset(matched);
      const res = { presetDataset: PRESET_REPORTS[matched] ? matched : 'dafeixin', cfg: State.config };
      deliverStrategyReport(res);
    } catch (e) {
      console.error(e);
      appendBotText('分析过程出错：' + e.message);
    }
  }

  function getRoiHist(res) {
    const key = res?.presetDataset || State.presetDataset || matchPresetFromConfig(State.config);
    return (key && PRESET_REPORTS[key] && PRESET_REPORTS[key].histRoi) || { own: 4.9, rival: 5.7, industry: 5.6 };
  }

  function fmtHistRoi(v) {
    return isFiniteNum(v) ? String(v) : '—';
  }

  function shouldClarifyRoi(res) {
    if (State.roiClarifyResolved) return false;
    const hist = getRoiHist(res);
    const targetRoi = Number(State.config.targetRoi) || 5;
    const rivalHit = isFiniteNum(hist.rival) && hist.rival >= targetRoi;
    const industryHit = isFiniteNum(hist.industry) && hist.industry >= targetRoi;
    if (rivalHit || industryHit) return false;
    if (!isFiniteNum(hist.rival) && !isFiniteNum(hist.industry)) return false;
    return true;
  }

  function deliverStrategyReport(res) {
    if (!res) res = {};
    if (!res.presetDataset || !PRESET_REPORTS[res.presetDataset]) {
      res.presetDataset = 'dafeixin';
    }
    // 深拷贝配置，避免后续流程改写触点导致 05 丢失
    res.cfg = JSON.parse(JSON.stringify(res.cfg || State.config || {}));
    if (!Array.isArray(res.cfg.touchpoints)) res.cfg.touchpoints = [];
    const cfg = res.cfg;
    const shop = shopShortName(cfg.target) || cfg.target || '营销策略';
    const timing = cfg.timing || '策略规划';
    pushRecentTask(shop + ' · ' + timing + '策略规划');
    resetReportTouchpointCopy(res);
    const replyBody = (State.pipelinePanel && State.pipelinePanel._replyBody) || null;
    appendProductCard(res, replyBody);
    openInlineReport(res);
  }

  function roiAboveLabels(target, hist) {
    const above = [];
    if (isFiniteNum(hist.own) && target > hist.own) above.push('本店');
    if (isFiniteNum(hist.rival) && target > hist.rival) above.push('竞店');
    if (isFiniteNum(hist.industry) && target > hist.industry) above.push('行业');
    return above;
  }

  function showRoiClarifyCard(opts) {
    opts = opts || {};
    const followUp = !!opts.followUp;
    State.roiClarifyActive = true;
    State.roiClarifyManual = false;
    const hist = getRoiHist();
    const targetRoi = Number(State.config.targetRoi) || 5;
    const above = roiAboveLabels(targetRoi, hist);
    const wrap = document.createElement('div');
    wrap.className = 'clarify-card';
    wrap.dataset.roiRound = followUp ? 'follow' : 'first';
    wrap.dataset.state = 'choosing';

    let lead;
    if (!followUp) {
      lead = '当前设置的目标 ROI 高于本店、竞店及模拟行业历史投放水平。基于历史数据评估，系统输出的投放策略无法保证 100% 达成该目标。';
    } else if (above.includes('本店')) {
      lead = `调整后的目标 ROI 为 <b>${escapeHtml(String(targetRoi))}</b>，仍高于本店历史投放水平。基于历史数据评估，系统输出的投放策略无法保证 100% 达成该目标。`;
    } else {
      lead = `调整后的目标 ROI 为 <b>${escapeHtml(String(targetRoi))}</b>，已不高于本店，但仍高于竞店或模拟行业历史投放水平。基于历史数据评估，系统输出的投放策略无法保证 100% 达成该目标。`;
    }
    const adjustLabel = followUp ? '继续调整预期' : '调整预期';

    wrap.innerHTML = `
      <div class="avatar">${EXPERTS[State.currentExpert].avatar}</div>
      <div class="panel">
        <div class="clarify-title">目标预期达成有一定挑战</div>
        <div class="clarify-q">
          <p>${lead}</p>
          <p>下方为各方历史投放参考数据，您可结合参考数据酌情调整目标值；</p>
        </div>
        <div class="clarify-roi-facts">
          <div class="cell"><span class="k">本店历史 ROI</span><span class="v">${escapeHtml(fmtHistRoi(hist.own))}</span></div>
          <div class="cell"><span class="k">竞店历史 ROI</span><span class="v">${escapeHtml(fmtHistRoi(hist.rival))}</span></div>
          <div class="cell"><span class="k">行业历史 ROI</span><span class="v">${escapeHtml(fmtHistRoi(hist.industry))}</span></div>
        </div>
        <p class="clarify-roi-note">行业包含达霏欣京东自营旗舰店、蔓迪京东自营旗舰店、蔓迪洗护京东自营旗舰店。当前数据仅覆盖本店与竞店，按本店+竞店全部可用记录、与本店/竞店同一窗口成本加权。</p>
        <div class="clarify-q">
          <p>若选择继续生成，小智将为您输出当前条件下可实现的最高 ROI 策略方案，但方案仍存在无法达成设定目标的可能性。</p>
        </div>
        <div class="clarify-options">
          <div class="clarify-opt manual-opt" data-roi-act="adjust">
            <span class="opt-tag">A</span>
            <span class="opt-name">${escapeHtml(adjustLabel)}</span>
          </div>
          <div class="clarify-opt" data-roi-act="continue">
            <span class="opt-tag">B</span>
            <span class="opt-name">仍要生成</span>
          </div>
        </div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    State.roiClarifyWrap = wrap;
    wrap.querySelectorAll('[data-roi-act]').forEach(el => {
      el.addEventListener('click', () => handleRoiClarifyOption(el.dataset.roiAct, wrap));
    });
    scrollChat();
  }

  function markRoiClarifyConfirmed(wrap, label) {
    if (!wrap) wrap = State.roiClarifyWrap;
    if (!wrap) return;
    wrap.dataset.state = 'confirmed';
    wrap.dataset.answered = '1';
    const panel = wrap.querySelector('.panel');
    const options = panel.querySelector('.clarify-options');
    if (options) options.hidden = true;
    let result = panel.querySelector('.clarify-result');
    if (!result) {
      result = document.createElement('div');
      result.className = 'clarify-result';
      result.innerHTML = `
        <div class="clarify-result-main">
          <span class="clarify-result-k">已确认</span>
          <span class="clarify-result-v"></span>
        </div>
      `;
      panel.appendChild(result);
    }
    result.hidden = false;
    result.querySelector('.clarify-result-v').textContent = label;
    panel.querySelector('.clarify-wait-hint')?.remove();
  }

  function handleRoiClarifyOption(act, wrap) {
    if (!State.roiClarifyActive) return;
    wrap = wrap || State.roiClarifyWrap;
    if (act === 'adjust' || act === 'manual') {
      State.roiClarifyManual = true;
      wrap.dataset.state = 'waiting-manual';
      wrap.querySelectorAll('.clarify-opt').forEach(el => el.classList.remove('selected', 'waiting-manual'));
      const adjust = wrap.querySelector('[data-roi-act="adjust"]');
      if (adjust) adjust.classList.add('selected', 'waiting-manual');
      let hint = wrap.querySelector('.clarify-wait-hint');
      if (!hint) {
        hint = document.createElement('div');
        hint.className = 'clarify-wait-hint';
        wrap.querySelector('.panel').appendChild(hint);
      }
      hint.textContent = '请在下方输入调整后的目标 ROI，例如「10」。';
      const nl = $('#nlInput');
      if (nl) {
        nl.value = '目标 ROI：';
        nl.focus();
      }
      return;
    }
    resumeAfterRoiClarify(wrap, '仍要生成');
  }

  function handleRoiClarifyText(text) {
    if (!State.roiClarifyActive) return;
    const wrap = State.roiClarifyWrap;
    const raw = String(text || '').replace(/^目标\s*ROI[：:]\s*/i, '').trim();
    const n = raw.match(/(\d+(?:\.\d+)?)/);
    if (!n) {
      appendBotText('抱歉，没能理解您的回复。请输入调整后的目标 ROI，例如「10」，或点击「仍要生成」。');
      return;
    }
    const nextRoi = Number(n[1]);
    if (!(nextRoi > 0)) {
      appendBotText('目标 ROI 需要大于 0，请重新输入。');
      return;
    }
    State.config.targetRoi = nextRoi;
    rerunRoiDiagnosis(wrap, nextRoi);
  }

  function rerunRoiDiagnosis(prevWrap, nextRoi) {
    markRoiClarifyConfirmed(prevWrap, '已调整预期为 ' + nextRoi);
    State.roiClarifyActive = false;
    State.roiClarifyManual = false;
    State.pipelineRunning = true;
    const panel = appendExecPanel({
      steps: ROI_RECALC_STEP_DEFS,
      intentHtml: buildRoiRecalcIntentHtml(nextRoi)
    });
    startExecutionSteps(panel, 0, () => {
      State.pipelineRunning = false;
      if (shouldClarifyRoi()) {
        showRoiClarifyCard({ followUp: true });
      } else {
        resumeAfterRoiClarify(prevWrap, '已调整预期为 ' + nextRoi);
      }
    });
  }

  function resumeAfterRoiClarify(wrap, label) {
    State.roiClarifyActive = false;
    State.roiClarifyManual = false;
    State.roiClarifyResolved = true;
    markRoiClarifyConfirmed(wrap, label);
    State.pipelineRunning = true;
    const panel = State.pipelinePanel;
    const from = State.pipelineResumeIndex || 0;
    if (panel) startExecutionSteps(panel, from);
    else finishChatRun();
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
    if (res?.reportType === 'review') {
      const target = res?.cfg?.target || (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.target : '');
      const timing = res?.cfg?.timing || (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.timing : '');
      return (target || '营销投放').replace('京东自营旗舰店', '') + ' · ' + (timing || '节点') + ' 投后复盘';
    }
    const target = res?.cfg?.target || (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.target : '');
    const timing = res?.cfg?.timing || (State.presetDataset ? PRESET_REPORTS[State.presetDataset].config.timing : '');
    return (target || '营销策略').replace('京东自营旗舰店', '') + ' · ' + (timing || '大促节点') + ' 策略方案';
  }

  function getReportFile(res) {
    const key = res?.presetDataset || State.presetDataset || 'dafeixin';
    const preset = PRESET_REPORTS[key] || PRESET_REPORTS.dafeixin;
    if (res?.reportType === 'review') {
      return preset.reviewFile || preset.file;
    }
    return preset.file;
  }

  function buildReportIframeHtml(file, opts) {
    opts = opts || {};
    const title = opts.title || (opts.reportType === 'review' ? '投后复盘报告' : '营销策略报告');
    let src = file;
    const embedKey = opts.embedKey;
    if (embedKey && EMBEDDED_REPORT_B64) {
      const blobUrl = opts.res
        ? getDynamicPresetReportBlobUrl(embedKey, opts.res)
        : getEmbeddedReportBlobUrl(embedKey);
      if (blobUrl) src = blobUrl;
    }
    return `<iframe data-resizable src="${escapeHtml(src)}" title="${escapeHtml(title)}" style="width:100%;min-height:640px;height:640px;border:none;background:#f5f7fb;display:block;border-radius:12px;box-shadow:0 4px 12px rgba(15,23,42,.08);"></iframe>`;
  }

  function syncReportIframeHeight(iframe, height) {
    if (!iframe) return;
    let h = parseInt(height, 10);
    if (!h || !isFinite(h)) {
      try {
        const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
        if (doc) {
          h = Math.max(
            (doc.body && doc.body.scrollHeight) || 0,
            (doc.documentElement && doc.documentElement.scrollHeight) || 0
          );
        }
      } catch (e) {
        return;
      }
    }
    if (!h || !isFinite(h)) return;
    iframe.style.height = Math.max(640, h + 16) + 'px';
  }

  function wireReportIframes(container) {
    if (!container) return;
    container.querySelectorAll('iframe[data-resizable]').forEach((iframe) => {
      const sync = () => syncReportIframeHeight(iframe);
      iframe.addEventListener('load', () => {
        sync();
        // 字体/表格布局稳定后再量一次
        setTimeout(sync, 160);
        setTimeout(sync, 480);
      });
      if (iframe.contentDocument && iframe.contentDocument.readyState === 'complete') {
        sync();
      }
    });
  }

  function getLaunchShopName(res) {
    const cfg = (res && res.cfg) || State.config || {};
    return shopShortName(cfg.target) || cfg.target || '目标店铺';
  }

  /** 可收起提示块：与 exec-panel 同交互（运行中仅展示 body，完成后胶囊可展开） */
  function statusFoldChevronSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>';
  }

  function buildStatusFoldHtml(opts) {
    opts = opts || {};
    const phase = opts.phase || 'running';
    const summaryText = opts.summaryText || '';
    const bodyHtml = opts.bodyHtml || '';
    const collapsed = !!opts.collapsed;
    const running = phase === 'generating' || phase === 'launching';
    const interactive = phase === 'draft';
    const done = phase === 'done';
    let cls = 'status-fold';
    if (running) cls += ' is-running';
    if (interactive) cls += ' is-interactive';
    if (done) cls += ' is-done is-success';
    if (collapsed) cls += ' is-collapsed';
    return `
      <div class="${cls}" data-phase="${escapeHtml(phase)}">
        <button type="button" class="status-fold-head" title="展开或收起">
          <div class="status-summary">
            <span class="status-summary-ico" aria-hidden="true"></span>
            <span class="status-summary-text">${escapeHtml(summaryText)}</span>
          </div>
          <span class="status-chevron" aria-hidden="true">${statusFoldChevronSvg()}</span>
        </button>
        <div class="status-fold-body">${bodyHtml}</div>
      </div>
    `;
  }

  function findStatusFold(root) {
    if (!root) return null;
    return root.classList.contains('status-fold') ? root : root.querySelector('.status-fold');
  }

  function setStatusFoldCollapsed(panel, collapsed, opts) {
    opts = opts || {};
    if (!panel) return;
    panel.classList.toggle('is-collapsed', !!collapsed);
    if (opts.stateKey === 'reviewFoldCollapsed') State.reviewFoldCollapsed = !!collapsed;
  }

  function bindStatusFold(root, opts) {
    opts = opts || {};
    const panel = findStatusFold(root);
    if (!panel) return;
    const head = panel.querySelector('.status-fold-head');
    if (!head) return;
    head.addEventListener('click', () => {
      if (panel.classList.contains('is-running')) return;
      setStatusFoldCollapsed(panel, !panel.classList.contains('is-collapsed'), opts);
    });
  }

  function getLaunchCrowdTags(res) {
    const tags = [];
    const seen = new Set();
    (res?.pools || []).forEach((pool) => {
      (pool.candidates || []).forEach((c) => {
        const tag = c?.module?.tag3;
        if (c?.selected && c.finalPeople > 0 && tag && !seen.has(tag)) {
          seen.add(tag);
          tags.push(tag);
        }
      });
    });
    if (tags.length) return tags;
    const key = res?.presetDataset || State.presetDataset || 'dafeixin';
    const preset = PRESET_REPORTS[key];
    return (preset?.crowdTags || []).slice();
  }

  function buildLaunchOverviewRows(res) {
    const cfg = (res && res.cfg) || State.config || {};
    const shop = shopShortName(cfg.target) || cfg.target || '—';
    const timing = formatTimingLabel(cfg) || cfg.timing || '—';
    const touchpoints = getReportTouchpoints(res);
    const tpText = touchpoints.length ? touchpoints.map(touchpointDisplayName).join('、') : '—';
    const poolGoal = (cfg.pools || []).map(p => `${displayPoolType(p.type)}${p.ratio}%`).join(' + ') || '—';
    const crowdTags = getLaunchCrowdTags(res);
    const crowdText = crowdTags.length ? crowdTags.join('、') : '—';
    return [
      { k: '投放店铺', v: shop },
      { k: '投放节点', v: timing },
      { k: '触点', v: tpText },
      { k: '总预算', v: fmtMoney(cfg.budget) },
      { k: '投放目标', v: poolGoal },
      { k: '目标 ROI', v: String(cfg.targetRoi ?? '—') },
      { k: '人群标签', v: crowdText, wide: true }
    ];
  }

  function buildLaunchCopyPreviewHtml(res) {
    const tps = getReportTouchpoints(res);
    if (!tps.length) return '';
    const blocks = tps.map(tp => {
      const copy = State.reportTouchpointCopy?.[tp];
      if (!copy) {
        return `<div class="launch-copy-block"><div class="launch-copy-head">${escapeHtml(touchpointDisplayName(tp))}</div><div class="launch-copy-missing">未选用文案，确认后将使用触点默认模板</div></div>`;
      }
      const preview = copy.content.length > 120 ? copy.content.slice(0, 120) + '…' : copy.content;
      return `<div class="launch-copy-block"><div class="launch-copy-head">${escapeHtml(touchpointDisplayName(tp))} · ${escapeHtml(copy.name)}</div><div class="launch-copy-text">${escapeHtml(preview)}</div></div>`;
    }).join('');
    return `<div class="launch-copy-section"><div class="launch-copy-title">触点文案</div>${blocks}</div>`;
  }

  function appendLaunchChatMessage(summaryHtml) {
    const wrap = document.createElement('div');
    wrap.className = 'agent-reply';
    wrap.dataset.launchNotice = '1';
    wrap.innerHTML = `
      <div class="agent-reply-head">
        <div class="brand-mark">营销</div>
        <div class="agent-reply-name">营销数字员工</div>
      </div>
      <div class="agent-reply-body">
        <div class="agent-reply-summary">${summaryHtml}</div>
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    scrollChat();
    return wrap;
  }

  function populateLaunchConfirmModal(res) {
    const grid = $('#launchOverviewGrid');
    const copyPreview = $('#launchCopyPreview');
    if (grid) {
      const rows = buildLaunchOverviewRows(res);
      grid.innerHTML = rows.map((r) =>
        `<div class="launch-overview-cell${r.wide ? ' is-wide' : ''}"><span class="k">${escapeHtml(r.k)}</span><span class="v">${escapeHtml(r.v)}</span></div>`
      ).join('');
    }
    if (copyPreview) copyPreview.innerHTML = buildLaunchCopyPreviewHtml(res);
  }

  function resetLaunchConfirmModalView() {
    const submitBtn = $('#launchConfirmSubmitBtn');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '确认创建';
    }
  }

  function openLaunchConfirmModal() {
    const modal = $('#launchConfirmModal');
    if (!modal) return;
    resetLaunchConfirmModalView();
    populateLaunchConfirmModal(State.lastReportResult);
    requestAnimationFrame(() => {
      modal.classList.add('show');
    });
  }

  function closeLaunchConfirmModal() {
    $('#launchConfirmModal')?.classList.remove('show');
    resetLaunchConfirmModalView();
  }

  function confirmLaunchTask() {
    if (State.launchPhase === 'launching' || State.launchPhase === 'done') return;
    const submitBtn = $('#launchConfirmSubmitBtn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = '创建中…';
    }
    closeLaunchConfirmModal();
    startLaunchTask({ confirmed: true });
  }

  function bindLaunchConfirmModal() {
    const modal = $('#launchConfirmModal');
    if (!modal) return;
    $('#launchConfirmModalClose')?.addEventListener('click', closeLaunchConfirmModal);
    $('#launchConfirmCancelBtn')?.addEventListener('click', closeLaunchConfirmModal);
    $('#launchConfirmSubmitBtn')?.addEventListener('click', confirmLaunchTask);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeLaunchConfirmModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (modal.classList.contains('show')) closeLaunchConfirmModal();
    });
  }

  function startLaunchTask(opts) {
    opts = opts || {};
    if (!opts.confirmed) return;
    if (State.launchPhase === 'launching' || State.launchPhase === 'done') return;
    const res = State.lastReportResult;
    const shop = getLaunchShopName(res);
    State.launchPhase = 'launching';
    syncChatLaunchButtonState();
    const notice = appendLaunchChatMessage(
      `<p>已经开始为「${escapeHtml(shop)}」创建投放任务，触达内容将按策略报告提交至执行队列，请稍候…</p>`
    );
    setTimeout(() => {
      const taskId = 'TASK-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + String(Math.floor(1000 + Math.random() * 9000));
      State.launchPhase = 'done';
      syncChatLaunchButtonState();
      const summary = notice?.querySelector('.agent-reply-summary');
      if (summary) {
        summary.innerHTML = `
          <p>投放任务创建成功，任务编号 <strong>${escapeHtml(taskId)}</strong> 已提交自动执行。</p>
          <p>「${escapeHtml(shop)}」相关触达任务已进入队列，预计 3 天后可在投后复盘查看结果。</p>
        `;
      }
      pushRecentTask((shop || '短信') + ' · 一键投放完成');
      toast('投放任务创建成功', 'success');
      scrollChat();
      if (typeof opts.onComplete === 'function') opts.onComplete(taskId, shop);
    }, 900 + Math.random() * 400);
  }

  function handleReportLaunchRequest() {
    if (!ensureLoggedIn('请先登录后再投放')) return;
    if (!State.lastReportResult) {
      toast('请先生成策略报告', 'error');
      return;
    }
    if (State.launchPhase === 'launching') {
      toast('正在创建任务，请稍候');
      return;
    }
    if (State.launchPhase === 'done') {
      toast('投放任务已创建');
      return;
    }
    openLaunchConfirmModal();
  }

  function buildReportActionBarHtml(res) {
    if (res?.reportType === 'review') return '';
    return `<div class="report-action-bar">
      <button type="button" class="report-action-btn primary" data-report-action="launch">一键投放</button>
      <button type="button" class="report-action-btn" data-report-action="edit">编辑</button>
    </div>`;
  }

  function handleReportEditRequest() {
    const pane = $('#inlineReportBody') || $('#fullscreenBody');
    const section = pane?.querySelector('.touchpoint-copy-section, .report-touchpoint-append');
    if (!section) {
      toast('当前报告暂无可编辑的触点文案', 'error');
      return;
    }
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    section.classList.add('is-edit-highlight');
    setTimeout(() => section.classList.remove('is-edit-highlight'), 1400);
    toast('可在「触点文案」中添加或更换文案');
  }

  function wireReportActionBar(container) {
    if (!container) return;
    container.querySelectorAll('[data-report-action="launch"]').forEach((btn) => {
      btn.addEventListener('click', () => handleReportLaunchRequest());
    });
    container.querySelectorAll('[data-report-action="edit"]').forEach((btn) => {
      btn.addEventListener('click', () => handleReportEditRequest());
    });
  }

  function renderReportContent(res, container) {
    if (!container) return;
    // 确保触点取自最新配置
    if (!res.cfg) res.cfg = State.config;
    if (!res.cfg.touchpoints) res.cfg.touchpoints = (State.config && State.config.touchpoints) || [];
    resetReportTouchpointCopy(res);
    const actionBar = buildReportActionBarHtml(res);
    if (res?.presetDataset) {
      const file = getReportFile(res);
      const embedKey = res.reportType === 'review'
        ? null
        : (PRESET_REPORTS[res.presetDataset] ? res.presetDataset : 'dafeixin');
      const injected = !!(embedKey && getEmbeddedReportHtml(embedKey));
      const iframePart = buildReportIframeHtml(file, {
        reportType: res.reportType,
        title: getReportTitle(res),
        embedKey,
        res
      });
      // 已注入 iframe 内则不再外挂，避免重复；无内嵌时外挂兜底
      const touchpointAppend = injected ? '' : buildTouchpointCopyAppendHtml(res);
      container.innerHTML = `<div class="report-pane-frame-wrap">${iframePart}${touchpointAppend}${actionBar}</div>`;
      wireReportIframes(container);
      if (touchpointAppend) wireTouchpointCopyModule(container);
      wireReportActionBar(container);
    } else {
      container.innerHTML = `<div class="report-pane-frame-wrap">${buildReportHtml(res)}${actionBar}</div>`;
      wireReportActionBar(container);
      wireTouchpointCopyModule(container);
    }
  }

  function wireInlineReportLaunch(container) {
    wireReportActionBar(container);
  }

  const SPLIT_LAYOUT = {
    sidebarWidth: 248,
    sidebarCollapsedWidth: 68,
    minChatWidth: 300,
    maxChatWidth: 640,
    minReportWidth: 360,
    resizerWidth: 6
  };

  function getSidebarWidth() {
    return State.sidebarCollapsed ? SPLIT_LAYOUT.sidebarCollapsedWidth : SPLIT_LAYOUT.sidebarWidth;
  }

  function getReportSplitAvailableWidth() {
    return Math.max(0, window.innerWidth - getSidebarWidth() - SPLIT_LAYOUT.resizerWidth);
  }

  function getDefaultChatSplitWidth() {
    const available = getReportSplitAvailableWidth();
    const maxChat = Math.min(
      SPLIT_LAYOUT.maxChatWidth,
      Math.max(SPLIT_LAYOUT.minChatWidth, available - SPLIT_LAYOUT.minReportWidth)
    );
    return clampChatSplitWidth(maxChat);
  }

  function getMaxChatSplitWidth() {
    const available = getReportSplitAvailableWidth();
    return Math.max(
      SPLIT_LAYOUT.minChatWidth,
      Math.min(SPLIT_LAYOUT.maxChatWidth, available - SPLIT_LAYOUT.minReportWidth)
    );
  }

  function clampChatSplitWidth(w) {
    return Math.min(getMaxChatSplitWidth(), Math.max(SPLIT_LAYOUT.minChatWidth, Number(w) || SPLIT_LAYOUT.minChatWidth));
  }

  function syncReportSplitLayout() {
    const root = $('#mainRoot');
    if (!root || !root.classList.contains('report-split')) return;
    const current = parseInt(root.style.getPropertyValue('--chat-split-width'), 10);
    const chatW = current
      ? clampChatSplitWidth(current)
      : getDefaultChatSplitWidth();
    root.style.setProperty('--chat-split-width', chatW + 'px');
  }

  function openInlineReport(res, opts) {
    opts = opts || {};
    State.lastReportResult = res;
    showHomeWorkspace();
    const title = getReportTitle(res);
    const titleEl = $('#inlineReportTitle');
    if (titleEl) titleEl.textContent = title;
    renderReportContent(res, $('#inlineReportBody'));
    const root = $('#mainRoot');
    if (root) {
      root.classList.add('report-split');
      root.style.setProperty('--chat-split-width', getDefaultChatSplitWidth() + 'px');
    }
    State.reportSplitOpen = true;
    requestAnimationFrame(() => {
      syncReportSplitLayout();
      updateDialogDockHeight();
    });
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
    .pdf-report .section-head { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:6px; }
    .pdf-report .section-head h2 { margin:0; flex:1; min-width:0; }
    .pdf-report .report-launch-btn { appearance:none; flex-shrink:0; border:1px solid #c7d2fe; background:#eef2ff; color:#3730a3; border-radius:8px; padding:7px 14px; font-size:13px; font-weight:600; cursor:pointer; font-family:inherit; transition:background .15s,border-color .15s,box-shadow .15s; }
    .pdf-report .report-launch-btn:hover { background:#e0e7ff; border-color:#a5b4fc; box-shadow:0 2px 8px rgba(79,70,229,.12); }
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
    .pdf-report .tbl-strat col.col-touch { width:72px; }
    .pdf-report .tbl-strat col.col-strat { width:auto; min-width:280px; }
    .pdf-report .tbl-strat col.col-num { width:90px; }
    .pdf-report .tbl-strat .goal-cell { white-space:nowrap; }
    .pdf-report .tbl-strat .crowd-name { max-width:none; min-width:0; white-space:normal; }
    .pdf-report .tbl-strat .touch-cell { white-space:nowrap; font-size:13px; color:var(--text-soft); }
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
    .pdf-report .strat-struct { font-size:12.5px; line-height:1.65; color:#4b5563; width:100%; min-width:160px; max-width:260px; }
    .pdf-report .strat-struct .ss-line { display:flex; flex-wrap:wrap; align-items:baseline; gap:4px; margin:0 0 6px; }
    .pdf-report .strat-struct .ss-k { font-weight:600; color:#0f172a; white-space:nowrap; flex-shrink:0; }
    .pdf-report .crowd-block { min-width:220px; max-width:360px; }
    .pdf-report .crowd-logic { font-size:12px; line-height:1.75; color:#6b7280; word-break:break-word; }
    .pdf-report .crowd-logic-head { font-weight:500; color:#111827; margin-bottom:4px; }
    .pdf-report .crowd-logic-line { margin-top:4px; }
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
    .pdf-report .touchpoint-copy-section { margin-top: 0; }
    .pdf-report .touchpoint-copy-grid,
    .pdf-report .send-content-grid { display: flex; flex-direction: column; gap: 12px; }
    .pdf-report .touchpoint-copy-card,
    .pdf-report .send-content-card { border: none; border-radius: 0; padding: 0; background: transparent; }
    .pdf-report .touchpoint-copy-head,
    .pdf-report .send-content-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
    .pdf-report .touchpoint-copy-title,
    .pdf-report .send-content-title { font-size: 15px; font-weight: 700; color: #0f172a; }
    .pdf-report .send-content-badge { display: none; }
    .pdf-report .send-content-body {
      background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px;
      font-size: 13px; line-height: 1.75; color: #374151; word-break: break-word; white-space: pre-wrap;
    }
    .pdf-report .send-content-body a { color: #2563eb; text-decoration: none; }
    .pdf-report .touchpoint-copy-add { appearance: none; border: 1px solid #c7d2fe; background: #eef2ff; color: #3730a3; border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background .15s, border-color .15s; }
    .pdf-report .touchpoint-copy-add:hover { background: #e0e7ff; border-color: #a5b4fc; }
    .pdf-report .touchpoint-copy-empty { color: #6b7280; padding: 16px; background: #fff; border: 1px dashed #d1d5db; border-radius: 10px; text-align: center; font-size: 13px; }
    .pdf-report .touchpoint-copy-selected { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px; }
    .pdf-report .touchpoint-copy-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 12px; color: #64748b; }
    .pdf-report .touchpoint-copy-meta .tp-id { font-variant-numeric: tabular-nums; }
    .pdf-report .touchpoint-copy-meta .tp-name { font-weight: 600; color: #0f172a; }
    .pdf-report .touchpoint-copy-meta .tp-tag { font-size: 11px; }
    .pdf-report .touchpoint-copy-meta .tp-format,
    .pdf-report .touchpoint-copy-meta .tp-billing { color: #64748b; }
    .pdf-report .touchpoint-copy-content { font-size: 13px; line-height: 1.75; color: #374151; word-break: break-word; }
    .pdf-report .touchpoint-copy-content a { color: #2563eb; text-decoration: none; }
    .pdf-report .touchpoint-copy-remove { appearance: none; border: none; background: transparent; color: #64748b; font-size: 12px; cursor: pointer; margin-top: 10px; padding: 0; font-family: inherit; }
    .pdf-report .touchpoint-copy-remove:hover { color: #dc2626; }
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

  function formatCrowdDescText(raw) {
    let t = String(raw || '').trim();
    if (!t) return '';
    t = t.replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    t = t.replace(
      /未知标签\s*[（(]?\s*(\d+)\s*[）)]?\s*[（(]\s*\{[^}]*"dd"\s*:\s*(\d+)[^}]*"sms"\s*:\s*(\d+)[^}]*"filterBy"\s*:\s*"daily-count"[^}]*\}\s*[）)]/gi,
      (_, id, dd, sms) => `未知标签 ${id}：咚咚日触达≤${dd}、短信日触达≤${sms}`
    );
    t = t.replace(
      /未知标签\s*[（(]?\s*(\d+)\s*[）)]?\s*[（(]\s*\{[\s\S]*?\}\s*[）)]/g,
      (_, id) => `未知标签 ${id}：触达频次过滤`
    );
    t = t.replace(/品类\[([^\]]+)\]/g, (_, inner) => {
      const uniq = [...new Set(inner.split(/[、,，]/).map(s => s.trim()).filter(Boolean))];
      return '品类[' + uniq.join('、') + ']';
    });
    t = t.replace(/。\s+(?=[A-Z]\s*组合集)/g, '。\n');
    t = t.replace(/\s{2,}(?=[A-Z]\s*组合集)/g, '\n');
    return t;
  }

  function crowdLogicHtml(crowdId, crowdDesc) {
    const id = escapeHtml(String(crowdId || '—'));
    const formatted = formatCrowdDescText(crowdDesc);
    if (!formatted || formatted === '无规则描述') {
      return `<div class="crowd-logic"><div class="crowd-logic-head">人群包 ${id}</div></div>`;
    }
    const lines = formatted.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    let head;
    let bodyLines;
    if (lines[0].startsWith('人群包')) {
      head = escapeHtml(lines[0]);
      bodyLines = lines.slice(1);
    } else {
      head = `人群包 ${id}：${escapeHtml(lines[0])}`;
      bodyLines = lines.slice(1);
    }
    const body = bodyLines.map(l => `<div class="crowd-logic-line">${escapeHtml(l)}</div>`).join('');
    return `<div class="crowd-logic"><div class="crowd-logic-head">${head}</div>${body}</div>`;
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

  function getReportTouchpoints(res) {
    const cfg = (res && res.cfg) || State.config || {};
    const selected = (cfg.touchpoints || []).filter((tp) => STRATEGY_TOUCHPOINT_OPTIONS.includes(tp));
    // 展示顺序：咚咚 → 短信
    const order = ['咚咚', '短信'];
    return order.filter((tp) => selected.includes(tp));
  }

  function resetReportTouchpointCopy(res) {
    const tps = getReportTouchpoints(res);
    State.reportTouchpointCopy = {};
    tps.forEach((tp) => {
      const def = SEND_CONTENT_DEFAULTS[tp];
      State.reportTouchpointCopy[tp] = def ? { ...def } : null;
    });
  }

  function formatTouchpointCopyContent(text) {
    let escaped = escapeHtml(String(text || ''));
    escaped = escaped.replace(/\r\n|\r|\n/g, '<br>');
    escaped = escaped.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    escaped = escaped.replace(/\b(3\.cn\/[^\s<]+)/g, '<a href="https://$1" target="_blank" rel="noopener">$1</a>');
    return escaped;
  }

  function buildSendContentCardHtml(tp) {
    const item = State.reportTouchpointCopy?.[tp] || SEND_CONTENT_DEFAULTS[tp];
    const body = item ? formatTouchpointCopyContent(item.content) : '暂无文案';
    return `<div class="send-content-card" data-touchpoint-card="${escapeHtml(tp)}">
      <div class="send-content-head">
        <span class="send-content-title">${escapeHtml(touchpointDisplayName(tp))}</span>
      </div>
      <div class="send-content-body">${body}</div>
    </div>`;
  }

  function buildTouchpointCopyBodyHtml(tp, selected) {
    if (!selected) {
      return `<div class="touchpoint-copy-empty" data-touchpoint-body="${escapeHtml(tp)}">暂未添加文案，点击「添加」从文案库选用</div>`;
    }
    return `<div class="touchpoint-copy-selected" data-touchpoint-body="${escapeHtml(tp)}">
      <div class="touchpoint-copy-meta">
        <span class="tp-id">${escapeHtml(selected.id)}</span>
        <span class="tp-name">${escapeHtml(selected.name)}</span>
        <span class="tag tp-tag">${escapeHtml(selected.tag)}</span>
        <span class="tp-format">${escapeHtml(selected.format)}</span>
        <span class="tp-billing">计费 ${escapeHtml(String(selected.billing))} 条</span>
      </div>
      <div class="touchpoint-copy-content">${formatTouchpointCopyContent(selected.content)}</div>
      <button type="button" class="touchpoint-copy-remove" data-touchpoint-remove="${escapeHtml(tp)}">移除</button>
    </div>`;
  }

  function buildTouchpointCopyCardHtml(tp) {
    const selected = State.reportTouchpointCopy?.[tp] || null;
    const btnLabel = selected ? '更换' : '添加';
    return `<div class="touchpoint-copy-card" data-touchpoint-card="${escapeHtml(tp)}">
      <div class="touchpoint-copy-head">
        <span class="touchpoint-copy-title">${escapeHtml(touchpointDisplayName(tp))}</span>
        <button type="button" class="touchpoint-copy-add" data-touchpoint-add="${escapeHtml(tp)}">${btnLabel}</button>
      </div>
      ${buildTouchpointCopyBodyHtml(tp, selected)}
    </div>`;
  }

  function buildTouchpointCopySectionHtml(res) {
    const tps = getReportTouchpoints(res);
    if (!tps.length) return '';
    const cards = tps.map((tp) => buildSendContentCardHtml(tp)).join('');
    return `<section class="touchpoint-copy-section">
      <h2><span class="num">05</span> 发送内容</h2>
      <p class="desc">结合商品、营销场景利益点生成用于投放的内容。</p>
      <div class="send-content-grid">${cards}</div>
    </section>`;
  }

  function buildTouchpointCopyAppendHtml(res) {
    const section = buildTouchpointCopySectionHtml(res);
    if (!section) return '';
    return `<div class="report-touchpoint-append"><style>${PDF_REPORT_CSS}</style><div class="pdf-report">${section}</div></div>`;
  }

  function openTouchpointCopyPicker(channel) {
    if (!channel || !TOUCHPOINT_COPY_PRESETS[channel]) return;
    State.touchpointCopyPickerChannel = channel;
    const title = $('#touchpointCopyModalTitle');
    if (title) title.textContent = '选择' + touchpointDisplayName(channel) + '文案';
    renderTouchpointCopyPickerTable(channel);
    $('#touchpointCopyModal').classList.add('show');
  }

  function closeTouchpointCopyPicker() {
    State.touchpointCopyPickerChannel = null;
    const modal = $('#touchpointCopyModal');
    if (modal) modal.classList.remove('show');
  }

  function renderTouchpointCopyPickerTable(channel) {
    const tbody = $('#touchpointCopyPickerBody');
    if (!tbody) return;
    const presets = TOUCHPOINT_COPY_PRESETS[channel] || [];
    tbody.innerHTML = presets.map(item => {
      const usable = item.status === 'ok';
      const statusHtml = usable
        ? '<span class="tp-pick-status-ok">● 可用</span>'
        : '<span class="tp-pick-status-bad">● 链接失效</span>';
      const rowCls = usable ? 'is-selectable' : 'is-disabled';
      return `<tr class="${rowCls}" data-touchpoint-pick-id="${escapeHtml(item.id)}" data-touchpoint-usable="${usable ? '1' : '0'}">
        <td class="tp-pick-id">${escapeHtml(item.id)}</td>
        <td><div class="tp-pick-name">${escapeHtml(item.name)}</div><span class="tp-pick-tag">${escapeHtml(item.tag)}</span></td>
        <td class="tp-pick-content">${formatTouchpointCopyContent(item.content)}</td>
        <td>${escapeHtml(item.modified)}</td>
        <td>${escapeHtml(String(item.billing))}</td>
        <td>${escapeHtml(item.format)}</td>
        <td>${statusHtml}</td>
        <td>${escapeHtml(item.review)}</td>
        <td>
          <span class="tp-pick-view" aria-hidden="true">👁</span>
          <button type="button" class="tp-pick-use" data-touchpoint-use="${escapeHtml(item.id)}" ${usable ? '' : 'disabled'}>${usable ? '选用' : '不可使用'}</button>
        </td>
      </tr>`;
    }).join('');
  }

  function selectTouchpointCopyPreset(channel, id) {
    const presets = TOUCHPOINT_COPY_PRESETS[channel] || [];
    const item = presets.find(p => p.id === id);
    if (!item || item.status !== 'ok') return;
    if (!State.reportTouchpointCopy) State.reportTouchpointCopy = {};
    State.reportTouchpointCopy[channel] = { ...item };
    refreshTouchpointCopyCard(channel);
    closeTouchpointCopyPicker();
    toast('已选用「' + item.name + '」', 'success');
  }

  function refreshTouchpointCopyCard(tp) {
    const card = document.querySelector(`[data-touchpoint-card="${tp}"]`);
    if (!card) return;
    const selected = State.reportTouchpointCopy?.[tp] || null;
    const btn = card.querySelector('[data-touchpoint-add]');
    if (btn) btn.textContent = selected ? '更换' : '添加';
    const oldBody = card.querySelector('[data-touchpoint-body]');
    const wrap = document.createElement('div');
    wrap.innerHTML = buildTouchpointCopyBodyHtml(tp, selected);
    const newBody = wrap.firstElementChild;
    if (oldBody && newBody) oldBody.replaceWith(newBody);
    wireTouchpointCopyCard(card);
  }

  function wireTouchpointCopyCard(card) {
    if (!card) return;
    const addBtn = card.querySelector('[data-touchpoint-add]');
    if (addBtn) {
      addBtn.addEventListener('click', () => openTouchpointCopyPicker(addBtn.dataset.touchpointAdd));
    }
    const removeBtn = card.querySelector('[data-touchpoint-remove]');
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        const tp = removeBtn.dataset.touchpointRemove;
        if (State.reportTouchpointCopy) State.reportTouchpointCopy[tp] = null;
        refreshTouchpointCopyCard(tp);
      });
    }
  }

  function wireTouchpointCopyModule(container) {
    if (!container) return;
    container.querySelectorAll('[data-touchpoint-card]').forEach(card => wireTouchpointCopyCard(card));
  }

  function bindTouchpointCopyModal() {
    const modal = $('#touchpointCopyModal');
    const closeBtn = $('#touchpointCopyModalClose');
    if (!modal) return;
    if (closeBtn) closeBtn.addEventListener('click', () => closeTouchpointCopyPicker());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeTouchpointCopyPicker();
    });
    const tbody = $('#touchpointCopyPickerBody');
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const channel = State.touchpointCopyPickerChannel;
        if (!channel) return;
        const useBtn = e.target.closest('[data-touchpoint-use]');
        if (useBtn && !useBtn.disabled) {
          selectTouchpointCopyPreset(channel, useBtn.dataset.touchpointUse);
          return;
        }
        const row = e.target.closest('[data-touchpoint-pick-id]');
        if (row && row.dataset.touchpointUsable === '1') {
          selectTouchpointCopyPreset(channel, row.dataset.touchpointPickId);
        }
      });
    }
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
        <col class="col-goal"><col class="col-crowd"><col class="col-touch"><col class="col-strat">
        <col class="col-num"><col class="col-num"><col class="col-num"><col class="col-num">
      </colgroup><thead><tr>
        <th>一级目标</th><th>人群</th><th>触点</th><th>策略结构</th><th>预估投放人数</th><th>预计成功人数</th><th>预算投入</th><th>投入占比</th>
      </tr></thead><tbody>`;
      Object.keys(planByPool).forEach((poolName, poolIdx) => {
        const rows = planByPool[poolName];
        if (poolIdx > 0) {
          html += `<tr class="pool-split-row"><td colspan="8"><div class="pool-split-line"></div></td></tr>`;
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
          html += `<td class="touch-cell">${escapeHtml(resolveReportTouchpoint(s, cfg))}</td>`;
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
      html += `<tr class="plan-total"><td colspan="4">合计</td><td class="plan-num">${fmtInt(planPeopleSum)}</td><td class="plan-num">${fmtInt(planSuccessSum)}</td><td class="plan-num">${totalCostStr}</td><td class="plan-num">${totalShare}</td></tr>`;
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
    html += `</section>`;
    html += buildTouchpointCopySectionHtml(res);
    html += `</div>`;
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
      const w = clampChatSplitWidth(e.clientX - getSidebarWidth());
      root.style.setProperty('--chat-split-width', w + 'px');
    });

    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      resizer.classList.remove('active');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      syncReportSplitLayout();
      updateDialogDockHeight();
    });
  }

  // -----------------------------------------------------------------
  // 17. 侧边栏导航（最近任务 + 资产库）
  // -----------------------------------------------------------------
  const RECENT_TASKS_SEED = [
    { id: 'rt1', title: '达霏欣非大促投放策略规划', time: '2026-08-25 22:24' },
    { id: 'rt2', title: '达霏欣 vs 蔓迪 竞品学习策略包', time: '2026-08-24 18:06' },
    { id: 'rt3', title: '店铺对比行业的 GMV 增长趋势', time: '2026-08-22 11:40' }
  ];

  function formatRecentTaskTime(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return String(date || '');
    const pad = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function loadRecentTasks() {
    try {
      const raw = localStorage.getItem('dafeixin_recent_tasks');
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.length) return list.slice(0, 20);
      }
    } catch (e) { /* ignore */ }
    return RECENT_TASKS_SEED.slice();
  }

  function saveRecentTasks(list) {
    try {
      localStorage.setItem('dafeixin_recent_tasks', JSON.stringify((list || []).slice(0, 20)));
    } catch (e) { /* ignore */ }
  }

  function pushRecentTask(title) {
    if (!title || State.skipRecentTaskPush) return;
    const list = loadRecentTasks().filter(t => t.title !== title);
    list.unshift({
      id: 'rt_' + Date.now(),
      title: String(title).slice(0, 48),
      time: formatRecentTaskTime(new Date())
    });
    saveRecentTasks(list);
    renderRecentTasks(list[0].id);
  }

  function classifyRecentTask(title) {
    const t = String(title || '');
    if (/投后复盘|复盘分析/.test(t)) return 'review';
    if (/一键投放/.test(t)) return 'launch-done';
    if (/策略规划|策略包|投放策略/.test(t)) return 'strategy';
    return 'generic';
  }

  function applyPresetForRestore(key) {
    if (!key || !PRESET_REPORTS[key]) return false;
    State.presetDataset = key;
    State.config = JSON.parse(JSON.stringify(PRESET_REPORTS[key].config));
    State.configApplied = true;
    renderPresetChip();
    renderConfigChip();
    return true;
  }

  function resetChatSessionShell() {
    State.pipelineRunning = false;
    State.strategyConfigPending = false;
    State.roiClarifyActive = false;
    State.clarifyActive = false;
    State.pipelinePanel = null;
    State.strategyExpertActive = false;
    closeStrategyExpertMode();
    resetClarifyFlow();
    State.chatMode = false;
    undockDialog();
    const stream = $('#chatStream');
    if (stream) stream.innerHTML = '';
  }

  function appendRestoredStrategyChat(userText) {
    appendUserMsg(userText || '请帮我制定达霏欣非大促节点的营销策略规划');
    const wrap = document.createElement('div');
    wrap.className = 'agent-reply';
    wrap.innerHTML = `
      <div class="agent-reply-head">
        <div class="brand-mark">营销</div>
        <div class="agent-reply-name">营销数字员工</div>
      </div>
      <div class="agent-reply-body">
        ${buildStatusFoldHtml({
          phase: 'done',
          summaryText: '已完成 7s',
          collapsed: true,
          bodyHtml: '<p class="status-fold-desc">信息已确认，开始为您生成策略方案…</p>'
        })}
      </div>
    `;
    $('#chatStream').appendChild(wrap);
    bindStatusFold(wrap);
    return wrap.querySelector('.agent-reply-body');
  }

  function buildRestoredStrategyResult() {
    const key = State.presetDataset || matchPresetFromConfig(State.config) || 'dafeixin';
    return {
      presetDataset: PRESET_REPORTS[key] ? key : 'dafeixin',
      cfg: JSON.parse(JSON.stringify(State.config || PRESET_REPORTS.dafeixin.config))
    };
  }

  function restoreStrategyPlanningTask(opts) {
    opts = opts || {};
    applyPresetForRestore('dafeixin');
    State.reportDone = true;
    State.reviewDelivered = false;
    State.launchPhase = opts.launchDone ? 'done' : 'idle';
    State.currentExpert = 'strategy';

    showHomeWorkspace();
    setSidebarEntryActive('new-task');
    resetChatSessionShell();
    dockDialog();

    const cfg = State.config || {};
    const shop = shopShortName(cfg.target) || '达霏欣';
    const timing = cfg.timing || '非大促节点';
    const replyBody = appendRestoredStrategyChat(`请帮我制定${shop}${timing}的营销策略规划`);
    const res = buildRestoredStrategyResult();
    resetReportTouchpointCopy(res);
    appendProductCard(res, replyBody);
    if (opts.launchDone) State.launchPhase = 'done';
    syncChatLaunchButtonState();
    openInlineReport(res);
  }

  function restoreReviewTask() {
    applyPresetForRestore('dafeixin');
    State.reportDone = true;
    State.launchPhase = 'done';
    State.currentExpert = 'strategy';

    showHomeWorkspace();
    setSidebarEntryActive('new-task');
    resetChatSessionShell();
    dockDialog();

    appendUserMsg('查看投后复盘');
    State.skipRecentTaskPush = true;
    deliverReviewReport(buildReviewResult());
    State.skipRecentTaskPush = false;
  }

  function restoreGenericRecentTask(task) {
    clearPresetDataset();
    State.reportDone = false;
    State.launchPhase = 'idle';
    State.reviewDelivered = false;
    State.lastReportResult = null;
    closeInlineReport();

    showHomeWorkspace();
    setSidebarEntryActive('new-task');
    resetChatSessionShell();
    dockDialog();

    appendUserMsg(task.title);
    appendBotText('已恢复该任务上下文。如需继续，请在下方输入补充说明。');
  }

  function openRecentTask(task) {
    if (!task) return;
    if (!ensureLoggedIn('请先登录后再打开任务')) return;

    const kind = classifyRecentTask(task.title);
    if (kind === 'review') restoreReviewTask();
    else if (kind === 'launch-done') restoreStrategyPlanningTask({ launchDone: true });
    else if (kind === 'strategy') restoreStrategyPlanningTask({ launchDone: false });
    else restoreGenericRecentTask(task);

    toast('已打开任务：' + task.title);
    scrollChat();
  }

  function renderRecentTasks(activeId) {
    const box = $('#recentTasksList');
    if (!box) return;
    const list = loadRecentTasks();
    if (!list.length) {
      box.innerHTML = '<div class="recent-tasks-hint" style="padding:8px 10px">暂无最近任务</div>';
      return;
    }
    box.innerHTML = list.map((t, i) => `
      <div class="recent-task-item${(activeId ? t.id === activeId : i === 0) ? ' active' : ''}" data-task-id="${escapeHtml(t.id)}" title="${escapeHtml(t.title)}">
        <div class="recent-task-title">${escapeHtml(t.title)}</div>
        <div class="recent-task-time">${escapeHtml(t.time)}</div>
      </div>
    `).join('');
    box.querySelectorAll('.recent-task-item').forEach(el => {
      el.onclick = () => {
        const id = el.dataset.taskId;
        const task = loadRecentTasks().find((t) => t.id === id);
        if (!task) return;
        box.querySelectorAll('.recent-task-item').forEach(x => x.classList.remove('active'));
        el.classList.add('active');
        openRecentTask(task);
      };
    });
  }

  function bindSidebarNav() {
    renderRecentTasks();

    const sidebar = $('#appSidebar');
    const app = document.querySelector('.app');
    const toggleBtn = $('#sidebarToggle');
    const brandHome = $('#brandHome');
    const loginBtn = $('#sidebarLoginBtn');
    const userBtn = $('#sidebarUserBtn');
    const userMenu = $('#sidebarUserMenu');
    const logoutBtn = $('#sidebarLogoutBtn');
    const recentTasks = $('#recentTasks');

    function readStoredBool(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === '1' || raw === 'true') return true;
        if (raw === '0' || raw === 'false') return false;
      } catch (e) { /* ignore */ }
      return fallback;
    }

    function writeStoredBool(key, value) {
      try {
        localStorage.setItem(key, value ? '1' : '0');
      } catch (e) { /* ignore */ }
    }

    function closeUserMenu() {
      if (!userBtn || !userMenu) return;
      userBtn.classList.remove('is-open');
      userBtn.setAttribute('aria-expanded', 'false');
      userMenu.classList.remove('show');
    }

    function setLoggedIn(loggedIn, opts) {
      opts = opts || {};
      State.loggedIn = !!loggedIn;
      if (sidebar) sidebar.classList.toggle('is-logged-in', State.loggedIn);
      if (recentTasks) recentTasks.classList.toggle('is-hidden-auth', !State.loggedIn);
      closeUserMenu();
      writeStoredBool('dafeixin_logged_in', State.loggedIn);
      if (opts.toast) {
        toast(State.loggedIn ? '已登录' : '已退出登录', State.loggedIn ? 'success' : undefined);
      }
    }

    // ---- 登录弹窗（演示） ----
    const loginModal = $('#loginModal');
    const loginForm = $('#loginForm');
    const loginAccount = $('#loginAccount');
    const loginPassword = $('#loginPassword');
    const loginError = $('#loginFormError');
    const loginSubmitBtn = $('#loginSubmitBtn');
    let loginBusy = false;

    function openLoginModal() {
      if (!loginModal) return;
      if (loginError) {
        loginError.classList.remove('show');
        loginError.textContent = '';
      }
      if (loginAccount) loginAccount.value = '';
      if (loginPassword) loginPassword.value = '';
      if (loginSubmitBtn) {
        loginSubmitBtn.disabled = false;
        loginSubmitBtn.textContent = '登录';
      }
      loginBusy = false;
      loginModal.classList.add('show');
      setTimeout(() => loginAccount && loginAccount.focus(), 40);
    }

    function closeLoginModal() {
      if (!loginModal) return;
      loginModal.classList.remove('show');
      loginBusy = false;
      if (loginSubmitBtn) {
        loginSubmitBtn.disabled = false;
        loginSubmitBtn.textContent = '登录';
      }
    }

    function simulateLogin(account) {
      if (loginBusy) return;
      const name = String(account || '').trim();
      if (!name) {
        if (loginError) {
          loginError.textContent = '请输入账号';
          loginError.classList.add('show');
        }
        loginAccount && loginAccount.focus();
        return;
      }
      if (loginError) loginError.classList.remove('show');
      loginBusy = true;
      if (loginSubmitBtn) {
        loginSubmitBtn.disabled = true;
        loginSubmitBtn.textContent = '登录中…';
      }
      setTimeout(() => {
        // 演示：更新侧栏用户展示
        const avatar = sidebar && sidebar.querySelector('.sidebar-user .user-avatar');
        const userName = sidebar && sidebar.querySelector('.sidebar-user .user-name');
        const display = name.length > 8 ? name.slice(0, 8) + '…' : name;
        const initial = (name[0] || '林').toUpperCase();
        if (avatar) avatar.textContent = /[\u4e00-\u9fff]/.test(name[0]) ? name[0] : initial;
        if (userName) userName.textContent = display;
        if (userBtn) userBtn.title = display;
        closeLoginModal();
        setLoggedIn(true, { toast: true });
      }, 900);
    }

    function setSidebarCollapsed(collapsed, opts) {
      opts = opts || {};
      State.sidebarCollapsed = !!collapsed;
      if (sidebar) sidebar.classList.toggle('is-collapsed', State.sidebarCollapsed);
      if (app) app.classList.toggle('sidebar-collapsed', State.sidebarCollapsed);
      if (toggleBtn) {
        toggleBtn.title = State.sidebarCollapsed ? '展开侧边栏' : '收起侧边栏';
        toggleBtn.setAttribute('aria-label', toggleBtn.title);
        toggleBtn.setAttribute('aria-expanded', State.sidebarCollapsed ? 'false' : 'true');
      }
      if (State.sidebarCollapsed) {
        const assetsNav = $('#assetsNavItem');
        if (assetsNav) assetsNav.classList.remove('expanded');
        closeUserMenu();
      }
      writeStoredBool('dafeixin_sidebar_collapsed', State.sidebarCollapsed);
      if (State.reportSplitOpen) syncReportSplitLayout();
      if ($('#mainContent')?.classList.contains('dialog-docked')) {
        try { updateDialogDockHeight(); } catch (e) { /* ignore */ }
      }
    }

    // 初始态：默认已登录、侧栏展开；可用 localStorage 记忆
    setLoggedIn(readStoredBool('dafeixin_logged_in', true));
    setSidebarCollapsed(readStoredBool('dafeixin_sidebar_collapsed', false));

    if (brandHome) {
      brandHome.onclick = () => switchToHome();
    }

    if (toggleBtn) {
      toggleBtn.onclick = (e) => {
        e.stopPropagation();
        e.preventDefault();
        setSidebarCollapsed(!State.sidebarCollapsed);
      };
    }

    if (loginBtn) {
      loginBtn.onclick = () => openLoginModal();
    }

    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        simulateLogin(loginAccount && loginAccount.value);
      });
    }
    $('#loginModalClose')?.addEventListener('click', closeLoginModal);
    $('#loginCancelBtn')?.addEventListener('click', closeLoginModal);
    if (loginModal) {
      loginModal.addEventListener('click', (e) => {
        if (e.target === loginModal && !loginBusy) closeLoginModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (loginModal && loginModal.classList.contains('show') && !loginBusy) closeLoginModal();
    });

    if (userBtn) {
      userBtn.onclick = (e) => {
        e.stopPropagation();
        const open = !userMenu.classList.contains('show');
        userBtn.classList.toggle('is-open', open);
        userBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        userMenu.classList.toggle('show', open);
      };
    }

    if (logoutBtn) {
      logoutBtn.onclick = (e) => {
        e.stopPropagation();
        setLoggedIn(false, { toast: true });
      };
    }

    document.addEventListener('click', (e) => {
      if (!userMenu || !userMenu.classList.contains('show')) return;
      if (sidebarAuthContains(e.target)) return;
      closeUserMenu();
    });

    function sidebarAuthContains(node) {
      const auth = $('#sidebarAuth');
      return auth && node && auth.contains(node);
    }

  }

  // -----------------------------------------------------------------
  // 18. 初始化
  // -----------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    bindExperts();
    bindLandingExperts();
    bindTemplates();
    bindAttachMenu();
    bindSuperInputTags();
    bindPresetChip();
    bindConfigChip();
    bindLearnModal();
    bindAssets();
    bindTouchpointCopyModal();
    bindCategoryPickerModal();
    bindLaunchConfirmModal();
    bindAutoComplete();
    bindSidebarNav();
    bindSplitOverlay();
    bindReportIframeAutoHeight();
    ensureLearnHistorySeed();
    renderHubPanels();
    // 默认落地：对话首页（欢迎语 / 模式 Tab / 输入框 / 专家模块）
    showHomeWorkspace();
    setSidebarEntryActive('new-task');

    window.addEventListener('resize', () => {
      if (State.reportSplitOpen) syncReportSplitLayout();
      if ($('#mainContent')?.classList.contains('dialog-docked')) updateDialogDockHeight();
    });

    $('#sendBtn').onclick = () => runStrategyFlow();
    // 允许 Ctrl/Cmd + Enter 发送
    $('#nlInput').addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        runStrategyFlow();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isStrategyExpertActive()) closeStrategyExpertMode();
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
      if (!e || !e.data) return;
      if (e.data.type === 'wb-launch-start') {
        handleReportLaunchRequest();
        return;
      }
      if (e.data.type !== 'wb-report-height') return;
      const h = parseInt(e.data.height, 10);
      if (!h || !isFinite(h)) return;
      // 优先更新消息来源 iframe，避免多分栏互相覆盖
      let target = null;
      try {
        document.querySelectorAll('iframe[data-resizable]').forEach((f) => {
          if (f.contentWindow === e.source) target = f;
        });
      } catch (err) { /* ignore */ }
      if (target) syncReportIframeHeight(target, h);
      else {
        document.querySelectorAll('iframe[data-resizable]').forEach((f) => {
          syncReportIframeHeight(f, h);
        });
      }
    });
  }

  // 暴露到 window
  window.__STATE__ = State;
  window.__ANALYZE__ = analyze;
  window.__loadSample__ = loadSampleData;
  window.__openLearnInline__ = openStrategyExpertMode;
  window.__runStrategyFlow__ = runStrategyFlow;
})();
