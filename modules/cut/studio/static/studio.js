"use strict";

const library = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  projects: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  editor: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18M9 15v5m6-5v5"/><path d="m10 7 5 2.5-5 2.5z"/>',
  smart: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 12 12M8 16 20 4M13 11l-1 1"/>',
  captions: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10H7v4h3m7-4h-3v4h3"/>',
  queue: '<path d="M4 6h16M4 12h16M4 18h9"/><path d="m17 17 3 2-3 2z"/>',
  tools: '<path d="M4 6h16M4 12h16M4 18h16"/><path d="M8 4v4m8 2v4m-6 2v4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M9 3h6l1 3 3 1 2 4-2 2v3l-3 2-1 3H9l-1-3-3-1-2-4 2-2V8l3-2z"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  pulse: '<path d="M3 12h4l3-6 4 12 3-6h4"/>',
  sparkle: '<path d="M12 2a10 10 0 0 0 10 10 10 10 0 0 0-10 10A10 10 0 0 0 2 12 10 10 0 0 0 12 2z"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${library[name]}</svg>`;
const labels = {dashboard:"Dashboard", projects:"Projects", editor:"Editor", smart:"Smart Cut", captions:"Captions", tools:"Tools", queue:"Render Queue", settings:"Settings"};
const app = document.querySelector("#view");
const dialog = document.querySelector("#create-dialog");
const state = {
  projects: [], jobs: [], project: null, engine: "", desktop: false, route: "dashboard", selected: null,
  batch: new Set(), notice: null, pollBusy: false, uploadBusy: false,
};
const esc = value => String(value ?? "").replace(/[&<>'"]/g, key => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[key]);
const active = job => ["queued","running"].includes(job.status);
const projectId = () => state.project?.id || state.projects[0]?.id;
const href = (route, id, clip) => "#" + [route, id, clip].filter(Boolean).join("/");
const path = (id = state.project.id) => "/api/studio/engine/api/projects/" + id;
const status = (label, mood = "") => `<span class="badge ${mood}">${esc(label)}</span>`;
const time = n => {
  const ms = Math.max(0, Math.round(n * 1000));
  const sec = Math.floor(ms / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2,"0")}.${String(ms % 1000).padStart(3,"0")}`;
};
const button = (label, action, name, style = "secondary") => `<button type="button" class="button ${style}" data-action="${action}">${name ? icon(name) : ""}${label}</button>`;
const link = (label, url, name, style = "secondary") => `<a class="button ${style}" href="${esc(url)}">${name ? icon(name) : ""}${label}</a>`;
const choices = (items, value) => items.map(([key, label]) => `<option value="${key}" ${value === key ? "selected" : ""}>${label}</option>`).join("");

async function api(url, method = "GET", data) {
  const options = {method, headers: {"X-Cut-Request":"studio"}};
  if (data instanceof FormData) {
    options.body = data;
  } else if (data !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(data);
  }
  const response = await fetch(url, options);
  const result = await response.json();
  if(result.metadata_saved === false) notify("Project saved on this PC. Workspace project sync failed; check the database update.", true);
  if (!response.ok) {
    const detail = Array.isArray(result.detail) ? result.detail.map(item => item.msg).join(" ") : result.detail;
    throw new Error(detail || `Request failed (${response.status}).`);
  }
  return result;
}

function notify(message, error = false) {
  const element = document.querySelector("#notice");
  element.textContent = message;
  element.classList.toggle("error", error);
  element.hidden = false;
  clearTimeout(state.notice);
  state.notice = setTimeout(() => element.hidden = true, error ? 11000 : 4700);
}

function navigation() {
  const groups = [["", "projects", "editor", "tools", "queue"]];
  document.querySelector("#navigation").innerHTML = groups.map(([title, ...items]) =>
    `<div class="nav-group"><div class="nav-label">${title}</div>${items.map(route =>
      `<a class="nav-item" href="${href(route, ["editor","smart","captions"].includes(route) ? projectId() : "")}"
        ${route === state.route ? 'aria-current="page"' : ""}>${icon(route)}${labels[route]}</a>`).join("")}</div>`).join("");
  document.querySelector("#breadcrumb").innerHTML = `Studio <span>/</span><b>${labels[state.route]}</b>`;
  document.querySelector("#top-new").innerHTML = icon("add") + "New project";
}

function heading(title, description, kicker = "") {
  return `<div class="intro">${kicker ? `<div class="eyebrow">${esc(kicker)}</div>` : ""}
    <h1>${esc(title)}</h1>${description ? `<p>${esc(description)}</p>` : ""}</div>`;
}

function empty(name, title, description, action = "") {
  return `<div class="panel empty"><span class="tile-icon">${icon(name)}</span><h3>${title}</h3><p>${description}</p>${action}</div>`;
}

function projectList(projects) {
  if (!projects.length) {
    return empty("projects", "No projects yet", "Create a project to import footage and start editing.",
      button("Create project", "new", "add", "secondary"));
  }
  return `<div class="project-list">${projects.map(item => {
    const job = state.jobs.find(candidate => candidate.project === item.id && active(candidate));
    const delivered = state.jobs.some(candidate => candidate.project === item.id && candidate.type === "render" && candidate.status === "complete");
    const subtitle = [item.client, item.artist, item.campaign, item.contentType].filter(Boolean).join(" · ");
    return `<a class="project-row panel" href="${href("editor", item.id)}"><div class="project-main"><span class="tile-icon">${icon("editor")}</span>
      <span><strong>${esc(item.name)}</strong><small>${esc(subtitle)}</small></span></div>
      ${job ? status("Processing", "running") : delivered ? status("Exported", "complete") :
        item.clipCount ? status(`${item.clipCount} clips`) : status(item.source ? "Source added" : "New project")}</a>`;
  }).join("")}</div>`;
}

function jobCard(job, expanded = false) {
  const project = state.projects.find(item => item.id === job.project);
  const download = "/api/studio/engine/api/jobs/" + job.id + "/files/";
  return `<article class="job-row">
    <div class="section-head"><div><strong>${job.type === "tool" ? "Editing tool" : job.type === "analyze" ? "Smart Cut" : "Batch render"}</strong>
      <small>${esc(project?.name || (job.type === "tool" ? "Tools workspace" : "Project"))}</small></div>
      ${status(job.status[0].toUpperCase() + job.status.slice(1), job.status)}</div>
    <p class="muted">${esc(job.stage)}${active(job) && typeof job.progress === "number" ? ` · ${job.progress}%` : ""}</p>
    ${active(job) ? `<progress aria-label="Job progress" ${typeof job.progress === "number" ? `value="${job.progress}"` : ""} max="100"></progress>` : ""}
    ${job.note ? `<p class="muted">${esc(job.note)}</p>` : ""}
    ${job.error ? `<p class="error">${esc(job.error)}</p>` : ""}
    <div class="actions">
      ${active(job) ? `<button type="button" class="button secondary" data-action="cancel" data-job="${job.id}">Cancel job</button>` : ""}
      ${["failed","cancelled"].includes(job.status) ? `<button type="button" class="button secondary" data-action="retry" data-job="${job.id}">Retry job</button>` : ""}
      ${job.status === "complete" && job.type === "analyze" ? link("Review clips", href("smart", job.project)) : ""}
      ${job.status === "complete" && job.type === "render" ? link("Download package", download + "content-package.zip", "download", "primary") : ""}
      ${job.type === "tool" && job.status === "complete" ? job.exports.map(item => link(esc(item.title), download + item.name, "download")).join("") : ""}
    </div>
    ${expanded && job.type !== "tool" ? job.exports.map(item => `<div class="export-row"><strong>${esc(item.title)}</strong><div class="actions">
        <a class="button ghost" target="_blank" rel="noopener" href="${download + item.video}?download=false">Preview MP4</a>
        ${link("MP4", download + item.video, "download")}${link("SRT", download + item.srt, "download")}</div></div>`).join("") : ""}
  </article>`;
}

function jobPanel(jobs, expanded = false) {
  return jobs.length ? `<div class="panel">${jobs.map(job => jobCard(job, expanded)).join("")}</div>` :
    empty("pulse", "Queue is clear", "Transcription and render jobs will appear here.");
}

function dashboard() {
  return heading("Dashboard", "Import footage, review Smart Cut suggestions, and export finished clips.") +
    `<section class="hero">
      <div class="eyebrow">${icon("sparkle")} iRRELEVANT CUT</div>
      <h2>One upload.<br><span>Multiple pieces of content.</span></h2>
      <p>Turn a video, interview, or podcast into an editable package of captioned clips.</p>
      ${button("Start a project", "new", "add", "primary")}
    </section><div class="dashboard-grid">
      <section><div class="section-head"><h2>Recent projects</h2>${state.projects.length ? link("All projects", "#projects", null, "ghost") : ""}</div>
        ${projectList(state.projects.slice(0, 5))}</section>
      <section><div class="section-head"><h2>Processing activity</h2>${link("View queue", "#queue", null, "ghost")}</div>
        ${jobPanel(state.jobs.filter(active).slice(0, 3))}</section>
    </div>`;
}

function uploadPanel() {
  return `<div class="panel"><div class="section-head"><div><h2>Source media</h2><p>Import footage to start transcription and clip discovery.</p></div></div>
    <div class="drop" id="drop-zone"><span class="tile-icon">${icon("upload")}</span>
      <strong>Drop a video or audio file</strong><p class="muted">MP4, MOV, MKV, WAV, MP3, or FLAC</p>
      <div class="upload-controls"><label>Suggested clips<input id="requested" type="number" min="1" max="50" value="5" required></label>
      ${button("Choose source", "browse", "upload", "primary")}<input id="source-file" type="file" accept="video/*,audio/*,.mkv,.mov,.wav,.flac" hidden></div>
      <p id="upload-status" class="muted" role="status" hidden></p>
    </div></div>`;
}

function sourceIntro(project) {
  return heading(project.name, [project.client, project.artist, project.campaign, project.contentType].filter(Boolean).join(" · "), labels[state.route]) +
    `<div class="actions" style="margin-bottom:16px">${["editor","smart","captions"].filter(route=>route!==state.route).map(route=>link(labels[route], href(route, project.id), route)).join("")}
    ${project.source ? status(project.source.length > 36 ? project.source.slice(0,33) + "…" : project.source) : ""}</div>`;
}

function activeAnalysis() {
  return state.jobs.find(job => job.project === state.project?.id && job.type === "analyze" && active(job));
}

function player(project, clip) {
  if (!project.proxy) return empty("editor", "Preview is unavailable", "A browser proxy appears once the local worker has prepared the source.");
  const title = clip ? "Clip range preview" : "Source preview";
  return `<div class="panel"><div class="section-head"><div><h2>${title}</h2>
      <p>${clip ? "Source framing. Check the exported MP4 for the final crop and caption styling." : "The source is preserved. Edits apply to exports."}</p></div></div>
      <video id="player" controls playsinline preload="metadata" aria-label="${title}" src="${path()}/media/proxy.mp4">
        ${project.cues.length && (!clip || clip.captions) ? `<track src="${path()}/captions/vtt?track=true&amp;rev=${encodeURIComponent(project.updated)}" kind="captions" srclang="und" label="Project captions" default>` : ""}
      </video>
      ${clip ? button("Play clip", "play-range", "editor", "ghost") : ""}
      <div class="timeline" aria-label="Suggested ranges">${project.clips.map((item,index) =>
        `<a href="${href(state.route,project.id,item.id)}" aria-current="${clip?.id === item.id}" title="${esc(item.title)}"
          style="left:${Math.max(0,item.start/project.metadata.duration*100)}%;width:${Math.max(0,(item.end-item.start)/project.metadata.duration*100)}%">${index+1}</a>`).join("")}</div>
      <div class="timebar"><span>0:00</span><span>${time(project.metadata.duration)}</span></div>
    </div>`;
}

function editForm(project, clip) {
  const edit = clip || {title:"",start:0,end:Math.min(project.metadata.duration,15),ratio:"9:16",framing:"crop",approval:"pending",captions:true};
  const maximum = Math.floor(project.metadata.duration * 1000) / 1000;
  return `<form class="panel stack" id="clip-form"><div class="section-head"><div><h2>${clip ? "Edit clip" : "Add a clip"}</h2>
      ${edit.reason ? `<p>${esc(edit.reason)}</p>` : ""}</div>
      ${Number.isFinite(edit.score) ? `<span title="Editorial ranking heuristic, not a probability">${status(edit.score + "/100")}</span>` : ""}</div>
    <label>Title<input name="title" maxlength="120" value="${esc(edit.title)}" required></label>
    <div class="form-grid"><label>In point (seconds)<input type="number" name="start" value="${edit.start}" min="0" max="${maximum}" step=".001" required></label>
      <label>Out point (seconds)<input type="number" name="end" value="${Math.min(maximum,edit.end)}" min=".35" max="${maximum}" step=".001" required></label></div>
    <div class="actions">${button("Set in from playhead", "set-in", null, "ghost")}${button("Set out from playhead", "set-out", null, "ghost")}</div>
    <div class="form-triple"><label>Aspect ratio<select name="ratio">${choices([["9:16","9:16 Vertical"],["16:9","16:9 Landscape"],["1:1","1:1 Square"]], edit.ratio)}</select></label>
    <label>Framing<select name="framing">${choices([["crop","Center crop"],["fit","Fit with bars"]],edit.framing)}</select></label>
    <label>Approval<select name="approval">${choices([["pending","Pending"],["approved","Approved"],["rejected","Rejected"]],edit.approval)}</select></label></div>
    <label class="inline-check"><input type="checkbox" name="captions" ${edit.captions ? "checked" : ""}> Burn captions into MP4</label>
    <div class="actions"><button type="submit" class="button primary">${clip ? "Save clip" : "Add clip"}</button></div>
  </form>`;
}

function clipPanel(project, clip) {
  return `<div class="panel stack"><div class="section-head"><div><h2>${project.clips.length} ${project.clips.length === 1 ? "clip" : "clips"}</h2>
      <p>Select clips for the render batch.</p></div>${link("Add clip",href(state.route,project.id,"new"),"add")}</div>
    <div class="clip-list">${project.clips.map(item => `<div class="clip-row ${item.id===clip?.id?"selected":""}">
      <input type="checkbox" data-select="${item.id}" aria-label="Include ${esc(item.title)} in render batch" ${state.batch.has(item.id)?"checked":""} ${item.approval==="rejected"?"disabled":""}>
      <a href="${href(state.route,project.id,item.id)}"><strong>${esc(item.title)}</strong><small>${time(item.start)} – ${time(item.end)} · ${item.ratio}</small></a>
      ${item.approval==="pending" ? (item.score === null ? "" : status(item.score + "/100")) : status(item.approval,item.approval)}</div>`).join("") ||
        '<p class="muted">Add a range manually or run Smart Cut.</p>'}</div>
    <div class="actions"><button id="queue-selected" type="button" data-action="render" class="button primary" ${state.batch.size?"":"disabled"}>${icon("queue")}Queue ${state.batch.size} ${state.batch.size === 1 ? "clip" : "clips"}</button>
      ${project.clips.length ? button("Select approved", "approved", null, "ghost") : ""}</div>
    </div>`;
}

function smartPanel(project) {
  return `<form class="panel stack" id="analyze-form">
    <div class="section-head"><div><h2>Smart Cut</h2><p>Suggest distinct ranges using the local transcript.</p></div><span class="tile-icon">${icon("smart")}</span></div>
    <label>Requested clips<input type="number" name="count" min="1" max="50" required value="${Math.max(5,project.clips.length)}"></label>
    ${project.clips.length ? '<label class="inline-check"><input name="replace" type="checkbox" required> Replace the current clip list and its edits</label>' : ""}
    <button type="submit" class="button primary">${icon("sparkle")}${project.transcribed ? "Regenerate suggestions" : "Analyze source"}</button>
  </form>`;
}

function editView() {
  const project = state.project;
  if (!project) return heading(labels[state.route]) + empty("projects","Choose a project","Create a project to add media.",button("New project","new","add","primary"));
  let content = sourceIntro(project);
  if (!project.source) return content + uploadPanel();
  if (activeAnalysis()) return content + `<div class="flow-grid">${player(project,null)}<div id="inline-job">${jobPanel([activeAnalysis()])}</div></div>`;
  const clip = project.clips.find(item => item.id === state.selected);
  return content + `<div class="flow-grid"><div class="stack">${player(project,clip)}
    ${state.route==="smart" ? smartPanel(project) : ""}</div>
    <div class="stack">${editForm(project,clip)}${clipPanel(project,clip)}</div></div>`;
}

function captionsView() {
  const project = state.project;
  if (!project) return heading("Captions") + empty("captions","Choose a project","Create a project to import media or subtitles.",button("New project","new","add","primary"));
  const content = sourceIntro(project);
  if (!project.source) return content + uploadPanel();
  if (activeAnalysis()) return content + `<div id="inline-job">${jobPanel([activeAnalysis()])}</div>`;
  return content + `<div class="flow-grid">
    <div class="stack">${player(project, null)}
    <form class="panel stack" id="style-form"><h2>Caption appearance</h2>
      <div class="form-triple"><label>Text color<input type="color" name="color" value="${project.style.color}"></label>
      <label>Font size<input type="number" name="size" min="28" max="84" value="${project.style.size}" required></label>
      <label>Position<select name="position">${choices([["bottom","Bottom"],["top","Top"]],project.style.position)}</select></label></div>
      <button class="button primary" type="submit">Save caption style</button>
    </form></div>
    <section class="panel stack"><div class="section-head"><div><h2>Transcript</h2><p>${project.cues.length} cues</p></div>
    ${button("Import SRT","browse-srt","upload")}<input id="srt-file" type="file" accept=".srt" hidden></div>
    ${project.cues.length ? `<div class="actions">${["srt","vtt","ass","txt","json"].map(kind=>link(kind.toUpperCase(), path()+"/captions/"+kind)).join("")}</div>
      <div class="cue-list">${project.cues.map((cue,index)=>`<form class="cue-row" data-cue="${index}">
      <button type="button" class="button ghost" data-action="seek" data-time="${cue.start}">${time(cue.start)}</button>
      <textarea name="text" aria-label="Caption at ${time(cue.start)}" required maxlength="1200">${esc(cue.text)}</textarea>
      <button type="submit" class="button secondary">Save</button></form>`).join("")}</div>` :
      '<p class="muted">No transcript is available. Run Smart Cut or import an SRT file.</p>'}</section></div>`;
}

function draw() {
  navigation();
  switch (state.route) {
    case "dashboard":
      app.innerHTML = dashboard();
      break;
    case "projects":
      app.innerHTML = heading("Projects", "Open a source, continue editing, or review project status.") + projectList(state.projects);
      break;
    case "editor":
    case "smart":
      app.innerHTML = editView();
      break;
    case "captions":
      app.innerHTML = captionsView();
      break;
    case "tools":
      clearToolPreview();
      app.innerHTML = toolsView();
      break;
    case "queue":
      app.innerHTML = heading("Render Queue", "Monitor local jobs and download finished packages.") + jobPanel(state.jobs, true);
      break;
    case "settings":
      app.innerHTML = heading("Settings", "This studio runs on the device hosting it.") +
        `<section class="panel settings"><dl><dt>Transcription engine</dt><dd>${esc(state.engine)}</dd>
        <dt>Processing</dt><dd>One local job runs at a time. Media and project history are held in the studio data directory.</dd>
        <dt>Local runtime configuration</dt><dd>Set <code>CUT_WHISPER_BACKEND</code>, <code>CUT_WHISPER_MODEL</code> or <code>CUT_WHISPER_CPP_MODEL</code>, and <code>CUT_DATA_DIR</code> before starting the server.</dd></dl>
        <p>Studio is part of iRRELEVANT OS. Close the OS desktop app to stop local processing.</p></section>`;
      break;
  }
  bindPlayback();
}

function bindPlayback() {
  const video = document.querySelector("#player");
  const clip = state.route !== "captions" && state.project?.clips.find(item=>item.id===state.selected);
  if (!video || !clip) return;
  video.addEventListener("loadedmetadata", () => {video.currentTime = clip.start;}, {once:true});
  video.addEventListener("timeupdate", () => {
    if (video.dataset.rangeEnd && video.currentTime >= Number(video.dataset.rangeEnd)) {
      video.pause();
      delete video.dataset.rangeEnd;
    }
  });
}

function readRoute() {
  const [route, identifier, selected] = location.hash.slice(1).split("/");
  return [Object.hasOwn(labels,route) ? route : "dashboard", identifier, selected];
}

async function navigate() {
  const [route, identifier, selected] = readRoute();
  if (route !== "tools") clearToolPreview();
  state.route = route;
  const prior = state.project?.id;
  const id = identifier || projectId();
  if (["editor","smart","captions"].includes(route) && id) {
    const project = await api(path(id));
    if (readRoute().join() !== [route,identifier,selected].join()) return;
    state.project = project;
    if (prior !== id) state.batch = new Set(project.clips.filter(clip=>clip.approval!=="rejected").map(clip=>clip.id));
    state.selected = selected || project.clips[0]?.id;
  } else {
    state.project = null;
    state.selected = null;
    state.batch.clear();
  }
  draw();
  animateView(app);
}

async function refresh() {
  const previous = state.jobs;
  const [projects, jobs] = await Promise.all([api("/api/studio/engine/api/projects"),api("/api/studio/engine/api/jobs")]);
  state.projects = projects;
  state.jobs = jobs;
  const changed = JSON.stringify(jobs) !== JSON.stringify(previous);
  if (!changed) return;
  if (state.route === "tools") {
    const results = document.querySelector("#tool-jobs");
    if (results) {
      const focus = document.activeElement;
      const index = [...results.querySelectorAll("a,button")].indexOf(focus);
      results.innerHTML = toolJobs();
      if (index >= 0) {
        const replacement = [...results.querySelectorAll("a,button")].find(control =>
          focus.dataset.job ? control.dataset.job === focus.dataset.job && control.dataset.action === focus.dataset.action
                            : control.href && control.href === focus.href);
        replacement?.focus({preventScroll:true});
      }
    }
    return;
  }
  if (["dashboard","projects","queue"].includes(state.route)) {
    // Retain focused job controls across polling updates.
    const focus = document.activeElement?.dataset;
    draw();
    if (focus?.job) {
      [...app.querySelectorAll("[data-job]")].find(el=>el.dataset.job===focus.job && el.dataset.action===focus.action)?.focus();
    }
    return;
  }
  if (!state.project) return;
  const relevant = jobs.find(job=>job.project===state.project.id && job.type==="analyze");
  const older = previous.find(job=>job.id===relevant?.id);
  if (relevant && (relevant.status !== older?.status && !active(relevant) || active(relevant) && !older)) {
    const before = state.project.id;
    const project = await api(path(before));
    if (state.project?.id !== before || !["editor","smart","captions"].includes(state.route)) return;
    state.project = project;
    if (relevant.status === "complete") {
      state.batch = new Set(project.clips.filter(clip=>clip.approval!=="rejected").map(clip=>clip.id));
      state.selected = project.clips[0]?.id;
      notify(relevant.note || `${project.clips.length} editable clips ready.`);
    }
    if (relevant.status === "failed") notify(relevant.error || relevant.stage, true);
    draw();
  }
  const inline = document.querySelector("#inline-job");
  if (inline && activeAnalysis()) inline.innerHTML = jobPanel([activeAnalysis()]);
}

async function updateProject() {
  const id = state.project.id;
  const project = await api(path(id));
  if (state.project?.id === id) {
    state.project = project;
    draw();
  }
}

async function importSource(file) {
  if (!file || state.uploadBusy || !state.project || state.project.source) return;
  const requested = document.querySelector("#requested");
  if (!requested?.reportValidity()) return;
  const uploader = document.querySelector("#upload-status");
  const data = new FormData();
  const id = state.project.id;
  data.append("file",file);
  data.append("count",requested.value);
  state.uploadBusy = true;
  document.querySelector('[data-action="browse"]').disabled = true;
  uploader.hidden = false;
  uploader.textContent = "Uploading media…";
  try {
    await new Promise((resolve,reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", path(id)+"/source");
      xhr.setRequestHeader("X-Cut-Request","studio");
      xhr.responseType = "json";
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) {
          const pct = Math.round(event.loaded/event.total*100);
          uploader.textContent = pct===100 ? "Validating source…" : `Uploading media · ${pct}%`;
        }
      };
      xhr.onload = () => xhr.status===202 ? resolve(xhr.response) : reject(new Error(xhr.response?.detail || "The source could not be uploaded."));
      xhr.onerror = () => reject(new Error("Connection interrupted during upload."));
      xhr.send(data);
    });
    notify("Source imported. Smart Cut is queued.");
    await refresh();
  } catch (error) {
    notify(error.message,true);
    uploader.textContent = "Upload interrupted. Choose a file to try again.";
    const browse = document.querySelector('[data-action="browse"]');
    if (browse) browse.disabled = false;
  } finally {
    state.uploadBusy = false;
  }
}

document.addEventListener("click", async event => {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const action = control.dataset.action;
  try {
    if (action === "new") {
      document.querySelector("#create-form").reset();
      document.querySelector("#form-error").hidden = true;
      dialog.showModal();
    } else if (action === "close") dialog.close();
    else if (action === "browse") document.querySelector("#source-file").click();
    else if (action === "browse-srt") document.querySelector("#srt-file").click();
    else if (action === "seek") {
      const player = document.querySelector("#player");
      if (player) {
        delete player.dataset.rangeEnd;
        player.currentTime = Number(control.dataset.time);
      }
    } else if (action === "play-range") {
      const clip = state.project.clips.find(item=>item.id===state.selected);
      const player = document.querySelector("#player");
      player.dataset.rangeEnd = clip.end;
      player.currentTime = clip.start;
      await player.play();
    } else if (action === "set-in" || action === "set-out") {
      const player = document.querySelector("#player");
      if (!player || !Number.isFinite(player.currentTime)) throw new Error("The preview is unavailable.");
      const input = document.querySelector(`#clip-form [name="${action==="set-in"?"start":"end"}"]`);
      input.value = Math.min(Number(input.max), Math.round(player.currentTime*1000)/1000);
    } else if (action === "approved") {
      state.batch = new Set(state.project.clips.filter(item=>item.approval==="approved").map(item=>item.id));
      app.querySelectorAll("[data-select]").forEach(input=>input.checked=state.batch.has(input.dataset.select));
      batchLabel();
    } else if (action === "render") {
      control.disabled = true;
      try {
        await api(path()+"/render","POST",{clips:[...state.batch]});
        notify("Render batch queued.");
        location.hash = "#queue";
        await refresh();
      } finally {
        control.disabled = false;
      }
    } else if (action === "cancel" || action === "retry") {
      control.disabled = true;
      try {
        await api(`/api/studio/engine/api/jobs/${control.dataset.job}/${action}`,"POST");
        await refresh();
      } finally {
        control.disabled = false;
      }
    }
  } catch (error) {
    notify(error.message,true);
  }
});

