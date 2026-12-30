import { question } from "./card-steps";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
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
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
}
test("guided company mode preserves tools and supports people, shifts and export", async ({
  page,
}) => {
  await workspace(page, "company");
  await expect(
    page.getByRole("heading", { name: "Command center", exact: true }),
  ).toBeVisible();
  await navigateWorkspace(page, "Workspace");
  await page.getByText("Provider and pay cadence", { exact: true }).click();
  await page
    .getByRole("button", { name: "Company workflow", exact: true })
    .click();
  await page
    .getByLabel("Payroll preparation", { exact: true })
    .selectOption("existing");
  await page.getByRole("button", { name: "Save workspace setup" }).click();
  await expect(
    page.getByText("Workspace setup saved.", { exact: true }),
  ).toHaveText("Workspace setup saved.");
  await expect(
    page.getByRole("button", { name: "Company workflow", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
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
  await question(page, 1, "Question");
  await page
    .getByLabel("Employee", { exact: true })
    .selectOption({ label: "Synthetic Ada" });
  await question(page, 2, "Question");
  await page.getByLabel("Shift date (Eastern)").fill("2026-12-04");
  await question(page, 4, "Question");
  await page
    .getByRole("button", { name: "Schedule shift", exact: true })
    .click();
  await expect(
    page.getByText("Shift scheduled in Eastern Time.", { exact: true }),
  ).toBeVisible();
  await question(page, 1, "Question");
  await page
    .getByLabel("Employee", { exact: true })
    .selectOption({ label: "Synthetic Ada" });
  await question(page, 2, "Question");
  await page.getByLabel("Shift date (Eastern)").fill("2026-12-04");
  await question(page, 4, "Question");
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
  await expect(page).toHaveURL("/dashboard/studio");
  await expect(
    page.getByRole("heading", { name: "Studio", level: 1, exact: true }),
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
  const frame = page.getByRole("region", {
    name: "iRRELEVANT Studio editor",
    exact: true,
  });
  await expect(
    frame.getByRole("heading", { name: "One workspace.", exact: false }),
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
  await frame.getByLabel("Source media", { exact: true }).setInputFiles(source);
  await expect
    .poll(
      async () => {
        const r = await page.request.get("/api/studio/engine/api/jobs");
        return (await r.json())[0]?.status;
      },
      { timeout: 120000, intervals: [1000, 2000] },
    )
    .toBe("complete");
  await frame
    .getByRole("button", { name: "Captions & transcript", exact: true })
    .click();
  await frame.getByLabel("Import SRT captions", { exact: true }).setInputFiles({
    name: "synthetic.srt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "1\n00:00:00,000 --> 00:00:01,900\nClearly synthetic studio test.\n",
    ),
  });
  await frame
    .getByRole("button", { name: "Import captions", exact: true })
    .click();
  await expect(
    frame.getByText("Captions imported.", { exact: true }),
  ).toBeVisible();
  await frame
    .getByLabel("Caption cue 1", { exact: true })
    .fill("Caption edited inside iRRELEVANT OS.");
  await frame.getByRole("button", { name: "Save cue 1", exact: true }).click();
  await expect(frame.getByText("Cue 1 saved.", { exact: true })).toBeVisible();
  await frame
    .getByRole("button", { name: "Clips & framing", exact: true })
    .click();
  await frame
    .getByLabel("Clip title", { exact: true })
    .fill("Approved fixture");
  await frame.getByLabel("Out point (seconds)", { exact: true }).fill("1.9");
  await frame.getByLabel("Aspect ratio", { exact: true }).selectOption("1:1");
  await frame.getByLabel("Framing", { exact: true }).selectOption("fit");
  await frame
    .getByLabel("Clip approval", { exact: true })
    .selectOption("approved");
  await frame.getByRole("button", { name: "Add clip", exact: true }).click();
  await expect(frame.getByText("Clip saved.", { exact: true })).toBeVisible();
  const detail = await (await page.request.get(root)).json();
  const selected = detail.clips.find(
    (c: { title: string }) => c.title === "Approved fixture",
  );
  expect(selected).toBeTruthy();
  await frame
    .getByRole("button", { name: "Select approved", exact: true })
    .click();
  await frame
    .getByRole("button", { name: "Render selected (1)", exact: true })
    .click();
  await expect(
    frame.getByRole("heading", { name: "Work in motion.", exact: true }),
  ).toBeVisible();
  const job = (
    await (await page.request.get("/api/studio/engine/api/jobs")).json()
  ).find((j: { type: string }) => j.type === "render");
  expect(job).toBeTruthy();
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
  const downloadPromise = page.waitForEvent("download");
  await frame
    .getByRole("link", { name: "Download package", exact: true })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("content-package.zip");
  await frame.getByRole("button", { name: "Tools", exact: true }).click();
  await frame
    .getByRole("group", { name: "Production tool groups" })
    .getByRole("button", { name: "Audio", exact: true })
    .click();
  await frame.getByRole("button", { name: /^Audio Studio/ }).click();
  await frame.getByLabel("Source file", { exact: true }).setInputFiles(source);
  await frame.getByLabel("Bass gain (dB)", { exact: true }).fill("2");
  await frame
    .getByRole("button", { name: "Queue local processing", exact: true })
    .click();
  await expect(
    frame.getByRole("heading", { name: "Work in motion.", exact: true }),
  ).toBeVisible();
  const audioJob = (
    await (await page.request.get("/api/studio/engine/api/jobs")).json()
  ).find((j: { type: string }) => j.type === "tool");
  expect(audioJob).toBeTruthy();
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
  await expect(
    page.getByRole("heading", {
      name: "Synthetic integrated edit",
      exact: true,
    }),
  ).toBeVisible();
  await page.locator("[data-startup-splash]").waitFor({ state: "hidden" });
  await page.screenshot({
    path: info.outputPath("unified-studio.png"),
    fullPage: false,
  });
});
