"""Idempotent integration of Aya Sersar's supplied audit workpapers.

The original v1 risk, audit IDs, user edits and operational status are kept.
Source conclusions are kept separately from the canonical group's verified conclusion.
"""
import json

EXTRA_NAMES = {"A.8.8":"Management of technical vulnerabilities","A.8.29":"Security testing in development and acceptance"}
MARKER = "aya_integration_v2"

def merge_aya(db, data_dir):
    if db.execute("SELECT 1 FROM settings WHERE key=?",(MARKER,)).fetchone():
        return
    raw=json.loads((data_dir/"aya_baseline.json").read_text(encoding="utf-8-sig"))
    en=json.loads((data_dir/"aya_english.json").read_text(encoding="utf-8"))
    original=json.loads((data_dir/"seed.json").read_text(encoding="utf-8"))
    canonical={a[1]:a[0] for a in original["audit"]}
    gaps={g["assessment_id"]:g for g in raw["gaps"]}
    actions={a["action_id"]:a for a in raw["actions"]}
    # Never silently match an ID if its actual control differs.
    def find_audit_id(control, source_id):
        preferred=canonical.get(control, f"AUD-{source_id.split('-')[-1]}")
        row=db.execute("SELECT control_id FROM audit_reviews WHERE id=?",(preferred,)).fetchone()
        if row and row["control_id"]==control:
            return preferred
        existing=db.execute("SELECT id FROM audit_reviews WHERE control_id=? ORDER BY id",(control,)).fetchall()
        if len(existing)==1:
            return existing[0]["id"]
        if not row and not existing:
            return preferred
        # If there are unknown custom records or collisions, allocate a namespaced record.
        candidate=f"AYA-{source_id}"
        i=1
        while db.execute("SELECT 1 FROM audit_reviews WHERE id=?",(candidate,)).fetchone():
            i+=1
            candidate=f"AYA-{source_id}-{i}"
        return candidate
    for c in raw["controls"]:
        db.execute("INSERT OR IGNORE INTO controls(id,name,description) VALUES(?,?,?)",
                   (c["control_id"],EXTRA_NAMES.get(c["control_id"],c["title"]), "Selected scoped criterion from Aya Sersar's workpapers."))
    for e in raw["evidence"]:
        # Do not invent evidence, files, date, or tested version. Preserve source references.
        # A missing source finding indicates a database outside the supported project's baseline.
        if not db.execute("SELECT 1 FROM findings WHERE id=?",(e["finding_id"],)).fetchone():
            raise ValueError(f"Required baseline finding {e['finding_id']} is unavailable. Restore the Group 8 baseline.")
        if db.execute("SELECT 1 FROM evidence_register WHERE id=?",(e["evidence_id"],)).fetchone():
            raise ValueError(f"Evidence identifier {e['evidence_id']} already exists; integration stopped without changing records.")
        db.execute("""INSERT INTO evidence_register
            (id,finding_id,evidence_type,reference,files,version,review,limitations,source_author)
            VALUES (?,?,?,?,?,?,?,?,?)""",
            (e["evidence_id"],e["finding_id"],e["type"],e["reference"],e["files"],e["version"],e["review"],e["limitations"],"Aya Sersar"))
    for a in raw["assessments"]:
        control=a["control_id"]; sid=a["assessment_id"]; p=en[sid]; gap=gaps.get(sid)
        aid=find_audit_id(control,sid)
        # Existing canonical records remain exactly as before, including manually approved conclusions.
        if not db.execute("SELECT 1 FROM audit_reviews WHERE id=?",(aid,)).fetchone():
            db.execute("""INSERT INTO audit_reviews(id,control_id,criterion,source_evidence,observation,followup)
                   VALUES (?,?,?,?,?,?)""",(aid,control,p["criterion"],a["evidence_ids"],p["observed"],p["followup"]))
        source_action=gap["action_id"] if gap else ""
        linked_action=None
        if gap:
            # ACT IDs are matched only when the linked risk still has the expected finding.
            candidates=db.execute("""SELECT t.id FROM treatments t JOIN risks r ON r.id=t.risk_id
                                 WHERE r.finding_id=? ORDER BY t.id""",(gap["finding_id"],)).fetchall()
            matches=[r["id"] for r in candidates]
            linked_action=source_action if source_action in matches else matches[0] if len(matches)==1 else None
        db.execute("""INSERT INTO aya_audit_sources
          (audit_id,source_assessment_id,source_gap_id,source_control_id,source_findings,source_status,
           source_criterion_en,source_observation_en,source_followup_en,source_decision,source_severity,
           source_recommendation_en,source_retest_criterion_en,source_action_id,action_id)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
          (aid,sid,gap["audit_id"] if gap else "",control,a["finding_id"],
           "Gap identified - pending review" if gap else "Not assessed",
           p["criterion"],p["observed"],p["followup"],a["decision_note"],a["severity"],
           p.get("recommendation",""),p.get("retest",""),source_action,linked_action))
        for eid in a["evidence_ids"].split(";") if a["evidence_ids"] else []:
            db.execute("INSERT INTO audit_evidence(audit_id,evidence_id) VALUES(?,?)",(aid,eid))
    db.execute("INSERT INTO settings(key,value) VALUES(?,?)",(MARKER,raw["baseline_sha256"]))
    db.execute("INSERT INTO activity(entity,record_id,action,detail) VALUES(?,?,?,?)",
      ("project","Group 8","Aya audit integration",
       "12 workpaper criteria, 12 evidence references, six source gaps pending independent review, two additional controls. Existing statuses and risks preserved."))
