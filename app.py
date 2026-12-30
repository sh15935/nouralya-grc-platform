"""Nouralya GRC — a local academic application, deliberately separate from the vulnerable clinic."""
import csv
import io
import json
import math
import os
import re
import secrets
from datetime import date
from pathlib import Path
from flask import (Flask, abort, flash, g, redirect, render_template, request, session,
                   url_for, Response, send_from_directory)
from database import BASE, DATA, DB_PATH, FIELDS, audit_log, connect, init_db, insert
from presentation import role_text, document_label

LEVELS = ("Critical", "High", "Medium", "Low")
CIA = ("Critical","High","Medium","Low")
REVIEW = ("Pending","Validated","Needs revision")
CONCLUSIONS = ("Not assessed","Effective (scoped criterion)","Partial gap","Gap confirmed","Not applicable")
STATUS = ("Not started","In progress","Implemented","Deferred")
ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$")

def score(l,i):
    return l*i if l is not None and i is not None else None

def level(s):
    if s is None: return "Not assessed"
    return "Critical" if s >= 17 else "High" if s >= 10 else "Medium" if s >= 5 else "Low"

def residual(r):
    if not r or not (r["action_status"]=="Implemented" and r["implementation_evidence"].strip()
        and r["result"]=="Pass" and r["test_date"] and r["application_version"].strip()
        and r["evidence"].strip() and r["tester"].strip() and r["reviewer"].strip()
        and role_text(r["tester"]).casefold().strip() != role_text(r["reviewer"]).casefold().strip()
        and r["independent_review"]=="Approved"):
        return None
    return score(r["actual_likelihood"],r["actual_impact"])

def closure(r):
    s=residual(r)
    if s is None: return "Open · verification pending"
    if s>=10: return "Open · further treatment"
    if r["owner_decision"]=="Accepted" and r["decision_evidence"].strip():
        return "Owner acceptance recorded"
    if r["owner_decision"]=="More treatment": return "Open · further treatment"
    return "Owner acceptance pending"

def cvss_check(vector, reported, severity):
    try:
        seg=vector.split("/")
        if seg[0]!="CVSS:3.1": raise ValueError()
        parts=dict(x.split(":") for x in seg[1:])
        if len(seg)!=9 or set(parts)!={"AV","AC","PR","UI","S","C","I","A"}: raise ValueError()
        scope=parts["S"]
        if scope not in ("U","C"): raise ValueError()
        w={"H":.56,"L":.22,"N":0}
        isc=1-(1-w[parts["C"]])*(1-w[parts["I"]])*(1-w[parts["A"]])
        impact=6.42*isc if scope=="U" else 7.52*(isc-.029)-3.25*(isc-.02)**15
        pr={"N":.85,"L":.62,"H":.27} if scope=="U" else {"N":.85,"L":.68,"H":.50}
        exploit=8.22*{"N":.85,"A":.62,"L":.55,"P":.2}[parts["AV"]]*{"L":.77,"H":.44}[parts["AC"]]*pr[parts["PR"]]*{"N":.85,"R":.62}[parts["UI"]]
        sc=0 if impact<=0 else math.ceil(min((impact+exploit)*(1.08 if scope=="C" else 1),10)*10-1e-9)/10
        band="None" if sc==0 else "Low" if sc<4 else "Medium" if sc<7 else "High" if sc<9 else "Critical"
        issue="Score / vector mismatch" if abs(sc-float(reported))>1e-6 else "Severity label mismatch" if band!=severity else "Matches supplied vector"
        note="All CIA impact metrics are None; validate metrics and evidence." if sc==0 else "Verify metric choices with the pentester; original data retained."
        return sc,band,issue,note
    except (ValueError,KeyError,TypeError,AttributeError):
        return None,"Not assessed","Invalid or unsupported vector","Verify the source vector with the pentester."

def field(name,label,kind="text",required=False,choices=None):
    return dict(name=name,label=label,kind=kind,required=required,choices=choices)