function batchLabel() {
  const control = document.querySelector("#queue-selected");
  control.disabled = !state.batch.size;
  control.innerHTML = icon("queue") + `Queue ${state.batch.size} ${state.batch.size===1?"clip":"clips"}`;
}

document.addEventListener("change", async event => {
  const input = event.target;
  if (input.id === "source-file") {
    const file = input.files[0];
    input.value = "";
    await importSource(file);
  } else if (input.id === "srt-file" && input.files[0]) {
    const data = new FormData();
    data.append("file",input.files[0]);
    input.value = "";
    try {
      const result = await api(path()+"/captions","POST",data);
      await updateProject();
      notify(`Imported ${result.count} caption cues.`);
    } catch (error) {
      notify(error.message,true);
    }
  } else if (input.dataset.select) {
    if (input.checked) state.batch.add(input.dataset.select);
    else state.batch.delete(input.dataset.select);
    batchLabel();
  }
});

document.addEventListener("dragover", event => {
  const target = event.target.closest("#drop-zone");
  if (!target) return;
  event.preventDefault();
  target.classList.add("over");
});
document.addEventListener("dragleave", event => {
  const target = event.target.closest("#drop-zone");
  if (target && !target.contains(event.relatedTarget)) target.classList.remove("over");
});
document.addEventListener("drop", event => {
  const target = event.target.closest("#drop-zone");
  if (!target) return;
  event.preventDefault();
  target.classList.remove("over");
  importSource(event.dataTransfer.files[0]);
});

