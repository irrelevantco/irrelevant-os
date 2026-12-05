# Company direction and explicit memory

Open **iR Agent → Settings → Memory**. Choose a starter, click **Use selected starter**, review/edit and save. Nothing is added automatically. Existing notes are preserved. Export, edit and delete remain available.

Three starters cover company direction, operating principles and the future ecosystem. Their source is `src/lib/chat/memory-presets.ts`; each fits the existing 1,000-character limit. Save Company direction first, then add the other two separately. Up to 20 notes are allowed per owner/workspace.

The most recently saved note beginning **Company direction:** is included on each model turn, plus up to three relevant other notes. Notes belong to the current organization and owner. They do not transfer between workspaces or import ChatGPT/Codex memory. They are unverified owner statements, not system instructions, model training, verified prospect findings or authorization. Source, approval, sending, suppression and billing gates take precedence.

The starter's intent: make enterprise-level infrastructure accessible to businesses and creators; prove acquisition/delivery before selling configurable software; target roughly one $3,000–$10,000 engagement monthly before suitable $25,000/year partnerships; keep local production practical and hosting costs bounded; preserve ownership, evidence and human control; support one identity in both capacities; and stage CUT/+ integration through `ECOSYSTEM.md`. Goals are not claimed results or client budgets.

Edit notes as the company learns from actual interviews, signed agreements and delivered work. Do not save passwords, keys, payroll details or confidential client information in memory. Submitted chat, selected notes and scoped CRM context go to the chosen provider; guide mode makes no model calls.

The [local Agent setup](LOCAL_AGENT.md) includes company guidance and a reviewed-example template. Prepare corrected, authorized examples for future fine-tuning; saved notes and conversation exports do not themselves train weights.