F=field
CONFIG={
 "assets": dict(title="Asset inventory",item="asset",table="assets",fields=[
  F("id","Asset ID",required=True),F("name","Asset name",required=True),F("type","Asset type",required=True),
  F("owner","Owner role"),F("description","Description","textarea"),
  F("confidentiality","Confidentiality","select",True,CIA),F("integrity","Integrity","select",True,CIA),
  F("availability","Availability","select",True,CIA),F("rationale","Business rationale","textarea"),
  F("review_status","Review status","select",True,REVIEW)]),
 "findings": dict(title="Pentest findings",item="finding review",table="findings",fields=[
  F("review_status","Review status","select",True,REVIEW),F("reviewer","Reviewer"),
  F("review_evidence","Review notes / approved correction reference","textarea")]),
 "risks": dict(title="Risk register",item="risk",table="risks",fields=[
  F("id","Risk ID",required=True),F("finding_id","Related finding","findings",True),
  F("title","Risk title",required=True),F("threat","Threat source"),F("scenario","Risk scenario","textarea",True),
  F("consequence","Business consequence","textarea"),F("existing_controls","Observed controls","textarea"),
  F("likelihood","Baseline likelihood (1–5)","rating"),F("impact","Baseline impact (1–5)","rating"),
  F("justification","Rating rationale","textarea"),F("owner","Risk owner role"),F("review_status","Review status","select",True,REVIEW)]),
 "controls": dict(title="ISO 27001 controls",item="control",table="controls",fields=[
  F("id","Annex A control ID",required=True),F("name","Control area",required=True),F("description","Scope or notes","textarea")]),
 "audit": dict(title="Audit workpapers",item="audit criterion",table="audit_reviews",fields=[
  F("id","Audit ID",required=True),F("control_id","Control","controls",True),F("criterion","Scoped audit criterion","textarea",True),
  F("source_evidence","Source evidence reference","textarea"),F("observation","Preliminary observation","textarea"),
  F("followup","Evidence to collect","textarea"),F("conclusion","Conclusion","select",True,CONCLUSIONS),
  F("evidence","Reviewed evidence / rationale reference","textarea"),F("auditor","Reviewer"),
  F("review_date","Review date","date"),F("recommendation","Recommendation","textarea")]),
 "evidence": dict(title="Evidence register",item="evidence reference",table="evidence_register",fields=[
  F("id","Evidence ID",required=True),F("finding_id","Related finding","findings",True),
  F("evidence_type","Evidence type",required=True),F("reference","Evidence reference",required=True),
  F("files","File references"),F("version","Tested version or baseline reference"),
  F("review","Review notes","textarea"),F("limitations","Limitations","textarea")]),
 "treatments": dict(title="Remediation tracker",item="treatment",table="treatments",fields=[
  F("id","Action ID",required=True),F("risk_id","Risk","risks",True),F("strategy","Strategy","select",True,("Reduce","Avoid","Transfer")),
  F("corrective_action","Corrective action","textarea",True),F("owner","Implementation owner"),
  F("deadline","Deadline / timing"),F("verification_criterion","Verification criterion","textarea",True),
  F("priority","Verification priority","select",True,("Priority retest","Backlog")),
  F("status","Action status","select",True,STATUS),F("implementation_evidence","Implementation evidence / version reference","textarea"),
  F("target_likelihood","Target likelihood (1–5)","rating"),F("target_impact","Target impact (1–5)","rating")]),
 "verification": dict(title="Retest & residual risk",item="verification",table="retests",fields=[
  F("test_date","Test date","date"),F("application_version","Application version / commit"),
  F("result","Retest result","select",True,("Not tested","Pass","Fail","Partial")),F("evidence","Retest evidence reference","textarea"),
  F("actual_likelihood","Reassessed likelihood (1–5)","rating"),F("actual_impact","Reassessed impact (1–5)","rating"),
  F("tester","Tester"),F("independent_review","Independent review","select",True,("Pending","Approved","Rejected")),
  F("reviewer","Independent reviewer"),F("owner_decision","Risk owner decision","select",True,("Pending","Accepted","More treatment")),
  F("decision_evidence","Owner decision reference","textarea")])
}
MAPPING={
 "asset-links":dict(title="Finding → asset mapping",table="finding_assets",left="finding_id",right="asset_id",
                   target="assets",fields=[F("relationship","Relationship","select",True,("Direct","Supporting","Potential")),F("justification","Rationale","textarea",True),F("cia","CIA affected"),F("source","Evidence reference")]),
 "control-links":dict(title="Finding → control mapping",table="finding_controls",left="finding_id",right="control_id",
                     target="controls",fields=[F("justification","Mapping rationale","textarea",True)]),
 "evidence-links":dict(title="Audit → evidence mapping",table="audit_evidence",left="audit_id",right="evidence_id",
                    target="evidence_register",fields=[]),
 "action-links":dict(title="Action → control mapping",table="treatment_controls",left="treatment_id",right="control_id",
                    target="controls",fields=[])
}

