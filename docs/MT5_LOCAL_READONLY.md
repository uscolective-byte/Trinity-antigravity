# Local MT5 read-only connector

The local Windows terminal must already be connected to the intended broker account.
Install the official MetaTrader5 Python package in a dedicated Python 3.12 environment.
Run `python scripts/mt5-readonly.py --status-only` for connectivity without balances or account identifiers, or omit the flag for a local read-only snapshot.
No orders are sent. No passwords or tokens are collected. Output is local and is not automatically transferred to Cloudflare.
For Trinity cloud integration use its existing authenticated MT5 MetaApi or HTTPS bridge configuration. Do not expose this script or the terminal over an unauthenticated public endpoint.
