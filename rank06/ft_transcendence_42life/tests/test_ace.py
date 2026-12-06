import json
from pathlib import Path
import subprocess
import unittest
import urllib.error
from test_service import Client, Server

class AceRecords(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=Server()
        cls.server.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.close()

    def test_replay_ownership_and_idempotency(self):
        guest=Client(self.server)
        self.assertIsNone(guest.call("ace/start",{}))
        owner=Client(self.server).register("encoreA")
        other=Client(self.server).register("encoreB")
        ticket=owner.call("ace/start",{"campus":"42 Tokyo","rules_version":2})
        self.assertEqual(ticket["rules_version"],2)
        self.assertEqual(ticket["campus"],"42 Tokyo")
        path=f"ace/{ticket['id']}/finish"
        with self.assertRaises(urllib.error.HTTPError) as e:
            owner.call(path,{"choices":[None]})
        self.assertEqual(e.exception.code,422)
        with self.assertRaises(urllib.error.HTTPError) as e:
            other.call(path,{"choices":[None]})
        self.assertEqual(e.exception.code,404)
        repo=Path(__file__).resolve().parents[1]
        js="""const P=require('./app/static/ace/flow'),a=P.create(Number(process.argv[1]),"42 Tokyo",Number(process.argv[2])),inputs=[];
        while(a.s.phase!=='end'){const d=P.decision(a),k=d?d.options[0][0]:null;inputs.push(k);P.press(a,k);}
        console.log(JSON.stringify({inputs,score:a.s.score}));"""
        record=json.loads(subprocess.check_output(["node","-e",js,str(ticket["seed"]),"2"],cwd=repo,text=True))
        for _ in range(2):
            self.assertEqual(owner.call(path,{"choices":record["inputs"]}),{"ok":True})
        saved=owner.call("stats")["solo"]
        self.assertEqual([(r["score"],r["campus"]) for r in saved],[(record["score"],"42 Tokyo")])
        self.assertEqual(other.call("stats")["solo"],[])
        old=owner.call("ace/start",{"campus":"42 Tokyo"})
        self.assertEqual(old["rules_version"],1)
        run=json.loads(subprocess.check_output(["node","-e",js,str(old["seed"]),"1"],cwd=repo,text=True))
        self.assertEqual(owner.call(f"ace/{old['id']}/finish",{"choices":run["inputs"]}),{"ok":True})
        self.assertEqual(sorted(r["score"] for r in owner.call("stats")["solo"]), sorted([record["score"],run["score"]]))



    def test_arcade_stops_and_story_reveals(self):
        script = Path(__file__).with_name("arcade.cjs")
        subprocess.run(["node",str(script)],check=True)
