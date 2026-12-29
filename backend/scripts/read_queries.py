"""Show the questions people sent from the foot of the site, newest first.

    cd backend
    python scripts/read_queries.py

It reads the database in DATABASE_URL. Answer from your own email. Questions are deleted after 90 days.
"""

import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).parents[1]))

from sqlalchemy import select  # noqa: E402

from app.core.db import SessionLocal  # noqa: E402
from app.models import ContactQuery  # noqa: E402

with SessionLocal() as db:
    rows = db.scalars(select(ContactQuery).order_by(ContactQuery.created_at.desc())).all()
for q in rows:
    print(f"{q.created_at:%d %b %Y %H:%M} UTC  {q.email}\n{q.message}\n")
print(f"{len(rows)} question{'' if len(rows) == 1 else 's'}")
