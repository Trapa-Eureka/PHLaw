"""
extract_lawyers.py
판례(jurisprudence) 텍스트에서 변호사 정보를 추출해 docs/LAWYER_LIST.md 로 저장.
최신 판례(created_at DESC)부터 처리.
"""

import os, re, sys
from collections import defaultdict
import requests

SUPABASE_URL = "https://whmslnwhaumdlarennuo.supabase.co"
SERVICE_KEY  = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndobXNsbndoYXVtZGxhcmVubnVvIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTAxNDc2NCwiZXhwIjoyMDkwNTkwNzY0fQ.WmHdTKfwh9OExo6064_Rcn_swiXBHpzybF06y8mSbNw"

HEADERS = {
    "apikey":        SERVICE_KEY,
    "Authorization": f"Bearer {SERVICE_KEY}",
    "Content-Type":  "application/json",
}

# ─── Regex patterns ────────────────────────────────────────────────────────────

# "Atty. Juan Dela Cruz" / "Atty Juan Dela Cruz"
ATTY_RE = re.compile(
    r'\bAtty\.?\s+([A-Z][a-z]{1,}(?:\s+[A-Z]\.?)?\s+[A-Z][A-Za-z\'\-]{2,}(?:\s+[A-Z][A-Za-z\'\-]{2,}){0,2})',
)

# Interrogative / common English words to exclude from names
_STOP_WORDS = {
    'What', 'When', 'Where', 'Who', 'Whom', 'Which', 'Why', 'How',
    'Were', 'Was', 'Are', 'Have', 'Has', 'Had', 'Did', 'Does', 'Do',
    'The', 'This', 'That', 'These', 'Those', 'There', 'Their', 'They',
    'His', 'Her', 'Its', 'Our', 'Your', 'And', 'But', 'For', 'With',
    'Not', 'All', 'Any', 'Some', 'Such', 'Said', 'Same',
    'Well', 'You', 'She', 'Him', 'Them', 'Then', 'Now', 'New',
    'Also', 'Both', 'Each', 'Even', 'Just', 'More', 'Most', 'Much',
    'Only', 'Over', 'Same', 'Very', 'While', 'Will', 'With',
}

# Generic job-title prefixes that should NOT be treated as law firm names
_FIRM_GENERIC = {
    'Public', 'General', 'Legal', 'Corporate', 'Chief', 'City',
    'Provincial', 'Defense', 'Court', 'Special', 'Broadcast',
    'Senior', 'Deputy', 'Acting', 'Assistant', 'Associate',
    'Advertising', 'Regional', 'National', 'State',
}

# "Counsel for Petitioner: ..." / "counsel for respondent" lines
COUNSEL_LINE_RE = re.compile(
    r'(?:Counsel\s+for\s+(?:Petitioner|Respondent|Appellant|Appellee|[A-Z][a-z]+)s?)\s*[:\-]\s*(.+)',
    re.IGNORECASE,
)

# Law firm / office  (e.g. "Santos & Associates Law Office", "Dela Cruz Law Firm")
FIRM_RE = re.compile(
    r'([A-Z][A-Za-z\'\-]+(?:\s*[,&]\s*[A-Z][A-Za-z\'\-]+)*'
    r'\s+(?:Law\s+(?:Firm|Office|Group|Offices|Associates|Partners)|'
    r'Associates|Counsel|Attorneys?(?:\s+at\s+Law)?))',
)

# ─── Fetch helpers ─────────────────────────────────────────────────────────────

def fetch_page(offset: int, limit: int = 500) -> list:
    url = (
        f"{SUPABASE_URL}/rest/v1/jurisprudence"
        f"?select=id,title,date_promulgated,markdown_content,facts,ruling,ratio"
        f"&order=date_promulgated.desc.nullslast"
        f"&limit={limit}&offset={offset}"
    )
    r = requests.get(url, headers=HEADERS, timeout=60)
    r.raise_for_status()
    return r.json()

def total_count() -> int:
    url = f"{SUPABASE_URL}/rest/v1/jurisprudence?select=id"
    r = requests.get(url, headers={**HEADERS, "Prefer": "count=exact", "Range-Unit": "items", "Range": "0-0"}, timeout=15)
    cr = r.headers.get("Content-Range", "")
    if "/" in cr:
        return int(cr.split("/")[1])
    return 0

# ─── Extraction ────────────────────────────────────────────────────────────────

def normalize_name(name: str) -> str:
    # collapse whitespace, strip trailing punctuation
    name = re.sub(r'\s+', ' ', name).strip().rstrip('.,;:')
    return name

