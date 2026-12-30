"""SQLite initialization and repeat-safe seed for the fictional clinic lab."""
import csv
import json
import sqlite3
from aya_integration import merge_aya
from pathlib import Path

BASE = Path(__file__).resolve().parent
DB_PATH = BASE / "grc.db"
DATA = BASE / "data"
FIELDS = ("id","title","component","endpoint","cwe","cvss_vector","cvss_score","severity",
          "evidence_file","control_primary","control_secondary","mapping_justification","status")

def connect(path=DB_PATH):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db

def insert(db, table, values):
    # Table/column identifiers are internal constants from this application only.
    db.execute(f"INSERT INTO {table} ({','.join(values)}) VALUES ({','.join('?' for _ in values)})", tuple(values.values()))

def audit_log(db, entity, record_id, action, detail=""):
    insert(db,"activity",dict(entity=entity,record_id=record_id,action=action,detail=detail))

def init_db(path=DB_PATH):
    db = connect(path)
    try:
        db.executescript((BASE/"schema.sql").read_text(encoding="utf-8"))
        with db:
            if db.execute("SELECT 1 FROM settings WHERE key='seeded'").fetchone():
                merge_aya(db, DATA)
                return
            seed = json.loads((DATA/"seed.json").read_text(encoding="utf-8"))
            with (DATA/"findings_nouralya.csv").open(encoding="utf-8-sig",newline="") as f:
                rows = list(csv.DictReader(f))
            if rows != seed["findings"]:
                raise ValueError("Bundled CSV does not match reviewed seed. Restore the original data files.")
            for f, check in zip(rows, seed["cvss_checks"]):
                insert(db,"findings",{**f,"vector_score":check[1],"vector_severity":check[2],
                                     "review_issue":check[3],"review_note":check[4]})
            for a in seed["assets"]:
                insert(db,"assets",dict(zip(("id","name","type","description","owner","confidentiality","integrity","availability","rationale"),a[:5]+a[6:])))
            for m in seed["mapping"]:
                insert(db,"finding_assets",dict(zip(("finding_id","asset_id","relationship","justification","cia","source"),m)))
            for r in seed["risks"]:
                insert(db,"risks",dict(zip(("id","finding_id","title","threat","scenario","consequence","existing_controls","likelihood","impact","justification","owner"),r[:3]+r[4:])))
            for a in seed["audit"]:
                insert(db,"controls",dict(id=a[1],name=a[2]))
                insert(db,"audit_reviews",dict(id=a[0],control_id=a[1],criterion=a[4],source_evidence=a[5],observation=a[6],followup=a[7]))
                for finding in a[3].split(";")[0].split(","):
                    insert(db,"finding_controls",dict(finding_id=finding.strip(),control_id=a[1],justification=a[4]))
            for a in seed["treatment"]:
                insert(db,"treatments",dict(zip(("id","risk_id","strategy","corrective_action","owner","deadline","verification_criterion","target_likelihood","target_impact","priority"),a[:2]+a[3:])))
                insert(db,"retests",dict(treatment_id=a[0],tester="Yousra"))
            for a in seed["audit"]:
                for action in a[8].split(","):
                    insert(db,"treatment_controls",dict(treatment_id=action.strip(),control_id=a[1]))
            insert(db,"settings",dict(key="seeded",value="1"))
            audit_log(db,"project","Group 8","Seed initialized","Six findings, eight assets, six baseline risk proposals and ten selected audit criteria.")
            merge_aya(db, DATA)
    finally:
        db.close()

if __name__ == "__main__":
    init_db()
    print("Database initialized successfully:", DB_PATH)
