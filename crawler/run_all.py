"""
PH-Law 전체 크롤러 실행 스크립트

사용법:
  python run_all.py              # 2024/2025 전체 수집 (최초 1회)
  python run_all.py --update     # 최신 항목만 빠르게 확인 (일상 업데이트용)
  python run_all.py --test       # 카테고리별 5건씩 동작 확인
  python run_all.py --ra-only    # Republic Acts만
  python run_all.py --eo-only    # Executive Orders만
  python run_all.py --juris-only # 판례만
  python run_all.py --admin-only # 행정규칙만 (BIR, DOLE, SEC, Official Gazette AO)
  python run_all.py --lgu-only   # 자치법규만 (Valenzuela, Davao, Marikina)

--update 모드 동작:
  - RA: 최신 100건 (가장 최근 번호순)
  - EO: 최신 30건
  - 판례: 현재 월 + 직전 월만
  - 행정규칙: 소스별 최신 20건
  변경된 것만 law_updates에 기록됨 (변경 없으면 skip)
"""

import asyncio
import logging
import sys
from datetime import datetime
from dotenv import load_dotenv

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

from spiders.lawphil_spider import crawl_ra_list
from spiders.executive_orders_spider import crawl_executive_orders
from spiders.jurisprudence_spider import crawl_jurisprudence
from spiders.admin_issuances_spider import crawl_admin_issuances
from spiders.lgu_ordinances_spider import crawl_lgu_ordinances

YEARS = [2024, 2025]

# --update 모드에서 각 카테고리별 최대 수집 건수
UPDATE_LIMIT_RA    = 100   # 최신 RA 100건
UPDATE_LIMIT_EO    = 30    # 최신 EO 30건
UPDATE_LIMIT_JURIS = 10    # 월별 최신 판례 10건
UPDATE_LIMIT_ADMIN = 20    # 소스별 최신 행정규칙 20건
UPDATE_LIMIT_LGU   = 20    # 소스별 최신 자치법규 20건


def _current_years_for_update() -> list:
    """업데이트 모드에서 확인할 연도: 현재연도 + 작년"""
    now = datetime.utcnow()
    return list({now.year, now.year - 1} & {2024, 2025})


async def main():
    args = sys.argv[1:]

    test_mode   = "--test"        in args
    update_mode = "--update"      in args
    run_ra      = "--ra-only"     in args
    run_eo      = "--eo-only"     in args
    run_juris   = "--juris-only"  in args
    run_admin   = "--admin-only"  in args
    run_lgu     = "--lgu-only"    in args

    # 특정 카테고리 플래그가 없으면 전체 실행
    run_all_cats = not (run_ra or run_eo or run_juris or run_admin or run_lgu)

    if test_mode:
        mode_label  = "TEST"
        limit_ra    = limit_eo = 5
        limit_juris = 3
        limit_admin = 3
        limit_lgu   = 3
        years       = YEARS
    elif update_mode:
        mode_label  = "UPDATE (최신 항목만)"
        limit_ra    = UPDATE_LIMIT_RA
        limit_eo    = UPDATE_LIMIT_EO
        limit_juris = UPDATE_LIMIT_JURIS
        limit_admin = UPDATE_LIMIT_ADMIN
        limit_lgu   = UPDATE_LIMIT_LGU
        years       = _current_years_for_update()
    else:
        mode_label  = "FULL CRAWL"
        limit_ra    = limit_eo = limit_juris = limit_admin = limit_lgu = None
        years       = YEARS

    logger.info(f"=== {mode_label} | years={years} ===")

    if run_ra or run_all_cats:
        logger.info("--- Republic Acts 수집 시작 ---")
        await crawl_ra_list(limit=limit_ra, years=years)

    if run_eo or run_all_cats:
        logger.info("--- Executive Orders 수집 시작 ---")
        await crawl_executive_orders(limit=limit_eo, years=years)

    if run_juris or run_all_cats:
        logger.info("--- Jurisprudence 수집 시작 ---")
        await crawl_jurisprudence(limit_per_month=limit_juris, years=years)

    if run_admin or run_all_cats:
        logger.info("--- 행정규칙 수집 시작 (BIR / DOLE / SEC / OG-AO) ---")
        await crawl_admin_issuances(limit_per_source=limit_admin, years=years)

    if run_lgu or run_all_cats:
        logger.info("--- 자치법규 수집 시작 (Valenzuela / Davao / Marikina) ---")
        await crawl_lgu_ordinances(limit_per_source=limit_lgu)

    logger.info("=== 완료 ===")


if __name__ == "__main__":
    asyncio.run(main())
