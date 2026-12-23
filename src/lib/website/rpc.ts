// SQL and transaction callbacks are supplied by the server only.
export type Query = (
  sql: string,
  params: string[],
) => Promise<Record<string, unknown>[]>;
export type Transaction = <T>(work: (query: Query) => Promise<T>) => Promise<T>;
export function websiteRPC(
  query: Query,
  transaction: Transaction = (work) => work(query),
) {
  return {
    query,
    transaction,
    async rpc(name: string, a: Record<string, unknown>) {
      const statements: Record<string, [string, string[]]> = {
        website_capture: [
          "select public.website_capture($1,$2,$3::text::jsonb) as result",
          [
            String(a.request_id),
            String(a.source_hash),
            JSON.stringify(a.submission),
          ],
        ],
        website_demo_update: [
          // Only a successful, matching profile transition can release the stored rank.
          a.rank
            ? "select (select submission->'recommendation'->>'tier' from private.website_requests where id=(select public.website_demo_update($1,$2::text::jsonb)) and request_id=$1) as result"
            : "select public.website_demo_update($1,$2::text::jsonb) as result",
          [String(a.claim_key), JSON.stringify(a.setup)],
        ],
        website_notified: [
          "select public.website_notified($1) as result",
          [String(a.capture_id)],
        ],
        website_paypal_event: [
          "select public.website_paypal_event($1,$2) as result",
          [String(a.event_id), String(a.event_kind)],
        ],
      };
      try {
        const [sql, params] = statements[name];
        const [row] = await query(sql, params);
        return {
          data: row.result as
            | {
                limited?: boolean;
                conflict?: boolean;
                id?: string;
                notified?: boolean;
              }
            | string
            | null,
          error: false,
        };
      } catch {
        return { data: null, error: true };
      }
    },
  };
}
