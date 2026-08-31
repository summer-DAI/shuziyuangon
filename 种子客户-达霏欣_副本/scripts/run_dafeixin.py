#!/usr/bin/env python3
"""达霏欣营销策略规划：过滤 → ROI 预期诊断 → 店铺诊断 → 策略组装 → Word/Markdown。

只读本文件夹内的原始数据与规则文档，不改动原始 xlsx。
"""
from __future__ import annotations

import calendar
import html
import json
import math
import re
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "达霏欣种子客户验证原始数据（不要动）（要动就创建副本！！）.xlsx"
DATA = ROOT / "data" / "达霏欣_已过滤_工作副本.xlsx"
OUT_MD = ROOT / "reports" / "达霏欣营销策略规划.md"
OUT_DOCX = ROOT / "reports" / "达霏欣营销策略规划.docx"
OUT_DOCX_V1 = ROOT / "reports" / "达霏欣营销策略规划_初版.docx"
OUT_XLSX = ROOT / "reports" / "达霏欣策略候选表.xlsx"
OUT_JSON = ROOT / "reports" / "dafeixin_result.json"
OUT_HTML_DEMO = ROOT / "demo" / "reports" / "dafeixin.html"
OUT_HTML = ROOT / "reports" / "达霏欣.html"

SMS_PRICE = 0.23
SUCCESS_RATE = 0.3
EXP_MIN = 1000
MIN_ROI_STORE_SAMPLES = 10  # 本店有效投放记录低于此数时，由 W1/W3 扩窗至 W6
CTRL_MIN = 1000
TOL = 0.0002
MAX_MODULES_PER_POOL = 5
MAX_STRATS_PER_SIDE = 5
PLACEHOLDER = 209
EST_CONV_DISCOUNT_04 = 0.8
K_OWN = 1.0
K_RIVAL = 0.8
ACTION_SORT = {"优化投放": 0, "补齐投放": 0, "保持投放": 1, "测试投放": 2}

CFG = {
    "target": "达霏欣京东自营旗舰店",
    "competitors": ["蔓迪京东自营旗舰店", "蔓迪洗护京东自营旗舰店"],
    "timing": "非大促节点",
    "campaign_start": date(2026, 8, 15),
    "campaign_end": date(2026, 9, 16),  # [S, E) 含 9/15
    "budget": 20000.0,
    "pools": [
        {"type": "拉新", "ratio": 80, "budget": 16000.0},
        {"type": "促转", "ratio": 20, "budget": 4000.0},
    ],
    "r_target": 15.0,
    "allow_touch": {"短信", "文本短信", "富媒体咚咚"},
    "category_filter": None,  # 全店，不按品类收窄
    "industry_note": "行业包含达霏欣京东自营旗舰店、蔓迪京东自营旗舰店、蔓迪洗护京东自营旗舰店。当前数据仅覆盖本店与竞店，按本店+竞店全部可用记录、与本店/竞店同一窗口成本加权。",
    "sku": "100027803875",
    "aov_sku": 329.0,  # 用户确认的主推商品客单价，用于投放前 ROI 测算
    "round1": True,
    # 抽象圈选/排除：对齐《圈选排除公式 Final》PDF（无槽位空格；多组合集用；；排除用、）
    "user_struct_overrides": {
        "拉新-竞品摇摆-浏览用户": {
            "include": "近3日竞店品牌浏览≥1",
            "exclude": "近30日脱发白发、海外皮肤用药品类付款≥1",
        },
        "拉新-竞品摇摆-加购用户": {
            "include": "近7日竞店品牌加购≥1",
            "exclude": "近30日脱发白发、海外皮肤用药品类付款≥1",
        },
        "拉新-品类摇摆-浏览用户": {
            "include": "近180日本店付款≥1且≤1；近7日其他皮肤病、头皮屑、脱发白发品类加购≥1或近7日其他皮肤病、脱发白发、头皮屑品类浏览≥1",
            "exclude": "近15日外呼/咚咚/短信已触达、近720日竞店付款≥1",
        },
        "拉新-搜索词-竞品词搜索": {
            "include": "近7日搜索词(生发/脱发/米诺地尔/米诺)搜索≥5",
            "exclude": "近7日外呼/咚咚/短信已触达、近30日脱发白发品类付款≥1",
        },
        "促转-品牌高潜-浏览用户": {
            "include": "近30日关联品牌、竞店品牌浏览≥1且近30日本店品牌浏览≥1",
            "exclude": "—",
        },
        "促转-店铺高潜-浏览用户": {
            "include": "近1日主推商品(sku)加购≥1或近1日主推商品(sku)浏览≥2",
            "exclude": "近720日本店付款≥1、近15日外呼/咚咚/短信已触达",
        },
    },
    "user_people": {
        "拉新-竞品摇摆-浏览用户": 93980,
        "拉新-竞品摇摆-加购用户": 18890,
        "拉新-品类摇摆-浏览用户": 63090,
        "拉新-搜索词-竞品词搜索": 7940,
        "促转-品牌高潜-浏览用户": 59690,
        "促转-店铺高潜-浏览用户": 4030,
    },
}

FONT = "微软雅黑"
C_TEXT = "0F172A"
C_MUTE = "6B7280"
C_SOFT = "4B5563"
C_PRIMARY = "4F46E5"
C_KEEP_FG = "047857"
C_FILL_FG = "C2410C"
C_TEST_FG = "0369A1"
C_OWN_FG = "4338CA"
C_RIVAL_FG = "9D174D"


def is_num(v):
    return v is not None and isinstance(v, (int, float)) and math.isfinite(v)


def parse_num(v, placeholder=False):
    if v is None or v == "":
        return None
    if isinstance(v, str):
        s = v.strip().replace(",", "")
        if not s:
            return None
        try:
            n = float(s)
        except ValueError:
            return None
    else:
        try:
            n = float(v)
        except (TypeError, ValueError):
            return None
        if not math.isfinite(n):
            return None
    if placeholder and n == PLACEHOLDER:
        return None
    return n


def parse_date(v):
    if v is None:
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    s = str(v).strip()[:10]
    try:
        return datetime.strptime(s, "%Y-%m-%d").date()
    except ValueError:
        return None


def add_months(d: date, months: int) -> date:
    y = d.year
    m = d.month + months
    while m <= 0:
        m += 12
        y -= 1
    while m > 12:
        m -= 12
        y += 1
    day = min(d.day, calendar.monthrange(y, m)[1])
    return date(y, m, day)


def pct(v, d=2):
    if not is_num(v):
        return "—"
    return f"{v * 100:.{d}f}%"


def fmt_int(v):
    if not is_num(v):
        return "—"
    return f"{int(round(v)):,}"


def fmt_money(v):
    if not is_num(v):
        return "—"
    n = float(v)
    if n >= 10000:
        s = f"{n / 10000:.1f}".rstrip("0").rstrip(".")
        return f"{s} 万元"
    return f"{n:,.0f} 元"


def fmt_roi(v, d=1):
    if not is_num(v):
        return "—"
    return f"{v:.{d}f}"


def infer_tag1(tag1, tag2):
    if tag1 and "无法判断" not in str(tag1):
        return str(tag1).strip()
    t2 = str(tag2 or "")
    for prefix in ("促转", "拉新", "老客", "常规", "定向场景"):
        if t2.startswith(prefix):
            return prefix
    return None


def norm_timing(t):
    if not t:
        return None
    return "非大促节点" if "非大促" in str(t) else "大促节点"


def in_window(d, start, end):
    return d is not None and start <= d < end


def hit_category(r, cat_filter):
    if not cat_filter:
        return True
    keys = cat_filter if isinstance(cat_filter, (list, tuple, set)) else [cat_filter]
    keys = {str(k).strip() for k in keys if k}
    return str(r.get("cat3") or "").strip() in keys


def load_raw(path: Path):
    wb = load_workbook(path, read_only=True, data_only=True)
    ws = wb.active
    headers = [h for h in next(ws.iter_rows(max_row=1, values_only=True))]
    idx = {h: i for i, h in enumerate(headers)}
    rows = []
    empty = 0
    for row in ws.iter_rows(min_row=2, values_only=True):
        shop = row[idx["shop_name"]]
        if not shop:
            empty += 1
            if empty > 30:
                break
            continue
        empty = 0
        rec = {
            "shop_name": str(shop).strip(),
            "touch": str(row[idx["触达渠道"]] or "").strip(),
            "timing_raw": row[idx["时机"]],
            "date": parse_date(row[idx["投放日期"]]),
            "task_id": row[idx["task_id"]],
            "crowd_id": row[idx["人群包id"]],
            "crowd_desc": str(row[idx["人群描述"]] or "").strip(),
            "crowd_count": parse_num(row[idx["人群数量"]]),
            "tag1": infer_tag1(row[idx["策略一级标签"]], row[idx["策略二级标签"]]),
            "tag2": str(row[idx["策略二级标签"]]).strip() if row[idx["策略二级标签"]] else None,
            "tag3": str(row[idx["策略三级标签"]]).strip() if row[idx["策略三级标签"]] else None,
            "cat1": row[idx["策略一级品类"]],
            "cat2": row[idx["策略二级品类"]],
            "cat3": row[idx["策略三级品类"]],
            "exp_cost": parse_num(row[idx["实验组成本"]]),
            "exp_sent": parse_num(row[idx["实验组成功发送人数"]]),
            "exp_paid": parse_num(row[idx["实验组付费人数"]]),
            "exp_gmv": parse_num(row[idx["实验组gmv"]]),
            "exp_roi": parse_num(row[idx["实验组ROI"]]),
            "exp_conv": parse_num(row[idx["实验组转化率"]]),
            "ctrl_size": parse_num(row[idx["对照组人数"]], placeholder=True),
            "ctrl_paid": parse_num(row[idx["对照组付费人数"]], placeholder=True),
            "inc_conv": parse_num(row[idx["增量转化率"]], placeholder=True),
        }
        rec["_timing"] = norm_timing(rec["timing_raw"])
        if rec["exp_conv"] is None and is_num(rec["exp_sent"]) and rec["exp_sent"] > 0 and is_num(rec["exp_paid"]):
            rec["exp_conv"] = rec["exp_paid"] / rec["exp_sent"]
        rows.append(rec)
    wb.close()
    return rows, headers


def filter_stats(raw):
    allow = CFG["allow_touch"]
    shops = {CFG["target"], *CFG["competitors"]}
    n_touch = n_shop = n_sent = n_inc = n_cat = 0
    kept = []
    for r in raw:
        if r["touch"] not in allow:
            n_touch += 1
            continue
        if r["shop_name"] not in shops:
            n_shop += 1
            continue
        if not (is_num(r["exp_sent"]) and r["exp_sent"] >= EXP_MIN):
            n_sent += 1
            continue
        if is_num(r["inc_conv"]) and r["inc_conv"] < 0:
            n_inc += 1
            continue
        if not hit_category(r, CFG["category_filter"]):
            n_cat += 1
            continue
        kept.append(r)
    return kept, {
        "raw": len(raw),
        "drop_touch": n_touch,
        "drop_shop": n_shop,
        "drop_sent": n_sent,
        "drop_inc_neg": n_inc,
        "drop_cat": n_cat,
        "kept": len(kept),
    }


