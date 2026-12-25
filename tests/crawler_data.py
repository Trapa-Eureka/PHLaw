"""크롤러 저장 데이터 확인. 네트워크와 DB 없이 돈다 (beautifulsoup4 필요)."""
import asyncio
import sys
import types
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "crawler"))


def stub(name, **attrs):
    sys.modules[name] = types.ModuleType(name)
    sys.modules[name].__dict__.update(attrs)


# ─── 가짜 DB: PostgREST upsert처럼 보낸 컬럼만 갱신한다 ───
tables, embedded, chunked = {}, [], []
fail_select = False


class Query:
    def __init__(self, table):
        self.rows = tables.setdefault(table, [])
        self.op, self.data, self.filters = None, None, {}

    def select(self, columns):
        self.op = "select"
        return self

    def upsert(self, data, on_conflict):
        self.op, self.data = "upsert", data
        return self

    def insert(self, data):
        self.op, self.data = "insert", data
        return self

    def delete(self):
        self.op = "delete"
        return self

    def eq(self, key, value):
        self.filters[key] = value
        return self

    def in_(self, key, values):
        return self

    def limit(self, _):
        return self

    def execute(self):
        found = [r for r in self.rows if all(r.get(k) == v for k, v in self.filters.items())]
        if self.op == "select":
            if fail_select:
                raise RuntimeError("select failed")
            return types.SimpleNamespace(data=[dict(r) for r in found])
        if self.op == "upsert":
            row = next((r for r in self.rows if r["source_url"] == self.data["source_url"]), None)
            if row is None:
                row = {"id": str(len(self.rows) + 1)}
                self.rows.append(row)
            row.update(self.data)
            return types.SimpleNamespace(data=[dict(row)])
        if self.op == "insert":
            self.rows.append(dict(self.data))
        return types.SimpleNamespace(data=[])


def embed(text, **_):
    embedded.append(text)
    return [text]


stub("dotenv", load_dotenv=lambda: None)
stub("supabase", create_client=lambda *a: types.SimpleNamespace(table=Query), Client=object)
stub("utils.embeddings", embed_single=embed)
stub("parsers.chunker", chunk_law_markdown=lambda text: chunked.append(text) or [])
import utils.ingest as ingest  # noqa: E402

run = asyncio.run


def saved(table, url):
    return next(r for r in tables[table] if r["source_url"] == url)


# ─── #98 PDF 변환 실패가 기존 본문을 덮어쓰지 않는다 ───
for table, upsert in (("admin_issuances", ingest.upsert_admin_issuance),
                      ("lgu_ordinances", ingest.upsert_lgu_ordinance),
                      ("laws", ingest.upsert_law),
                      ("jurisprudence", ingest.upsert_jurisprudence)):
    for empty in (None, ""):
        url = f"u/{table}/{empty!r}"
        good = {"source_url": url, "title": "T", "markdown_content": "FULL TEXT", "document_format": "pdf"}
        assert run(upsert(good))[1] == "new"
        failed = {**good, "markdown_content": empty}
        assert run(upsert(failed))[1] == "unchanged", (table, empty)
        assert saved(table, url)["markdown_content"] == "FULL TEXT", (table, empty)
        if table != "jurisprudence":
            assert "FULL TEXT" in saved(table, url)["embedding"][0], (table, "embedding")

# #106 변경 없는 문서는 다시 임베딩하지 않는다. 바뀌었거나 임베딩이 없으면 만든다.
url = "emb/admin"
base = {"source_url": url, "title": "T", "markdown_content": "BODY", "document_format": "html"}
run(ingest.upsert_admin_issuance(base))
embedded.clear()
assert run(ingest.upsert_admin_issuance(base))[1] == "unchanged"
assert embedded == [], embedded
run(ingest.upsert_admin_issuance({**base, "title": "T2"}))
assert len(embedded) == 1, embedded
run(ingest.upsert_admin_issuance({**base, "title": "T2", "markdown_content": "BODY2"}))
assert len(embedded) == 2, embedded
saved("admin_issuances", url).pop("embedding")
run(ingest.upsert_admin_issuance({**base, "title": "T2", "markdown_content": "BODY2"}))
assert len(embedded) == 3, embedded