document.addEventListener("submit", async event => {
  const form = event.target;
  if (!["create-form","clip-form","style-form","analyze-form"].includes(form.id) && form.dataset.cue === undefined) return;
  event.preventDefault();
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  const data = Object.fromEntries(new FormData(form));
  try {
    if (form.id === "create-form") {
      const project = await api("/api/studio/engine/api/projects","POST",data);
      state.projects.unshift(project);
      dialog.close();
      location.hash = href("editor",project.id);
    } else if (form.id === "clip-form") {
      const editing = state.project.clips.some(item=>item.id===state.selected);
      const clip = await api(path()+"/clips"+(editing?"/"+state.selected:""), editing?"PUT":"POST",
        {...data,start:Number(data.start),end:Number(data.end),captions:data.captions==="on"});
      if (clip.approval === "rejected") state.batch.delete(clip.id);
      else if (!editing) state.batch.add(clip.id);
      state.selected = clip.id;
      const dest = href(state.route,state.project.id,clip.id);
      if (dest === location.hash) await updateProject();
      else location.hash = dest;
      notify("Clip saved.");
    } else if (form.id === "style-form") {
      state.project.style = await api(path()+"/style","PUT",{...data,size:Number(data.size)});
      notify("Caption style saved.");
    } else if (form.id === "analyze-form") {
      await api(path()+"/analyze","POST",{count:Number(data.count)});
      await refresh();
      notify("Smart Cut queued.");
    } else {
      const index = Number(form.dataset.cue);
      state.project.cues[index] = await api(path()+"/cues/"+index,"PUT",data);
      const track = document.querySelector("#player track");
      if (track) track.src = path()+"/captions/vtt?track=true&rev="+Date.now();
      notify("Caption saved.");
    }
  } catch (error) {
    if (form.id === "create-form") {
      const message = document.querySelector("#form-error");
      message.textContent = error.message;
      message.hidden = false;
    } else notify(error.message,true);
  } finally {
    submit.disabled = false;
  }
});

window.addEventListener("hashchange", () => {
  navigate().then(() => app.focus({preventScroll:true})).catch(error=>notify(error.message,true));
});

async function start() {
  try {
    ({engine:state.engine,desktop:state.desktop} = await api("/api/studio/engine/api/session"));
    [state.projects,state.jobs] = await Promise.all([api("/api/studio/engine/api/projects"),api("/api/studio/engine/api/jobs")]);
    await navigate();
    setInterval(async () => {
      if (state.pollBusy || document.hidden || !app.isConnected) return;
      state.pollBusy = true;
      try {
        await refresh();
      } catch (error) {
        const notice = document.querySelector("#notice");
        if (notice.hidden) notify(error.message,true);
      } finally {
        state.pollBusy = false;
      }
    }, 1800);
  } catch (error) {
    app.textContent = "Studio could not start. Check the local runtime setup and try again.";
    notify(error.message,true);
  }
}
start();
