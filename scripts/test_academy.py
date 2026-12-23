import unittest
from academy import benchmark, measure, order, simulate


class Academy(unittest.TestCase):
    def test_schedule(self):
        plan = [order(i) for i in range(1, 85)]
        self.assertEqual(len({p['due'] for p in plan}), 84)
        self.assertEqual(len({p['topic'] for p in plan}), 28)
        self.assertEqual(len({r for p in plan for r in p['roles']}), 48)
        self.assertEqual(plan[0]['due'], '2026-12-23T13:59:00+01:00')
        self.assertEqual(plan[-1]['due'], '2026-12-30T11:59:00+01:00')
        for i in range(0, 84, 3):
            a, b, c = plan[i:i+3]
            self.assertEqual(a['topic'], b['topic'])
            self.assertEqual(a['topic'], c['topic'])
            self.assertNotEqual(a['lead'], c['lead'])
            self.assertEqual(len(a['roles']), 6)
        for n in (0, 85, -1):
            with self.assertRaises(ValueError):
                order(n)

    def test_feedback(self):
        self.assertEqual(list(simulate([1,0,1,1,0,0],2)), [0,0,0,1,1,0])
        truth = [0]*8 + [1]*8
        self.assertEqual(measure(truth,truth,1), dict(switches=1,delay=0,errors=0))
        result = benchmark()
        self.assertEqual(result['cases'], 64)
        self.assertEqual(result['failed'], 7)
        self.assertEqual(result['counterexample']['candidate']['delay'], 3)


if __name__ == '__main__':
    unittest.main()
