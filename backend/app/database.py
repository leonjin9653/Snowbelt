import os

from dotenv import load_dotenv
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

load_dotenv()

# On Vercel the function is frozen between requests, and Neon closes idle
# connections, so a pooled connection can be dead by the next request.
# check= tests each connection before lending it out and replaces a dead one,
# and max_idle closes extra connections that sat unused for a minute.
# timeout= is how long a request waits for a connection. When Neon is down it ends in a
# clean 503 (main.py) well before Vercel stops the function at 10 s.
pool = ConnectionPool(
    os.environ["DATABASE_URL"],
    min_size=1,
    max_size=5,
    max_idle=60,
    timeout=4,
    check=ConnectionPool.check_connection,
    open=False,
    kwargs={"row_factory": dict_row, "connect_timeout": 4},
)


def get_conn():
    """FastAPI dependency: lends a route one pooled connection for the request."""
    with pool.connection() as conn:
        yield conn
