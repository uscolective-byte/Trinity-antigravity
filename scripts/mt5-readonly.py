"""Read-only MT5 terminal connector. No trade submission or credential collection."""
import argparse
import datetime as dt
import json
import math
import sys
import MetaTrader5 as mt5

def required(value, label):
    if value is None:
        raise RuntimeError(f"{label} unavailable: MT5 error {mt5.last_error()[0]}")
    return value

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--terminal", default=r"C:\Program Files\MetaTrader 5\terminal64.exe")
    parser.add_argument("--status-only", action="store_true")
    args = parser.parse_args()
    if not mt5.initialize(path=args.terminal, timeout=10000):
        raise RuntimeError(f"MT5 initialization failed: {mt5.last_error()[0]}")
    try:
        terminal = required(mt5.terminal_info(), "terminal")
        if not terminal.connected:
            raise RuntimeError("Terminal is not connected to its broker")
        account = required(mt5.account_info(), "account")
        positions = required(mt5.positions_get(), "positions")
        orders = required(mt5.orders_get(), "orders")
        # Confirm account identity did not change during the read.
        after = required(mt5.account_info(), "account recheck")
        if (account.login, account.server) != (after.login, after.server):
            raise RuntimeError("Account changed during snapshot")
        if not all(math.isfinite(x) for x in (account.balance, account.equity)):
            raise RuntimeError("Account contains invalid numeric data")
        mode = {mt5.ACCOUNT_TRADE_MODE_DEMO: "demo", mt5.ACCOUNT_TRADE_MODE_CONTEST: "contest", mt5.ACCOUNT_TRADE_MODE_REAL: "live"}.get(account.trade_mode, "unknown")
        result = {
            "ok": True, "verified": True, "read_only": True, "source": "local_mt5_terminal",
            "checked_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "account_type": mode, "currency": account.currency,
            "positions_count": len(positions), "open_orders_count": len(orders)
        }
        if not args.status_only:
            result["account"] = {"balance": account.balance, "equity": account.equity,
                "currency": account.currency, "margin": account.margin, "free_margin": account.margin_free,
                "leverage": account.leverage}
            result["positions"] = [dict(id=str(p.ticket), symbol=p.symbol, type=p.type,
                volume=p.volume, open_price=p.price_open, current_price=p.price_current,
                profit=p.profit, swap=p.swap, stop_loss=p.sl, take_profit=p.tp) for p in positions[:100]]
            result["orders"] = [dict(id=str(o.ticket), symbol=o.symbol, type=o.type,
                volume=o.volume_current, open_price=o.price_open) for o in orders[:100]]
            result["positions_truncated"] = len(positions) > 100
            result["orders_truncated"] = len(orders) > 100
        print(json.dumps(result, allow_nan=False))
    finally:
        mt5.shutdown()

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(json.dumps({"ok": False, "verified": False, "error": str(exc)}))
        sys.exit(1)