def create_app(db_path=DB_PATH):
    app=Flask(__name__)
    app.jinja_env.filters.update(role_text=role_text, document_label=document_label)
    app.config.update(SECRET_KEY=os.environ.get("GRC_SECRET_KEY") or secrets.token_hex(32),
                      DATABASE=str(db_path),MAX_CONTENT_LENGTH=1024*1024,
                      SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SAMESITE="Lax")
    init_db(db_path)
    def db():
        if "db" not in g: g.db=connect(app.config["DATABASE"])
        return g.db
    @app.teardown_appcontext
    def close(_):
        c=g.pop("db",None)
        if c is not None: c.close()
    def rows(sql,args=()):
        return [dict(x) for x in db().execute(sql,args)]
    def one(sql,args=()):
        r=db().execute(sql,args).fetchone()
        return dict(r) if r else None
    def get_record(module,rid):
        c=CONFIG[module]
        return one(f"SELECT * FROM {c['table']} WHERE id=?",(rid,))
    def verification_rows():
        return rows("""SELECT v.*,t.risk_id,t.id AS action_id,t.status AS action_status,t.implementation_evidence,
            t.priority,t.verification_criterion,t.target_likelihood,t.target_impact,r.title AS risk_title,
            r.likelihood,r.impact FROM retests v JOIN treatments t ON t.id=v.treatment_id JOIN risks r ON r.id=t.risk_id ORDER BY t.id""")
    def choices(table):
        key="title" if table in ("findings","risks") else "name" if table in ("assets","controls") else "criterion" if table=="audit_reviews" else "reference" if table=="evidence_register" else "corrective_action"
        return [(r["id"],f"{r['id']} · {r['label']}") for r in rows(f"SELECT id,{key} AS label FROM {table} ORDER BY id")]
    def form_fields(spec, edit=False):
        out=[]
        for f in spec:
            if edit and f["name"]=="id": continue
            f=dict(f)
            if f["kind"] in ("findings","risks","controls","assets","treatments","audit_reviews","evidence_register"):
                f["choices"]=choices(f["kind"])
                f["kind"]="select"
            elif f["kind"]=="rating":
                f["choices"]=[(str(i),str(i)) for i in range(1,6)]
                f["kind"]="select"
            elif f["choices"]:
                f["choices"]=[(str(x),str(x)) for x in f["choices"]]
            out.append(f)
        return out
    def parse(spec):
        out={}
        for f in spec:
            n=f["name"]; val=request.form.get(n,"").strip()
            if f["required"] and not val: raise ValueError(f"{f['label']} is required.")
            if len(val)>10000: raise ValueError(f"{f['label']} is too long.")
            if f["kind"]=="select" and val and val not in [x[0] for x in f["choices"]]:
                raise ValueError(f"Invalid {f['label']}.")
            if n=="id" and not ID_PATTERN.fullmatch(val): raise ValueError("ID must contain 1–40 letters, numbers, dots, underscores or hyphens.")
            if f["kind"]=="date" and val:
                try: date.fromisoformat(val)
                except ValueError: raise ValueError(f"Invalid {f['label']}.")
            out[n]=(int(val) if val else None) if n in ("likelihood","impact","target_likelihood","target_impact","actual_likelihood","actual_impact") else val
        return out
    @app.before_request
    def csrf():
        session.setdefault("csrf",secrets.token_hex(24))
        if request.method=="POST":
            token=request.form.get("csrf_token","")
            if not secrets.compare_digest(token,session["csrf"]): abort(400,"Invalid or expired form token. Refresh and retry.")
    @app.context_processor
    def globals_():
        return dict(csrf_token=session.get("csrf",""),score=score,level=level,residual=residual,closure=closure,levels=LEVELS)
    @app.after_request
    def headers(response):
        response.headers["X-Content-Type-Options"]="nosniff"
        response.headers["X-Frame-Options"]="DENY"
        response.headers["Referrer-Policy"]="same-origin"
        response.headers["Content-Security-Policy"]="default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
        return response

    @app.get("/")
    def dashboard():
        risks=rows("SELECT * FROM risks ORDER BY id")
        actions=rows("SELECT * FROM treatments ORDER BY id")
        ver=verification_rows()
        distribution={l:sum(level(score(r["likelihood"],r["impact"]))==l for r in risks) for l in (*LEVELS,"Not assessed")}
        matrix={(l,i):sum(r["likelihood"]==l and r["impact"]==i for r in risks) for l in range(1,6) for i in range(1,6)}
        audit=rows("SELECT * FROM audit_reviews")
        source_counts=one("""SELECT count(*) n,
            sum(CASE WHEN s.source_status='Gap identified - pending review' THEN 1 ELSE 0 END) AS gaps,
            sum(CASE WHEN s.source_status='Gap identified - pending review' AND a.conclusion='Not assessed' THEN 1 ELSE 0 END) AS pending_gaps,
            sum(CASE WHEN s.source_status='Not assessed' THEN 1 ELSE 0 END) AS complementary
            FROM aya_audit_sources s JOIN audit_reviews a ON a.id=s.audit_id""")
        evidence_count=one("SELECT count(*) n FROM evidence_register")["n"]
        return render_template("dashboard.html",active="dashboard",title="Overview",risks=risks,actions=actions,
            priorities=sorted(risks,key=lambda r:score(r["likelihood"],r["impact"]) or 0,reverse=True)[:5],
            counts=dict(assets=one("SELECT count(*) n FROM assets")["n"],findings=one("SELECT count(*) n FROM findings")["n"],
              critical=distribution["Critical"],verified=sum(residual(r) is not None for r in ver),
              controls=one("SELECT count(*) n FROM controls")["n"],audits=len(audit),reviewed=sum(a["conclusion"]!="Not assessed" for a in audit),
              implemented=sum(a["status"]=="Implemented" for a in actions),total=len(risks)),
            distribution=distribution,matrix=matrix,ver=ver,source_counts=source_counts,evidence_count=evidence_count,activity=rows("SELECT * FROM activity ORDER BY id DESC LIMIT 4"))

    def module_rows(module):
        if module=="verification": return verification_rows()
        if module=="risks":
            return rows("""SELECT r.*,f.title AS finding_title,(SELECT group_concat(asset_id, ', ') FROM finding_assets WHERE finding_id=r.finding_id) AS asset_ids
                          FROM risks r JOIN findings f ON f.id=r.finding_id ORDER BY r.id""")
        if module=="findings":
            return rows("""SELECT f.*,(SELECT group_concat(asset_id, ', ') FROM finding_assets WHERE finding_id=f.id) AS asset_ids,
                (SELECT group_concat(control_id, ', ') FROM finding_controls WHERE finding_id=f.id) AS control_ids FROM findings f ORDER BY id""")
        if module=="controls":
            return rows("""SELECT c.*,(SELECT group_concat(finding_id, ', ') FROM finding_controls WHERE control_id=c.id) AS finding_ids,
                (SELECT group_concat(id, ', ') FROM audit_reviews WHERE control_id=c.id) AS audit_ids FROM controls c ORDER BY id""")
        if module=="audit":
            return rows("""SELECT a.*,c.name AS control_name,(SELECT group_concat(finding_id, ', ') FROM finding_controls WHERE control_id=a.control_id) AS finding_ids,
                s.source_assessment_id,s.source_gap_id,s.source_status,s.source_author,s.source_findings,s.source_criterion_en,s.source_observation_en,s.source_followup_en,s.source_recommendation_en,s.source_retest_criterion_en,s.source_action_id,s.action_id,
                (SELECT group_concat(evidence_id, ', ') FROM audit_evidence WHERE audit_id=a.id) AS evidence_ids
                FROM audit_reviews a JOIN controls c ON c.id=a.control_id
                LEFT JOIN aya_audit_sources s ON s.audit_id=a.id ORDER BY a.id""")
        if module=="evidence":
            return rows("""SELECT e.*,f.title AS finding_title,
                (SELECT group_concat(audit_id, ', ') FROM audit_evidence WHERE evidence_id=e.id) AS audit_ids
                FROM evidence_register e JOIN findings f ON f.id=e.finding_id ORDER BY e.id""")
        if module=="treatments":
            return rows("""SELECT t.*,r.title AS risk_title,r.likelihood,r.impact,
            (SELECT group_concat(control_id, ', ') FROM treatment_controls WHERE treatment_id=t.id) AS control_ids FROM treatments t JOIN risks r ON r.id=t.risk_id ORDER BY t.id""")
        return rows("SELECT * FROM assets ORDER BY id")
    @app.get("/module/<module>")
    def listing(module):
        if module not in CONFIG: abort(404)
        data=module_rows(module)
        q=request.args.get("q","").strip().casefold()
        filt=request.args.get("level","")
        if q: data=[r for r in data if q in " ".join(str(v or "") for v in r.values()).casefold() or q in " ".join(str(role_text(v) or "") for v in r.values()).casefold()]
        if filt and module=="risks": data=[r for r in data if level(score(r["likelihood"],r["impact"]))==filt]
        return render_template("listing.html",module=module,active=module,title=CONFIG[module]["title"],data=data,q=request.args.get("q",""),filt=filt)
    @app.get("/module/<module>/<rid>")
    def detail(module,rid):
        if module not in CONFIG: abort(404)
        data=next((r for r in module_rows(module) if str(r["id"])==rid),None)
        if not data: abort(404)
        metadata=form_fields(CONFIG[module]["fields"])
        related=[]
        aya_sources=[]
        evidence_links=[]
        if module=="audit":
            aya_sources=rows("SELECT * FROM aya_audit_sources WHERE audit_id=?",(rid,))
            evidence_links=rows("""SELECT e.* FROM audit_evidence l JOIN evidence_register e ON e.id=l.evidence_id
                WHERE l.audit_id=? ORDER BY e.id""",(rid,))
            related=[("Linked risks",rows("""SELECT r.id,r.title,r.likelihood,r.impact FROM risks r
                JOIN finding_controls m ON m.finding_id=r.finding_id WHERE m.control_id=? ORDER BY r.id""",(data["control_id"],))),
                ("Linked corrective actions",rows("""SELECT t.id,t.risk_id,t.corrective_action,t.status
                FROM treatment_controls m JOIN treatments t ON t.id=m.treatment_id WHERE m.control_id=? ORDER BY t.id""",(data["control_id"],)))]
        elif module=="evidence":
            related=[("Linked audit criteria",rows("""SELECT a.id,a.control_id,a.criterion,a.conclusion
                FROM audit_evidence l JOIN audit_reviews a ON a.id=l.audit_id WHERE l.evidence_id=? ORDER BY a.id""",(rid,)))]
            related.append(("Linked risk records",rows("SELECT id,title,likelihood,impact FROM risks WHERE finding_id=?",(data["finding_id"],))))
        elif module=="findings":
            related=[("Affected assets",rows("""SELECT m.*,a.name FROM finding_assets m JOIN assets a ON a.id=m.asset_id WHERE finding_id=?""",(rid,))),
                     ("Mapped ISO controls",rows("""SELECT m.*,c.name FROM finding_controls m JOIN controls c ON c.id=m.control_id WHERE finding_id=?""",(rid,))),
                     ("Linked risks",rows("SELECT id,title,likelihood,impact FROM risks WHERE finding_id=?",(rid,)))]
            evidence_links=rows("SELECT * FROM evidence_register WHERE finding_id=? ORDER BY id",(rid,))
        elif module=="assets":
            related=[("Related findings",rows("""SELECT m.*,f.title FROM finding_assets m JOIN findings f ON f.id=m.finding_id WHERE asset_id=?""",(rid,)))]
        elif module=="risks":
            related=[("Related finding",rows("SELECT id,title,cvss_score,severity FROM findings WHERE id=?",(data["finding_id"],))),
                     ("Affected assets",rows("""SELECT m.asset_id,a.name,m.justification FROM finding_assets m JOIN assets a ON a.id=m.asset_id WHERE finding_id=?""",(data["finding_id"],))),
                     ("Treatment plan",rows("SELECT id,corrective_action,status FROM treatments WHERE risk_id=?",(rid,)))]
            evidence_links=rows("SELECT * FROM evidence_register WHERE finding_id=? ORDER BY id",(data["finding_id"],))
            aya_sources=rows("""SELECT s.* FROM aya_audit_sources s
                JOIN finding_controls m ON m.control_id=s.source_control_id WHERE m.finding_id=? ORDER BY s.source_assessment_id""",(data["finding_id"],))
        elif module=="controls":
            related=[("Related findings",rows("SELECT finding_id,justification FROM finding_controls WHERE control_id=?",(rid,))),
                     ("Audit criteria",rows("SELECT id,criterion,conclusion FROM audit_reviews WHERE control_id=?",(rid,))),
                     ("Corrective actions",rows("SELECT treatment_id FROM treatment_controls WHERE control_id=?",(rid,)))]
            aya_sources=rows("SELECT * FROM aya_audit_sources WHERE source_control_id=?",(rid,))
        elif module=="treatments":
            related=[("ISO controls",rows("""SELECT c.id,c.name FROM treatment_controls m JOIN controls c ON c.id=m.control_id WHERE treatment_id=?""",(rid,))),
                     ("Verification",rows("SELECT id,result,independent_review FROM retests WHERE treatment_id=?",(rid,)))]
            aya_sources=rows("SELECT * FROM aya_audit_sources WHERE action_id=?",(rid,))
            evidence_links=rows("""SELECT e.* FROM evidence_register e JOIN risks r ON r.finding_id=e.finding_id
                JOIN treatments t ON t.risk_id=r.id WHERE t.id=? ORDER BY e.id""",(rid,))
        return render_template("detail.html",module=module,active=module,title=CONFIG[module]["title"],row=data,metadata=metadata,related=related,aya_sources=aya_sources,evidence_links=evidence_links)
    @app.route("/module/<module>/new",methods=["GET","POST"])
    @app.route("/module/<module>/<rid>/edit",methods=["GET","POST"])
    def edit(module,rid=None):
        if module not in CONFIG: abort(404)
        if rid is None and module in ("findings","verification"): abort(404)
        c=CONFIG[module]; old=get_record(module,rid) if rid else None
        if rid and not old: abort(404)
        spec=c["fields"]
        if module=="evidence" and old and old["source_author"]=="Aya Sersar":
            spec=[f for f in spec if f["name"] in ("review","limitations")]
        fields=form_fields(spec,bool(rid))
        defaults={f["name"]:(f["choices"][0][0] if f["choices"] and f["required"] else "") for f in fields}
        if module=="assets" and not old: defaults.update(confidentiality="High",integrity="High",availability="High")
        if module=="treatments" and not old: defaults["priority"]="Backlog"
        data=old or defaults
        if request.method=="POST":
            data={**data,**request.form.to_dict()}
            try:
                values=parse(fields)
                # Unchanged role labels in edit forms must not overwrite original attribution.
                if old:
                    for f in fields:
                        k=f["name"]
                        if f["kind"] in ("text", "textarea") and isinstance(old.get(k),str) and values[k]==role_text(old[k]).strip():
                            values[k]=old[k]
                if module=="findings" and values["review_status"]=="Validated" and not (values["reviewer"] and values["review_evidence"]):
                    raise ValueError("Validation requires a reviewer and a review evidence reference.")
                if module=="risks" and values["review_status"]=="Validated" and not (values["likelihood"] and values["impact"] and values["justification"] and values["owner"]):
                    raise ValueError("Validated risk requires both ratings, rationale and an owner.")
                if module=="audit" and old and values["control_id"]!=old["control_id"] and one(
                    "SELECT audit_id FROM aya_audit_sources WHERE audit_id=?",(rid,)):
                    raise ValueError("This workpaper is linked to an original source assessment. Create a new criterion rather than changing its control.")
                if module=="audit" and values["conclusion"]!="Not assessed" and not (values["evidence"] and values["auditor"] and values["review_date"]):
                    raise ValueError("A scoped audit conclusion requires reviewed evidence, reviewer and date.")
                if module=="treatments":
                    if values["status"]=="Implemented" and not values["implementation_evidence"]:
                        raise ValueError("Implemented status requires an implementation evidence reference.")
                    if values["strategy"]=="Accept":
                        raise ValueError("Record risk acceptance in verification after a supported residual rating; not as a shortcut to closure.")
                    if old and values["risk_id"]!=old["risk_id"]: raise ValueError("An existing action cannot change its linked risk.")
                if module=="verification":
                    current=next(r for r in verification_rows() if str(r["id"])==rid)
                    trial={**current,**values}
                    if values["independent_review"]=="Approved" and residual(trial) is None:
                        raise ValueError("Approval needs implemented action, passing retest, evidence/version/date, distinct tester and reviewer, and both actual ratings.")
                    if values["owner_decision"]=="Accepted" and (residual(trial) is None or residual(trial)>=10 or not values["decision_evidence"]):
                        raise ValueError("Acceptance needs verified Low/Medium residual risk and a documented owner decision.")
                with db():
                    if rid:
                        db().execute(f"UPDATE {c['table']} SET "+",".join(f"{k}=?" for k in values)+" WHERE id=?",(*values.values(),rid))
                        changed=[k for k in values if old.get(k)!=values[k]]
                        if module=="treatments" and set(changed)&{"corrective_action","verification_criterion","status","implementation_evidence"}:
                            db().execute("UPDATE retests SET result='Not tested',independent_review='Pending',owner_decision='Pending',decision_evidence='' WHERE treatment_id=?",(rid,))
                            audit_log(db(),"verification",rid,"Reopened","Implementation or verification criterion changed; retest approval reset.")
                        if module=="risks" and set(changed)&{"finding_id","likelihood","impact","scenario","consequence"}:
                            db().execute("""UPDATE retests SET independent_review='Pending',owner_decision='Pending',decision_evidence=''
                                            WHERE treatment_id IN (SELECT id FROM treatments WHERE risk_id=?)""",(rid,))
                        audit_log(db(),module,rid,"Updated",", ".join(changed) or "No data changes")
                    else:
                        insert(db(),c["table"],values)
                        rid=values["id"]
                        if module=="treatments": insert(db(),"retests",dict(treatment_id=rid))
                        audit_log(db(),module,rid,"Created")
                flash("Record saved successfully.","success")
                return redirect(url_for("detail",module=module,rid=rid))
            except (ValueError, __import__('sqlite3').IntegrityError) as e:
                flash(str(e) if isinstance(e,ValueError) else "Record conflicts with an existing ID or linked record. Check your selections.","error")
        return render_template("form.html",title=("Edit " if old else "New ")+c["item"],active=module,module=module,rid=rid,
                               fields=fields,data=data,editing=bool(old))
    @app.route("/import",methods=["GET","POST"])
    def import_findings():
        if request.method=="POST":
            try:
                f=request.files.get("file")
                if not f or not f.filename.lower().endswith(".csv"): raise ValueError("Select a CSV file.")
                reader=csv.DictReader(io.StringIO(f.read().decode("utf-8-sig"),newline=""))
                if reader.fieldnames is None or len(reader.fieldnames)!=len(FIELDS) or set(reader.fieldnames)!=set(FIELDS):
                    raise ValueError("CSV headers must match the original findings template.")
                parsed=[]; seen=set()
                for line,r in enumerate(reader,2):
                    if None in r or any(r.get(k) is None for k in FIELDS): raise ValueError(f"Invalid columns at line {line}.")
                    if not ID_PATTERN.fullmatch(r["id"]) or not r["title"].strip(): raise ValueError(f"Invalid ID or title at line {line}.")
                    if r["id"] in seen: raise ValueError(f"Duplicate ID within file: {r['id']}.")
                    seen.add(r["id"])
                    if any(len(v)>10000 for v in r.values()): raise ValueError(f"Field too large at line {line}.")
                    try: s=float(r["cvss_score"])
                    except ValueError: raise ValueError(f"Invalid CVSS score at line {line}.")
                    if not math.isfinite(s) or not 0<=s<=10: raise ValueError(f"CVSS score outside 0–10 at line {line}.")
                    if r["severity"] not in ("None","Low","Medium","High","Critical"): raise ValueError(f"Invalid severity at line {line}.")
                    r["cvss_score"]=s; parsed.append(r)
                if not parsed: raise ValueError("CSV contains no findings.")
                added=skipped=0
                with db():
                    for r in parsed:
                        existing=one("SELECT * FROM findings WHERE id=?",(r["id"],))
                        if existing:
                            if any(existing[k]!=r[k] for k in FIELDS):
                                raise ValueError(f"ID {r['id']} already exists with different original data. Import cancelled; original evidence not overwritten.")
                            skipped+=1; continue
                        sc,sev,issue,note=cvss_check(r["cvss_vector"],r["cvss_score"],r["severity"])
                        insert(db(),"findings",{**r,"vector_score":sc,"vector_severity":sev,"review_issue":issue,"review_note":note})
                        for cid in dict.fromkeys([r["control_primary"],r["control_secondary"]]):
                            if cid and one("SELECT id FROM controls WHERE id=?",(cid,)):
                                insert(db(),"finding_controls",dict(finding_id=r["id"],control_id=cid,justification="Source mapping proposal: "+r["mapping_justification"]))
                        added+=1
                    audit_log(db(),"findings","CSV","Imported",f"{added} added; {skipped} exact duplicates skipped.")
                flash(f"{added} findings imported, {skipped} identical records skipped.","success")
                return redirect(url_for("listing",module="findings"))
            except (ValueError,UnicodeError,csv.Error) as e: flash(str(e),"error")
        return render_template("import.html",active="findings",title="Import findings",headers=FIELDS)
    @app.get("/sample.csv")
    def sample():
        return Response((DATA/"findings_nouralya.csv").read_bytes(),mimetype="text/csv",
                        headers={"Content-Disposition":"attachment; filename=findings_nouralya.csv"})
    @app.route("/mapping/<kind>",methods=["GET","POST"])
    def mapping(kind):
        if kind not in MAPPING: abort(404)
        c=MAPPING[kind]
        left_table="treatments" if kind=="action-links" else "audit_reviews" if kind=="evidence-links" else "findings"
        spec=[F(c["left"],"Source",left_table,True),F(c["right"],"Target",c["target"],True)]+c["fields"]
        fields=form_fields(spec)
        if request.method=="POST":
            try:
                values=parse(fields)
                with db():
                    cols=list(values)
                    db().execute(f"INSERT INTO {c['table']} ({','.join(cols)}) VALUES ({','.join('?' for _ in cols)}) ON CONFLICT({c['left']},{c['right']}) "+("DO UPDATE SET "+",".join(f"{k}=excluded.{k}" for k in cols[2:]) if cols[2:] else "DO NOTHING"),tuple(values.values()))
                    audit_log(db(),kind,values[c["left"]],"Mapping saved",values[c["right"]])
                flash("Mapping saved.","success"); return redirect(url_for("mapping",kind=kind))
            except (ValueError,__import__('sqlite3').IntegrityError) as e: flash(str(e),"error")
        return render_template("mapping.html",active="mappings",title=c["title"],kind=kind,fields=fields,data=rows(f"SELECT * FROM {c['table']} ORDER BY 1,2"),values=request.form)
    @app.post("/mapping/<kind>/remove")
    def remove_mapping(kind):
        if kind not in MAPPING: abort(404)
        c=MAPPING[kind]; a=request.form.get("left"); b=request.form.get("right")
        with db():
            db().execute(f"DELETE FROM {c['table']} WHERE {c['left']}=? AND {c['right']}=?",(a,b))
            audit_log(db(),kind,a or "","Mapping removed",b or "")
        flash("Mapping removed.","success");return redirect(url_for("mapping",kind=kind))
    @app.get("/methodology")
    def methodology():
        data=json.loads((DATA/"seed.json").read_text(encoding="utf-8"))
        # Keep original source workpack intact; use operational descriptions in the UI.
        scope_overrides={
            "Organization": ("Organization", "Clinique Nouralya"),
            "Project": ("Assessment", "Risk-based vulnerability management and control assessment"),
            "Environment": ("Environment", "Isolated test environment using Docker. No public or production exposure. VPN connectivity is subject to verification."),
            "Assessment lead": ("Assessment lead", "Risk assessment lead"),
            "Reviewers": ("Review functions", "Internal audit, application operations and penetration testing; asset ownership requires confirmation."),
            "Inputs": ("Inputs", "Penetration test report, findings CSV, evidence references and application configuration."),
            "Deliverable status": ("Assessment status", "Baseline ratings and treatment targets are proposed; independent review is pending. Actual residual risk remains unassessed."),
        }
        data["scope"]=[scope_overrides.get(label,(label,value)) for label,value in data["scope"]]
        return render_template("methodology.html",active="methodology",title="Assessment methodology",data=data)
    @app.get("/audit-resources")
    def audit_resources():
        root=BASE/"docs"/"aya"
        files=[p.relative_to(root).as_posix() for p in sorted(root.rglob("*")) if p.is_file()
               and p.name not in ("GUIDE_REMISE_ET_SOUTENANCE.md","README_A_LIRE.md")]
        source=json.loads((DATA/"aya_baseline.json").read_text(encoding="utf-8-sig"))
        crosswalk=rows("""SELECT s.*,a.conclusion,
            (SELECT group_concat(r.id, ', ') FROM risks r JOIN finding_controls m ON m.finding_id=r.finding_id WHERE m.control_id=s.source_control_id) AS risk_ids,
            (SELECT group_concat(evidence_id, ', ') FROM audit_evidence WHERE audit_id=s.audit_id) AS evidence_ids
            FROM aya_audit_sources s JOIN audit_reviews a ON a.id=s.audit_id ORDER BY s.source_assessment_id""")
        return render_template("audit_resources.html",active="audit_resources",title="Audit source documents",
                               files=files,source=source,crosswalk=crosswalk)
    @app.get("/audit-resources/<path:filename>")
    def audit_document(filename):
        root=BASE/"docs"/"aya"
        permitted={p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()}
        if filename not in permitted: abort(404)
        return send_from_directory(root,filename,as_attachment=True)
    @app.get("/activity")
    def activity():
        return render_template("activity.html",active="activity",title="Activity history",data=rows("SELECT * FROM activity ORDER BY id DESC"))
    @app.get("/export/<module>.csv")
    def export(module):
        if module not in CONFIG: abort(404)
        data=module_rows(module)
        if module=="risks":
            data=[{**r,"baseline_score":score(r["likelihood"],r["impact"]),"baseline_level":level(score(r["likelihood"],r["impact"]))} for r in data]
        if module=="verification":
            data=[{**r,"verified_residual_score":residual(r),"residual_level":level(residual(r)),"closure":closure(r)} for r in data]
        if module=="treatments":
            data=[{**r,"target_score":score(r["target_likelihood"],r["target_impact"]),"target_level":level(score(r["target_likelihood"],r["target_impact"]))} for r in data]
        def safe(v):
            return "'"+v if isinstance(v,str) and v.lstrip().startswith(("=","+","-","@")) else v
        stream=io.StringIO(newline="");writer=csv.DictWriter(stream,fieldnames=list(data[0]) if data else ["id"])
        writer.writeheader();writer.writerows({k:safe(v) for k,v in r.items()} for r in data)
        return Response("\ufeff"+stream.getvalue(),mimetype="text/csv",headers={"Content-Disposition":f"attachment; filename=grc_{module}.csv"})
    @app.errorhandler(400)
    @app.errorhandler(404)
    @app.errorhandler(413)
    def error(e): return render_template("error.html",title="Request could not be completed",active="",error=e),e.code
    return app

if __name__=="__main__":
    create_app().run(host="127.0.0.1",port=int(os.environ.get("GRC_PORT","5000")),debug=False)
