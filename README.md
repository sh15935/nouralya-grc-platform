
# Nouralya GRC

Risk-Based Vulnerability Management & Compliance Auditing Platform

## Overview

Nouralya GRC is a web-based Governance, Risk and Compliance platform designed for a simulated healthcare environment.

It connects penetration testing results with business risk assessment, ISO/IEC 27001:2022 control mapping, audit evidence, remediation tracking and residual risk evaluation.

## Main Features

- Risk and compliance dashboard
- Information asset inventory and CIA assessment
- Penetration testing findings and CSV import
- CVSS consistency verification
- Risk register and 5×5 risk matrix
- ISO 27001 Annex A control mapping
- Audit workpapers and evidence register
- Remediation tracking
- Retest and residual risk assessment
- Activity history and CSV exports

## Workflow

1. Import penetration testing findings.
2. Identify affected information assets.
3. Assess and prioritize business risks.
4. Map findings to relevant ISO 27001 controls.
5. Evaluate control effectiveness and document audit gaps.
6. Define and track corrective actions.
7. Verify remediation through retesting.
8. Reassess residual risks using documented evidence.

## Technologies

| Component | Technology |
|---|---|
| Backend | Python, Flask |
| Frontend | HTML, CSS, Jinja2 |
| Database | SQLite |
| Data exchange | CSV, JSON |
| Version control | Git, GitHub |
| Testing | Python unittest |

## Project Structure

```text
GRC-Platform/
├── data/
├── docs/aya/
├── static/
├── templates/
├── tests/
├── app.py
├── aya_integration.py
├── database.py
├── presentation.py
├── schema.sql
├── requirements.txt
├── START_WINDOWS.bat
└── README.md
```

## Installation

Clone the repository:

```bash
git clone https://github.com/sh15935/nouralya-grc-platform.git
cd nouralya-grc-platform
```

Create a virtual environment on Windows:

```cmd
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Alternatively, run `START_WINDOWS.bat`.

Access the application at http://127.0.0.1:5000.

## Initial Assessment Dataset

| Indicator | Initial count |
|---|---:|
| Information assets | 8 |
| Pentest findings | 6 |
| Risk scenarios | 6 |
| Critical baseline risks | 4 |
| High baseline risks | 2 |
| Selected ISO 27001 controls | 12 |
| Audit workpapers | 12 |
| Evidence references | 12 |
| Remediation actions | 6 |

The database is initialized automatically on first launch. Subsequent launches preserve existing records and modifications.

## Testing

Run the automated test suite:

```cmd
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The platform includes 10 automated tests covering data integration, risk assessment, audit workflows, validation and security-related application behavior.

## Security and Scope

Nouralya GRC is a local prototype using synthetic healthcare data. It is intended for controlled testing and demonstration, not production deployment.

The assessment covers selected ISO 27001 controls and does not represent a complete certification audit. Remediation and residual risk decisions require documented evidence and verification.
