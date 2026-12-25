"""스파이더의 수집 범위를 확인한다. 네트워크, DB, 추가 패키지 없이 돈다."""
import asyncio
import sys
import types
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "crawler"))


def stub(name, **attrs):
    sys.modules[name] = types.ModuleType(name)
    sys.modules[name].__dict__.update(attrs)


class Link(dict):
    def get_text(self, **_):
        return "Department Order " + self["href"]


class Post:
    name = "article"

    def __init__(self, url):
        self.url = url

    def find(self, tag=None, **kwargs):
        return Link(href=self.url) if tag == "a" else None  # 날짜 태그는 없다


class Soup:
    """목록 페이지 HTML 대신 글 주소를 공백으로 이은 문자열을 받는다."""

    def __init__(self, html, *_):
        self.posts = [Post(u) for u in html.split()]

    def select(self, _):
        return self.posts

    def find(self, *a, **k):
        return None

    def find_all(self, *a, **k):
        return []


async def nothing(*a, **k):
    return None


stub("bs4", BeautifulSoup=Soup)
stub("parsers.docx_parser", auto_convert=nothing)
stub("utils.http", fetch=nothing, download_file=nothing)
stub("utils.ingest", upsert_admin_issuance=nothing, upsert_law=nothing, log_crawl=nothing,
     _check_existing=nothing)

import spiders.admin_issuances_spider as admin  # noqa: E402
import spiders.executive_orders_spider as eo  # noqa: E402
import spiders.lawphil_spider as ra  # noqa: E402


async def unchanged(data):
    saved.append(data["source_url"])
    return "id", "unchanged"


def page_number(url):
    return int(url.rstrip("/").split("/")[-1]) if "/page/" in url else 1


admin.upsert_admin_issuance = unchanged
for crawl in (admin.crawl_og_administrative_orders, admin.crawl_dole):
    # 페이지당 글 10개가 끝없이 이어지고 모두 DB에 이미 있어도, limit만큼만 처리한다.
    async def endless(url):
        if "/post/" in url:
            return ""
        page = page_number(url)
        assert page < 10, "limit에서 멈추지 않았어요"
        return " ".join(f"https://x/post/{page}-{i}" for i in range(10))

    saved = []
    admin.patchright_fetch = endless
    assert asyncio.run(crawl(limit=20)) == (0, 0, 0)
    assert len(saved) == 20, (crawl.__name__, len(saved))

    # limit이 없어도 새 글이 없는 페이지가 나오면 멈춘다.
    pages = []

    async def repeating(url):
        if "/post/" in url:
            return ""
        pages.append(page_number(url))
        # 스파이더는 fetch 예외를 삼키므로, 끝없이 돌면 빈 목록을 주고 밖에서 확인한다.
        return "https://x/post/a https://x/post/b" if len(pages) < 5 else ""

    saved = []
    admin.patchright_fetch = repeating
    asyncio.run(crawl())
    assert pages == [1, 2], (crawl.__name__, pages)
    assert saved == ["https://x/post/a", "https://x/post/b"], (crawl.__name__, saved)

# BIR: 목록에 없던 해도 페이지 주소를 만들어 수집한다.
seen = []


async def discover(url):
    seen.append(url)
    return "9999"


async def fetch_year(code, prefix, issuance_type, year, limit):
    return 0, 0, 0


admin._bir_discover_code, admin._bir_fetch_year = discover, fetch_year
asyncio.run(admin.crawl_bir(years=[2028, 2027, 2019]))
assert seen == [f"https://www.bir.gov.ph/{y}-{slug}"
                for slug in ("Revenue-Regulations", "Revenue-Memorandum-Circulars")
                for y in (2027, 2028)], seen

# RA, EO: 목록 순서와 상관없이 번호가 큰 것부터 limit만큼 받는다.
for module, crawl, parser, url in (
    (ra, ra.crawl_ra_list, "parse_ra_index", "ra2026/ra_{}_2026.html"),
    (eo, eo.crawl_executive_orders, "parse_eo_index", "eo2026/eo_{}_2026.html"),
):
    fetched = []

    async def fetch(u):
        fetched.append(u)
        return ""

    links = [{"url": url.format(n), "title": ""} for n in (9, 120, 30)]
    module.fetch = fetch
    setattr(module, parser, lambda *a, **k: list(links))
    setattr(module, parser.replace("index", "page"), lambda *a: None)
    asyncio.run(crawl(limit=2, years=[2026]))
    assert fetched[1:] == [url.format(120), url.format(30)], fetched

# SEC: 본문과 임베딩이 이미 저장된 문서는 다시 내려받지 않고 저장도 부르지 않는다 (#106)
class SecLink(dict):
    def get_text(self, **_):
        return "Memorandum Circular MC 5 2026"


class SecSoup:
    def __init__(self, *_):
        pass

    def find_all(self, *a, **k):
        return [SecLink(href="https://sec.test/a.pdf"), SecLink(href="https://sec.test/b.pdf")]


async def sec_index(_):
    return ""


stored = {"https://sec.test/a.pdf": {"markdown_content": "x", "embedding": [1]},
          "https://sec.test/b.pdf": {"markdown_content": "x"}}
downloads, upserts = [], []


async def sec_download(u):
    downloads.append(u)
    return "text"


async def sec_upsert(d):
    upserts.append(d["source_url"])
    return "1", "unchanged"


admin.BeautifulSoup = SecSoup
admin.patchright_fetch = sec_index
admin._check_existing = lambda t, u: stored.get(u)
admin._download_and_convert = sec_download
admin.upsert_admin_issuance = sec_upsert
asyncio.run(admin.crawl_sec())
assert downloads == ["https://sec.test/b.pdf"], downloads  # 임베딩 없는 것만 다시 처리
assert upserts == ["https://sec.test/b.pdf"], upserts
print("sec skip ok")
