"""
PHLaw 전체 크롤러 실행 스크립트

사용법:
  python run_all.py              # 작년+올해 전체 수집
  python run_all.py --update     # 최신 항목만 빠르게 확인 (일상 업데이트용)
  python run_all.py --test       # 카테고리별 5건씩 동작 확인
  python run_all.py --ra-only    # Republic Acts만 (LawPhil) — 기본 작년~올해
  python run_all.py --ra-only --year-from=2006 --year-to=2023  # RA 역사 수집
  python run_all.py --eo-only    # Executive Orders만 (LawPhil) — 기본 작년~올해
  python run_all.py --eo-only --year-from=2006 --year-to=2023  # EO 역사 수집
  python run_all.py --juris-only # 판례만 (SC E-Library — 기본 소스)
  python run_all.py --juris-lawphil # 판례만 (LawPhil — 레거시)
  python run_all.py --admin-only # 행정규칙만 (BIR, DOLE, SEC, Official Gazette AO, LTO)
  python run_all.py --lto-only   # LTO 외국 운전면허 전환 자료만
  python run_all.py --lgu-only   # 자치법규만 (Valenzuela, Davao, Marikina)
  python run_all.py --ca-only    # 항소법원(CA) 결정만 (LawPhil)
  python run_all.py --ca-only --year-from=2018 --year-to=2024  # CA 연도 범위 지정
  python run_all.py --targeted   # By Topic 핵심 법령 + 1987 헌법 직접 크롤
  python run_all.py --chanrobles # Civil Code / RPC / CA 613 (Chan Robles)

--update 모드 동작:
  - RA: 최신 100건 (가장 최근 번호순)
  - EO: 최신 30건
  - 판례: 현재 월 + 직전 월만 (SC E-Library)
  - 행정규칙: 소스별 최신 20건
  변경된 것만 law_updates에 기록됨 (변경 없으면 skip)
"""

import asyncio
import logging
import sys
from datetime import datetime
from typing import Optional
from dotenv import load_dotenv
from utils.years import recent_years
from utils.failures import FAILURES

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("crawler.log", encoding="utf-8"),
    ]
)
logger = logging.getLogger("run_all")

from spiders.lawphil_spider       import crawl_ra_list
from spiders.executive_orders_spider import crawl_executive_orders
from spiders.jurisprudence_spider  import crawl_jurisprudence        # LawPhil (레거시)
from spiders.sc_elibrary_spider    import crawl_sc_elibrary           # SC E-Library (기본)
from spiders.admin_issuances_spider import crawl_admin_issuances
from spiders.lgu_ordinances_spider  import crawl_lgu_ordinances
from spiders.targeted_spider        import crawl_targeted_laws
from spiders.ca_decisions_spider    import crawl_ca_decisions          # CA 항소법원

# Chan Robles 스파이더 — 2차에서 활성화 (파일 존재 시 import)
try:
    from spiders.chanrobles_spider import crawl_chanrobles
    _CHANROBLES_AVAILABLE = True
except ImportError:
    _CHANROBLES_AVAILABLE = False

# --update 모드에서 각 카테고리별 최대 수집 건수
UPDATE_LIMIT_RA    = 100
UPDATE_LIMIT_EO    = 30
UPDATE_LIMIT_JURIS = 10   # SC E-Library: 월별 최신 10건
UPDATE_LIMIT_ADMIN = 20
UPDATE_LIMIT_LGU   = 20


def _update_years_for_juris() -> list:
    """SC E-Library 업데이트용: 현재 월 + 직전 월 연도"""
    now = datetime.utcnow()
    years = {now.year}
    if now.month == 1:
        years.add(now.year - 1)
    return list(years)


