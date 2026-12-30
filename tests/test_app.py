"""Run: python -m unittest discover -s tests -v"""
import csv, io, tempfile, unittest
from pathlib import Path
from app import create_app, residual, closure, cvss_check
from database import DATA, connect, init_db

class PlatformTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=Path(self.tmp.name)/"test.db"
        self.app=create_app(self.path)
        self.app.testing=True
        self.client=self.app.test_client()
        self.client.get("/")
        with self.client.session_transaction() as s:self.token=s["csrf"]
    def tearDown(self):self.tmp.cleanup()
    def rows(self,sql,args=()):
        db=connect(self.path)
        try:return [dict(r) for r in db.execute(sql,args)]
        finally:db.close()
    def getrow(self,table,rid):
        return self.rows(f"SELECT * FROM {table} WHERE id=?",(rid,))[0]
    def post(self,url,data):
        return self.client.post(url,data={"csrf_token":self.token,**data},follow_redirects=True)
    def edit(self,module,rid,table,**changes):
        old=self.getrow(table,rid)
        vals={k:("" if v is None else str(v)) for k,v in old.items()}
        vals.update(changes)
        return self.post(f"/module/{module}/{rid}/edit",vals)
    def upload(self,data):
        return self.post("/import",{"file":(io.BytesIO(data),"findings.csv")})
    def verification(self):
        r=self.rows("""SELECT v.*,t.status action_status,t.implementation_evidence
            FROM retests v JOIN treatments t ON t.id=v.treatment_id WHERE t.id='ACT-02'""")[0]
        return r
    def test_seed_and_pages(self):
        init_db(self.path)
        for table,count in {"findings":6,"assets":8,"finding_assets":16,"risks":6,"controls":12,"audit_reviews":12,"evidence_register":12,"aya_audit_sources":12,"audit_evidence":12,"treatments":6,"retests":6}.items():
            self.assertEqual(len(self.rows("SELECT * FROM "+table)),count)
        self.assertEqual([x["s"] for x in self.rows("SELECT likelihood*impact s FROM risks ORDER BY id")],[20,25,16,20,16,25])
        self.assertEqual([x["s"] for x in self.rows("SELECT target_likelihood*target_impact s FROM treatments ORDER BY id")],[5,5,8,5,8,5])
        self.assertEqual([x["vector_score"] for x in self.rows("SELECT vector_score FROM findings ORDER BY id")],[6.5,9.4,0,6.5,0,7.5])
        self.assertIsNone(residual(self.verification()))
        for url in ["/","/import","/methodology","/activity","/mapping/asset-links","/mapping/control-links","/mapping/action-links","/mapping/evidence-links","/audit-resources"]+["/module/"+m for m in ["assets","findings","risks","controls","audit","evidence","treatments","verification"]]:
            self.assertEqual(self.client.get(url).status_code,200,url)
        self.assertEqual(self.client.get("/module/risks/nonexistent").status_code,404)
        self.assertIn("Critical",self.client.get("/export/risks.csv").get_data(as_text=True))
    def test_import_idempotent_atomic_and_new(self):
        original=(DATA/"findings_nouralya.csv").read_bytes()
        resp=self.upload(original)
        self.assertIn(b"0 findings imported, 6 identical records skipped",resp.data)
        reader=csv.DictReader(io.StringIO(original.decode("utf-8-sig")));rows=list(reader);headers=reader.fieldnames
        def payload(items):
            f=io.StringIO();w=csv.DictWriter(f,fieldnames=headers);w.writeheader();w.writerows(items);return f.getvalue().encode()
        new={**rows[0],"id":"V99","title":"Synthetic test finding"}
        conflict={**rows[0],"title":"Do not overwrite"}
        resp=self.upload(payload([new,conflict]))
        self.assertIn(b"Import cancelled",resp.data);self.assertEqual(len(self.rows("SELECT * FROM findings")),6)
        self.upload(payload([new]));self.assertEqual(len(self.rows("SELECT * FROM findings")),7)
        self.assertEqual(self.getrow("findings","V99")["review_status"],"Pending")
        self.assertEqual(cvss_check(rows[0]["cvss_vector"],rows[0]["cvss_score"],rows[0]["severity"])[0],6.5)
    def test_risk_rating_and_new_asset(self):
        resp=self.edit("risks","R02","risks",likelihood="6");self.assertIn(b"Invalid",resp.data)
        self.assertEqual(self.getrow("risks","R02")["likelihood"],5)
        self.edit("risks","R02","risks",likelihood="2")
        self.assertEqual(self.getrow("risks","R02")["likelihood"],2)
        resp=self.client.get("/export/risks.csv");self.assertIn(b"10,High",resp.data)
        self.post("/module/assets/new",dict(id="AST-99",name="Synthetic <script>alert(1)</script>",type="Test",confidentiality="High",integrity="High",availability="High",review_status="Pending"))
        page=self.client.get("/module/assets/AST-99").get_data(as_text=True)
        self.assertIn("&lt;script&gt;",page)
        self.post("/mapping/asset-links",dict(finding_id="V01",asset_id="AST-99",relationship="Potential",justification="Test"))
        self.assertEqual(len(self.rows("SELECT * FROM finding_assets WHERE asset_id='AST-99'")),1)
        self.post("/mapping/asset-links/remove",dict(left="V01",right="AST-99"))
        self.assertEqual(len(self.rows("SELECT * FROM finding_assets WHERE asset_id='AST-99'")),0)
    def test_audit_and_verification_gates(self):
        r=self.edit("audit","AUD-03","audit_reviews",conclusion="Effective (scoped criterion)")
        self.assertIn(b"requires reviewed evidence",r.data)
        self.assertEqual(self.getrow("audit_reviews","AUD-03")["conclusion"],"Not assessed")
        self.edit("audit","AUD-03","audit_reviews",conclusion="Gap confirmed",evidence="Synthetic test reference",auditor="Aya",review_date="2026-12-30")
        self.assertEqual(self.getrow("audit_reviews","AUD-03")["conclusion"],"Gap confirmed")
        rid=str(self.verification()["id"])
        r=self.edit("verification",rid,"retests",independent_review="Approved")
        self.assertIn(b"Approval needs",r.data)
        self.edit("treatments","ACT-02","treatments",status="Implemented")
        self.assertEqual(self.getrow("treatments","ACT-02")["status"],"Not started")
        self.edit("treatments","ACT-02","treatments",status="Implemented",implementation_evidence="test commit")
        self.assertIsNone(residual(self.verification()))
        self.edit("verification",rid,"retests",result="Pass",test_date="2026-12-30",application_version="test-v2",evidence="test result",actual_likelihood="1",actual_impact="5",tester="Yousra",reviewer="Yousra",independent_review="Approved")
        self.assertIsNone(residual(self.verification()))
        self.edit("verification",rid,"retests",result="Pass",test_date="2026-12-30",application_version="test-v2",evidence="test result",actual_likelihood="1",actual_impact="5",tester="Yousra",reviewer="Penetration testing team",independent_review="Approved")
        self.assertIsNone(residual(self.verification()))
        self.edit("verification",rid,"retests",result="Pass",test_date="2026-12-30",application_version="test-v2",evidence="test result",actual_likelihood="1",actual_impact="5",tester="Yousra",reviewer="Aya",independent_review="Approved",owner_decision="Pending")
        self.assertEqual(residual(self.verification()),5)
        self.assertEqual(closure(self.verification()),"Owner acceptance pending")
        self.edit("verification",rid,"retests",owner_decision="Accepted",decision_evidence="Owner approval ref")
        self.assertEqual(closure(self.verification()),"Owner acceptance recorded")
        self.edit("treatments","ACT-02","treatments",implementation_evidence="new version")
        self.assertIsNone(residual(self.verification()))
        self.assertEqual(self.verification()["owner_decision"],"Pending")
    def test_csrf(self):
        r=self.client.post("/module/assets/new",data={"id":"AST-99"})
        self.assertEqual(r.status_code,400)

if __name__=="__main__":unittest.main()
