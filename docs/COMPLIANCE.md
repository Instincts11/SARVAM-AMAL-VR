# Privacy and compliance

What the app checks by itself, and what the owner has to do before real customers use it. This is a working list, not legal or tax advice. Have a lawyer and a chartered accountant read it before you launch.

## Before you launch: only the owner can do these

| To do | Why | Where |
|---|---|---|
| Choose how long Sarvam keeps data | Until an owner sets a period, Sarvam keeps the workspace's data [indefinitely](https://docs.sarvam.ai/api/platform/data-retention). "No retention (0 days)" is offered for its Model APIs. | Sarvam dashboard, Settings, Workspace, Data policy. Then set `SARVAM_RETENTION_DAYS` to the same number. |
| Name the business and a grievance contact | The privacy notice must say who to write to. Until it does, the app tells people not to rely on it for business. | `OPERATOR_NAME`, `OPERATOR_ADDRESS`, `GRIEVANCE_NAME`, `GRIEVANCE_EMAIL` |
| Sign data processing terms with Sarvam, and with the database and hosting companies | They process personal data for you. The public pages we read do not settle whether API input may be used for training, so get that in writing. | Your contracts |
| Decide about people under 18 | The app asks for 18 or older, because a child's data needs a parent's verified consent. The Student example suggests younger users, so either keep the limit or build that check. | Product decision |
| Decide how long records must stay | The [DPDP Rules](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/) speak of keeping logs for at least a year. The app deletes a person's records as soon as they ask. Ask a lawyer how to meet both. | `backend/app/api/auth.py` |
| Write down what happens after a data breach | The people affected and the Data Protection Board have to be told without delay | A one-page plan with names and phone numbers |
| Have a chartered accountant approve one of each document | See "GST" below for what we could not confirm | |

The notice, consent, children's and breach rules were published on 14 November 2025 and start eighteen months later, in mid-May 2027.

## What the app does

| Area | What happens | Code |
|---|---|---|
| Consent | One box, never ticked in advance. The server refuses every request that would send content to Sarvam until it is given. A new notice version asks everybody again. | [`security.py`](../backend/app/core/security.py), `agreed` |
| Taking it back | On the Privacy page. Running work stops. Files, export and deletion stay available. | [`auth.py`](../backend/app/api/auth.py), `consent` |
| Aadhaar, PAN and card numbers | Typed numbers are found with their check digits **before** anything is sent, and can be hidden. In a finished plan they need a separate yes. | [`compliance.py`](../backend/app/compliance.py) |
| Access and portability | Download everything as one archive | [`export.py`](../backend/app/api/export.py) |
| Deletion | A conversation, document, piece of work or the account. Guests after 14 days. | |
| Activity record | Does not repeat what the person wrote | |
| Accepted warnings | Kept with the approval and shown on the receipt | [`engine.py`](../backend/app/execution/engine.py) |
| Browser | Content Security Policy, HSTS, no framing by other sites | [`next.config.ts`](../next.config.ts) |

If you change what is collected, why, or who receives it, change `NOTICE_VERSION` in `backend/app/compliance.py` and `lib/content.ts`. A test fails if they differ.

## GST

The list follows the [invoice rules on the CBIC site](https://cbic-gst.gov.in/gst-invoice-rules.html).

| Point | What happens |
|---|---|
| Charging GST without a GSTIN | Needs a separate yes |
| The same invoice number twice in a financial year | Needs a separate yes. Only numbers used inside SAKSHAM are known. |
| Number longer than 16 characters, or with other signs | Needs a separate yes, for registered sellers |
| A mistyped GSTIN | Refused, by its check character |
| CGST with SGST, or IGST | Chosen from the seller's state and the place of supply. Without both, one GST line is shown. |
| No tax from a registered seller | Titled "Bill of supply" |
| Address, HSN or SAC code, or place of supply missing | Named before approval |
| GST on delivery | Charged by default, and can be changed for each document |

**Confirm with a chartered accountant.** We could not open the official text of section 15(2)(c) (tax on delivery) or section 32 (collecting tax without registration) of the CGST Act. Those two rules rest on secondary sources and general knowledge.

**Not covered:** several GST rates in one document, cess, reverse charge, exports, credit and debit notes, e-invoice registration (IRN), e-way bills, and signatures.

## Limits of the checks

- A recording or a document goes to Sarvam to be read before its text can be checked. The privacy notice says so.
- Names and free text are not recognised as personal data. Only numbers with a known form are, plus phone numbers and email addresses in a plan.
- A promotion is recognised from English words only.