async def main():
    args = sys.argv[1:]

    test_mode        = "--test"           in args
    update_mode      = "--update"         in args
    run_ra           = "--ra-only"        in args
    run_eo           = "--eo-only"        in args
    run_juris        = "--juris-only"     in args   # SC E-Library (기본)
    run_juris_lawphil = "--juris-lawphil" in args   # LawPhil (레거시)
    run_admin        = "--admin-only"     in args
    run_lto          = "--lto-only"       in args
    run_lgu          = "--lgu-only"       in args
    run_ca           = "--ca-only"        in args
    run_targeted     = "--targeted"       in args
    run_chanrobles   = "--chanrobles"     in args

    # SC E-Library 역사 수집용 연도 범위 파라미터
    # 사용법: python run_all.py --juris-only --year-from 1996 --year-to 2010
    year_from: Optional[int] = None
    year_to:   Optional[int] = None
    for arg in args:
        if arg.startswith("--year-from="):
            year_from = int(arg.split("=")[1])
        elif arg.startswith("--year-to="):
            year_to = int(arg.split("=")[1])

    # 거꾸로 된 범위는 빈 목록이 되고, RA는 빈 목록을 "전체 연도"로 해석한다.
    if year_from and year_to and year_from > year_to:
        sys.exit(f"--year-from={year_from} is later than --year-to={year_to}")

    # 특정 카테고리 플래그가 없으면 전체 실행
    run_all_cats = not any([
        run_ra, run_eo, run_juris, run_juris_lawphil,
        run_admin, run_lto, run_lgu, run_ca, run_targeted, run_chanrobles,
    ])

    if test_mode:
        mode_label   = "TEST"
        limit_ra     = limit_eo = 5
        limit_juris  = 3
        limit_admin  = 3
        limit_lgu    = 3
        years        = recent_years()
        juris_years  = years
    elif update_mode:
        mode_label   = "UPDATE (최신 항목만)"
        limit_ra     = UPDATE_LIMIT_RA
        limit_eo     = UPDATE_LIMIT_EO
        limit_juris  = UPDATE_LIMIT_JURIS
        limit_admin  = UPDATE_LIMIT_ADMIN
        limit_lgu    = UPDATE_LIMIT_LGU
        years        = recent_years()
        juris_years  = _update_years_for_juris()
    else:
        mode_label   = "FULL CRAWL"
        limit_ra     = limit_eo = limit_juris = limit_admin = limit_lgu = None
        years        = recent_years()
        juris_years  = years

    logger.info(f"=== {mode_label} | years={years} ===")

    if run_ra or run_all_cats:
        if year_from and year_to:
            ra_years = list(range(year_from, year_to + 1))
            logger.info(f"--- Republic Acts 역사 수집 시작 (LawPhil {year_from}~{year_to}) ---")
            await crawl_ra_list(limit=limit_ra, years=ra_years)
        else:
            logger.info("--- Republic Acts 수집 시작 (LawPhil) ---")
            await crawl_ra_list(limit=limit_ra, years=years)

    if run_eo or run_all_cats:
        if year_from and year_to:
            eo_years = list(range(year_from, year_to + 1))
            logger.info(f"--- Executive Orders 역사 수집 시작 (LawPhil {year_from}~{year_to}) ---")
            await crawl_executive_orders(limit=limit_eo, years=eo_years)
        else:
            logger.info("--- Executive Orders 수집 시작 (LawPhil) ---")
            await crawl_executive_orders(limit=limit_eo, years=years)

    # 판례: SC E-Library가 기본, --juris-lawphil 플래그로 LawPhil 레거시 사용 가능
    if run_juris or run_all_cats:
        # 연도 범위 지정 시 역사 수집 모드
        if year_from and year_to:
            hist_years = list(range(year_from, year_to + 1))
            logger.info(f"--- 판례 역사 수집 시작 (SC E-Library {year_from}~{year_to}) ---")
            await crawl_sc_elibrary(years=hist_years, limit_per_month=None)
        else:
            logger.info("--- 판례 수집 시작 (SC E-Library 1996~현재) ---")
            await crawl_sc_elibrary(years=juris_years, limit_per_month=limit_juris)

    if run_juris_lawphil:
        logger.info("--- 판례 수집 시작 (LawPhil — 레거시) ---")
        await crawl_jurisprudence(limit_per_month=limit_juris, years=juris_years)

    if run_admin or run_lto or run_all_cats:
        admin_sources = ["lto"] if run_lto and not run_admin and not run_all_cats else None
        if year_from and year_to:
            admin_years = list(range(year_from, year_to + 1))
            logger.info(f"--- 행정규칙 역사 수집 시작 (BIR/DOLE/SEC/OG-AO/LTO, {year_from}~{year_to}) ---")
            await crawl_admin_issuances(limit_per_source=limit_admin, sources=admin_sources, years=admin_years)
        else:
            logger.info("--- 행정규칙 수집 시작 (BIR / DOLE / SEC / OG-AO / LTO) ---")
            await crawl_admin_issuances(limit_per_source=limit_admin, sources=admin_sources, years=years)

    if run_lgu or run_all_cats:
        logger.info("--- 자치법규 수집 시작 (Valenzuela / Davao / Marikina) ---")
        await crawl_lgu_ordinances(limit_per_source=limit_lgu)

    if run_ca:
        if year_from and year_to:
            logger.info(f"--- CA 항소법원 결정 수집 ({year_from}~{year_to}) ---")
            await crawl_ca_decisions(year_from=year_from, year_to=year_to,
                                     limit=limit_juris)
        elif test_mode:
            logger.info("--- CA 항소법원 결정 수집 (TEST 20건) ---")
            await crawl_ca_decisions(limit=20)
        else:
            logger.info("--- CA 항소법원 결정 수집 (전체) ---")
            await crawl_ca_decisions()

    if run_targeted:
        logger.info("--- By Topic 핵심 법령 수집 시작 (LawPhil targeted) ---")
        await crawl_targeted_laws()

    if run_chanrobles:
        if _CHANROBLES_AVAILABLE:
            logger.info("--- Chan Robles 수집 시작 (Civil Code / RPC / CA 613) ---")
            await crawl_chanrobles()
        else:
            logger.warning("chanrobles_spider.py 미존재 — 2차 구현 후 사용 가능")

    if FAILURES:
        logger.error(f"=== 실패 {len(FAILURES)}건 ===")
        for f in FAILURES:
            logger.error(f"  {f}")
        return 1
    logger.info("=== 완료 ===")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
