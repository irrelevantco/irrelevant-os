# Slice 3 database verification — blocked

Branch `feat/slice-3-db-verification` starts at Slice 2 commit `d5d3271`. No PR or preview. The required disposable local database was unavailable. Verification stopped before any application or database changes.

## Local preflight

```text
$ docker --host unix:///var/run/docker.sock ps --format '{{.Status}}'
failed to connect to the docker API at unix:///var/run/docker.sock; check if the path is correct and if the daemon is running: dial unix /var/run/docker.sock: connect: no such file or directory

$ curl --noproxy '*' -sS --max-time 3 -o /dev/null http://127.0.0.1:54321/auth/v1/health
curl: (7) Failed to connect to 127.0.0.1 port 54321 after 0 ms: Could not connect to server
```

## Pending verification

1. Apply migrations including the outreach guard. Verify legacy draft preservation and new write rejection.
2. Test legacy routing, save and reload, customization persistence and rebuild warning.
3. Seed 1,407 synthetic leads and measure before and after counts for leads, Pipeline stages, drafts and an untouched workspace. No counts measured.
4. Exercise role checks, concurrent revision conflicts and organization isolation.
5. Verify Pipeline queries, daily presets, shift saves and offline Studio.
6. Verify final Review button state and remove mobile import and conversion links.

No tests, build, typecheck, lint or screenshots beyond the preflight. Resume this slice with disposable local Supabase before advancing the stack.
