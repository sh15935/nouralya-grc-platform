PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS assets (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 owner TEXT NOT NULL DEFAULT '', confidentiality TEXT NOT NULL, integrity TEXT NOT NULL, availability TEXT NOT NULL,
 rationale TEXT NOT NULL DEFAULT '', review_status TEXT NOT NULL DEFAULT 'Pending'
);
CREATE TABLE IF NOT EXISTS findings (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, component TEXT, endpoint TEXT, cwe TEXT, cvss_vector TEXT,
 cvss_score REAL CHECK(cvss_score BETWEEN 0 AND 10), severity TEXT, evidence_file TEXT, control_primary TEXT,
 control_secondary TEXT, mapping_justification TEXT, status TEXT, vector_score REAL,
 vector_severity TEXT, review_issue TEXT, review_note TEXT, review_status TEXT NOT NULL DEFAULT 'Pending',
 reviewer TEXT NOT NULL DEFAULT '', review_evidence TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS finding_assets (
 finding_id TEXT REFERENCES findings(id), asset_id TEXT REFERENCES assets(id),
 relationship TEXT NOT NULL DEFAULT 'Direct', justification TEXT NOT NULL DEFAULT '', cia TEXT DEFAULT '',
 source TEXT DEFAULT '', PRIMARY KEY(finding_id,asset_id)
);
CREATE TABLE IF NOT EXISTS risks (
 id TEXT PRIMARY KEY, finding_id TEXT NOT NULL REFERENCES findings(id), title TEXT NOT NULL,
 threat TEXT NOT NULL DEFAULT '', scenario TEXT NOT NULL DEFAULT '', consequence TEXT NOT NULL DEFAULT '',
 existing_controls TEXT NOT NULL DEFAULT '', likelihood INTEGER CHECK(likelihood BETWEEN 1 AND 5),
 impact INTEGER CHECK(impact BETWEEN 1 AND 5), justification TEXT NOT NULL DEFAULT '', owner TEXT NOT NULL DEFAULT '',
 review_status TEXT NOT NULL DEFAULT 'Pending'
);
CREATE TABLE IF NOT EXISTS controls (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS finding_controls (
 finding_id TEXT REFERENCES findings(id), control_id TEXT REFERENCES controls(id),
 justification TEXT NOT NULL DEFAULT '', PRIMARY KEY(finding_id,control_id)
);
CREATE TABLE IF NOT EXISTS audit_reviews (
 id TEXT PRIMARY KEY, control_id TEXT NOT NULL REFERENCES controls(id), criterion TEXT NOT NULL,
 source_evidence TEXT NOT NULL DEFAULT '', observation TEXT NOT NULL DEFAULT '', followup TEXT NOT NULL DEFAULT '',
 conclusion TEXT NOT NULL DEFAULT 'Not assessed', evidence TEXT NOT NULL DEFAULT '',
 auditor TEXT NOT NULL DEFAULT '', review_date TEXT NOT NULL DEFAULT '', recommendation TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS treatments (
 id TEXT PRIMARY KEY, risk_id TEXT NOT NULL UNIQUE REFERENCES risks(id), strategy TEXT NOT NULL DEFAULT 'Reduce',
 corrective_action TEXT NOT NULL, owner TEXT NOT NULL DEFAULT '', deadline TEXT NOT NULL DEFAULT '',
 verification_criterion TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Not started',
 target_likelihood INTEGER CHECK(target_likelihood BETWEEN 1 AND 5), target_impact INTEGER CHECK(target_impact BETWEEN 1 AND 5),
 priority TEXT NOT NULL DEFAULT 'Backlog', implementation_evidence TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS treatment_controls (
 treatment_id TEXT REFERENCES treatments(id), control_id TEXT REFERENCES controls(id), PRIMARY KEY(treatment_id,control_id)
);
CREATE TABLE IF NOT EXISTS retests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, treatment_id TEXT NOT NULL UNIQUE REFERENCES treatments(id),
 test_date TEXT NOT NULL DEFAULT '', application_version TEXT NOT NULL DEFAULT '', result TEXT NOT NULL DEFAULT 'Not tested',
 evidence TEXT NOT NULL DEFAULT '', actual_likelihood INTEGER CHECK(actual_likelihood BETWEEN 1 AND 5),
 actual_impact INTEGER CHECK(actual_impact BETWEEN 1 AND 5), tester TEXT NOT NULL DEFAULT '',
 independent_review TEXT NOT NULL DEFAULT 'Pending', reviewer TEXT NOT NULL DEFAULT '',
 owner_decision TEXT NOT NULL DEFAULT 'Pending', decision_evidence TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS activity (
 id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 entity TEXT NOT NULL, record_id TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT ''
);

-- Version 2: Aya's scoped evidence-based audit, integrated without changing v1 IDs.
CREATE TABLE IF NOT EXISTS evidence_register (
 id TEXT PRIMARY KEY,
 finding_id TEXT NOT NULL REFERENCES findings(id),
 evidence_type TEXT NOT NULL,
 reference TEXT NOT NULL,
 files TEXT NOT NULL DEFAULT '',
 version TEXT NOT NULL DEFAULT '',
 review TEXT NOT NULL DEFAULT '',
 limitations TEXT NOT NULL DEFAULT '',
 source_author TEXT NOT NULL DEFAULT 'Group 8'
);
CREATE TABLE IF NOT EXISTS audit_evidence (
 audit_id TEXT NOT NULL REFERENCES audit_reviews(id),
 evidence_id TEXT NOT NULL REFERENCES evidence_register(id),
 PRIMARY KEY(audit_id,evidence_id)
);
CREATE TABLE IF NOT EXISTS aya_audit_sources (
 audit_id TEXT PRIMARY KEY REFERENCES audit_reviews(id),
 source_assessment_id TEXT NOT NULL UNIQUE,
 source_gap_id TEXT NOT NULL DEFAULT '',
 source_control_id TEXT NOT NULL REFERENCES controls(id),
 source_findings TEXT NOT NULL DEFAULT '',
 source_status TEXT NOT NULL CHECK(source_status IN ('Gap identified - pending review','Not assessed')),
 source_criterion_en TEXT NOT NULL,
 source_observation_en TEXT NOT NULL,
 source_followup_en TEXT NOT NULL DEFAULT '',
 source_decision TEXT NOT NULL DEFAULT '',
 source_severity TEXT NOT NULL DEFAULT '',
 source_recommendation_en TEXT NOT NULL DEFAULT '',
 source_retest_criterion_en TEXT NOT NULL DEFAULT '',
 source_action_id TEXT NOT NULL DEFAULT '',
 action_id TEXT REFERENCES treatments(id),
 source_author TEXT NOT NULL DEFAULT 'Aya Sersar'
);
