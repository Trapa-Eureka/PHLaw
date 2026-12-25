"""수집 연도 계산"""

from datetime import datetime
from typing import List


def recent_years() -> List[int]:
    """기본 수집 연도: 작년 + 올해 (UTC, 오름차순). 그 이전은 --year-from/--year-to로 수집."""
    year = datetime.utcnow().year
    return [year - 1, year]
