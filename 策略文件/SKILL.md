# 营销策略三级聚类筛选与组装逻辑

## 概述

本 Skill 描述「超级营销数字员工」分析引擎中，从**三级策略聚类（tag3）**到**最终策略池组装**的完整筛选与组装逻辑。该逻辑用于从品牌历史策略数据中，自动识别可执行的投放策略，并按预算分配给出投放方案。

## 前置条件

### 数据格式
输入为 Excel（无表头，42 列），每条记录至少包含以下字段：

| 字段 | 含义 |
|------|------|
| `shop_alias` | 店铺别名（目标/竞店标识） |
| `timing` | 时机（大促节点/非大促节点） |
| `tag1` | 一级标签（促转/拉新/老客/定向场景） |
| `tag2` | 二级标签 |
| `tag3` | 三级标签（**聚类键**） |
| `crowd_desc` | 人群描述（用于指纹去重） |
| `crowd_count` | 人群包规模（预算上限依据） |
| `exp_sent` | 实验组发送人数 |
| `exp_paid` | 实验组付费人数 |
| `exp_conv` | 实验组转化率 |
| `ctrl_size` | 对照组人数 |
| `inc_conv` | 增量转化率 |

### 常量配置

```python
SMS_PRICE = 0.23        # 短信单价 元/条
EXP_MIN = 1000          # 实验发送最小人数
CTRL_MIN = 1000         # 有效 AB 对照组最小人数
TOL = 0.0002            # 基本持平容差（0.02 个百分点）
MAX_STRATS_PER_SIDE = 5 # 每侧最多保留 5 条策略
MAX_STRATS_PER_POOL = 8 # 每池最多入选 8 条策略
```

## 核心流程（8 步）

```
原始数据
  → ① 标签完整性过滤
  → ② 品类过滤（手机 / 油烟机）
  → ③ 基础过滤（exp_sent ≥ 1000 + 时机匹配）
  → ④ 按 tag3 三级聚类
  → ⑤ 5 分类判断（人有我优/弱/无/有/持平）
  → ⑥ 优秀/较差策略筛选 + 指纹去重
  → ⑦ 模块构建（exec_side / expl_side）
  → ⑧ 池级全局贪心组装（按增量降序 → 转化率降序）
  → 输出：带预算分配的投放策略列表
```

---

## 步骤详解

### 步骤 ④：三级聚类（tag3 Grouping）

按 `tag3` 字段将数据分组，每组内部再按店铺拆分为 **目标店** 和 **竞店** 两侧：

```python
by_tag3 = defaultdict(lambda: {'tag3': None, 'target_rows': [], 'comp_rows': []})
for r in base_rows:
    k = r['tag3']
    by_tag3[k]['tag3'] = k
    if r['shop_alias'] == target_shop:
        by_tag3[k]['target_rows'].append(r)
    else:
        by_tag3[k]['comp_rows'].append(r)
```

**关键**：`tag3` 是策略的最细粒度标识，如 `促转-店铺高潜-实时浏览`、`拉新-竞品摇摆`。

---

### 步骤 ⑤：5 分类判断（classify）

对每个 tag3 组，比较目标店 vs 竞店的**加权整体转化率**，得出 5 类定位：

```python
def overall(rows):
    sent = sum(r['exp_sent'] for r in rows if 有效数值)
    paid = sum(r['exp_paid'] for r in rows if 有效数值)
    return paid/sent if sent > 0 else None

t_conv = overall(target_rows)
c_conv = overall(comp_rows)

if has_t and not has_c:      → ('人无我有', '巩固-人无我有')
if not has_t and has_c:      → ('人有我无', '补齐-人有我无')
if t_conv is None or c_conv is None: → ('基本持平', '巩固-基本持平')
d = t_conv - c_conv
if d > TOL:                  → ('人有我优', '巩固-人有我优')
if d < -TOL:                 → ('人有我弱', '优化-人有我弱')
else:                        → ('基本持平', '巩固-基本持平')
```

