"""run_all.py가 넘기는 수집 연도를 확인한다. 네트워크, DB, 추가 패키지 없이 돈다."""
import asyncio
import logging
import sys
import types
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "crawler"))
calls = {}


def recorder(name):
    async def crawl(*args, **kwargs):
        calls[name] = kwargs.get("years")
    return crawl


def stub(module, **attrs):
    sys.modules[module] = types.ModuleType(module)
    sys.modules[module].__dict__.update(attrs)


stub("dotenv", load_dotenv=lambda: None)
for module, func in [
    ("lawphil_spider", "crawl_ra_list"),
    ("executive_orders_spider", "crawl_executive_orders"),
    ("jurisprudence_spider", "crawl_jurisprudence"),
    ("sc_elibrary_spider", "crawl_sc_elibrary"),
    ("admin_issuances_spider", "crawl_admin_issuances"),
    ("lgu_ordinances_spider", "crawl_lgu_ordinances"),
    ("targeted_spider", "crawl_targeted_laws"),
    ("ca_decisions_spider", "crawl_ca_decisions"),
    ("chanrobles_spider", "crawl_chanrobles"),
]:
    stub(f"spiders.{module}", **{func: recorder(func)})
logging.FileHandler = lambda *a, **k: logging.NullHandler()  # crawler.log를 만들지 않는다

import run_all  # noqa: E402
import utils.years  # noqa: E402


def run(now, *args):
    class Clock(datetime):
        @classmethod
        def utcnow(cls):
            return now

    utils.years.datetime = run_all.datetime = Clock
    sys.argv = ["run_all.py", *args]
    calls.clear()
    asyncio.run(run_all.main())
    return dict(calls)


for year in (2026, 2027, 2030):
    now = datetime(year, 6, 1)
    for mode in ([], ["--test"], ["--update"]):
        got = run(now, *mode)
        for name in ("crawl_ra_list", "crawl_executive_orders", "crawl_admin_issuances"):
            assert got[name] == [year - 1, year], (year, mode, name, got[name])
    assert run(now)["crawl_sc_elibrary"] == [year - 1, year]
    assert run(now, "--juris-lawphil")["crawl_jurisprudence"] == [year - 1, year]

got = run(datetime(2027, 6, 1), "--ra-only", "--year-from=2006", "--year-to=2008")
assert got["crawl_ra_list"] == [2006, 2007, 2008], got

try:
    run(datetime(2027, 6, 1), "--ra-only", "--year-from=2010", "--year-to=2006")
except SystemExit:
    assert not calls, calls
else:
    raise AssertionError("reversed year range must fail")
