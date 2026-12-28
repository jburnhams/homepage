"""`homepage doctor | set | serve | print`, on strata-python's `cli`."""

import argparse
import socket
import sys
from collections.abc import Sequence

from strata_python import cli, web

from . import __version__, perfstats, render, resources
from .server import Shared, Status, create_app
from .settings import SETTINGS, split_pair

PORT = 8365


def _status(*, live: bool) -> tuple[Status, str, perfstats.Perf]:
    sampler = resources.Sampler()
    if live:
        sampler.start()
    else:
        sampler.sample()
    host = socket.gethostname()
    status = Status(
        SETTINGS.get("sites"),
        SETTINGS.get("state"),
        SETTINGS.get("repos"),
        sampler=sampler,
        hostname=host,
        jobs=[split_pair(e) for e in SETTINGS.get_list("jobs")],
        disks=[split_pair(e) for e in SETTINGS.get_list("disks")],
        screen=SETTINGS.get("screen"),
        games=SETTINGS.get("games"),
        files=split_pair(SETTINGS.get("files"))[0],
    )
    perf = perfstats.Perf(SETTINGS.get("perf"), mem_total_gb=lambda: resources.read_mem().get("total_kb", 0) / 1048576)
    return status, host, perf


def _shared() -> Shared | None:
    folder = split_pair(SETTINGS.get("files"))[1]
    if not folder:
        return None
    return Shared(folder, SETTINGS.get("cache"), int(SETTINGS.get("video_cache_gb")) * 10**9)


def _serve(host: str, port: int) -> None:
    status, hostname, perf = _status(live=True)
    web.serve(
        create_app(status, hostname, perf=perf, shared=_shared()),
        ["--host", host, "--port", str(port)],
        default_port=PORT,
    )


def _print(_args: argparse.Namespace) -> int:
    status, hostname, perf = _status(live=False)
    sys.stdout.write(render.page(status.get(), hostname, perf=perf.get("24h")) + "\n")
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="homepage")
    sub = parser.add_subparsers(dest="cmd", required=True)
    cli.add_doctor(
        sub,
        "homepage",
        __version__,
        ("fastapi", "uvicorn"),
        checks=[
            cli.Check("systemctl", cli.program("systemctl", "the page reads systemd user units")),
            cli.Check("git", cli.program("git", "needed to compare running and checked-out code")),
        ],
    )
    cli.add_set(sub, SETTINGS)
    cli.add_serve(sub, _serve, default_port=PORT)
    sub.add_parser("print", help="the plain page on stdout").set_defaults(fn=_print)
    args = parser.parse_args(argv)
    return int(args.fn(args))