**加权逻辑**：同 tag3 下所有记录按 `exp_sent` 加权合并计算整体转化率，而非单条比较。

**多竞店处理**：竞店数据按 `shop_alias` 分组，分别计算每家竞店的整体转化率，取范围 `(min, max)` 展示。

---

### 步骤 ⑥：优秀/较差策略筛选 + 指纹去重

#### 6.1 有效 AB 判定

```python
def is_valid_ab(r):
    return (exp_sent >= 1000 and ctrl_size >= 1000 and inc_conv 为有效数值)
```

#### 6.2 优秀策略筛选（pick_excellent）

**条件**：
1. `exp_sent >= 1000`
2. `exp_conv` 为有效数值
3. `exp_conv > bench`（高于基准）
4. 若有效 AB，则 `inc_conv >= 0`

**排序**（三级优先级）：
1. **tier 0**：有效 AB 且 `inc_conv > 0`（最优先）
2. **tier 1**：有效 AB 且 `inc_conv == 0`
3. **tier 2**：无有效 AB

同 tier 内按：`inc_conv` 降序 → `exp_conv` 降序 → `exp_sent` 降序

**指纹去重**：
```python
def fingerprint(r):
    # 基于 crowd_desc 的结构化识别
    # 提取：A/B/C/D 组合集类型 + 参数阈值
    # 例："EX_A|INT_C|PARAM:大于等于1+大于等于1"
```

排序后逐条检查 `fingerprint`，已出现的跳过，每侧最多保留 5 条。

**v8 新增 - 边际检测**：
```python
margin_pct = (exp_conv - bench) / bench * 100
is_marginal = margin_pct < 5   # "刚过线"标记
```

#### 6.3 较差策略筛选（pick_poor）

用于"为什么"解释部分，展示对照组的弱策略：
- 若优秀策略有有效 AB，筛选 `inc_conv < min(优秀.inc_conv)` 的
- 否则筛选 `exp_conv < min(优秀.exp_conv)` 的
- 同样经过指纹去重，最多 5 条

---

### 步骤 ⑦：模块构建（build_module）

每个 tag3 组构建一个模块，决定**执行侧**（exec_side）和**解释侧**（expl_side）：

| 分类 | exec_side（执行） | expl_side（解释） |
|------|------------------|------------------|
| 人有我优 | 目标店优秀策略 | 竞店较差策略 |
| 人有我弱 | 竞店优秀策略 | 目标店较差策略 |
| 人无我有 | 目标店优秀策略 | [] |
| 人有我无 | 竞店优秀策略 | [] |
| 基本持平 | 目标店优秀策略 | 竞店优秀策略 |

**候选分计算**（candidate_score，用于展示排序）：
```python
if 有效 AB:
    base = 70 + max(0, inc_conv * 1000)
elif 有 exp_conv:
    base = 50 + min(40, exp_conv * 1000)
candidate_score = max(0, min(100, base + action_score - 排名序号))
# action_score: 人有我优=10, 人有我弱=8, 人无我有=7, 人有我无=6, 持平=5
```

**module_score**：取 exec_side 第一条的 candidate_score（v8 已砍掉水位差加成）。

---

### 步骤 ⑧：池级全局贪心组装（v8 核心变更）

#### 8.1 策略池匹配

根据配置的策略池（如 `促转 70% + 竞品拉新 30%`），用 `target_match()` 函数判断每条数据属于哪个池：

```python
def target_match(pool_type):
    if pool_type == '促转': return tag1 == '促转'
    if pool_type == '拉新': return tag1 == '拉新'
    if pool_type == '竞品拉新': return tag1 == '拉新' and tag2.startswith('拉新-竞品')
    # ... 其他 pool_type 同理
```

#### 8.2 全局拍平与排序

**不再按 module 分块入选**，而是把所有 module 的 exec_side 策略全部拍平到一个池级候选池，然后**全局排序**：

