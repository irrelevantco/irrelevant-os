import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { navigateWorkspace } from "./navigation";
assertLocalTestEnvironment();
async function workspace(
  page: import("@playwright/test").Page,
  prefix: string,
) {
  const run = randomUUID().slice(0, 8);
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(`${prefix}-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-${run}-Studio!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic ${prefix} ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard$/);
}
test("guided company mode preserves tools and supports people, shifts and export", async ({
  page,
}) => {
  await workspace(page, "company");
  await expect(
    page.getByRole("region", { name: "Your next move" }),
  ).toBeVisible();
  await navigateWorkspace(page, "Workspace");
  await page.getByLabel("My workflow").selectOption("company");
  await page
    .getByLabel("Payroll preparation", { exact: true })
    .selectOption("existing");
  await page.getByRole("button", { name: "Save workspace setup" }).click();
  await expect(
    page.getByText("Workspace setup saved.", { exact: true }),
  ).toHaveText("Workspace setup saved.");
  await expect(page.getByLabel("My workflow")).toHaveValue("company");
  await navigateWorkspace(page, "People");
  await page.getByLabel("Employee name").fill("Synthetic Ada");
  await page.getByLabel("Employee code (optional)").fill("TEST-01");
  await page.getByLabel("Department or role").fill("Production");
  await page.getByRole("button", { name: "Add employee", exact: true }).click();
  await expect(
    page.getByText("Employee saved.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("option", { name: "Synthetic Ada" })).toHaveCount(
    1,
  );
  await page
    .getByLabel("Employee", { exact: true })
    .selectOption({ label: "Synthetic Ada" });
  await page.getByLabel("Shift date (Eastern)").fill("2026-12-04");
  await page
    .getByRole("button", { name: "Schedule shift", exact: true })
    .click();
  await expect(
    page.getByText("Shift scheduled in Eastern Time.", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Employee", { exact: true })
    .selectOption({ label: "Synthetic Ada" });
  await page.getByLabel("Shift date (Eastern)").fill("2026-12-04");
  await page
    .getByRole("button", { name: "Schedule shift", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "overlapping shift" }),
  ).toBeVisible();
  const csv = await page.request.get("/api/company/schedule-export");
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain("TEST-01");
  expect(await csv.text()).toContain("planned_only");
  await page.getByRole("button", { name: "Cancel shift", exact: true }).click();
  await expect(page.getByText(/→.*cancelled/)).toBeVisible();
  await navigateWorkspace(page, "Imports");
  await expect(page).toHaveURL(/dashboard\/imports/);
  await navigateWorkspace(page, "Studio");
  await expect(
    page.getByRole("heading", { name: "Make work that moves people." }),
  ).toBeVisible();
});
test("local Studio creates, analyzes, captions and renders real footage through the signed-in app", async ({
  page,
}, info) => {
  test.skip(
    process.env.IR_STUDIO_TEST !== "true",
    "Requires explicit local CUT runtime fixture.",
  );
  test.setTimeout(240000);
  await workspace(page, "studio");
  await navigateWorkspace(page, "Studio");
  const frame = page.frameLocator('iframe[title="iRRELEVANT Studio editor"]');
  await expect(
    frame.getByRole("heading", { name: "One upload.", exact: false }),
  ).toBeVisible({ timeout: 30000 });
  await frame.getByRole("button", { name: "New project", exact: true }).click();
  await frame.getByLabel("Project name").fill("Synthetic integrated edit");
  await frame
    .getByRole("dialog")
    .getByRole("button", { name: "Create project", exact: true })
    .click();
  await expect(
    frame.getByRole("heading", { name: "Synthetic integrated edit" }),
  ).toBeVisible();
  const projects = await page.request.get("/api/studio/engine/api/projects");
  expect(projects.status()).toBe(200);
  const project = (await projects.json())[0];
  expect(project.name).toBe("Synthetic integrated edit");
  const origin = new URL(page.url()).origin;
  const headers = { Origin: origin, "X-Cut-Request": "studio" };
  await mkdir("work/studio-fixtures", { recursive: true });
  const source = "work/studio-fixtures/synthetic.mp4";
  const ff = spawnSync("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=320x240:rate=12",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:sample_rate=16000",
    "-t",
    "2",
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    source,
  ]);
  expect(ff.status, ff.stderr?.toString()).toBe(0);
  const root = `/api/studio/engine/api/projects/${project.id}`;
  const upload = await page.request.post(root + "/source", {
    headers,
    multipart: {
      file: {
        name: "synthetic.mp4",
        mimeType: "video/mp4",
        buffer: await readFile(source),
      },
      count: "1",
    },
  });
  expect(upload.status(), await upload.text()).toBe(202);
  await expect
    .poll(
      async () => {
        const r = await page.request.get("/api/studio/engine/api/jobs");
        return (await r.json())[0]?.status;
      },
      { timeout: 120000, intervals: [1000, 2000] },
    )
    .toBe("complete");
  const captions = await page.request.post(root + "/captions", {
    headers,
    multipart: {
      file: {
        name: "synthetic.srt",
        mimeType: "text/plain",
        buffer: Buffer.from(
          "1\n00:00:00,000 --> 00:00:01,900\nClearly synthetic studio test.\n",
        ),
      },
    },
  });
  expect(captions.status(), await captions.text()).toBe(200);
  const clip = await page.request.post(root + "/clips", {
    headers,
    data: {
      title: "Approved fixture",
      start: 0,
      end: 1.9,
      ratio: "1:1",
      framing: "fit",
      captions: true,
      approval: "approved",
    },
  });
  expect(clip.status(), await clip.text()).toBe(201);
  const detail = await (await page.request.get(root)).json();
  const selected = detail.clips.find(
    (c: { title: string }) => c.title === "Approved fixture",
  );
  expect(selected).toBeTruthy();
  const render = await page.request.post(root + "/render", {
    headers,
    data: { clips: [selected.id] },
  });
  expect(render.status(), await render.text()).toBe(202);
  const job = await render.json();
  await expect
    .poll(
      async () => {
        const r = await page.request.get(
          `/api/studio/engine/api/jobs/${job.id}`,
        );
        return (await r.json()).status;
      },
      { timeout: 90000, intervals: [1000, 2000] },
    )
    .toBe("complete");
  const finished = await (
    await page.request.get(`/api/studio/engine/api/jobs/${job.id}`)
  ).json();
  expect(finished.exports.length).toBeGreaterThan(0);
  const name = finished.exports[0].video as string;
  expect(name).toMatch(/\.mp4$/);
  const video = await page.request.get(
    `/api/studio/engine/api/jobs/${job.id}/files/${name}`,
  );
  expect(video.status()).toBe(200);
  expect((await video.body()).subarray(4, 8).toString()).toBe("ftyp");
  const preview = await page.request.get(
    `/api/studio/engine/api/jobs/${job.id}/files/${name}`,
    { headers: { Range: "bytes=0-31" } },
  );
  expect(preview.status()).toBe(206);
  expect((await preview.body()).length).toBe(32);
  const audio = await page.request.post("/api/studio/engine/api/tools", {
    headers,
    multipart: {
      settings: JSON.stringify({ tool: "audio", speed: 1, bass: 2 }),
      file: {
        name: "synthetic.mp4",
        mimeType: "video/mp4",
        buffer: await readFile(source),
      },
    },
  });
  expect(audio.status(), await audio.text()).toBe(202);
  const audioJob = await audio.json();
  await expect
    .poll(
      async () => {
        const r = await page.request.get(
          `/api/studio/engine/api/jobs/${audioJob.id}`,
        );
        return (await r.json()).status;
      },
      { timeout: 30000, intervals: [500, 1000] },
    )
    .toBe("complete");
  const forbidden = await page.request.post(root + "/analyze", {
    data: { count: 1 },
  });
  expect(forbidden.status()).toBe(403);
  const synced = await page.request.post("/api/studio/sync", { headers });
  expect(synced.status(), await synced.text()).toBe(200);
  expect((await synced.json()).message).toContain("0 updated");
  await page.reload();
  await page
    .getByRole("button", { name: "Show workspace details", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Synthetic integrated edit",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("unified-studio.png"),
    fullPage: true,
  });
});
