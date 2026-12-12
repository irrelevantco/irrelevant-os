# Guided workflows and glass interface — 0.7.5

## Audit findings and implemented changes

The previous refinement shortened long pages. This audit focuses on what happens between those pages: selecting a task, retaining the selected business, finding settings, returning from a tool and understanding which address opens which product.

| Area | Finding | Implemented response |
| --- | --- | --- |
| Task selection | Users must translate a goal into many sidebar destinations. | Workflows presents five choices: Grow, Create content, Company, Business review and Workspace setup. Every branch links three to five existing steps. Individual tools remain available for experienced users. |
| Route continuity | Research, drafts and meetings require users to repeatedly find the same business. | A contextual task path provides Previous, Next and return-to-workflow links. A validated prospect identifier carries through research/draft/schedule navigation. Meeting preparation loads that prospect under the current organization and preselects it, including an eligible lead outside the latest-500 dropdown sample. |
| Completion semantics | Navigation could look like confirmation or approval. | The path explicitly says navigation only and asks users to save first. No completion badges, automatic saves, implied review approval, rendering or sends are introduced. Import commit, draft Save, exact-message approval and agreement recording remain explicit. |
| Studio | View selection is local-only and Back/Forward is unhelpful. Tools reset when returning to them. | Projects, Editor, Tools and Render queue use a bounded `view` query through Next's native History integration. The parent project state remains mounted; React Activity preserves the tool panel between view changes. Tools are grouped into four categories: Video, Audio, Timing and Conversion. |
| Settings | Six large forms and repeated setup explanations compete for attention. | Five expandable categories: PC & models; Workspace identity; Account & access; Phone access; Add a workspace. Anchor links open the correct native disclosure. Sections remain mounted, so opening another category does not discard their current fields. |
| Model settings | Account settings link to chat rather than directly to configuration. | The explicit `panel=settings` Agent entry opens the existing Model/Memory/Motion dialog. In a guided Setup path the route retains a way to continue to account/device settings. The usual Agent route remains uncluttered. |
| Company versus server | Entering a client website into Change connection opens its `/dashboard`, producing a Framer 404. | Desktop checks a public OS compatibility marker before navigating, distinguishes unavailable/waking hosts from an unrelated site and keeps the saved previous connection on failure. A button fills the official hosted address without connecting automatically. Workspace setup explains organization switching versus app/server selection. |
| Client website access | A login button could be mistaken for completed customer sharing. | A copy-ready Framer handoff prompt and a client-portal architecture document explain the boundary. Invitations, client roles, shared artifacts, client RLS and a real portal route remain future work. No public client dashboard, Framer changes, DNS changes or new data grants are introduced. |
| Visual hierarchy | Flat rectangular surfaces obscure grouped choices and settings. | Rounded glass surfaces, pill actions, thin highlights and static ambient color tie the shell together. Blur is limited to the sidebar, top bar and small Agent overlay. Tables, field text and evidence keep readable backgrounds. Controls retain an immediate focus indicator and larger hit areas. |

## Route map

```mermaid
flowchart TD
  Hub[Workflows] --> Growth[Collect prospects → Research → Draft → Meeting → Pipeline]
  Hub --> Studio[Projects → Editor → Tools → Render queue]
  Hub --> Company[People → Planned shifts → Payroll preparation → Company review]
  Hub --> Review[Choose audit → Build review → Authorized demand → Grow]
  Hub --> Setup[Workspace mode → Connections → Agent settings → Account and devices]
  Growth --> Hub
  Studio --> Hub
  Company --> Hub
  Review --> Hub
  Setup --> Hub
```

These arrows navigate, not execute. A Studio project is not automatically linked to a CRM lead or shared with a client. Business-audit report approval is distinct from the three-point review and delivery permissions. Payroll preparation remains reconciliation with an external provider, not payroll calculation or submission.

## Engineering and security

- Reuse the existing Next.js App Router, shared Supabase identity, owner/member permissions, caller-JWT reads and RLS. No schema migration, new provider, dependency or background worker is required.
- Workflow paths are a source-controlled registry of existing destinations. Query parameters choose only bounded views/steps. They never supply an external redirect, membership, organization authority or a mutation.
- Meeting focus validates the UUID, derives the organization from `requireContext`, uses the caller's session, explicitly filters the organization and excludes closed/suppressed leads. Changing workspaces cannot select a prospect from the prior workspace, even when the same person owns both.
- Native Studio view changes use the Next-supported History API. Hidden tool UI retains state but cannot submit while hidden. Organization-keyed Studio remounting and the existing in-flight-operation switching guards remain.
- `/api/app-identity` is intentionally public and contains only application name, protocol, dashboard path and version. It is compatibility discovery, not an authenticity or access guarantee. Desktop sends no credentials, follows no redirects, bounds the response to 2 KB and allows one 45-second request for a free host to wake. No automatic retries. Self-hosted older OS builds need updating before the new desktop recognizes them.
- Failed connections never save the candidate configuration. App/server selection does not invite a company, copy records between databases or open a website's private dashboard.

## Motion, glass and access

Personality: calm routes with clear choices and immediate feedback.

Keep the existing 120 ms shallow route fade, immediate reduced-motion route swap, bounded dialog/drawer transitions, real-value number updates and instant focus border. Workflow and settings disclosures do not animate height. Glass backgrounds are static; no moving gradients, hover scaling or per-card stagger. CSS transitions affect color/opacity only for the new choices. No layout-blocking animation is added.

Use at least 44 px action targets, semantic links and native details/summary. Return paths are ordinary links with real URLs. New forms keep their native controls. `prefers-reduced-transparency` and `prefers-contrast: more` use solid surfaces; unsupported blur also retains a readable base. Tables do not rely on transparency for legibility. The focused border is never replaced by a glow.

Visual checks cover desktop 1440 × 960 and phone 390 × 844 on a synthetic local organization, plus 320 px browser assertions. No horizontal overflow was observed in Overview, Workflows, Growth steps, Settings, outreach or Studio captures. Studio responses were mocked for shell captures; these are not claims about real media rendering or native iPhone hardware. The task rail intentionally adds space to operational pages in exchange for a visible route back. This change does not claim every page is shorter than 0.7.4.

## Remaining work

A guided path is not a durable task-completion engine or autosave system. Users still save/confirm work in its tool. The existing approval, suppression, calendar, spending and provider policies remain authoritative. Operational payroll, contracts/payments, customer invitations and shared client deliverables are not added. Real iPhone keyboard/assistive-technology validation remains useful; emulated browser tests are not a device certification.

See [client portal design](CLIENT_PORTAL_ARCHITECTURE.md) and [Framer prompt](FRAMER_CLIENT_PORTAL_PROMPT.md).
