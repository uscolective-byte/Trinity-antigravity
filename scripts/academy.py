"""Offline Trinity Academy work orders. No network, tokens, or execution of input."""
import argparse
import json
from datetime import datetime, timedelta
from itertools import product
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
START = datetime(2026, 12, 23, 11, 59, tzinfo=ZoneInfo('Europe/Bratislava'))
PHASES = ('rešerš a hypotéza', 'praktická skúška', 'nezávislá kontrola')


def rows(name):
    lines = (ROOT / 'docs' / 'antigravity' / name).read_text(encoding='utf-8').splitlines()
    return [[x.strip() for x in line.split('|')[2:-1]]
            for line in lines if line.startswith('| ') and line.split('|')[1].strip().isdigit()]


def order(number):
    if not 1 <= number <= 84:
        raise ValueError('Report musí byť v rozsahu 1 až 84')
    block, phase = divmod(number - 1, 3)
    day, topic = divmod(block, 4)
    team = rows('academy-48.md')[block % 8][-1].split(', ')
    return dict(report=number, block=block+1, phase=PHASES[phase],
                topic=rows('academy-7d.md')[day][topic], roles=team,
                lead=team[-1] if phase == 2 else team[0],
                due=(START + timedelta(hours=2*number)).isoformat(),
                previous=number-1 or None, state='planned')


def simulate(signals, threshold):
    state = streak = 0
    for signal in signals:
        streak = streak + 1 if signal != state else 0
        if streak >= threshold:
            state, streak = signal, 0
        yield state


def measure(signals, truth, threshold):
    trace = list(simulate(signals, threshold))
    delay = next((i for i, v in enumerate(trace[8:]) if v), None)
    switches = sum(a != b for a, b in zip([0]+trace, trace))
    return dict(switches=switches, delay=delay,
                errors=sum(a != b for a, b in zip(trace, truth)))


def benchmark():
    # Exhaustive finite noise model: one flipped signal in each plateau.
    truth = [0]*8 + [1]*8
    results = []
    for left, right in product(range(8), range(8, 16)):
        signals = truth.copy()
        for index in (left, right):
            signals[index] ^= 1
        base, candidate = (measure(signals, truth, k) for k in (1, 2))
        passes = (candidate['switches'] <= .75*base['switches']
                  and candidate['delay'] is not None
                  and candidate['delay'] <= base['delay']+1
                  and candidate['errors'] <= base['errors'])
        results.append(dict(flips=[left,right], base=base, candidate=candidate, passed=passes))
    failed = [r for r in results if not r['passed']]
    return dict(scope='synthetic feedback only', cases=len(results),
                passed=len(results)-len(failed), failed=len(failed),
                counterexample=failed[0] if failed else None)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--report', type=int, metavar='1..84')
    group.add_argument('--benchmark', action='store_true')
    group.add_argument('--plan', action='store_true')
    args = parser.parse_args()
    if args.report is not None and not 1 <= args.report <= 84:
        parser.error('Report musí byť v rozsahu 1 až 84')
    output = benchmark() if args.benchmark else (
        [order(n) for n in range(1, 85)] if args.plan else order(args.report))
    print(json.dumps(output, ensure_ascii=False, indent=2))
