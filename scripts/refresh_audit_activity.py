#!/usr/bin/env python3
"""Inserts a handful of recent officer events into the cloud audit trail so the
"Last 24 hours" stat looks live. Run on demo morning:  python3 scripts/refresh_audit_activity.py
Safe to run repeatedly — each run adds a new batch (the table is append-only)."""
import json, pathlib, re, urllib.request
from datetime import datetime, timedelta, timezone

env = (pathlib.Path(__file__).parent.parent / ".env").read_text()
URL = re.search(r'^SUPABASE_URL="([^"]+)"', env, re.M).group(1)
KEY = re.search(r'^SUPABASE_PUBLISHABLE_KEY="([^"]+)"', env, re.M).group(1)

IST = timezone(timedelta(hours=5, minutes=30))
now = datetime.now(IST)
ago = lambda h: (now - timedelta(hours=h)).isoformat(timespec="seconds")

rows = [
    ("U-001", "Aarti Deshpande", "TICKET_REVIEW_STARTED", "TKT-2026-04-1011", "TICKET",
     "DRC-01C — ITC 2B↔3B ₹30.15L; supplier L1 trail requested", ago(21)),
    ("U-003", "Kavya Iyer", "EVIDENCE_ADDED", "CASE-2026-KA-CR-1098", "CASE",
     "E-way bill absence analysis Apr–Jun'26 — no goods movement on 14 invoices", ago(16)),
    ("U-002", "Rohan Shetty", "REFUND_CHECK_CLEARED", "RFD-2026-EXP-44021", "REFUND",
     "Supplier ITC trail validated (L1/L2 chain)", ago(5)),
    ("U-001", "Aarti Deshpande", "NOTICE_DRAFTED", "ASMT-10-0142", "NOTICE",
     "ASMT-10 — TKT-2026-04-1014 turnover vs bank-credit signals ₹84.9L", ago(3)),
    ("U-004", "Suresh Patil", "HEARING_SCHEDULED", "CASE-2026-KA-RF-2210", "CASE",
     f"Personal hearing u/s 75(4) listed — {(now + timedelta(days=17)).date()}, 11:00 IST", ago(1)),
]

payload = [
    {"actor": a, "actor_name": n, "action": act, "target": t, "target_type": tt, "meta": m, "created_at": c}
    for (a, n, act, t, tt, m, c) in rows
]
req = urllib.request.Request(
    f"{URL}/rest/v1/audit_entries",
    data=json.dumps(payload).encode(),
    headers={"apikey": KEY, "Authorization": f"Bearer {KEY}",
             "Content-Type": "application/json", "Prefer": "return=minimal"},
    method="POST",
)
with urllib.request.urlopen(req) as r:
    print(f"HTTP {r.status} — inserted {len(payload)} fresh events")
