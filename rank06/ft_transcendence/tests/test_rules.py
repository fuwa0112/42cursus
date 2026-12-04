import unittest
from app.commons import settle

class Rules(unittest.TestCase):
    def test_arena_payoffs_respond_to_other_players(self):
        card=dict(pools=[120,96,72],options=["A","B","C"])
        split,_=settle(card,[dict(uid=1,choice=0),dict(uid=2,choice=0),dict(uid=3,choice=1),dict(uid=4,choice=None)])
        self.assertEqual(split,{1:60,2:60,3:96,4:0})

