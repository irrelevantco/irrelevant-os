# Copy this prompt into Framer

Modify the existing At Your Request Cleaning website. Preserve its established branding, navigation, authorized images, contact information and working quote/contact forms. Do not replace or rebuild the site.

Add a polished **Client login** entry point for a separately hosted iRRELEVANT OS client portal. This task builds the website handoff; it does not implement authentication or grant access to the operator CRM.

1. Add a Client login link to desktop navigation, the mobile menu and footer. Give it a minimum 44 px hit area, visible keyboard focus and a restrained rounded glass treatment that matches this client's site. Use solid high-contrast text, a thin highlight border and a readable opaque fallback. No bounce, animated gradients or hover scaling. Respect reduced motion and reduced transparency.
2. Create `/client-access` with the heading “Your client workspace” and short copy: “Access the workspace your service team has shared with you.” Provide one configurable **Open client workspace** button and a small link back to Contact for access help. Keep the page easy to use on iPhone.
3. Define one configurable `CLIENT_PORTAL_URL` property. Its initial value is empty. Until I provide a real, deployed HTTPS client-portal URL, show “Client access is being prepared. Contact us for help.” Do not render a broken placeholder link, collect a password or imply the portal is live. Once configured, use an ordinary top-level HTTPS link to that exact URL. Support return to the company website. Do not append `/dashboard` or invent an app subdomain/path.
4. Authentication, password recovery, company membership, permission checks and private records belong to the separately hosted Next.js application with Supabase Auth and organization-scoped RLS. Framer must not capture credentials, store access tokens, query private tables, include service-role keys, or determine membership from a website domain, URL parameter or editable profile field.
5. Use a top-level handoff rather than an iframe of the internal dashboard. Do not expose the operator's prospect list, outreach history, internal notes, financial research or other companies' data. Future client modules may show only records deliberately shared with the signed-in client, after those permissions and endpoints are actually implemented and tested. Do not create demo invoices, fake project progress or unsupported payment controls.

Use a quiet 120–160 ms color/opacity transition for focus/hover feedback, no layout movement, and an instant reduced-motion alternative. Retain existing SEO and public pages. Do not change DNS, hosting plans, billing or publish without my approval.

Deliver the changed page/navigation components, identify the single place to configure CLIENT_PORTAL_URL, and report any remaining backend dependencies. Do not claim that creating a login button creates an integrated client portal.
