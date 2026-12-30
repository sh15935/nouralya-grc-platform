"""Presentation-only terminology for the clinic's GRC workspace.

Source attribution and evidence remain unmodified in the database and original
documents. Known project-team names are displayed as functional roles.
"""
import re

REPLACEMENTS = (
    (r"\bAya audit integration\b", "Audit workpapers imported"),
    (r"\bMossaab \(technical implementation\)", "Application remediation team"),
    (r"\bAya(?: Sersar)?\b", "Internal audit team"),
    (r"\bSafae(?: Sahih)?\b", "Risk assessment lead"),
    (r"\bYousra(?: Sdiki)?\b", "Penetration testing team"),
    (r"\bMossaab(?: Saouti)?\b", "Application remediation team"),
    (r"\bZakaria\b", "Infrastructure team"),
    (r"\bGroup\s+8\b", "GRC team"),
    (r"\bproject\b", "assessment"),
    (r"\bfictional data\b", "synthetic test data"),
)

def role_text(value):
    if not isinstance(value, str):
        return value
    for pattern, label in REPLACEMENTS:
        value = re.sub(pattern, lambda _: label, value, flags=re.IGNORECASE)
    return value

DOCUMENT_LABELS = {
    "Dossier_Audit_Aya_Sersar.html": "Audit dossier (original)",
    "GUIDE_REMISE_ET_SOUTENANCE.md": "Source audit handover notes",
    "README_A_LIRE.md": "Source document index",
    "00_Plan_audit.md": "Audit plan",
    "01_catalogue_controles.csv": "Control catalogue",
    "02_mapping_vulnerabilites_controles.csv": "Vulnerability-to-control mapping",
    "03_checklist_evaluation.csv": "Assessment checklist",
    "04_registre_preuves.csv": "Evidence register",
    "05_constats_audit_gap_analysis.csv": "Audit findings and gap analysis",
    "06_plan_actions_correctives.csv": "Corrective action plan",
    "07_findings_sanitises.csv": "Sanitised findings",
    "08_Rapport_audit_initial.md": "Initial audit report",
    "09_Questions_validation_et_retest.md": "Validation and retest questions",
}

def document_label(path):
    name = path.rsplit("/", 1)[-1]
    return DOCUMENT_LABELS.get(name, role_text(name))