def save_working_copy(rows, headers, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    wb = Workbook()
    ws = wb.active
    ws.title = "已过滤"
    keep_headers = [
        "shop_name", "touch", "timing_raw", "date", "task_id", "crowd_id",
        "crowd_count", "tag1", "tag2", "tag3", "cat1", "cat2", "cat3",
        "exp_cost", "exp_sent", "exp_paid", "exp_gmv", "exp_roi", "exp_conv",
        "ctrl_size", "inc_conv",
    ]
    ws.append(keep_headers)
    for r in rows:
        ws.append([r.get(h) if h != "date" else (r["date"].isoformat() if r.get("date") else None) for h in keep_headers])
    wb.save(path)


def overall(rows):
    sent = paid = 0.0
    for r in rows:
        if is_num(r.get("exp_sent")) and is_num(r.get("exp_paid")):
            sent += r["exp_sent"]
            paid += r["exp_paid"]
    return (paid / sent) if sent > 0 else None


def roi_weighted(rows):
    """历史 ROI = Σ(实验组ROI × 实验组成本) / Σ(实验组成本)。

    有效投放记录（ROI预期诊断逻辑.md）：
    实验组成功发送人数 > 0 AND 实验组成本 > 0 AND 实验组ROI 为有效数值。
    """
    num = den = 0.0
    n = 0
    for r in rows:
        if not (is_num(r.get("exp_sent")) and r["exp_sent"] > 0):
            continue
        if not (is_num(r.get("exp_cost")) and r["exp_cost"] > 0):
            continue
        if not is_num(r.get("exp_roi")):
            continue
        num += r["exp_roi"] * r["exp_cost"]
        den += r["exp_cost"]
        n += 1
    return (num / den if den > 0 else None), n, den


def aov_weighted(rows):
    g = p = 0.0
    n = 0
    for r in rows:
        if not (is_num(r.get("exp_paid")) and r["exp_paid"] > 0 and is_num(r.get("exp_gmv"))):
            continue
        g += r["exp_gmv"]
        p += r["exp_paid"]
        n += 1
    return (g / p if p > 0 else None), n, p


def window_rows(rows, start, end, shops=None, timing=None):
    out = []
    for r in rows:
        if not in_window(r.get("date"), start, end):
            continue
        if shops is not None and r["shop_name"] not in shops:
            continue
        if timing is not None and r.get("_timing") != timing:
            continue
        out.append(r)
    return out


def diagnose_roi(rows):
    s, e = CFG["campaign_start"], CFG["campaign_end"]
    L = (e - s).days
    own_name = CFG["target"]
    rivals = set(CFG["competitors"])
    w1 = (s - timedelta(days=L), s)
    w3 = (add_months(s, -3), s)
    w6 = (add_months(s, -6), s)
    candidates = [("W1", "上一个等长周期", w1), ("W3", "近3个自然月", w3), ("W6", "近6个自然月", w6)]

    chosen = None
    for code, label, (ws, we) in candidates:
        own = [r for r in window_rows(rows, ws, we) if r["shop_name"] == own_name]
        r_store, n_store, cost_store = roi_weighted(own)
        if r_store is not None:
            chosen = {
                "code": code, "label": label, "start": ws, "end": we,
                "r_store": r_store, "n_store": n_store, "cost_store": cost_store,
                "expanded_from": None,
            }
            break
    if chosen is None:
        chosen = {
            "code": None, "label": "近期无有效投放", "start": w6[0], "end": w6[1],
            "r_store": None, "n_store": 0, "cost_store": 0,
            "expanded_from": None,
        }
    elif chosen["code"] != "W6" and chosen["n_store"] < MIN_ROI_STORE_SAMPLES:
        own_w6 = [r for r in window_rows(rows, *w6) if r["shop_name"] == own_name]
        r_store_w6, n_store_w6, cost_store_w6 = roi_weighted(own_w6)
        if r_store_w6 is not None and n_store_w6 > chosen["n_store"]:
            prev_code, prev_n = chosen["code"], chosen["n_store"]
            chosen = {
                "code": "W6",
                "label": "近6个自然月",
                "start": w6[0],
                "end": w6[1],
                "r_store": r_store_w6,
                "n_store": n_store_w6,
                "cost_store": cost_store_w6,
                "expanded_from": prev_code,
                "n_store_before_expand": prev_n,
            }

    ws, we = chosen["start"], chosen["end"]
    rival_rows = [r for r in window_rows(rows, ws, we) if r["shop_name"] in rivals]
    r_comp, n_comp, cost_comp = roi_weighted(rival_rows)
    # 行业：数据仅覆盖本店与竞店 → 口径=本店+竞店全部可用记录；同窗口、成本加权。
    industry_rows = window_rows(rows, ws, we, shops={own_name, *rivals})
    r_ind, n_ind, cost_ind = roi_weighted(industry_rows)
    aov, n_aov, paid_aov = aov_weighted([r for r in window_rows(rows, ws, we) if r["shop_name"] == own_name])

    r_target = CFG["r_target"]
    if r_comp is None and r_ind is None:
        reach = "无法判断"
        mode = "最高可实现ROI"
    elif (is_num(r_comp) and r_comp >= r_target) or (is_num(r_ind) and r_ind >= r_target):
        reach = "可尝试达成"
        mode = "常规目标ROI"
    else:
        reach = "历史暂不支持"
        mode = "最高可实现ROI"

    return {
        "r_target": r_target,
        "window_code": chosen["code"],
        "window_label": chosen["label"],
        "window_start": ws.isoformat(),
        "window_end": we.isoformat(),
        "window_expanded_from": chosen.get("expanded_from"),
        "n_store_before_expand": chosen.get("n_store_before_expand"),
        "r_store": chosen["r_store"],
        "n_store": chosen["n_store"],
        "r_competitor": r_comp,
        "n_competitor": n_comp,
        "r_industry": r_ind,
        "n_industry": n_ind,
        "aov": aov,
        "aov_scope": "全店客单价",
        "aov_paid": paid_aov,
        "reachability": reach,
        "assemble_mode": mode,
        "industry_note": CFG["industry_note"],
    }


def is_valid_ab(r):
    return (
        is_num(r.get("exp_sent")) and r["exp_sent"] >= EXP_MIN
        and is_num(r.get("ctrl_size")) and r["ctrl_size"] >= CTRL_MIN
        and is_num(r.get("inc_conv"))
    )


def fingerprint(r):
    cid = r.get("crowd_id")
    if cid not in (None, ""):
        return f"CID:{cid}"
    desc = str(r.get("crowd_desc") or "")
    if not desc:
        return "STRUCTURE_UNKNOWN"
    return "DESC:" + re.sub(r"\s+", " ", desc)[:240]


def pick_excellent(rows, bench):
    if bench is None:
        return []
    eligible = []
    for r in rows:
        if not (is_num(r.get("exp_sent")) and r["exp_sent"] >= EXP_MIN):
            continue
        if not is_num(r.get("exp_conv")):
            continue
        if r["exp_conv"] <= bench:
            continue
        if is_valid_ab(r) and not (is_num(r.get("inc_conv")) and r["inc_conv"] >= 0):
            continue
        eligible.append(r)

    def tier(r):
        if is_valid_ab(r):
            if r["inc_conv"] > 0:
                return 0
            if r["inc_conv"] == 0:
                return 1
        return 2

    eligible.sort(key=lambda r: (
        tier(r),
        -(r["inc_conv"] if tier(r) in (0, 1) and is_num(r.get("inc_conv")) else 0),
        -r["exp_conv"],
        -r["exp_sent"],
    ))
    seen, out = set(), []
    for r in eligible:
        fp = fingerprint(r)
        if fp in seen:
            continue
        seen.add(fp)
        item = dict(r)
        item["fingerprint"] = fp
        item["role"] = "优秀策略"
        out.append(item)
        if len(out) >= MAX_STRATS_PER_SIDE:
            break
    return out


def pick_fallback(rows):
    cands = []
    for r in rows:
        if not (is_num(r.get("exp_sent")) and r["exp_sent"] >= EXP_MIN and is_num(r.get("exp_conv"))):
            continue
        if r["exp_conv"] <= 0:
            continue
        if is_valid_ab(r) and is_num(r.get("inc_conv")) and r["inc_conv"] < 0:
            continue
        cands.append(r)
    cands.sort(key=lambda r: (-r["exp_conv"], -r["exp_sent"]))
    if not cands:
        return []
    item = dict(cands[0])
    item["fingerprint"] = fingerprint(item)
    item["role"] = "优秀策略"
    item["fallback"] = True
    return [item]


def quantile(arr, v):
    if not arr:
        return 0
    i = 0
    while i < len(arr) and arr[i] < v:
        i += 1
    return i / len(arr)


def shop_has(rows, start, end, shop_names):
    names = set(shop_names) if not isinstance(shop_names, str) else {shop_names}
    return any(
        r["shop_name"] in names and in_window(r.get("date"), start, end) and r.get("_timing") == CFG["timing"]
        for r in rows
    )


def select_compare_window(rows):
    s, e = CFG["campaign_start"], CFG["campaign_end"]
    length = (e - s).days
    cands = [
        ("前推相同周期", s - timedelta(days=length), s),
        ("前推3个月", add_months(s, -3), s),
        ("前推6个月", add_months(s, -6), s),
    ]
    own, rivals = CFG["target"], CFG["competitors"]
    for label, ws, we in cands:
        has_own = shop_has(rows, ws, we, own)
        has_rival = shop_has(rows, ws, we, rivals)
        if has_own and has_rival:
            return label, ws, we, "本竞对比"
    for label, ws, we in cands:
        has_own = shop_has(rows, ws, we, own)
        has_rival = shop_has(rows, ws, we, rivals)
        if has_own:
            return label, ws, we, "仅本店"
        if has_rival:
            return label, ws, we, "仅竞店"
    return None, None, None, "无法诊断"


def build_module(group, raw_for_quantile, cat_avg, pool_avg, pool_name):
    tag3, target_rows, comp_rows = group["tag3"], group["target_rows"], group["comp_rows"]
    t_conv, c_conv = overall(target_rows), overall(comp_rows)
    has_t, has_c = bool(target_rows), bool(comp_rows)
    if has_t and not has_c:
        category = "人无我有"
    elif (not has_t) and has_c:
        category = "人有我无"
    else:
        if t_conv is None or c_conv is None:
            category = "基本持平"
        else:
            d = t_conv - c_conv
            if d > TOL:
                category = "人有我优"
            elif d < -TOL:
                category = "人有我弱"
            else:
                category = "基本持平"

    if category == "人有我无" and (c_conv is None or c_conv <= 0):
        return None
    if category == "人无我有" and (t_conv is None or t_conv <= 0):
        return None

    if has_t and has_c:
        t_bench, c_bench = t_conv, max(t_conv or 0, c_conv or 0)
    elif has_t:
        t_bench, c_bench = t_conv, None
    else:
        t_bench, c_bench = None, c_conv

    t_excellent = pick_excellent(target_rows, t_bench)
    c_excellent = pick_excellent(comp_rows, c_bench)
    if category == "人有我无" and not c_excellent:
        c_excellent = pick_fallback(comp_rows)
    if category == "人无我有" and not t_excellent:
        t_excellent = pick_fallback(target_rows)

    if category == "人有我优":
        exec_side = t_excellent
    elif category == "人有我弱":
        exec_side = c_excellent
    elif category == "人无我有":
        exec_side = t_excellent
    elif category == "人有我无":
        exec_side = c_excellent
    else:
        exec_side = t_excellent

    if not exec_side:
        return None
    exec_side = exec_side[:1]

    action_score = {"人有我优": 10, "人有我弱": 8, "人无我有": 7, "人有我无": 6, "基本持平": 5}[category]
    all_valid_inc = sorted(r["inc_conv"] for r in raw_for_quantile if is_valid_ab(r) and is_num(r.get("inc_conv")))
    all_valid_exp = sorted(
        r["exp_conv"] for r in raw_for_quantile
        if is_num(r.get("exp_sent")) and r["exp_sent"] >= EXP_MIN and is_num(r.get("exp_conv"))
    )
    for i, s in enumerate(exec_side):
        if is_valid_ab(s) and is_num(s.get("inc_conv")):
            base = 55 + quantile(all_valid_inc, s["inc_conv"]) * 35
            if s["inc_conv"] > 0:
                base += 10
        else:
            base = 45 + quantile(all_valid_exp, s.get("exp_conv") or 0) * 45
        s["candidateScore"] = max(0, min(100, base + action_score - i))

    first_score = exec_side[0]["candidateScore"]
    diff = abs(t_conv - c_conv) if (t_conv is not None and c_conv is not None) else 0
    module_score = min(110, first_score + min(10, diff * 10000))
    t_sent = sum(r["exp_sent"] for r in target_rows if is_num(r.get("exp_sent")))
    return {
        "tag3": tag3,
        "category": category,
        "tConv": t_conv,
        "cConv": c_conv,
        "tSent": t_sent,
        "execSide": exec_side,
        "tExcellent": t_excellent,
        "cExcellent": c_excellent,
        "moduleScore": module_score,
        "catAvg": cat_avg,
        "poolAvg": pool_avg,
        "poolName": pool_name,
    }


def rec_action(m):
    cat, c_conv, cat_avg = m["category"], m.get("cConv"), m.get("catAvg")
    if cat in ("人有我优", "人无我有", "基本持平"):
        return "保持投放"
    if cat == "人有我弱":
        return "优化投放"
    if cat == "人有我无":
        if c_conv is None or c_conv <= 0:
            return "不予投放"
        # 02 动作看整体 C vs 类目均值；无人过基准时仍可执行，但不把补齐改成测试
        if cat_avg is not None and c_conv > cat_avg + TOL:
            return "补齐投放"
        if c_conv > 0:
            return "测试投放"
        return "不予投放"
    return "不予投放"


def display_category(m):
    if m["category"] == "人无我有":
        t, avg = m.get("tConv"), m.get("poolAvg")
        if is_num(t) and is_num(avg) and t > avg + TOL:
            return "人无我优"
    return m["category"]


def analysis_text(m):
    act = rec_action(m)
    if m["category"] == "人有我优":
        return "本店转化优于竞店，投放优势显著"
    if m["category"] == "人有我弱":
        return "本店转化弱于竞店，存在借鉴补齐空间"
    if m["category"] == "人无我有":
        text = "竞店无对应数据，属本店独家资产"
        t, avg = m.get("tConv"), m.get("poolAvg")
        pool_name = m.get("poolName") or "该目标"
        if is_num(t) and is_num(avg) and t > avg + TOL:
            text += f"，且该人群转化率高于{pool_name}均值"
        return text
    if m["category"] == "人有我无":
        cat_avg = m.get("catAvg")
        if act == "补齐投放":
            return f"竞店转化率 {pct(m.get('cConv'))} 高于类目均值 {pct(cat_avg)}，成效突出，人群存在增量空间"
        return f"竞品已落地投放，人群具备测试价值（竞店转化率 {pct(m.get('cConv'))} 低于类目均值 {pct(cat_avg)}）"
    return "本店与竞店整体转化率基本持平"


def target_matches(pool, row):
    t1 = row.get("tag1")
    ptype = pool["type"]
    if ptype == "促转":
        return t1 == "促转"
    if ptype == "拉新":
        return t1 == "拉新"
    return False


def diagnose_shop(rows):
    label, ws, we, mode = select_compare_window(rows)
    if mode == "无法诊断":
        return {
            "compare_label": None, "compare_start": None, "compare_end": None,
            "diag_mode": mode, "pools": [], "cat_avg": None,
        }
    shops = {CFG["target"], *CFG["competitors"]}
    base = [
        r for r in rows
        if r.get("tag1") and r.get("tag2") and r.get("tag3") and "无法判断" not in str(r.get("tag1"))
        and r.get("_timing") == CFG["timing"]
        and r["shop_name"] in shops
        and in_window(r.get("date"), ws, we)
    ]
    cat_avg = overall(base)
    pools_out = []
    total_sent = math.floor(CFG["budget"] / SMS_PRICE)
    for idx, pool in enumerate(CFG["pools"]):
        if "budget" in pool:
            target_budget = float(pool["budget"])
            target_count = math.floor(target_budget / SMS_PRICE)
        elif idx < len(CFG["pools"]) - 1:
            target_count = math.floor(total_sent * pool["ratio"] / 100)
            target_budget = target_count * SMS_PRICE
        else:
            used = sum(math.floor(total_sent * p["ratio"] / 100) for p in CFG["pools"][:-1])
            target_count = total_sent - used
            target_budget = target_count * SMS_PRICE
        pool_rows = [r for r in base if target_matches(pool, r)]
        by_tag3 = {}
        for r in pool_rows:
            k = r["tag3"]
            if k not in by_tag3:
                by_tag3[k] = {"tag3": k, "target_rows": [], "comp_rows": []}
            if r["shop_name"] == CFG["target"]:
                by_tag3[k]["target_rows"].append(r)
            else:
                by_tag3[k]["comp_rows"].append(r)
        pool_avg = overall([r for r in pool_rows if r["shop_name"] == CFG["target"]])
        modules = []
        for g in by_tag3.values():
            m = build_module(g, base, cat_avg, pool_avg, pool["type"])
            if not m:
                continue
            act = rec_action(m)
            if act == "不予投放":
                continue
            m["rec_action"] = act
            m["display_category"] = display_category(m)
            m["analysis"] = analysis_text(m)
            modules.append(m)
        modules.sort(key=lambda m: (-m["moduleScore"], m["tag3"]))
        top = modules[:MAX_MODULES_PER_POOL]
        t_sent_sum = sum(m["tSent"] for m in top) or 1
        for m in top:
            m["own_share"] = (m["tSent"] / t_sent_sum) if m["tSent"] else None
        pools_out.append({
            "pool": pool,
            "targetCount": target_count,
            "targetBudget": target_budget,
            "modules": top,
            "allModules": modules,
            "poolAvg": pool_avg,
        })
    return {
        "compare_label": label,
        "compare_start": ws.isoformat(),
        "compare_end": we.isoformat(),
        "diag_mode": mode,
        "pools": pools_out,
        "cat_avg": cat_avg,
        "base_n": len(base),
    }


# ---------- 圈选 / 排除（对齐《圈选排除公式 Final》PDF）----------
def _strip_braces(s: str) -> str:
    out, i, n = [], 0, len(s)
    while i < n:
        if s[i] == "{":
            depth = 0
            while i < n:
                if s[i] == "{":
                    depth += 1
                elif s[i] == "}":
                    depth -= 1
                    i += 1
                    if depth == 0:
                        break
                    continue
                i += 1
            continue
        out.append(s[i])
        i += 1
    return "".join(out)


def _city_short(inner: str) -> str:
    parts = re.findall(r"([一二三四五六七八九十\d]+)线", inner)
    if parts:
        return "所在城市为" + "/".join(parts) + "线"
    return "所在城市为" + re.sub(r"\s+", "", inner.strip())


def _shop_short(shop: str) -> str:
    return str(shop or "").replace("京东自营官方旗舰店", "").replace("京东自营旗舰店", "").replace("旗舰店", "").strip()


def _brand_tokens(shop_or_brand: str) -> set:
    short = _shop_short(shop_or_brand).lower()
    tokens = {short} if short else set()
    aliases = {
        "达霏欣": ["达霏欣"],
        "蔓迪": ["蔓迪", "蔓迪诺"],
        "一加": ["一加"],
        "iqoo": ["iqoo", "iQOO"],
        "方太": ["方太"],
        "老板": ["老板"],
    }
    for key, names in aliases.items():
        if key in short or any(n.lower() in short for n in names):
            tokens.add(key)
            tokens.update(n.lower() for n in names)
    return {t for t in tokens if t}


def _classify_brand(name: str, target: str, competitors) -> str:
    n = (name or "").strip().lower()
    if not n or n in ("未知", "unknown"):
        return "关联品牌"
    own = _brand_tokens(target)
    rival = set()
    for c in competitors or []:
        rival |= _brand_tokens(c)

    def hit(tokens):
        return any(t and (t in n or n in t) for t in tokens)

    own_hit, rival_hit = hit(own), hit(rival)
    if own_hit and rival_hit:
        return "关联品牌"
    if own_hit:
        return "本店品牌"
    if rival_hit:
        return "竞店品牌"
    return "关联品牌"


def _map_brand_bracket(inner: str, target: str, competitors) -> str:
    seen = []
    for part in re.split(r"[、,，/]", inner or ""):
        part = part.strip()
        if not part:
            continue
        label = _classify_brand(part, target, competitors)
        if label not in seen:
            seen.append(label)
    return "、".join(seen) if seen else "关联品牌"


def _uniq_cats(inner: str) -> str:
    seen, parts = [], []
    for part in re.split(r"[、,，/]", inner or ""):
        part = part.strip()
        if part and part not in seen:
            seen.append(part)
            parts.append(part)
    return ("、".join(parts) + "品类") if parts else "品类"


def _product_label(shop_label: str) -> str:
    return "主推商品(sku)" if shop_label == "本店" else "竞品主推商品(sku)"


def finalize_formula_text(s: str) -> str:
    """去掉槽位空格，保证主推商品带(sku)，连接符两侧无空格。"""
    if not s or s in ("—", "原始策略文本缺失"):
        return s or ""
    t = s.strip()
    t = t.replace("≥ ", "≥").replace("≤ ", "≤").replace("且 ", "且").replace(" 或 ", "或").replace(" 且 ", "且")
    t = re.sub(r"主推商品\[([^\]]*)\]", r"主推商品(\1)", t)
    t = re.sub(r"竞品主推商品\[([^\]]*)\]", r"竞品主推商品(\1)", t)
    t = re.sub(r"主推主推商品", "主推商品", t)
    t = re.sub(r"(?<!竞品)主推商品(?!\()", "主推商品(sku)", t)
    t = re.sub(r"竞品主推商品(?!\()", "竞品主推商品(sku)", t)
    t = t.replace("已是本店/品牌会员", "本店/品牌会员").replace("已是竞店/品牌会员", "竞店/品牌会员")
    t = re.sub(r"\s+", "", t)
    t = t.strip("；;、,。")
    return t


def compress_clause(text: str, shop_label: str = "本店") -> str:
    """把单段人群条件压成 PDF Final 公式句（无槽位空格）。"""
    target, competitors = CFG["target"], CFG["competitors"]
    prod = _product_label(shop_label)
    t = text.strip().rstrip("。；;")
    t = _strip_braces(t)
    t = re.sub(r"未知标签\(\d+\)[（(][^)）]*[)）]?", "", t)
    t = re.sub(r"未知标签\(\d+\)", "", t)
    t = re.sub(r"指定任务\[[^\]]+\]触达", "", t)
    t = re.sub(r"指定任务\[[^\]]+\]", "", t)
    t = re.sub(r"购买力等级（[^）]+）", "", t)
    t = re.sub(r"年龄（[^）]+）", "", t)
    t = re.sub(r"性别（男）", "", t)
    t = re.sub(r"性别（女）", "", t)

    # 搜索词
    def _search(m):
        days = m.group(1)
        words = m.group(2).replace(",", "/").replace("，", "/").replace("、", "/")
        thr = m.group(3)
        return f"近{days}日搜索词({words})搜索≥{thr}"

    t = re.sub(
        r"(?:近\s*)?(\d+)\s*天内搜索次数\s*精确搜索[「『\"]([^」』\"]+)[」』\"]\s*次数\s*(?:大于等于|≥)\s*(\d+)",
        _search,
        t,
    )
    t = re.sub(
        r"(\d+)天内搜索次数\s*精确搜索[「『\"]([^」』\"]+)[」』\"]\s*次数\s*(?:大于等于|≥)\s*(\d+)",
        _search,
        t,
    )

    # 触达
    t = re.sub(
        r"(?:近期营销已触达|画像营销已触达|画像营销已经触达)\s*(?:近\s*)?(\d+)\s*天(?:内)?"
        r"(?:外呼、咚咚、短信触达|咚咚、外呼、短信触达|外呼/咚咚/短信触达|已被咚咚/外呼/短信触达)?",
        r"近\1日外呼/咚咚/短信已触达",
        t,
    )
    t = re.sub(
        r"近\s*(\d+)\s*天已被(?:咚咚/外呼/短信|外呼/咚咚/短信)触达",
        r"近\1日外呼/咚咚/短信已触达",
        t,
    )

    # 会员 / PLUS / 持机 / 城市
    t = re.sub(r"用户是店铺/品牌会员\s*(本店|竞店)\s*=\s*是", r"\1/品牌会员", t)
    t = t.replace("用户是京东PLUS会员（1）", "京东PLUS会员").replace("用户是京东PLUS会员", "京东PLUS会员")
    t = re.sub(
        r"用户持机机型（[^）]*）",
        "持机为竞店品牌手机" if shop_label == "竞店" else "持机为本店品牌手机",
        t,
    )
    t = re.sub(r"所在城市级别（([^）]+)）", lambda m: _city_short(m.group(1)), t)

    # 品类 / 品牌 / 店铺 / 商品 标签（先处理主推商品，避免「主推商品[id]」被商品[…]误伤）
    t = re.sub(r"品类\s*\[([^\]]+)\]", lambda m: _uniq_cats(m.group(1)), t)
    t = re.sub(r"品牌\s*\[([^\]]+)\]", lambda m: _map_brand_bracket(m.group(1), target, competitors), t)
    t = re.sub(r"店铺\s*\[\d+\]", shop_label, t)

    def _sku_bracket(m, kind):
        return f"{kind}(sku)" if CFG.get("round1") else f"{kind}({m.group(1) or 'sku'})"

    t = re.sub(r"竞品主推商品\s*\[([^\]]*)\]", lambda m: _sku_bracket(m, "竞品主推商品"), t)
    t = re.sub(r"主推商品\s*\[([^\]]*)\]", lambda m: _sku_bracket(m, "主推商品"), t)
    t = re.sub(r"(?<!推)商品\s*\[[^\]]+\]", prod, t)
    if CFG.get("round1"):
        t = re.sub(r"主推商品\([^)]*\)", "主推商品(sku)", t)
        t = re.sub(r"竞品主推商品\([^)]*\)", "竞品主推商品(sku)", t)

    # 散装：近 N 日浏览/加购 品牌X / 主推商品 ≥ n
    t = re.sub(
        r"近\s*(\d+)\s*日\s*(浏览|加购|关注|付款)\s+(本店品牌|竞店品牌|关联品牌|本店或竞店品牌|主推商品\(sku\)|竞品主推商品\(sku\)|本店|竞店)\s*(?:大于等于|≥)\s*(\d+)(?:\s*(?:且|并且)\s*(?:小于等于|≤)\s*(\d+))?",
        lambda m: f"近{m.group(1)}日{m.group(3)}{m.group(2)}≥{m.group(4)}"
        + (f"且≤{m.group(5)}" if m.group(5) else ""),
        t,
    )
    # 近 N 日付款 达霏欣/店名 → 本店/竞店
    t = re.sub(
        rf"近\s*(\d+)\s*日\s*付款\s*{re.escape(_shop_short(target))}\s*(?:大于等于|≥)\s*(\d+)(?:\s*(?:且|并且)\s*(?:小于等于|≤)\s*(\d+))?",
        lambda m: f"近{m.group(1)}日本店付款≥{m.group(2)}" + (f"且≤{m.group(3)}" if m.group(3) else ""),
        t,
    )
    for cname in competitors or []:
        short = _shop_short(cname)
        if not short:
            continue
        t = re.sub(
            rf"近\s*(\d+)\s*日\s*付款\s*{re.escape(short)}\s*(?:大于等于|≥)\s*(\d+)",
            rf"近\1日竞店付款≥\2",
            t,
        )

    # 均价
    t = re.sub(
        r"(?:品类)?(\d+)日(?:浏览|加购)均价\s*([^\s≥>]+品类)\s*(?:大于等于|≥)\s*(\d+)(?:\s*(?:且|并且)\s*(?:小于等于|≤)\s*(\d+))?",
        lambda m: (
            f"近{m.group(1)}日{m.group(2)}{'浏览' if '浏览' in m.group(0) else '加购'}均价≥{m.group(3)}"
            + (f"且≤{m.group(4)}" if m.group(4) else "")
        ),
        t,
    )
    # 更常见：品类7日浏览均价 油烟机品类 大于等于3000
    t = re.sub(
        r"品类(\d+)日(浏览|加购)均价\s*(\S+品类)\s*(?:大于等于|≥)\s*(\d+)(?:\s*(?:且|并且)?\s*(?:小于等于|≤)\s*(\d+))?",
        lambda m: f"近{m.group(1)}日{m.group(3)}{m.group(2)}均价≥{m.group(4)}"
        + (f"且≤{m.group(5)}" if m.group(5) else ""),
        t,
    )

    # 实时商品行为：商品实时浏览量 … 大于等于1 → 当日主推商品(sku)实时浏览≥1
    t = re.sub(
        rf"商品实时(浏览|加购)量?\s*{re.escape(prod)}(?:\s*时间\[[^\]]+\])?\s*(?:大于等于|≥)\s*(\d+)",
        rf"当日{prod}实时\1≥\2",
        t,
    )
    t = re.sub(
        rf"商品实时(浏览|加购)\s*{re.escape(prod)}(?:\s*时间\[[^\]]+\])?\s*(?:大于等于|≥)\s*(\d+)",
        rf"当日{prod}实时\1≥\2",
        t,
    )

    # N日商品行为：商品15日加购量 主推商品(sku) ≥1 → 近15日主推商品(sku)加购≥1
    t = re.sub(
        rf"商品(\d+)日(加购|浏览|关注|咨询)量?\s*{re.escape(prod)}\s*(?:大于等于|≥)\s*(\d+)(?:\s*(?:且|并且)\s*(?:小于等于|≤)\s*(\d+))?",
        lambda m: f"近{m.group(1)}日{prod}{m.group(2)}≥{m.group(3)}"
        + (f"且≤{m.group(4)}" if m.group(4) else ""),
        t,
    )
    # 商品30日咨询会话意向 主推商品 → 近30日主推商品(sku)咨询
    t = re.sub(
        rf"商品(\d+)日咨询会话意向\s*{re.escape(prod)}",
        rf"近\1日{prod}咨询",
        t,
    )

    # 品牌 N 日：品牌7日关注量 本店品牌 ≥1 → 近7日本店品牌关注≥1
    t = re.sub(
        r"品牌(\d+)日(加购|浏览|关注)量?\s*(本店品牌|竞店品牌|关联品牌|本店或竞店品牌)\s*(?:大于等于|≥)\s*(\d+)",
        r"近\1日\3\2≥\4",
        t,
    )
    # 品牌30日品类浏览量 竞店品牌 手机品类 ≥1
    t = re.sub(
        r"品牌(\d+)日品类浏览量\s*(本店品牌|竞店品牌|关联品牌)\s*(\S+品类)\s*(?:大于等于|≥)\s*(\d+)",
        r"近\1日\2\3浏览≥\4",
        t,
    )

    # 店铺 N 日：店铺720日付款量 本店 ≥1 → 近720日本店付款≥1
    t = re.sub(
        r"店铺(\d+)日(付款|浏览|加购)量?\s*(本店|竞店)\s*(?:大于等于|≥)\s*(\d+)",
        r"近\1日\3\2≥\4",
        t,
    )
    t = re.sub(
        r"店铺(\d+)日浏览品类\s*(本店|竞店)\s*(\S+品类)\s*(?:大于等于|≥)\s*(\d+)",
        r"近\1日\2\3浏览≥\4",
        t,
    )
    t = re.sub(
        r"店铺(\d+)日加购品类\s*(本店|竞店)\s*(\S+品类)\s*(?:大于等于|≥)\s*(\d+)",
        r"近\1日\2\3加购≥\4",
        t,
    )

    # 品类 N 日付款/浏览/加购
    t = re.sub(
        r"品类(\d+)日(付款|浏览|加购|关注|咨询)量?\s*(\S+品类)\s*(?:大于等于|≥)\s*(\d+)(?:\s*(?:且|并且)\s*(?:小于等于|≤)\s*(\d+))?",
        lambda m: f"近{m.group(1)}日{m.group(3)}{m.group(2)}≥{m.group(4)}"
        + (f"且≤{m.group(5)}" if m.group(5) else ""),
        t,
    )
    # 已是「近 N 日 油烟机品类 付款 ≥ 1」散装
    t = re.sub(
        r"近\s*(\d+)\s*日\s*(\S+品类)\s*(付款|浏览|加购)\s*(?:大于等于|≥)\s*(\d+)",
        r"近\1日\2\3≥\4",
        t,
    )

    # 店铺实时浏览
    t = re.sub(
        r"店铺实时浏览\s*(本店|竞店)(?:\s*时间\[[^\]]+\])?\s*(?:大于等于|≥)\s*(\d+)",
        r"当日\1浏览≥\2",
        t,
    )

    t = t.replace("大于等于", "≥").replace("小于等于", "≤")
    t = t.replace("并且", "且")
    # 残留「量」字
    t = t.replace("加购量", "加购").replace("浏览量", "浏览").replace("关注量", "关注").replace("付款量", "付款")
    # 连接词规范化
    t = re.sub(r"\s+或\s+", "或", t)
    t = re.sub(r"\s+且\s+", "且", t)
    t = re.sub(r"\s+", " ", t).strip()

    return finalize_formula_text(t)


SET_RE = re.compile(
    r"([ABCD])\s*组合集(?:（([^）]+)）)?[：:]\s*(.*?)(?=(?:[ABCD]\s*组合集(?:（[^）]+）)?[：:])|$)",
    re.S,
)


def split_exclude_ors(exc: str) -> str:
    """排除多条完整条件用顿号（PDF）；原子内的且/区间不动。"""
    if not exc or exc == "—":
        return exc or ""
    parts = re.split(
        r"(?<=\d|员|机|达|线|店|牌|类|询|索|注|览|购|款)或(?=近|当日|本店|竞店|京东|持机|所在)",
        exc,
    )
    if len(parts) > 1:
        return "、".join(p for p in parts if p)
    return exc


def summarize_crowd(desc: str, shop_name=None):
    if not desc:
        return "原始策略文本缺失", ""
    shop_label = "本店" if (not shop_name or shop_name == CFG["target"]) else "竞店"
    intro = desc.split("。")[0] if "。" in desc else desc[:120]
    exclude_letters = set(re.findall(r"排除\s*([ABCD])\s*组合集", intro))
    include, exclude = [], []
    for m in SET_RE.finditer(desc):
        letter = m.group(1)
        role = (m.group(2) or "").strip()
        body = compress_clause(m.group(3) or "", shop_label)
        if not body:
            continue
        if "排除" in role or letter in exclude_letters:
            exclude.append(split_exclude_ors(body))
        else:
            include.append(body)
    if not include and not exclude:
        return finalize_formula_text(compress_clause(desc, shop_label)[:240]), ""
    # 多组合集：圈选用； 排除用、
    exc_joined = "、".join(x for x in exclude if x)
    return "；".join(x for x in include if x), split_exclude_ors(exc_joined)


def hist_cvr(s):
    if is_num(s.get("exp_paid")) and is_num(s.get("exp_sent")) and s["exp_sent"] > 0:
        return s["exp_paid"] / s["exp_sent"]
    return s.get("exp_conv")


def est_cvr_of(s):
    h = hist_cvr(s)
    if not is_num(h):
        return None
    k = K_OWN if s.get("shop_name") == CFG["target"] else K_RIVAL
    return h * k


def people_cost(people):
    success = round(people * SUCCESS_RATE)
    cost = round(success * SMS_PRICE, 2)
    return success, cost


def attach_sku(include: str) -> str:
    """PDF：主推商品(sku)；非初版可把 sku 换成具体商品 ID。"""
    text = include or ""
    if not text:
        return text
    text = finalize_formula_text(text)
    if CFG.get("round1"):
        return text
    sku = str(CFG.get("sku") or "sku")
    text = text.replace("主推商品(sku)", f"主推商品({sku})")
    text = text.replace("竞品主推商品(sku)", f"竞品主推商品({sku})")
    if "主推商品(" not in text and "竞品主推商品(" not in text:
        # 无商品槽时不强行加前缀（避免破坏品牌/品类公式）
        return text
    return text


def format_full_crowd_desc(crowd_id, crowd_desc):
    cid = crowd_id if crowd_id not in (None, "") else "—"
    raw = str(crowd_desc or "").strip()
    if not raw:
        return f"人群包 {cid}"
    if raw.startswith("人群包"):
        return raw
    return f"人群包 {cid}：{raw}"


def normalize_override_crowd(include: str, exclude: str, shop_name=None):
    """用户覆盖若仍是组合集原文则压成公式；已是公式则只做 Final 规范化。"""
    inc, exc = include or "", exclude or ""

    def _one(raw: str, as_exclude=False):
        if not raw or raw.strip() in ("—", "-", "无", "空"):
            return "—" if as_exclude else ""
        raw = raw.strip()
        if "组合集" in raw or re.search(r"[ABCD]\s*组合集", raw):
            i, e = summarize_crowd(raw, shop_name)
            return e if as_exclude and e else (i if not as_exclude else (e or "—"))
        if raw.startswith(("圈选：", "排除：")):
            raw = raw.split("：", 1)[-1].strip()
        return finalize_formula_text(raw) or ("—" if as_exclude else "")

    # 整段同时含圈选+排除时，优先整体解析
    blob = f"{inc}\n{exc}".strip()
    if "组合集" in blob and ("排除" in blob or "圈选" in blob):
        i, e = summarize_crowd(
            inc if "组合集" in inc else f"A 组合集（圈选）：{inc}。B 组合集（排除）：{exc}",
            shop_name,
        )
        if "组合集" in exc or (exc and exc not in ("—", "-")):
            # exclude 单独再压一次，避免被吞
            if "组合集" in exc:
                _, e2 = summarize_crowd(exc if exc.startswith(("B", "排除")) else f"B 组合集（排除）：{exc}", shop_name)
                e = e2 or e
            else:
                e = finalize_formula_text(exc) or e
        return attach_sku(i), (e or "—")
    return attach_sku(_one(inc, False)), _one(exc, True)


def abstract_struct_text(item, with_reason=None):
    if with_reason is None:
        with_reason = not CFG.get("round1", False)
    src_label = f"来源：{item.get('source', '—')}"
    cat_act = f"{item.get('display_category', '')} {item.get('action', '')}"
    inc = finalize_formula_text(item.get("include") or "") or "—"
    exc = finalize_formula_text(item.get("exclude") or "") or "—"
    lines = [
        f"{src_label}",
        f"{cat_act}",
        f"圈选：{inc}",
        f"排除：{exc}",
    ]
    if with_reason:
        reason = item.get("reason") or []
        if reason:
            lines.append("选择理由：")
            lines.extend(reason)
    return "\n".join(lines)


def assemble(shop, roi):
    aov = CFG.get("aov_sku") or roi.get("aov")
    round1 = CFG.get("round1", False)
    selected = []
    others = []
    pool_summaries = []

    for p in shop["pools"]:
        remaining = p["targetBudget"]
        cands = []
        for mi, m in enumerate(p["modules"]):
            s = m["execSide"][0]
            include, exclude = summarize_crowd(s.get("crowd_desc") or "", s.get("shop_name"))
            include = attach_sku(include)
            user_overrides = CFG.get("user_struct_overrides") or {}
            if m["tag3"] in user_overrides:
                ov = user_overrides[m["tag3"]]
                include, exclude = normalize_override_crowd(
                    ov.get("include", include),
                    ov.get("exclude", exclude),
                    s.get("shop_name"),
                )
            src = "本店" if s.get("shop_name") == CFG["target"] else "竞店"
            h_cvr = hist_cvr(s)
            e_cvr = est_cvr_of(s)
            est_roi = (e_cvr * aov / SMS_PRICE) if (is_num(e_cvr) and is_num(aov) and SMS_PRICE) else None
            item = {
                "pool": p["pool"]["type"],
                "tag3": m["tag3"],
                "category": m["category"],
                "display_category": m["display_category"],
                "action": m["rec_action"],
                "analysis": m["analysis"],
                "tConv": m["tConv"],
                "cConv": m["cConv"],
                "own_share": m.get("own_share"),
                "source": src,
                "touch": s.get("touch") or "—",
                "shop_name": s.get("shop_name"),
                "crowd_id": s.get("crowd_id"),
                "crowd_desc": s.get("crowd_desc"),
                "include": include,
                "exclude": exclude,
                "crowd_count": s.get("crowd_count"),
                "hist_cvr": h_cvr,
                "est_cvr": e_cvr,
                "k_cvr": K_OWN if src == "本店" else K_RIVAL,
                "ab": "有效AB" if is_valid_ab(s) else "无有效AB",
                "inc_conv": s.get("inc_conv"),
                "est_roi_unit": est_roi,
                "est_roi": est_roi,
                "moduleIdx": mi,
                "people": None,
                "success": None,
                "cost": None,
            }
            cands.append(item)
            # 人有我优竞店差异化
            if m["category"] == "人有我优" and m.get("cExcellent"):
                rs = m["cExcellent"][0]
                ri, re = summarize_crowd(rs.get("crowd_desc") or "", rs.get("shop_name"))
                ri = attach_sku(ri)
                others.append({
                    "kind": "差异化",
                    "pool": p["pool"]["type"],
                    "tag3": m["tag3"],
                    "source": "竞店",
                    "action": m["rec_action"],
                    "include": ri,
                    "exclude": re,
                    "crowd_id": rs.get("crowd_id"),
                    "crowd_desc": rs.get("crowd_desc"),
                    "crowd_count": rs.get("crowd_count"),
                    "hist_cvr": hist_cvr(rs),
                    "est_cvr_04": (hist_cvr(rs) * EST_CONV_DISCOUNT_04) if is_num(hist_cvr(rs)) else None,
                    "own_include": include,
                    "own_exclude": exclude,
                    "reason": [
                        "该人群方向本店整体转化率高于竞店，但竞店存在高转化率策略，与本店最优策略具备差异化，可覆盖更多潜在客户，予以推荐。",
                        f"差异化说明：本店对应人群最优策略选取{include or '—'}，剔除{exclude or '—'}；竞店高转化率策略选取{ri or '—'}，剔除{re or '—'}。",
                    ],
                })

        if round1 or roi.get("assemble_mode") == "最高可实现ROI":
            cands.sort(key=lambda x: (
                -(x["est_roi_unit"] or -1),
                ACTION_SORT.get(x["action"], 9),
                x["moduleIdx"],
            ))
        else:
            cands.sort(key=lambda x: (ACTION_SORT.get(x["action"], 9), x["moduleIdx"]))

        if round1:
            # 初版：假设无限预算，02 诊断出的全部策略列入 03，人数/花费留空。
            # 04 仅保留人有我优竞店差异化；预算不够的候选第二轮再移入。
            cands.sort(key=lambda x: (ACTION_SORT.get(x["action"], 9), x["moduleIdx"]))
            for item in cands:
                item["people"] = None
                item["success"] = None
                item["cost"] = None
                item["role"] = "待填"
                item["reason"] = selected_reason(item)
                selected.append(item)
            pool_summaries.append(summarize_pool(p, selected, aov, remaining))
            continue

        user_people_map = CFG.get("user_people") or {}
        for item in cands:
            up = user_people_map.get(item["tag3"])
            if up is not None:
                people = int(up)
            else:
                cap = item["crowd_count"] if is_num(item["crowd_count"]) and item["crowd_count"] > 0 else None
                max_by_budget = math.floor(remaining / (SUCCESS_RATE * SMS_PRICE)) if remaining > 0 else 0
                people = max_by_budget if cap is None else min(int(cap), max_by_budget)
            if people <= 0:
                item["role"] = "未覆盖"
                others.append(uncover_row(item))
                continue
            success, cost = people_cost(people)
            if cost <= remaining + 1e-9:
                item["role"] = "入选"
                item["people"] = people
                item["success"] = success
                item["cost"] = cost
                remaining -= cost
                item["reason"] = selected_reason(item)
                selected.append(item)
            else:
                item["role"] = "未覆盖"
                others.append(uncover_row(item))

        pool_summaries.append(summarize_pool(p, selected, aov, remaining))

    pack = pack_roi(selected, aov, CFG["budget"])
    return selected, others, pool_summaries, pack


def selected_reason(item):
    """03 选择理由：对齐《圈选排除&选择理由规则》PDF 最终版。"""
    cat, act = item["display_category"], item["action"]
    lines = []
    people = item.get("people")
    crowd = item.get("crowd_count")
    under_crowd = (
        is_num(people) and people > 0
        and is_num(crowd) and crowd > 0
        and people < crowd
    )

    if item["category"] == "人有我无":
        if act == "补齐投放":
            lines.append(
                "该人群属于人有我无，竞品已落地投放，且竞店投放转化率较高，本店暂未布局，补齐投放；"
                "该策略为竞店在此人群下的最优策略。"
            )
        else:
            lines.append(
                "该人群属于人有我无，竞品已落地投放，本店暂未布局，可投放测试效果；"
                "该策略为竞店在此人群下的最优策略。"
                "若测试效果较佳，可投入更高预算，扩大该人群投放规模。"
            )
        if under_crowd:
            lines.append("该投放人群规模受预算约束，若要实现更多人群覆盖，需追加预算。")
    elif item["category"] == "人有我弱":
        # PDF：禁止出现竞店转化率精准数字
        lines.append("该人群下竞店的平均转化率高于本店；竞店最高转化策略，予以推荐。")
        if under_crowd:
            lines.append("该投放人群规模受预算约束，若要实现更多人群覆盖，需追加预算。")
    elif item["category"] in ("人无我有",) or cat == "人无我优":
        lines.append(
            f"该人群下本店最优策略转化率为{pct(item.get('hist_cvr'))}，可选择沿用该策略。"
        )
        if under_crowd:
            lines.append("该投放人群规模受预算约束，若要实现更多人群覆盖，需追加预算。")
    elif item["category"] == "人有我优":
        base = (
            f"该人群属于人有我优，保持投放。"
            f"本店在此人群下最优策略历史转化率达 {pct(item.get('hist_cvr'))}，可直接沿用该策略。"
        )
        if under_crowd:
            base += (
                f"该投放人群可触达人数为 {int(crowd)}，受预算约束，"
                f"实际仅可投放 {int(people)}；若要实现更多人群覆盖，需追加预算。"
            )
        lines.append(base)
    else:
        # 基本持平等
        lines.append(
            f"该人群属于{cat}，{act}。"
            f"本店在此人群下最优策略历史转化率达 {pct(item.get('hist_cvr'))}，可直接沿用该策略。"
        )
        if under_crowd:
            lines.append("该投放人群规模受预算约束，若要实现更多人群覆盖，需追加预算。")
    return lines


def uncover_row(item):
    """04-B 预算未覆盖：对齐 PDF 最终版。"""
    src = item["source"]
    cat = item.get("category")
    if cat == "人有我优":
        reason = [
            "该策略本店平均转化率高于竞店，但由于本次预算限制，暂不覆盖该人群的投放。"
            "若要实现该人群覆盖，可追加预算投入。"
            f"该人群下，本店最优策略历史投转化率为：{pct(item.get('hist_cvr'))}"
        ]
    elif cat in ("人无我有", "基本持平") or item.get("display_category") == "人无我优":
        reason = [
            "该策略本店已有可执行方案，但由于本次预算限制，暂不覆盖该人群的投放。"
            "若要实现该人群覆盖，可追加预算投入。"
            f"该人群下，本店最优策略历史转化率为：{pct(item.get('hist_cvr'))}"
        ]
    else:
        # 人有我无 / 人有我弱
        side = "竞店" if src == "竞店" else "本店"
        reason = [
            f"该策略{side}已有可执行方案，但由于本次预算限制，暂不覆盖该人群的投放。"
            "若要实现该人群覆盖，可追加预算投入。"
            f"该人群下，{side}最优策略历史转化率为：{pct(item.get('hist_cvr'))}"
        ]
    return {
        "kind": "候选",
        "pool": item["pool"],
        "tag3": item["tag3"],
        "source": src,
        "action": item["action"],
        "include": item["include"],
        "exclude": item["exclude"],
        "crowd_id": item.get("crowd_id"),
        "crowd_desc": item.get("crowd_desc"),
        "crowd_count": item.get("crowd_count"),
        "hist_cvr": item.get("hist_cvr"),
        "est_cvr": item.get("est_cvr"),
        "est_cvr_04": (item["hist_cvr"] * EST_CONV_DISCOUNT_04) if is_num(item.get("hist_cvr")) else None,
        "est_roi_unit": item.get("est_roi_unit"),
        "reason": reason,
    }


def summarize_pool(p, selected, aov, remaining):
    rows = [x for x in selected if x["pool"] == p["pool"]["type"] and x["role"] in ("入选", "待填")]
    people = sum(x["people"] or 0 for x in rows)
    cost = sum(x["cost"] or 0 for x in rows)
    unit_roi = rows[0].get("est_roi_unit") if rows else None
    est_cvr = rows[0].get("est_cvr") if rows else None
    if CFG.get("round1"):
        return {
            "pool": p["pool"]["type"],
            "budget": p["targetBudget"],
            "people": None,
            "est_cvr": None,
            "est_roi": None,
            "est_conv_people": None,
            "est_gmv": None,
            "used_cost": None,
            "remaining": remaining,
            "n_selected": len(rows),
        }
    w_people = w_paid = gmv = 0.0
    for x in rows:
        if is_num(x.get("est_cvr")) and is_num(x.get("people")):
            w_people += x["people"]
            w_paid += x["people"] * x["est_cvr"]
            if is_num(x.get("success")) and is_num(aov):
                gmv += x["success"] * x["est_cvr"] * aov
    return {
        "pool": p["pool"]["type"],
        "budget": p["targetBudget"],
        "people": people or None,
        "est_cvr": (w_paid / w_people) if w_people else est_cvr,
        "est_roi": (gmv / cost) if cost > 0 else unit_roi,
        "est_conv_people": round(w_paid) if w_people else None,
        "est_gmv": gmv or None,
        "used_cost": cost or None,
        "remaining": remaining,
        "n_selected": len(rows),
    }


def pack_roi(selected, aov, total_budget):
    rows = [x for x in selected if x["role"] in ("入选", "待填")]
    if CFG.get("round1"):
        return {
            "used_cost": None,
            "budget": total_budget,
            "est_gmv": None,
            "est_conv_people": None,
            "est_roi": None,
            "n_selected": len(rows),
            "roi_note": "初版：人数/转化/roi 留空，待填写各策略可投人数后按预算切包",
        }
    cost = sum(x["cost"] or 0 for x in rows)
    gmv = conv_people = 0.0
    for x in rows:
        if is_num(x.get("est_cvr")) and is_num(aov) and is_num(x.get("success")):
            conv = x["success"] * x["est_cvr"]
            conv_people += conv
            gmv += conv * aov
            x["est_conv_people"] = conv
            x["est_gmv"] = conv * aov
            x["est_roi"] = (x["est_gmv"] / x["cost"]) if x.get("cost") else x.get("est_roi_unit")
        else:
            x["est_conv_people"] = None
            x["est_gmv"] = None
            x["est_roi"] = x.get("est_roi_unit")
    return {
        "used_cost": cost or None,
        "budget": total_budget,
        "est_gmv": gmv or None,
        "est_conv_people": conv_people or None,
        "est_roi": (gmv / cost) if cost > 0 else None,
        "n_selected": len(rows),
    }


# ---------- 输出 ----------
def json_safe(obj):
    if isinstance(obj, dict):
        return {str(k): json_safe(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [json_safe(v) for v in obj]
    if isinstance(obj, set):
        return sorted(json_safe(v) for v in obj)
    if isinstance(obj, date):
        return obj.isoformat()
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    return obj


def roi_window_note(roi):
    exp = roi.get("window_expanded_from")
    if not exp:
        return ""
    prev_n = roi.get("n_store_before_expand")
    prev_part = f"{exp} 仅 {prev_n} 条" if prev_n is not None else exp
    return f"（本店 {prev_part}，已扩窗至 W6；竞店/行业同步使用同一窗口）"


def write_md(stats, roi, shop, selected, others, pools, pack):
    lines = []
    lines += [
        "# 达霏欣营销策略规划",
        "",
        f"竞店：蔓迪　　节点：非大促　　对照：{shop['compare_label']} {shop['compare_start']}–{shop['compare_end']}　　"
        f"模式：{shop['diag_mode']}　　目标：拉新 80% + 促转 20%　　总预算：2 万元　　刊例价：0.23 元/条　　"
        f"主推商品：{CFG['sku']}　　商品客单价：{CFG['aov_sku']:.0f} 元",
        "",
        "## 数据过滤",
        "",
        f"- 原始行 {stats['raw']}；触点白名单（短信 / 富媒体咚咚）剔除 {stats['drop_touch']}；"
        f"非本店/竞店 {stats['drop_shop']}；实验组发送 < 1000 剔除 {stats['drop_sent']}；"
        f"增量转化率 < 0 剔除 {stats['drop_inc_neg']}；品类过滤 {stats['drop_cat']}（本次全店，未收窄）。",
        f"- 进入后续计算：**{stats['kept']}** 条。",
        "",
        "## ROI 预期诊断",
        "",
        f"- 取值窗口：{roi['window_label']} `{roi['window_start']}` ~ `{roi['window_end']}`{roi_window_note(roi)}",
        f"- 本店周期 ROI：**{fmt_roi(roi['r_store'])}**（仅展示，不参与可达性；本店有效记录 {roi['n_store']} 条）",
        f"- 竞店周期 ROI：**{fmt_roi(roi['r_competitor'])}**",
        f"- 行业周期 ROI：**{fmt_roi(roi['r_industry'])}**（{roi['industry_note']}）",
        f"- 本店客单价 AOV（历史全店）：**{fmt_roi(roi['aov'], 0)} 元**；本次测算改用主推商品 `{CFG['sku']}` 客单价 **{CFG['aov_sku']:.0f} 元**",
        f"- 用户目标 ROI：{fmt_roi(roi['r_target'], 0)} → **{roi['reachability']}**，组装模式：**{roi['assemble_mode']}**",
        "",
    ]
    if roi["reachability"] == "历史暂不支持":
        lines += [
            "> **产品澄清（Demo 弹窗文案）**：你的 ROI 根据目前竞品、行业、本店的历史投放情况预估暂时不能达到。"
            f"目前本店历史 ROI 为 {fmt_roi(roi['r_store'])}，竞店 ROI 为 {fmt_roi(roi['r_competitor'])}，"
            f"行业 ROI 为 {fmt_roi(roi['r_industry'])}，你可以进行修改。"
            "我们也可以按照最高可实现 ROI 继续给你输出。本次按「继续输出」处理。",
            "",
        ]
    lines += [
        "## 01 预算规划及收益预估",
        "",
        "按投放目标分配预算，预估转化人数",
        "",
        "| 一级目标 | 预算 | 预估投放人数 | 预估转化率 | 预估roi | 预估转化人数 |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    hint = "（当前条件下可实现的最高预估 ROI；人数未定，按预算加权）" if roi["assemble_mode"] == "最高可实现ROI" else ""
    for p in pools:
        if CFG.get("round1"):
            lines.append(f"| {p['pool']} | {fmt_money(p['budget'])} | — | — | — | — |")
        else:
            lines.append(
                f"| {p['pool']} | {fmt_money(p['budget'])} | — | {pct(p['est_cvr'])} | "
                f"{fmt_roi(p['est_roi'])} | — |"
            )
    if CFG.get("round1"):
        lines.append(f"| **合计** | {fmt_money(pack['budget'])} | — | — | — | — |")
        foot01 = (
            "初版假设无限预算：03 列出全部诊断策略，预估投放人数/成功人数/预算投入/投入占比留空。"
            "请在各策略行填写可投人数；收到后将按 2 万预算切包，钱够的留 03、不够的移 04。"
        )
    else:
        lines.append(
            f"| **合计** | {fmt_money(pack['budget'])} | — | — | "
            f"**{fmt_roi(pack['est_roi'])}**{hint} | — |"
        )
        foot01 = (
            "人数、成功人数、花费本轮留空，待后台圈定可投人数后再组装。"
            f"预估roi = 预估转化率 × 商品客单价 {CFG['aov_sku']:.0f} ÷ 0.23；本店 K=1.0，竞店 K=0.8。"
            "合计预估roi 按拉新/促转预算比例对入选策略单位 ROI 加权。"
        )
    lines += ["", foot01, "",
        "## 02 人群投放建议",
        "",
        "围绕投放目标，基于本店历史投放表现，进行店铺诊断，同时参考行业竞品投放表现，推荐人群投放方向",
        "",
        "| 一级目标 | 投放人群 | 本店平均转化率 | 本店历史投放占比 | 竞店平均转化率 | 分析结果 | 推荐动作 |",
        "|---|---|---:|---:|---:|---|---|",
    ]
    for p in shop["pools"]:
        for m in p["modules"]:
            share = pct(m["own_share"]) if is_num(m.get("own_share")) else "—"
            t = pct(m["tConv"]) if is_num(m.get("tConv")) else "无"
            c = pct(m["cConv"]) if is_num(m.get("cConv")) else "无"
            lines.append(
                f"| {p['pool']['type']} | {m['tag3']} | {t} | {share} | {c} | {m['analysis']} | {m['rec_action']} |"
            )
    lines += ["", "结合上表分析，可针对以下人群类型开展投放：", ""]
    for p in shop["pools"]:
        grouped = defaultdict(list)
        for m in p["modules"]:
            grouped[m["rec_action"]].append(m["tag3"])
        lines.append(f"**{p['pool']['type']}人群策略**")
        for act in ("保持投放", "优化投放", "补齐投放", "测试投放"):
            if grouped[act]:
                lines.append(f"- {act}：{'、'.join(grouped[act])}")
        lines.append("")
    lines += [
        "## 03 人群策略规划",
        "",
        "结合本次推广目标、预算额度，各策略历史转化效果与预估消耗，编排策略包，输出可落地的投放执行方案",
        "",
    ]
    if CFG.get("round1"):
        lines += [
            "| 一级目标 | 人群 | 投放触点 | 策略结构 | 完整人群包描述 | 过去的转化率 | 增量转化率 | 有效AB | 预估投放人数 | 预计成功人数 | 预算投入 | 投入占比 |",
            "|---|---|---|---|---|---:|---:|---|---:|---:|---:|---:|",
        ]
    else:
        lines += [
            "| 一级目标 | 人群 | 策略结构 | 完整人群包描述 | 预估投放人数 | 预计成功人数 | 预算投入 | 投入占比 |",
            "|---|---|---|---|---:|---:|---:|---:|",
        ]
    for x in selected:
        struct = abstract_struct_text(x)
        full_desc = format_full_crowd_desc(x.get("crowd_id"), x.get("crowd_desc"))
        if CFG.get("round1"):
            lines.append(
                f"| {x['pool']} | {x['tag3']} | {x.get('touch', '—')} | {struct.replace(chr(10), '  ')} | {full_desc.replace('|', '｜')} "
                f"| {pct(x.get('hist_cvr'))} | {pct(x.get('inc_conv')) if is_num(x.get('inc_conv')) else '—'} | {x.get('ab', '—')} | — | — | — | — |"
            )
        else:
            lines.append(
                f"| {x['pool']} | {x['tag3']} | {struct.replace(chr(10), '  ')} | {full_desc.replace('|', '｜')} "
                f"| {fmt_int(x.get('people'))} | {fmt_int(x.get('success'))} | {fmt_money(x.get('cost'))} | — |"
            )
    lines.append(f"| 合计 |  |  |  | {'— | — | — | — | ' if CFG.get('round1') else ''}— | — | — | — |")
    lines += ["", "## 04 其他策略建议", ""]
    if not others:
        if CFG.get("round1"):
            lines.append("暂无其他策略建议（初版仅放人有我优竞店差异化；本轮诊断无人有我优模块）。")
        else:
            lines.append("暂无其他策略建议")
    else:
        desc04 = (
            "受预算限制，部分人群未参与投放；同时，人有我优人群存在竞店优质策略可供参考。"
            if CFG.get("round1")
            else "本期先放入候选策略池；后台圈定可投人数后，再决定调入执行包或继续留在其他建议。"
        )
        lines += [
            desc04,
            "",
            "| 目标 | 建议人群 | 策略结构 | 完整人群包描述 | 预估投放人数 | 预估转化率 | 预估roi |",
            "|---|---|---|---|---:|---:|---:|",
        ]
        for o in others:
            rec = abstract_struct_text(o)
            full_desc = format_full_crowd_desc(o.get("crowd_id"), o.get("crowd_desc"))
            lines.append(
                f"| {o['pool']} | {o['tag3']}（{o['kind']} / {o['source']}） | "
                f"{rec.replace(chr(10), '  ')} | {full_desc.replace('|', '｜')} | "
                f"— | {pct(o.get('est_cvr_04'), 1)} | {fmt_roi(o.get('est_roi_unit'))} |"
            )
    OUT_MD.parent.mkdir(parents=True, exist_ok=True)
    OUT_MD.write_text("\n".join(lines), encoding="utf-8")


def write_xlsx(selected, others, roi, shop, pools, pack, stats):
    wb = Workbook()
    ws = wb.active
    ws.title = "03策略_待填人数"
    heads = [
        "一级目标", "三级策略", "来源", "诊断", "推荐动作", "人群包id",
        "圈选", "排除", "完整人群包描述", "选择理由", "可触达", "预计投放人数", "预计成功人数",
        "预算投入", "历史转化率", "预估转化率", "预估ROI", "AB状态", "角色",
    ]
    ws.append(heads)
    for x in selected:
        ws.append([
            x["pool"], x["tag3"], x["source"], x["display_category"], x["action"], x.get("crowd_id"),
            x.get("include"), x.get("exclude"),
            format_full_crowd_desc(x.get("crowd_id"), x.get("crowd_desc")),
            " ".join(x.get("reason") or []),
            x.get("crowd_count"), x.get("people"), x.get("success"), x.get("cost"),
            x.get("hist_cvr"), x.get("est_cvr"), x.get("est_roi"), x.get("ab"), x.get("role"),
        ])
    ws2 = wb.create_sheet("04其他")
    ws2.append(["类型", "一级目标", "三级策略", "来源", "圈选", "排除", "完整人群包描述", "理由", "预计投放人数", "预估转化率(×0.8)", "预估ROI"])
    for o in others:
        ws2.append([
            o["kind"], o["pool"], o["tag3"], o["source"], o.get("include"), o.get("exclude"),
            format_full_crowd_desc(o.get("crowd_id"), o.get("crowd_desc")),
            " ".join(o.get("reason") or []), None, o.get("est_cvr_04"), o.get("est_roi_unit"),
        ])
    ws3 = wb.create_sheet("01预算")
    ws3.append(["一级目标", "预算", "预估投放人数", "预估转化率", "预估roi", "预估转化人数", "实际花费"])
    for p in pools:
        ws3.append([p["pool"], p["budget"], p["people"], p["est_cvr"], p["est_roi"], p["est_conv_people"], p["used_cost"]])
    ws3.append(["合计", pack["budget"], None, None, pack["est_roi"], pack["est_conv_people"], pack["used_cost"]])
    ws4 = wb.create_sheet("ROI诊断")
    for k, v in roi.items():
        ws4.append([k, v])
    ws5 = wb.create_sheet("过滤统计")
    for k, v in stats.items():
        ws5.append([k, v])
    yellow = PatternFill("solid", fgColor="FFF3BF")
    for cell in ws[1]:
        cell.font = Font(bold=True)
    if ws.max_row >= 2:
        for row in ws.iter_rows(min_row=2, min_col=12, max_col=12):
            for c in row:
                c.fill = yellow
    wb.save(OUT_XLSX)


def set_run_font(run, size=10.5, bold=False, color=C_TEXT):
    run.font.name = FONT
    run._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = RGBColor.from_string(color)


def add_para(doc, text, size=10.5, bold=False, color=C_TEXT, space_before=0, space_after=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.4
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold, color=color)
    return p


def shade_cell(cell, fill):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    shd.set(qn("w:val"), "clear")
    tcPr.append(shd)


def set_cell(cell, text, size=9, bold=False, color=C_TEXT, fill=None):
    if fill:
        shade_cell(cell, fill)
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run("" if text is None else str(text))
    set_run_font(run, size=size, bold=bold, color=color)


def write_docx(roi, shop, selected, others, pools, pack, path: Path = OUT_DOCX):
    doc = Document()
    for sec in doc.sections:
        sec.page_width = Cm(21)
        sec.page_height = Cm(29.7)
        sec.left_margin = Cm(2)
        sec.right_margin = Cm(2)
        sec.top_margin = Cm(2)
        sec.bottom_margin = Cm(2)
    add_para(doc, "达霏欣营销策略规划", size=22, bold=True, space_after=6)
    if CFG.get("round1"):
        add_para(
            doc,
            "【初版】假设无限预算列出全部策略；预估投放人数/成功人数/预算投入/投入占比留空，待填写可投人数后出最终版。",
            size=10, color=C_FILL_FG, space_after=6,
        )
    add_para(
        doc,
        f"竞店：蔓迪　　节点：非大促　　对照：{shop['compare_label']} {shop['compare_start']}–{shop['compare_end']}　　"
        f"模式：{shop['diag_mode']}　　目标：拉新 80% + 促转 20%　　总预算：2 万元　　刊例价：0.23 元/条　　"
        f"主推商品：{CFG['sku']}　　商品客单价：{CFG['aov_sku']:.0f} 元",
        size=10.5, color=C_SOFT, space_after=10,
    )
    if roi["assemble_mode"] == "最高可实现ROI":
        add_para(
            doc,
            f"ROI 澄清：目标 ROI {fmt_roi(roi['r_target'],0)} 根据竞品/行业/本店历史暂不能达到"
            f"（本店 {fmt_roi(roi['r_store'])} / 竞店 {fmt_roi(roi['r_competitor'])} / 行业 {fmt_roi(roi['r_industry'])}）。"
            "以下按当前条件下可实现的最高预估 ROI 继续输出。",
            size=10.5, color=C_FILL_FG, space_after=10,
        )

    add_para(doc, "01  预算规划及收益预估", size=16, bold=True, space_before=8, space_after=2)
    add_para(doc, "按投放目标分配预算，预估转化人数", size=10, color=C_MUTE, space_after=8)
    hint = "（当前条件下可实现的最高预估 ROI）" if roi["assemble_mode"] == "最高可实现ROI" and not CFG.get("round1") else ""
    t = doc.add_table(rows=1 + len(pools) + 1, cols=6)
    t.style = "Table Grid"
    headers = ["一级目标", "预算", "预估投放人数", "预估转化率", "预估roi", "预估转化人数"]
    for i, h in enumerate(headers):
        set_cell(t.rows[0].cells[i], h, bold=True, fill="EEF2FF")
    for i, p in enumerate(pools):
        row = t.rows[i + 1].cells
        set_cell(row[0], p["pool"], bold=True)
        set_cell(row[1], fmt_money(p["budget"]))
        set_cell(row[2], "—")
        set_cell(row[3], "—" if CFG.get("round1") else pct(p["est_cvr"]))
        set_cell(row[4], "—" if CFG.get("round1") else fmt_roi(p["est_roi"]), bold=not CFG.get("round1"), color=C_PRIMARY if not CFG.get("round1") else C_TEXT)
        set_cell(row[5], "—")
    last = t.rows[len(pools) + 1].cells
    set_cell(last[0], "合计", bold=True, fill="F8FAFC")
    set_cell(last[1], fmt_money(pack["budget"]), bold=True, fill="F8FAFC")
    set_cell(last[2], "—", fill="F8FAFC")
    set_cell(last[3], "—", fill="F8FAFC")
    set_cell(last[4], "—" if CFG.get("round1") else f"{fmt_roi(pack['est_roi'])}{hint}", bold=True, color=C_PRIMARY if not CFG.get("round1") else C_TEXT, fill="F8FAFC")
    set_cell(last[5], "—", fill="F8FAFC")
    foot01 = (
        "初版：03 列出全部诊断策略，人数/转化/roi 留空；填写可投人数后按预算切包。"
        if CFG.get("round1")
        else f"人数、成功人数、花费本轮留空。预估roi = 预估转化率 × 主推商品客单价 {CFG['aov_sku']:.0f} ÷ 0.23。"
        "本店 K=1.0，竞店 K=0.8。合计为按池预算加权的单位 ROI。"
        f"{hint}"
    )
    add_para(doc, foot01, size=9.5, color=C_MUTE, space_before=6)

    add_para(doc, "02  人群投放建议", size=16, bold=True, space_before=12, space_after=2)
    add_para(
        doc,
        "围绕投放目标，基于本店历史投放表现，进行店铺诊断，同时参考行业竞品投放表现，推荐人群投放方向",
        size=10, color=C_MUTE, space_after=8,
    )
    n02 = sum(len(p["modules"]) for p in shop["pools"])
    t2 = doc.add_table(rows=1 + n02, cols=7)
    t2.style = "Table Grid"
    h2 = ["一级目标", "投放人群", "本店平均转化率", "本店历史投放占比", "竞店平均转化率", "分析结果", "推荐动作"]
    for i, h in enumerate(h2):
        set_cell(t2.rows[0].cells[i], h, bold=True, fill="EEF2FF")
    ri = 1
    action_color = {"保持投放": C_KEEP_FG, "优化投放": C_FILL_FG, "补齐投放": C_FILL_FG, "测试投放": C_TEST_FG}
    for p in shop["pools"]:
        for m in p["modules"]:
            row = t2.rows[ri].cells
            set_cell(row[0], p["pool"]["type"], bold=True)
            set_cell(row[1], m["tag3"])
            set_cell(row[2], pct(m["tConv"]) if is_num(m.get("tConv")) else "无")
            set_cell(row[3], pct(m["own_share"]) if is_num(m.get("own_share")) else "—")
            set_cell(row[4], pct(m["cConv"]) if is_num(m.get("cConv")) else "无")
            set_cell(row[5], m["analysis"])
            set_cell(row[6], m["rec_action"], bold=True, color=action_color.get(m["rec_action"], C_TEXT))
            ri += 1
    add_para(doc, "结合上表分析，可针对以下人群类型开展投放：", size=10.5, space_before=8, space_after=4)
    for p in shop["pools"]:
        grouped = defaultdict(list)
        for m in p["modules"]:
            grouped[m["rec_action"]].append(m["tag3"])
        add_para(doc, f"{p['pool']['type']}人群策略", size=11, bold=True, space_after=2)
        for act in ("保持投放", "优化投放", "补齐投放", "测试投放"):
            if grouped[act]:
                add_para(doc, f"· {act}：{'、'.join(grouped[act])}", size=10.5, space_after=2)

    add_para(doc, "03  人群策略规划", size=16, bold=True, space_before=12, space_after=2)
    add_para(
        doc,
        "结合本次推广目标、预算额度，各策略历史转化效果与预估消耗，编排策略包，输出可落地的投放执行方案",
        size=10, color=C_MUTE, space_after=8,
    )
    if CFG.get("round1"):
        n_cols_03 = 12
        h3 = ["一级目标", "人群", "投放触点", "策略结构", "完整人群包描述", "过去的转化率", "增量转化率", "有效AB",
               "预估投放人数", "预计成功人数", "预算投入", "投入占比"]
    else:
        n_cols_03 = 8
        h3 = ["一级目标", "人群", "策略结构", "完整人群包描述", "预估投放人数", "预计成功人数", "预算投入", "投入占比"]
    t3 = doc.add_table(rows=1 + len(selected) + 1, cols=n_cols_03)
    t3.style = "Table Grid"
    for i, h in enumerate(h3):
        set_cell(t3.rows[0].cells[i], h, bold=True, fill="EEF2FF")
    for i, x in enumerate(selected):
        row = t3.rows[i + 1].cells
        set_cell(row[0], x["pool"], bold=True)
        set_cell(row[1], x["tag3"])
        if CFG.get("round1"):
            set_cell(row[2], x.get("touch", "—"), size=9)
            set_cell(row[3], abstract_struct_text(x), size=8)
            set_cell(row[4], format_full_crowd_desc(x.get("crowd_id"), x.get("crowd_desc")), size=8)
            set_cell(row[5], pct(x.get("hist_cvr")))
            set_cell(row[6], pct(x.get("inc_conv")) if is_num(x.get("inc_conv")) else "—")
            set_cell(row[7], x.get("ab", "—"))
            set_cell(row[8], fmt_int(x.get("people")) if is_num(x.get("people")) else "—")
            set_cell(row[9], "—")
            set_cell(row[10], "—")
            set_cell(row[11], "—")
        else:
            set_cell(row[2], abstract_struct_text(x), size=8)
            set_cell(row[3], format_full_crowd_desc(x.get("crowd_id"), x.get("crowd_desc")), size=8)
            set_cell(row[4], fmt_int(x.get("people")) if is_num(x.get("people")) else "—")
            set_cell(row[5], fmt_int(x.get("success")) if is_num(x.get("success")) else "—")
            set_cell(row[6], fmt_money(x.get("cost")) if is_num(x.get("cost")) else "—")
            set_cell(row[7], pct(x.get("cost") / pack["used_cost"]) if is_num(x.get("cost")) and is_num(pack.get("used_cost")) and pack["used_cost"] > 0 else "—")
    last = t3.rows[len(selected) + 1].cells
    set_cell(last[0], "合计", bold=True, fill="F8FAFC")
    for ci in range(1, n_cols_03):
        set_cell(last[ci], "—" if ci >= (n_cols_03 - 4) else "", fill="F8FAFC")

    add_para(doc, "04  其他策略建议", size=16, bold=True, space_before=12, space_after=2)
    if not others:
        add_para(doc, "暂无其他策略建议", size=10.5)
    else:
        desc04 = "受预算限制，部分人群未参与投放；同时，人有我优人群存在竞店优质策略可供参考。若需要扩大投放覆盖范围，可追加预算，实现更多人群投放。"
        if not CFG.get("round1"):
            desc04 = "本期先放入候选策略池；后台圈定可投人数后，再决定调入执行包或继续留在其他建议。"
        add_para(doc, desc04, size=10, color=C_MUTE, space_after=8)
        t4 = doc.add_table(rows=1 + len(others), cols=7)
        t4.style = "Table Grid"
        h4 = ["目标", "建议人群", "策略结构", "完整人群包描述", "预估投放人数", "预估转化率", "预估roi"]
        for i, h in enumerate(h4):
            set_cell(t4.rows[0].cells[i], h, bold=True, fill="EEF2FF")
        for i, o in enumerate(others):
            row = t4.rows[i + 1].cells
            set_cell(row[0], o["pool"])
            set_cell(row[1], f"{o['tag3']}\n{o['kind']} / {o['source']}")
            set_cell(row[2], abstract_struct_text(o), size=8)
            set_cell(row[3], format_full_crowd_desc(o.get("crowd_id"), o.get("crowd_desc")), size=8)
            set_cell(row[4], "—")
            set_cell(row[5], pct(o.get("est_cvr_04"), 1))
            set_cell(row[6], fmt_roi(o.get("est_roi_unit")))
    path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(path)


def _html_action_tag(action):
    return {
        "保持投放": "tag-keep",
        "优化投放": "tag-fill",
        "补齐投放": "tag-fill",
        "测试投放": "tag-test",
    }.get(action, "tag-fill")


def _html_src_tag(source):
    return "tag-src-own" if source == "本店" else "tag-src-rival"


def _html_reason_list(reasons):
    items = "".join(f"<li>{html.escape(r)}</li>" for r in (reasons or []))
    return f'<details class="reason-fold"><summary>选择理由</summary><ul>{items}</ul></details>'


def _html_plan_nums():
    return (
        '<td class="plan-num muted">—</td>'
        '<td class="plan-num muted">—</td>'
        '<td class="plan-num muted">—</td>'
        '<td class="plan-num muted">—</td>'
    )


def _html_inc_exc(inc, exc):
    inc = finalize_formula_text(inc or "") or "—"
    exc = finalize_formula_text(exc or "") or "—"
    if inc.startswith("圈选："):
        inc = inc.split("：", 1)[-1]
    if exc.startswith("排除："):
        exc = exc.split("：", 1)[-1]
    return (
        f'<div class="ss-line"><span class="ss-k">圈选：</span><span>{html.escape(inc)}</span></div>'
        f'<div class="ss-line"><span class="ss-k">排除：</span><span>{html.escape(exc)}</span></div>'
    )


def _html_full_crowd(crowd_id, crowd_desc):
    text = format_full_crowd_desc(crowd_id, crowd_desc)
    return f'<div class="crowd-logic"><div>{html.escape(text)}</div></div>'


def render_html_03_rows(selected):
    rows = []
    r1 = CFG.get("round1", False)
    n_cols = 11 if r1 else 8
    prev_pool = None
    for x in selected:
        if prev_pool and prev_pool != x["pool"]:
            rows.append(f'<tr class="pool-split-row"><td colspan="{n_cols}"><div class="pool-split-line"></div></td></tr>')
        prev_pool = x["pool"]
        act_cls = _html_action_tag(x["action"])
        src_cls = _html_src_tag(x["source"])
        touch_col = ""
        hist_cols = ""
        if r1:
            touch_col = f'<td class="plan-num">{html.escape(x.get("touch") or "—")}</td>'
            hist_cols = (
                f'<td class="plan-num">{html.escape(pct(x.get("hist_cvr")))}</td>'
                f'<td class="plan-num">{html.escape(pct(x.get("inc_conv")) if is_num(x.get("inc_conv")) else "—")}</td>'
                f'<td class="plan-num">{html.escape(x.get("ab", "—"))}</td>'
            )
        reason_html = "" if r1 else _html_reason_list(x.get("reason"))
        rows.append(
            f'<tr>'
            f'<td class="goal-cell"><span class="tag tag-goal">{html.escape(x["pool"])}</span></td>'
            f'<td class="crowd-name">'
            f'<div class="crowd-name-main">{html.escape(x["tag3"])}</div>'
            f'</td>'
            f'{touch_col}'
            f'<td><div class="strat-struct">'
            f'<div class="ss-line"><span class="ss-k">来源：</span><span class="tag {src_cls}">{html.escape(x["source"])}</span>'
            f' <span class="tag {act_cls}">{html.escape(x["display_category"])} {html.escape(x["action"])}</span></div>'
            f'{_html_inc_exc(x.get("include"), x.get("exclude"))}'
            f'{reason_html}'
            f'</div></td>'
            f'<td><div class="crowd-block">{_html_full_crowd(x.get("crowd_id"), x.get("crowd_desc"))}</div></td>'
            f'{hist_cols}'
            f'{_html_plan_nums()}</tr>'
        )
    rows.append(
        f'<tr class="plan-total"><td colspan="{4 + (4 if r1 else 0)}">合计</td>'
        + _html_plan_nums()
        + "</tr>"
    )
    return "\n        ".join(rows)


def render_html_04_section(others):
    if not others:
        msg = (
            "暂无其他策略建议（初版仅放人有我优竞店差异化；本轮诊断无人有我优模块）。"
            if CFG.get("round1")
            else "暂无其他策略建议"
        )
        return (
            f'    <p class="desc">{html.escape(msg)}</p>\n'
            '    <p class="desc desc-after muted">填写可投人数并按预算切包后，预算未覆盖的策略将移入本节。</p>'
        )
    desc = (
        "受预算限制，部分人群未参与投放；同时，人有我优人群存在竞店优质策略可供参考。"
        if CFG.get("round1")
        else "本期先放入候选策略池；后台圈定可投人数后，再决定调入执行包或继续留在其他建议。"
    )
    body = [
        f'    <p class="desc">{html.escape(desc)}</p>',
        '    <div style="overflow-x:auto;">',
        '    <table class="tbl tbl-strat-extra">',
        "      <thead><tr>",
        "        <th>目标</th><th>建议人群</th><th>策略结构</th><th>完整人群包描述</th>",
        "        <th>预估投放人数</th><th>预估转化率</th><th>预估roi</th>",
        "      </tr></thead><tbody>",
    ]
    for o in others:
        src_cls = _html_src_tag(o.get("source", "竞店"))
        body.append(
            f'<tr><td class="goal-cell"><span class="tag tag-goal">{html.escape(o["pool"])}</span></td>'
            f'<td class="crowd-name"><div class="crowd-name-main">{html.escape(o["tag3"])}</div>'
            f'<div class="crowd-src-meta"><span class="tag {src_cls}">来源：{html.escape(o.get("source") or "—")}</span>'
            f'<span class="tag tag-cand">{html.escape(o.get("kind") or "差异化")}</span></div></td>'
            f'<td><div class="strat-struct">'
            f'{_html_inc_exc(o.get("include"), o.get("exclude"))}'
            f'{_html_reason_list(o.get("reason"))}</div></td>'
            f'<td><div class="crowd-block">{_html_full_crowd(o.get("crowd_id"), o.get("crowd_desc"))}</div></td>'
            f'<td class="plan-num muted">—</td>'
            f'<td class="plan-num">{html.escape(pct(o.get("est_cvr_04"), 1))}</td>'
            f'<td class="plan-num">{html.escape(fmt_roi(o.get("est_roi_unit")))}</td></tr>'
        )
    body += ["      </tbody></table>", "    </div>"]
    return "\n".join(body)


def render_html_01_rows(pools, pack):
    rows = []
    for p in pools:
        rows.append(
            f'<tr><td><span class="tag tag-goal">{html.escape(p["pool"])}</span></td>'
            f'<td>{html.escape(fmt_money(p["budget"]))}</td>'
            f'<td class="muted">—</td><td class="muted">—</td><td class="muted">—</td><td class="muted">—</td></tr>'
        )
    rows.append(
        f'<tr class="plan-total"><td><span class="tag tag-goal">合计</span></td>'
        f'<td>{html.escape(fmt_money(pack["budget"]))}</td>'
        f'<td class="muted">—</td><td class="muted">—</td><td class="muted">—</td><td class="muted">—</td></tr>'
    )
    return "\n        ".join(rows)


def write_demo_html(selected, others, pools, pack):
    import re

    for path in (OUT_HTML_DEMO, OUT_HTML):
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        text = re.sub(
            r'(<h2><span class="num">01</span>[\s\S]*?<tbody>\s*)[\s\S]*?(</tbody>)',
            lambda m: m.group(1) + "\n        " + render_html_01_rows(pools, pack) + "\n      " + m.group(2),
            text,
            count=1,
        )
        foot01 = (
            "初版：03 列出全部诊断策略，人数/转化/roi 留空；填写各策略可投人数后按 2 万预算切包。"
            if CFG.get("round1")
            else "人数、成功人数、花费本轮留空，待后台圈定可投人数后再组装。"
        )
        text = re.sub(
            r'(<p class="desc desc-after">)[^<]*(</p>\s*</section>\s*<section>\s*<h2><span class="num">02</span>)',
            rf"\1{html.escape(foot01)}\2",
            text,
            count=1,
        )
        if CFG.get("round1"):
            th03 = (
                "\n          <th>一级目标</th>\n          <th>人群</th>\n          <th>投放触点</th>\n          <th>策略结构</th>\n"
                "          <th>完整人群包描述</th>\n"
                "          <th>过去的转化率</th>\n          <th>增量转化率</th>\n          <th>有效AB</th>\n"
                "          <th>预估投放人数</th>\n          <th>预计成功人数</th>\n"
                "          <th>预算投入</th>\n          <th>投入占比</th>\n        "
            )
        else:
            th03 = (
                "\n          <th>一级目标</th>\n          <th>人群</th>\n          <th>策略结构</th>\n"
                "          <th>完整人群包描述</th>\n"
                "          <th>预估投放人数</th>\n          <th>预计成功人数</th>\n"
                "          <th>预算投入</th>\n          <th>投入占比</th>\n        "
            )
        text = re.sub(
            r'(<h2><span class="num">03</span>[\s\S]*?<thead>\s*<tr>\s*)[\s\S]*?(</tr>\s*</thead>\s*<tbody>)',
            lambda m: m.group(1) + th03 + m.group(2),
            text,
            count=1,
        )
        text = re.sub(
            r'(<h2><span class="num">03</span>[\s\S]*?<tbody>\s*)[\s\S]*?(</tbody>)',
            lambda m: m.group(1) + "\n        " + render_html_03_rows(selected) + "\n      " + m.group(2),
            text,
            count=1,
        )
        text = re.sub(
            r'(<h2><span class="num">04</span> 其他策略建议</h2>\s*)[\s\S]*?(</section>\s*</div>\s*<script>)',
            lambda m: m.group(1) + render_html_04_section(others) + "\n  " + m.group(2),
            text,
            count=1,
        )
        path.write_text(text, encoding="utf-8")


def slim_selected(xs):
    keys = [
        "pool", "tag3", "category", "display_category", "action", "source", "crowd_id",
        "include", "exclude", "crowd_count", "people", "success", "cost", "hist_cvr",
        "est_cvr", "est_roi", "est_roi_unit", "ab", "reason", "analysis", "tConv", "cConv", "own_share",
        "est_gmv", "est_conv_people",
    ]
    return [{k: x.get(k) for k in keys} for x in xs]


def main():
    print("loading", SRC.name)
    raw, headers = load_raw(SRC)
    kept, stats = filter_stats(raw)
    print("filter", stats)
    save_working_copy(kept, headers, DATA)
    roi = diagnose_roi(kept)
    print("ROI", {k: roi[k] for k in ("window_label", "r_store", "r_competitor", "r_industry", "aov", "reachability", "assemble_mode")})
    shop = diagnose_shop(kept)
    print("SHOP", shop["compare_label"], shop["compare_start"], shop["compare_end"], shop["diag_mode"], "modules",
          [(p["pool"]["type"], [m["tag3"] + "/" + m["rec_action"] for m in p["modules"]]) for p in shop["pools"]])
    selected, others, pools, pack = assemble(shop, roi)
    print("PACK", "n", pack["n_selected"], "roi", pack["est_roi"], "cost", pack["used_cost"])
    for x in selected:
        print(
            "  SEL", x["pool"], x["tag3"], x["source"],
            "cvr", x.get("est_cvr"), "roi", x.get("est_roi_unit"),
            "people", x.get("people"), "cost", x.get("cost"),
        )
    payload = {
        "cfg": {**CFG, "campaign_start": CFG["campaign_start"].isoformat(), "campaign_end": CFG["campaign_end"].isoformat()},
        "stats": stats,
        "roi": roi,
        "shop": {
            "compare_label": shop["compare_label"],
            "compare_start": shop["compare_start"],
            "compare_end": shop["compare_end"],
            "diag_mode": shop["diag_mode"],
            "cat_avg": shop["cat_avg"],
            "modules": [
                {
                    "pool": p["pool"]["type"],
                    "tag3": m["tag3"],
                    "category": m["category"],
                    "display_category": m["display_category"],
                    "action": m["rec_action"],
                    "tConv": m["tConv"],
                    "cConv": m["cConv"],
                    "own_share": m.get("own_share"),
                    "analysis": m["analysis"],
                }
                for p in shop["pools"] for m in p["modules"]
            ],
        },
        "selected": slim_selected(selected),
        "others": others,
        "pools": pools,
        "pack": pack,
    }
    OUT_JSON.write_text(json.dumps(json_safe(payload), ensure_ascii=False, indent=2), encoding="utf-8")
    write_md(stats, roi, shop, selected, others, pools, pack)
    write_xlsx(selected, others, roi, shop, pools, pack, stats)
    write_docx(roi, shop, selected, others, pools, pack)
    if CFG.get("round1"):
        write_docx(roi, shop, selected, others, pools, pack, OUT_DOCX_V1)
    write_demo_html(selected, others, pools, pack)
    print("wrote", OUT_MD)
    print("wrote", OUT_DOCX)
    if CFG.get("round1"):
        print("wrote", OUT_DOCX_V1)
    print("wrote", OUT_XLSX)
    print("wrote", OUT_JSON)
    print("wrote", OUT_HTML_DEMO)
    print("wrote", OUT_HTML)


if __name__ == "__main__":
    main()