```python
def _sort_key(c):
    s = c['strategy']
    inc = s.get('inc_conv') if 有效数值 else None
    exp = s.get('exp_conv') if 有效数值 else 0
    sent = s.get('exp_sent') if 有效数值 else 0
    cid = s.get('crowd_id') if 不为 None else 0
    return (
        0 if inc is not None else 1,   # 有 AB 的排前
        -(inc or 0),                    # 增量降序
        -exp,                           # 转化率降序
        -sent,                          # 实验发送降序
        cid,                            # 稳定兜底
    )

pool_cands.sort(key=_sort_key)
pool_cands = pool_cands[:MAX_STRATS_PER_POOL]  # 每池最多 8 条
```

#### 8.3 上限人数计算（max_people）

**原则**："之前用了多少钱现在就用多少" → 用人群包真实规模 `crowd_count` 作为上限。

```python
CAT_DISCOUNT = {
    '人有我优': 1.0,   # 自家强，不打折
    '人无我有': 0.9,   # 自家独有
    '基本持平': 0.7,
    '人有我弱': 0.6,   # 抄的，水分大
    '人有我无': 0.5,   # 新尝试，风险大
}

# 基础上限
crowd = strategy.get('crowd_count')
sent = strategy.get('exp_sent')
if crowd > 0:
    base_cap = int(crowd)
elif sent > 0:
    base_cap = int(sent * 5)  # 兜底：实验量的 5 倍
else:
    base_cap = int(target_count * 0.5)  # 双兜底

# 按分类打折
max_people = int(base_cap * CAT_DISCOUNT[category])
```

#### 8.4 贪心填充

按排序结果逐条分配预算，剩多少吃多少：

```python
remaining = target_count  # 该池的目标人数
for c in pool_cands:
    if remaining <= 0:
        c['selected'] = False
        c['final_people'] = 0
        continue
    take = min(c['max_people'], remaining)
    c['final_people'] = take
    c['_alloc_money'] = take * SMS_PRICE
    remaining -= take
```

**输出字段**：
- `final_people`：实际分配人数
- `_alloc_money`：实际分配金额
- `gap`：剩余未分配人数

---

## 完整数据流示例

```
输入：196 条原始记录
  → 标签完整：98 条（油烟机）
  → 基础过滤：52 条（大促 + exp_sent ≥ 1000）
  → 目标店铺：29 条（方太）
  → tag3 聚类：5 个三级策略模块
    → 促转-店铺高潜-实时浏览（人有我优）
    → 促转-店铺高潜-加购（人有我弱）
    → 拉新-竞品摇摆（人有我优）
    → 拉新-收藏（人无我有）
    → ...
  → 每模块 pick_excellent → 指纹去重 → 5 分类判断
  → 池级全局排序（增量降序 → 转化率降序）
  → 贪心填充（max_people = crowd_count × discount）
  → 输出：促转 3 条 + 拉新 2 条，总覆盖 101,390 人
```

## 关键设计决策

1. **为什么用 crowd_count 而不是 exp_sent 做上限？**
   - 用户原话："之前用了多少钱现在就用多少"。`crowd_count` 是人群包的真实规模，`exp_sent` 只是实验样本量。

2. **为什么要有 CAT_DISCOUNT？**
   - 防止"人有我无"（全新尝试）或"人有我弱"（抄竞店）的策略因为 crowd_count 大而吃掉过多预算，优先保障"人有我优"的强策略。

3. **为什么全局排序而不是按 module 排序？**
   - 用户明确纠正：要回到一级池（如促转），把该池下所有优秀策略按增量降序统一排序，而不是每个 module 单独取 top。

4. **为什么 fingerprint 去重在 pick_excellent 内部做？**
   - 保证同一人群规则的不同实验记录只保留一条最优的，避免重复推荐。

## 版本历史

- **v8**（当前）：池级全局贪心组装 + crowd_count 上限 + CAT_DISCOUNT + 边际检测
- **v7**：module_score 卡入选 + 按 module 分别排序
- **v6 及以前**：早期实验版本
