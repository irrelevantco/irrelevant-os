// Writes private deployment material locally; does not change accounts or deploy.
import { randomBytes } from "node:crypto";
import { mkdirSync, existsSync, writeFileSync } from "node:fs";
import { z } from "zod";
const operators = z
  .array(z.email())
  .min(1)
  .parse(
    (process.argv[2] ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
const output = "work/company-admissions";
if (existsSync(output))
  throw Error(
    "Private admission setup already exists. Keep its matching key; do not regenerate it casually.",
  );
mkdirSync(output, { recursive: true, mode: 0o700 });
const key = randomBytes(32).toString("hex");
const emails = operators.map((s) => `'${s.replaceAll("'", "''")}'`).join(",");
const sql = `begin;
do $$ begin
 if (select count(*) from auth.users where lower(email) in (${emails}) and email_confirmed_at is not null) <> ${operators.length} then raise exception 'Every assigned operator must already have a confirmed account';end if;
end $$;
insert into private.platform_operators(user_id) select id from auth.users where lower(email) in (${emails}) and email_confirmed_at is not null on conflict do nothing;
update private.company_admission_config set verification_key='${key}',enabled=true where singleton;
commit;\n`;
writeFileSync(`${output}/bootstrap.sql`, sql, { mode: 0o600 });
writeFileSync(
  `${output}/runtime.env`,
  `IR_SITE_VERIFICATION_KEY=${key}\nIR_COMPANY_ADMISSIONS=true\n`,
  { mode: 0o600 },
);
console.log(
  "Prepared private bootstrap.sql and runtime.env in work/company-admissions. Apply only to the intended OS backend and configure the same server's environment. No deployment or permission change was made.",
);
