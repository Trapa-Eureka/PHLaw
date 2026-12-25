"""Bacolod/Muntinlupa 연도별 주소가 새해까지 이어지는지 확인한다. 네트워크 없이 돈다."""
import sys
import types
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "crawler"))


def stub(name, **attrs):
    m = types.ModuleType(name)
    m.__dict__.update(attrs)
    sys.modules[name] = m


async def _n(*a, **k):
    return None

stub("httpx", AsyncClient=object)
stub("bs4", BeautifulSoup=object)
stub("parsers")
stub("parsers.docx_parser", auto_convert=_n)
stub("utils")
stub("utils.http", fetch=_n, download_file=_n)
stub("utils.ingest", upsert_lgu_ordinance=_n, log_crawl=_n)

from spiders import lgu_ordinances_spider as s  # noqa: E402

b = s.bacolod_year_urls(2027)
assert b[2025] == s.BACOLOD_YEAR_SLUGS[2025]
assert b[2026] == "https://bacolodcity.gov.ph/2026-city-ordinance/"
assert b[2027] == "https://bacolodcity.gov.ph/2027-city-ordinance/"
assert s.bacolod_year_urls(2025) == s.BACOLOD_YEAR_SLUGS

m = s.muntinlupa_pages(2027)
assert "https://muntinlupacity.gov.ph/city-ordinances-2026/" in m
assert "https://muntinlupacity.gov.ph/city-ordinances-2027/" in m
assert m[:len(s.MUNTINLUPA_PAGES)] == s.MUNTINLUPA_PAGES
assert s.muntinlupa_pages(2025) == s.MUNTINLUPA_PAGES
print("ok")