# 본문 없이 처음 저장하는 것은 그대로 된다.
assert run(ingest.upsert_lgu_ordinance({"source_url": "new", "title": "T", "markdown_content": None}))[1] == "new"

# HTML 요약 대체: 기존 PDF 본문은 지키고, HTML 문서는 계속 갱신한다.
for table, upsert in (("admin_issuances", ingest.upsert_admin_issuance), ("laws", ingest.upsert_law)):
    url = f"html/{table}"
    run(upsert({"source_url": url, "title": "T", "markdown_content": "PDF BODY", "document_format": "pdf"}))
    fallback = {"source_url": url, "title": "T", "markdown_content": "summary", "document_format": "html"}
    assert run(upsert(fallback))[1] == "unchanged"
    assert saved(table, url)["markdown_content"] == "PDF BODY"
    assert saved(table, url)["document_format"] == "pdf"
    # NOT NULL 컬럼일 수 있어 빼지 않고 기존 값을 보낸다.
    assert ingest._keep_existing_content(fallback, saved(table, url))[0]["document_format"] == "pdf"

    url = f"plain/{table}"
    run(upsert({"source_url": url, "title": "T", "markdown_content": "v1", "document_format": "html"}))
    assert run(upsert({"source_url": url, "title": "T", "markdown_content": "v2",
                       "document_format": "html"}))[1] == "updated"
    assert saved(table, url)["markdown_content"] == "v2"

# 법령: raw_text만 바뀌면 저장하되, 임베딩과 청크는 기존 PDF 본문으로 만든다.
law = {"source_url": "ra", "title": "T", "raw_text": "page v1", "markdown_content": "PDF LAW",
       "document_format": "pdf"}
run(ingest.upsert_law(law))
chunked.clear()
again = {"source_url": "ra", "title": "T", "raw_text": "page v2", "document_format": "html"}
assert run(ingest.upsert_law(again))[1] == "updated"
assert saved("laws", "ra")["raw_text"] == "page v2"
assert saved("laws", "ra")["document_format"] == "pdf"
assert "PDF LAW" in saved("laws", "ra")["embedding"][0]
assert chunked == ["PDF LAW"], chunked

# 기존 값을 확인할 수 없으면 덮어쓰지 않고 실패로 센다.
fail_select = True
for upsert, data in ((ingest.upsert_law, again),
                     (ingest.upsert_admin_issuance, {"source_url": "html/admin_issuances", "title": "T",
                                                     "markdown_content": "s", "document_format": "html"}),
                     (ingest.upsert_lgu_ordinance, {"source_url": "new", "title": "T"})):
    assert run(upsert(data))[1] == "failed", upsert.__name__
assert saved("admin_issuances", "html/admin_issuances")["markdown_content"] == "PDF BODY"
fail_select = False


# ─── #99 링크 없는 조례 항목은 항목마다 다른 source_url을 갖는다 ───
pages = {}


async def fetch(url, **_):
    return pages.get(url, "")


class Client:
    def __init__(self, **_):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return None

    async def get(self, url, **kwargs):
        year = (kwargs.get("params") or {}).get("Year")
        return types.SimpleNamespace(text=pages.get((url, year), ""), raise_for_status=lambda: None)

    async def post(self, url, **_):
        return types.SimpleNamespace(text=pages.get(url, ""), raise_for_status=lambda: None)


async def nothing(*a, **k):
    return None


urls = []


async def collect(data):
    urls.append(data["source_url"])
    return "id", "new"


import bs4  # noqa: E402

# lxml 없이도 돌도록 표준 파서를 쓴다.
class Soup(bs4.BeautifulSoup):
    def __init__(self, markup="", features=None, **kwargs):
        super().__init__(markup, "html.parser", **kwargs)