def extract_from_text(text: str) -> tuple[set, set, set]:
    """Returns (atty_names, counsel_blocks, firm_names)"""
    atty_names:     set = set()
    counsel_blocks: set = set()
    firm_names:     set = set()

    if not text:
        return atty_names, counsel_blocks, firm_names

    # 1) Atty. patterns
    for m in ATTY_RE.finditer(text):
        name = normalize_name(m.group(1))
        if 3 <= len(name) <= 60:
            # Reject if any word in the name is a stop word
            words = name.split()
            if any(w in _STOP_WORDS for w in words):
                continue
            # Must have at least 2 words (first name + last name)
            if len(words) < 2:
                continue
            atty_names.add(name)

    # 2) Counsel lines — only if the value looks like a name/firm (starts with capital, not a clause)
    for m in COUNSEL_LINE_RE.finditer(text):
        val = m.group(1).strip().rstrip('.,;')
        val = re.sub(r'\s+', ' ', val)
        # Skip if too long (a sentence, not a name), or starts with lowercase
        if not val or len(val) > 120 or val[0].islower():
            continue
        # Skip if it looks like a sentence (contains common verbs/articles mid-phrase)
        if re.search(r'\b(the|that|which|when|were|was|has|have|filed|ruling)\b', val, re.I):
            continue
        counsel_blocks.add(val[:120])

    # 3) Law firms
    for m in FIRM_RE.finditer(text):
        firm = normalize_name(m.group(1))
        if 5 <= len(firm) <= 100:
            # Skip generic job-title patterns (e.g. "Public Attorney", "Legal Counsel")
            first_word = firm.split()[0]
            if first_word in _FIRM_GENERIC:
                continue
            firm_names.add(firm)

    return atty_names, counsel_blocks, firm_names

# ─── Main ──────────────────────────────────────────────────────────────────────

def main():
    print("Counting records …", flush=True)
    total = total_count()
    print(f"Total jurisprudence rows: {total}", flush=True)

    all_attys:    dict = defaultdict(set)   # name → set of case titles
    all_counsel:  set  = set()
    all_firms:    dict = defaultdict(set)   # firm → set of case titles

    offset = 0
    PAGE   = 500
    processed = 0

    while True:
        rows = fetch_page(offset, PAGE)
        if not rows:
            break

        for row in rows:
            # Combine all text fields for maximum coverage
            text = " ".join(filter(None, [
                row.get("markdown_content") or "",
                row.get("facts") or "",
                row.get("ruling") or "",
                row.get("ratio") or "",
            ]))
            title = (row.get("title") or "Unknown").strip()[:120]
            date  = (row.get("date_promulgated") or "")[:10]
            label = f"{title} ({date})" if date else title

            attys, counsels, firms = extract_from_text(text)

            for a in attys:
                all_attys[a].add(label)
            for c in counsels:
                all_counsel.add(c)
            for f in firms:
                all_firms[f].add(label)

            processed += 1

        print(f"  Processed {processed}/{total} …", flush=True)
        offset += PAGE
        if offset >= total:
            break

    print(f"\nExtracted: {len(all_attys)} attorneys, {len(all_firms)} law firms", flush=True)

    # ─── Write LAWYER_LIST.md ──────────────────────────────────────────────────
    out_path = os.path.join(os.path.dirname(__file__), "..", "docs", "LAWYER_LIST.md")
    out_path = os.path.normpath(out_path)

    lines = []
    lines.append("# Lawyer List — Extracted from Jurisprudence")
    lines.append("")
    lines.append(f"> 자동 추출 — 판례 {total:,}건 파싱 결과")
    lines.append(f"> 추출 기준: 최신 판례부터 / 변호사 {len(all_attys):,}명 / 법무법인 {len(all_firms):,}개")
    lines.append("")
    lines.append("---")
    lines.append("")

    # ── Section 1: Individual Attorneys ───────────────────────────────────────
    lines.append("## 개인 변호사 (Atty.)")
    lines.append("")

    sorted_attys = sorted(all_attys.items(), key=lambda x: x[0])
    for i, (name, cases) in enumerate(sorted_attys, 1):
        sample = sorted(cases)[:3]
        sample_str = " / ".join(sample)
        lines.append(f"{i}. **{name}**")
        lines.append(f"   - 출처 판례: {sample_str}")
        if len(cases) > 3:
            lines.append(f"   - 외 {len(cases) - 3}건")
        lines.append("")

    lines.append("---")
    lines.append("")

    # ── Section 2: Law Firms ───────────────────────────────────────────────────
    lines.append("## 법무법인 / 로펌 (Law Firm / Office)")
    lines.append("")

    sorted_firms = sorted(all_firms.items(), key=lambda x: (-len(x[1]), x[0]))
    for i, (firm, cases) in enumerate(sorted_firms, 1):
        sample = sorted(cases)[:3]
        sample_str = " / ".join(sample)
        lines.append(f"{i}. **{firm}**")
        lines.append(f"   - 출처 판례: {sample_str}")
        if len(cases) > 3:
            lines.append(f"   - 외 {len(cases) - 3}건")
        lines.append("")

    lines.append("---")
    lines.append("")
    lines.append("> **참고**: 자동 추출 데이터이므로 일부 오탐이 포함될 수 있습니다.")
    lines.append("> 실제 변호사 디렉토리 등록 전 수동 검수가 필요합니다.")
    lines.append("")

    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"\n✓ Saved → {out_path}", flush=True)
    print(f"  Attorneys : {len(all_attys):,}", flush=True)
    print(f"  Law firms : {len(all_firms):,}", flush=True)
    print(f"  Counsel blocks: {len(all_counsel):,}", flush=True)

if __name__ == "__main__":
    main()
