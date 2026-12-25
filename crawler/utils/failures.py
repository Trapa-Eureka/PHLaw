"""크롤 실패 모음 — run_all.py가 끝날 때 0이 아닌 종료 코드를 내는 데 쓴다."""

FAILURES: list = []


def record_failure(source: str, message: str) -> None:
    FAILURES.append(f"{source}: {message}")
