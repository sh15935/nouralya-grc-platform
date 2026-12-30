"""Regression coverage for professional presentation and attribution preservation."""
import re
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from app import create_app, CONFIG, role_text
from database import connect

class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts=[]
    def handle_data(self,data):
        self.parts.append(data)
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=="input" and attrs.get("type")!="hidden":
            self.parts.append(attrs.get("value",""))

class PresentationTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=Path(self.tmp.name)/"test.db"
        self.app=create_app(self.path)
        self.app.testing=True
        self.client=self.app.test_client()
    def tearDown(self):
        self.tmp.cleanup()
    def test_all_pages_use_clinic_terminology(self):
        urls=["/","/methodology","/activity","/import","/audit-resources",
              *("/mapping/"+m for m in ("asset-links","control-links","action-links","evidence-links"))]
        db=connect(self.path)
        try:
            for module,config in CONFIG.items():
                urls.append("/module/"+module)
                if module not in ("verification","findings"):
                    urls.append("/module/"+module+"/new")
                for row in db.execute(f"SELECT id FROM {config['table']}"):
                    urls.append(f"/module/{module}/{row['id']}")
                    urls.append(f"/module/{module}/{row['id']}/edit")
        finally:
            db.close()
        pattern=re.compile(r"\b(?:aya|safae|yousra|mossaab|zakaria|ensa|academic|group\s+8|free-choice|chafik)\b",re.I)
        for url in urls:
            response=self.client.get(url)
            self.assertEqual(response.status_code,200,url)
            parser=VisibleText(); parser.feed(response.get_data(as_text=True))
            content=" ".join(parser.parts)
            self.assertIsNone(pattern.search(content),f"{url}: {pattern.search(content)}")
        self.assertIn(b"ISO 27001 control assessment",self.client.get("/").data)
        self.assertIn(b"Internal audit team",self.client.get("/module/evidence").data)
    def test_existing_source_attribution_preserved(self):
        db=connect(self.path)
        before=dict(db.execute("SELECT * FROM audit_reviews WHERE id='AUD-03'").fetchone())
        db.close()
        self.client.get("/")
        with self.client.session_transaction() as session:
            token=session["csrf"]
        # Reproduce browser submission of the role-labelled form.
        data={k:role_text(str(v or "")) for k,v in before.items()}
        data["csrf_token"]=token
        r=self.client.post("/module/audit/AUD-03/edit",data=data,follow_redirects=True)
        self.assertIn(b"Record saved successfully",r.data)
        db=connect(self.path)
        after=dict(db.execute("SELECT * FROM audit_reviews WHERE id='AUD-03'").fetchone())
        self.assertEqual(before,after)
        self.assertEqual(db.execute("SELECT source_author FROM evidence_register LIMIT 1").fetchone()[0],"Aya Sersar")
        db.close()
