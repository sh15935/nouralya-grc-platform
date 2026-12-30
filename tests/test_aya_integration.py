"""Integration and migration regression checks; all writes use temporary databases."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from database import connect, init_db
from app import create_app

class AyaIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=Path(self.tmp.name)/"test.db"
    def tearDown(self):
        self.tmp.cleanup()
    def read(self,sql,args=()):
        c=connect(self.path)
        try:return [dict(x) for x in c.execute(sql,args)]
        finally:c.close()
    def test_clean_seed_and_crosswalk(self):
        a=create_app(self.path);a.testing=True
        rows=self.read("SELECT * FROM aya_audit_sources ORDER BY source_assessment_id")
        self.assertEqual(len(rows),12)
        self.assertEqual(sum(bool(r["source_gap_id"]) for r in rows),6)
        self.assertEqual(sum(r["source_status"]=="Not assessed" for r in rows),6)
        sql=rows[1]
        self.assertEqual((sql["source_gap_id"],sql["audit_id"],sql["source_control_id"],sql["action_id"]),
                         ("AUD-02","AUD-03","A.8.28","ACT-02"))
        self.assertEqual(len(self.read("SELECT * FROM audit_reviews WHERE conclusion='Not assessed'")),12)
        self.assertEqual(len(self.read("SELECT * FROM retests WHERE result='Not tested'")),6)
        self.assertEqual(len(self.read("SELECT * FROM treatments WHERE status='Not started'")),6)
        self.assertEqual(len(self.read("SELECT * FROM audit_evidence WHERE audit_id='AUD-03'")),2)
        self.assertEqual(self.read("PRAGMA foreign_key_check"),[])
        c=a.test_client()
        for url in ["/","/module/audit","/module/evidence","/module/evidence/EV-02-C",
                 "/module/audit/AUD-03","/module/findings/V02","/module/risks/R02","/module/treatments/ACT-02",
                 "/module/controls/A.8.28","/mapping/evidence-links","/audit-resources","/export/evidence.csv","/export/audit.csv"]:
            r=c.get(url);self.assertEqual(r.status_code,200,url)
        self.assertIn(b"Source ASS-02",c.get("/module/audit").data)
        self.assertIn(b"EV-02-C",c.get("/module/audit/AUD-03").data)
        self.assertIn(b"ACT-02",c.get("/module/audit/AUD-03").data)
        self.assertIn(b"Initial observation",c.get("/module/treatments/ACT-02").data)
        self.assertIn(b"source_observation_en",c.get("/export/audit.csv").data)
        r=c.get("/audit-resources/livrables/08_Rapport_audit_initial.md")
        self.assertTrue(r.headers["Content-Disposition"].startswith("attachment")); r.close()
        self.assertEqual(c.get("/audit-resources/../../app.py").status_code,404)

    def test_upgrade_preserves_v1_edits_and_is_repeat_safe(self):
        # Simulate the old database created by v1 seed, with v2-only tables absent.
        with patch("database.merge_aya",lambda *args: None):
            init_db(self.path)
        c=connect(self.path)
        with c:
            c.execute("DROP TABLE aya_audit_sources")
            c.execute("DROP TABLE audit_evidence")
            c.execute("DROP TABLE evidence_register")
            c.execute("UPDATE risks SET likelihood=3, justification='Recorded v1 edit' WHERE id='R02'")
            c.execute("UPDATE assets SET owner='v1 owner' WHERE id='AST-05'")
            c.execute("UPDATE treatments SET status='In progress',deadline='2027-01-03' WHERE id='ACT-02'")
            c.execute("UPDATE audit_reviews SET observation='v1 reviewer observation',conclusion='Gap confirmed',evidence='v1 reviewed ref',auditor='Safae',review_date='2026-12-30' WHERE id='AUD-03'")
            c.execute("UPDATE retests SET evidence='v1 draft reference' WHERE treatment_id='ACT-02'")
        c.close()
        tables=("assets","findings","risks","finding_assets","finding_controls","treatments","treatment_controls","retests")
        before={t:self.read("SELECT * FROM "+t+" ORDER BY 1,2") for t in tables}
        old_audits=self.read("SELECT * FROM audit_reviews ORDER BY id")
        init_db(self.path);init_db(self.path)
        for t,x in before.items():
            self.assertEqual(x,self.read("SELECT * FROM "+t+" ORDER BY 1,2"),t)
        self.assertEqual(old_audits,self.read("SELECT * FROM audit_reviews WHERE id NOT IN ('AUD-11','AUD-12') ORDER BY id"))
        self.assertEqual(len(self.read("SELECT * FROM audit_reviews")),12)
        self.assertEqual(len(self.read("SELECT * FROM evidence_register")),12)
        self.assertEqual(len(self.read("SELECT * FROM activity WHERE action='Aya audit integration'")),1)
        self.assertEqual(self.read("PRAGMA foreign_key_check"),[])

    def test_evidence_add_link_edit_preserves_source(self):
        a=create_app(self.path); a.testing=True;c=a.test_client();c.get("/")
        with c.session_transaction() as s:token=s["csrf"]
        def post(url,data):
            return c.post(url,data={"csrf_token":token,**data},follow_redirects=True)
        r=post("/module/evidence/new",dict(id="EV-TEST",finding_id="V02",evidence_type="Test only",reference="Synthetic reference",version="test-v2"))
        self.assertEqual(r.status_code,200)
        self.assertIn(b"Record saved successfully",r.data)
        original=self.read("SELECT * FROM evidence_register WHERE id='EV-02-C'")[0]
        post("/module/evidence/EV-02-C/edit",dict(review="Temporary review note",limitations="Test",finding_id="V01",reference="Do not replace"))
        updated=self.read("SELECT * FROM evidence_register WHERE id='EV-02-C'")[0]
        self.assertEqual(updated["finding_id"],original["finding_id"])
        self.assertEqual(updated["reference"],original["reference"])
        self.assertEqual(updated["review"],"Temporary review note")
        r=post("/mapping/evidence-links",dict(audit_id="AUD-03",evidence_id="EV-TEST"))
        self.assertIn(b"Mapping saved",r.data)
        self.assertEqual(len(self.read("SELECT * FROM audit_evidence WHERE audit_id='AUD-03'")),3)
        post("/mapping/evidence-links/remove",dict(left="AUD-03",right="EV-TEST"))
        self.assertEqual(len(self.read("SELECT * FROM audit_evidence WHERE audit_id='AUD-03'")),2)

if __name__=="__main__": unittest.main()
