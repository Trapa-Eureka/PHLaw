"""patchright 브라우저가 없을 때의 동작을 확인한다. 네트워크와 추가 패키지 없이 돈다."""
import asyncio
import os
import signal
import sys
import tempfile
import time
import types
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "crawler"))

import utils.playwright_http as http  # noqa: E402

MISSING = "BrowserType.launch: Executable doesn't exist at /x/chrome"
real_exec = asyncio.create_subprocess_exec
state = {}


class Page:
    async def goto(self, *a, **k):
        async def body():
            return b"%PDF-1"
        return types.SimpleNamespace(status=200, body=body)

    async def content(self):
        return "<html>ok</html>"

    async def close(self):
        pass


class Browser:
    async def new_context(self, **k):
        return self

    async def new_page(self):
        return Page()

    async def close(self):
        pass


class Playwright:
    async def __aenter__(self):
        return types.SimpleNamespace(chromium=self)

    async def __aexit__(self, *a):
        return False

    async def launch(self, **k):
        state["launches"] += 1
        if state["error"]:
            raise RuntimeError(state["error"])
        return Browser()


sys.modules["patchright"] = types.ModuleType("patchright")
sys.modules["patchright.async_api"] = types.ModuleType("patchright.async_api")
sys.modules["patchright.async_api"].async_playwright = Playwright


async def fake_exec(*cmd, **k):
    """설치 명령을 기록하고, 같은 옵션으로 가짜 명령을 진짜 프로세스로 돌린다."""
    state["installs"].append(list(cmd))
    if state["fixes"]:
        state["error"] = None
    return await real_exec(*state["fake"], **k)


async def no_sleep(*a):
    pass


http.asyncio = types.SimpleNamespace(
    **{**vars(asyncio), "sleep": no_sleep, "create_subprocess_exec": fake_exec})


def reset(error, fake, fixes=False):
    http._install_tried = False
    state.update(error=error, fake=fake, fixes=fixes, launches=0, installs=[])


def fetch_error():
    try:
        asyncio.run(http.patchright_fetch("https://x/"))
    except Exception as e:
        return str(e)
    return None


COMMAND = [sys.executable, "-m", "patchright", "install", "chromium"]
OK, FAIL = ["sh", "-c", "exit 0"], ["sh", "-c", "exit 1"]

with tempfile.TemporaryDirectory() as tmp:
    pdf = os.path.join(tmp, "a.pdf")
    # 세 함수 모두 브라우저가 없으면 설치한 뒤 이어서 받는다.
    for call, expected in (
        (lambda: http.patchright_fetch("https://x/"), "<html>ok</html>"),
        (lambda: http.patchright_download("https://x/a.pdf", pdf), True),
        (lambda: http.patchright_fetch_multi(["https://x/"]), {"https://x/": "<html>ok</html>"}),
    ):
        reset(MISSING, OK, fixes=True)
        assert asyncio.run(call()) == expected
        assert state["installs"] == [COMMAND] and state["launches"] == 2, state

    # 브라우저가 있으면 설치하지 않는다.
    reset(None, OK)
    assert fetch_error() is None
    assert state["installs"] == [] and state["launches"] == 1, state

    # 다른 오류는 설치하지 않고 그대로 올린다.
    reset("error while loading shared libraries: libnss3.so", OK)
    assert "libnss3" in fetch_error()
    assert state["installs"] == [] and state["launches"] == 1, state

    # 설치가 실패하면 원래 오류를 올리고, 다음 URL에서 다시 받지 않는다.
    reset(MISSING, FAIL)
    assert fetch_error() == fetch_error() == MISSING
    assert state["installs"] == [COMMAND], state

    # 설치 명령을 띄우지 못해도 원래 오류를 올린다.
    reset(MISSING, [os.path.join(tmp, "none")])
    assert fetch_error() == MISSING

    # 시간이 넘으면 손자 프로세스까지 끝낸다.
    mark = os.path.join(tmp, "mark")
    slow = ["sh", "-c", f"(sleep 1; touch '{mark}') & wait"]
    reset(MISSING, slow)
    http.INSTALL_TIMEOUT = 0.2
    assert fetch_error() == MISSING

    # Ctrl+C로 중단해도 바로 멈추고 손자 프로세스를 남기지 않는다.
    async def interrupted():
        # Python 3.11의 asyncio.run처럼 SIGINT를 태스크 취소로 바꾼다 (3.9에서도 같은 조건).
        loop = asyncio.get_running_loop()
        task = asyncio.ensure_future(http.patchright_fetch("https://x/"))
        loop.add_signal_handler(signal.SIGINT, task.cancel)
        loop.call_later(0.2, os.kill, os.getpid(), signal.SIGINT)
        try:
            await task
        except asyncio.CancelledError:
            return True
        return False

    reset(MISSING, slow)
    http.INSTALL_TIMEOUT = 30
    started = time.monotonic()
    assert asyncio.run(interrupted())
    assert time.monotonic() - started < 0.9, "중단이 설치가 끝날 때까지 미뤄졌어요"
    assert state["installs"] == [COMMAND], state

    time.sleep(1.3)
    assert not os.path.exists(mark), "내려받기 프로세스가 남아 있어요"
