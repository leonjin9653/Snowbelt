from datetime import datetime, timezone

import httpx
import pytest

from collectors import parsing
from collectors.parsing import (
    open_and_total, report_date, says_closed, says_open, status_with_counts,
)
from collectors.snow_report import ResortStatus

URL = "https://example.com/report"
JAN_2 = datetime(2027, 1, 2, 15, 0, tzinfo=timezone.utc)


def reply(status, **headers):
    return httpx.Response(status, text=f"page {status}", headers=headers,
                          request=httpx.Request("GET", URL))


@pytest.fixture
def web(monkeypatch):
    """Queue of answers for httpx.get; .waits records the pauses."""
    class Web:
        answers, waits = [], []
    web = Web()
    web.answers, web.waits = [], []

    def get(url, **kwargs):
        answer = web.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(parsing.httpx, "get", get)
    monkeypatch.setattr(parsing.time, "sleep", web.waits.append)
    return web


@pytest.mark.parametrize("first", [httpx.ReadTimeout("slow"), reply(502)])
def test_a_hiccup_gets_one_more_try(web, first):
    web.answers = [first, reply(200)]
    assert parsing.fetch_page(URL) == "page 200"
    assert web.waits == [parsing.RETRY_WAIT_S]


def test_the_second_failure_is_final(web):
    web.answers = [reply(500), reply(500), reply(200)]
    with pytest.raises(httpx.HTTPStatusError):
        parsing.fetch_page(URL)
    assert len(web.answers) == 1


@pytest.mark.parametrize("refusal", [reply(403), reply(404), reply(503, **{"cf-mitigated": "challenge"})])
def test_a_refusal_is_never_retried(web, refusal):
    web.answers = [refusal, reply(200)]
    with pytest.raises(httpx.HTTPStatusError):
        parsing.fetch_page(URL)
    assert web.waits == []


@pytest.mark.parametrize("text, counts", [
    ("Trails Open - 3/15", (3, 15)), ("0 / 6", (0, 6)), ("N/A", None), (None, None),
])
def test_open_and_total(text, counts):
    assert open_and_total(text) == counts


@pytest.mark.parametrize("text", [
    "January 2, 2027", "Jan 2, 2027", "January 2 2027", "Saturday, January 2nd, 2027",
    "Jan 2, 2027, 8:15 a.m.",
    "January 2, 2026",   # last year's number, typed in the first days of the new one
])
def test_report_date(text):
    assert report_date(text, JAN_2) == datetime(2027, 1, 2, 5, 0, tzinfo=timezone.utc)


@pytest.mark.parametrize("text", ["", None, "TBD", "28/12/2026", "Smarch 3, 2027", "February 30, 2027"])
def test_unclear_date_is_none(text):
    assert report_date(text, JAN_2) is None


@pytest.mark.parametrize("text, day", [
    ("December 31, 2026", datetime(2026, 12, 31, 5, 0, tzinfo=timezone.utc)),
    ("Apr 6, 2026", datetime(2026, 4, 6, 4, 0, tzinfo=timezone.utc)),   # really is old
])
def test_other_dates_keep_their_year(text, day):
    assert report_date(text, JAN_2) == day


@pytest.mark.parametrize("text", [
    "Open", "OPEN - NIGHT ONLY", "Open today", "Open 9am - 9pm", "Open, tubing closed",
])
def test_open_now(text):
    assert says_open(text) and not says_closed(text)


@pytest.mark.parametrize("text", [
    "Opens at noon", "Opening soon", "Open soon", "Open Saturday", "Open Sat. 9am",
    "Open Jan 9", "OPEN DECEMBER 26", "Open tomorrow", "Not open today", "", None,
])
def test_not_open_now(text):
    assert not says_open(text)


@pytest.mark.parametrize("text", ["Closed", "CLOSED FOR SEASON", "Currently closed", "Closed - weather"])
def test_closed(text):
    assert says_closed(text)


@pytest.mark.parametrize("runs, lifts, words, expected", [
    (7, 2, {}, (ResortStatus.OPEN, 7)),
    (21, 0, {}, (ResortStatus.CLOSED, None)),           # Moonstone at 9 PM: the lifts have stopped
    (0, 0, {}, (ResortStatus.UNKNOWN, 0)),
    (5, 0, {"open_": True}, (ResortStatus.OPEN, 5)),    # the resort says open in words
])
def test_status_needs_a_running_lift(runs, lifts, words, expected):
    assert status_with_counts(runs, lifts, **{"closed": False, **words}) == expected