bs4.BeautifulSoup = Soup
stub("httpx", AsyncClient=Client)
stub("utils.http", fetch=fetch, download_file=nothing)
stub("parsers.docx_parser", auto_convert=nothing)
import spiders.lgu_ordinances_spider as lgu  # noqa: E402

lgu.upsert_lgu_ordinance = collect


def table(*rows):
    return "<table>" + "".join(
        "<tr>" + "".join(f"<td>{c}</td>" for c in row) + "</tr>" for row in rows
    ) + "</table>"


def crawl(spider, limit=2):
    urls.clear()
    run(spider(limit=limit))
    return list(urls)


def distinct(spider, expected=2):
    first = crawl(spider, expected)
    assert len(first) == expected and len(set(first)) == expected, (spider.__name__, first)
    assert crawl(spider, expected) == first, (spider.__name__, "다시 수집해도 같아야 해요")
    return first


two = (("2024-001", "First ordinance"), ("2024-002", "Second ordinance"))

pages[f"{lgu.DAVAO_BASE}/"] = table(*two)
davao = distinct(lgu.crawl_davao)
# 목록이 밀려 다른 페이지에 나와도 같은 주소다.
pages[f"{lgu.DAVAO_BASE}/"] = table(("2024-003", "Third ordinance"))
pages[f"{lgu.DAVAO_BASE}/?page=2"] = table(*two)
assert crawl(lgu.crawl_davao, 3)[1:] == davao

pages[(lgu.GENSANTOS_API, "2020")] = table(*two)
distinct(lgu.crawl_gensantos)

for dead in ("", "#", "javascript:void(0)"):
    pages[lgu.MARIKINA_URL] = "".join(
        f'<a class="view-ordinance" data-url="{dead}" data-title="Ordinance No. {n} of the city">x</a>'
        for n in (1, 2))
    distinct(lgu.crawl_marikina)

anchors = '<div class="entry-content"><a href="#">City Ordinance One</a><a href="#">City Ordinance Two</a></div>'
pages[lgu.BACOLOD_YEAR_SLUGS[2024]] = anchors
distinct(lgu.crawl_bacolod)
pages[lgu.MUNTINLUPA_PAGES[0]] = anchors
distinct(lgu.crawl_muntinlupa)

# 번호가 비었거나 숫자가 없는 항목
blank = (("", "First ordinance"), ("", "Second ordinance"))
pages[f"{lgu.SAN_JUAN_BASE}?page=1"] = table(*blank)
distinct(lgu.crawl_san_juan)
pages[lgu.ILOILO_URL] = table(*(("r", n, t) for n, t in blank))
distinct(lgu.crawl_iloilo_province)

# 번호가 있는 기존 주소 형식은 바꾸지 않는다 (바꾸면 같은 항목이 두 번 저장된다).
pages[f"{lgu.SAN_JUAN_BASE}?page=1"] = table(*two)
assert crawl(lgu.crawl_san_juan)[0] == f"{lgu.SAN_JUAN_BASE}?page=1&ref=2024_001"
pages[lgu.ILOILO_URL] = table(*(("r", n, t) for n, t in two))
assert crawl(lgu.crawl_iloilo_province)[0] == f"{lgu.ILOILO_URL}#2024_001"


# ─── #100 amended_by는 배열, 못 찾으면 키를 보내지 않는다 ───
import spiders.lawphil_spider as ra  # noqa: E402

html = "<body><h1>Republic Act No. 1</h1><p>{}</p><p>" + "body " * 40 + "</p></body>"
data, _ = ra.parse_ra_page(html.format("Amended by: Republic Act No. 2. Repealed by: RA 3."), "https://x/a")
assert data["amended_by"] == ["Republic Act No. 2. Repealed by: RA 3"], data["amended_by"]
data, _ = ra.parse_ra_page(html.format("Nothing here."), "https://x/a")
assert "amended_by" not in data and "repealed_by" not in data, data

print("ok")
