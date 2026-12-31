import sys
import time
from datetime import datetime, timezone

import httpx

from collectors import db, raw_store, validate
from collectors.adapters import (
    boler, brimacombe, chicopee, dagmar, glen_eden, lakeridge, moonstone, snow_valley,
)

# Horseshoe is on hold until it gives permission (D27): its terms allow personal,
# non-commercial use only. Its adapter stays in adapters/, ready to add back here.
ADAPTERS = [
    moonstone, snow_valley, glen_eden, dagmar, boler, lakeridge, chicopee, brimacombe,
]
DELAY_BETWEEN_RESORTS_S = 10  # politeness: some resorts ask for a 10 s crawl delay
# A page can change so that the parser still runs but can no longer tell open from closed
# (Snow Valley, Dec 28 to 31). Three reports is one day of scrapes.
UNKNOWN_STREAK = 3
# Response headers worth keeping when a site refuses a request (cf-* come from Cloudflare)
EVIDENCE_HEADERS = ("server", "cf-ray", "cf-mitigated")


def scrape_all(adapters=ADAPTERS, delay=DELAY_BETWEEN_RESORTS_S) -> list[str]:
    """Scrape every adapter. Returns the slugs that need a look: failed,
    suspicious, or unknown for a while."""
    not_ok = []
    for i, adapter in enumerate(adapters):
        if i > 0:
            time.sleep(delay)
        try:
            status = scrape(adapter)
        except Exception as e:
            # e.g. the resort isn't in the database yet; keep going with the others
            print(f"{adapter.SLUG}: ERROR - {e}")
            status = "error"
        if status not in ("success", "skipped"):
            not_ok.append(adapter.SLUG)
    return not_ok


def scrape(adapter) -> str:
    """Scrape one resort and log the run.

    Returns "success", "failed", "suspicious", "unknown" (saved, but the hill's status
    has been unreadable for a while, see _status_went_unknown), or "skipped" for a resort
    marked inactive (it isn't fetched at all, like the weather jobs and the API skip it).
    """
    started_at = datetime.now(timezone.utc)

    with db.connect() as conn:
        resort_id, active = db.get_resort(conn, adapter.SLUG)
        if not active:
            print(f"{adapter.SLUG}: skipped - marked inactive in the resorts table")
            return "skipped"
        raw_path = None

        def log_run(status, message=None):
            """One row in scrape_runs. Uses raw_path as it is when called."""
            return db.save_scrape_run(conn, resort_id, "snow_report", started_at,
                                      datetime.now(timezone.utc), status, message, raw_path)

        def give_up(status, message):
            log_run(status, message)
            print(f"{adapter.SLUG}: {status.upper()} - {message}")
            return status

        try:
            html = adapter.fetch()
            raw_path = _save_raw(adapter.SLUG, started_at, html)
            report = adapter.parse(html, scraped_at=started_at)
        except Exception as e:
            if isinstance(e, httpx.HTTPStatusError):
                # Keep the error page as well: it shows *why* the site refused us
                raw_path = _save_raw(adapter.SLUG, started_at, e.response.text)
            return give_up("failed", _describe_error(e))

        try:
            previous_depth = db.get_latest_base_depth(
                conn, resort_id, since=started_at - validate.DEPTH_JUMP_WINDOW)
            problems = validate.validate(report, previous_depth)
            if not problems:
                # The run row and its report are saved together or not at all, so there's
                # never a "success" run without a report (or a report without its run)
                with conn.transaction():
                    run_id = log_run("success")
                    db.save_snow_report(conn, report, resort_id, run_id)
        except Exception as e:
            # Anything half-saved was rolled back; still log the attempt
            return give_up("failed", f"could not check or save the report: {_describe_error(e)}")
        if problems:
            return give_up("suspicious", "; ".join(problems))

        print(f"{adapter.SLUG}: saved {report}")
        if _status_went_unknown(db.get_recent_statuses(conn, resort_id, UNKNOWN_STREAK + 1)):
            print(f"{adapter.SLUG}: WARNING - status unknown {UNKNOWN_STREAK} times in a row. "
                  "Compare its page with what the adapter reads.")
            return "unknown"
        return "success"


def _status_went_unknown(newest_first: list[str]) -> bool:
    """True when the newest reports are the UNKNOWN_STREAK-th "unknown" in a row, and only
    then: the run turns red once (one email), not on every scrape after it."""
    streak, before = newest_first[:UNKNOWN_STREAK], newest_first[UNKNOWN_STREAK:]
    return streak == ["unknown"] * UNKNOWN_STREAK and before != ["unknown"]


def _describe_error(e: Exception) -> str:
    """The error type plus its message (some errors have an empty message).
    For HTTP errors, add the response headers that show who blocked us and why."""
    if not isinstance(e, httpx.HTTPStatusError):
        return f"{type(e).__name__}: {e}"
    response = e.response
    message = f"HTTP {response.status_code} from {e.request.url}"
    details = [f"{name}={response.headers[name]}"
               for name in EVIDENCE_HEADERS if name in response.headers]
    if details:
        message += f" ({', '.join(details)})"
    return message


def _save_raw(slug, fetched_at, content):
    """Saving the raw page is a nice-to-have: if it fails, log it and keep scraping."""
    try:
        return raw_store.save_raw(slug, fetched_at, content)
    except OSError as e:
        print(f"{slug}: could not save raw payload - {e}")
        return None


if __name__ == "__main__":
    # No argument: scrape every resort. With slugs: only those, e.g. `horseshoe`.
    by_slug = {a.SLUG: a for a in ADAPTERS}
    wanted = list(dict.fromkeys(sys.argv[1:]))  # drop repeats: never fetch a page twice
    unknown = [s for s in wanted if s not in by_slug]
    if unknown:
        sys.exit(f"Unknown slug(s) {unknown}. Use any of: {', '.join(by_slug)}")
    not_ok = scrape_all([by_slug[s] for s in wanted] if wanted else ADAPTERS)
    if not_ok:
        # A non-zero exit marks the GitHub Actions run as failed, which emails the owner
        sys.exit(f"These resorts need a look (see above): {', '.join(not_ok)}")
