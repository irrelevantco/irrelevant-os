"use strict";

const cutTools = {
  quality: ["Quality Boost", "Sharpen, clean up and upscale video or still images.", "VIDEO / IMAGE"],
  slow: ["Smooth Slow-Mo", "Interpolate motion for slow playback or 60 fps delivery.", "VIDEO"],
  blur: ["Motion Blur", "Blend adjacent frames to soften fast movement.", "VIDEO"],
  audio: ["Audio Studio", "Trim, change speed and shape audio for your edit.", "AUDIO"],
  beats: ["Beat Marker", "Detect onsets and export frame-aligned markers.", "AUDIO / AE"],
  ae: ["AE File Converter", "Save an older version marker in a copy of a project or preset.", "AFTER EFFECTS"],
  expressions: ["Expression Generator", "Build reusable After Effects expressions.", "AFTER EFFECTS"],
};

let currentTool = "quality";
let interfaceSound = localStorage.getItem("cut-interface-sound") !== "off";
let soundContext;

function playInterfaceSound(confirm = false) {
  if (!interfaceSound || !window.AudioContext) return;
  try {
    soundContext ??= new AudioContext();
    void soundContext.resume().catch(() => {});
    const now = soundContext.currentTime;
    const notes = confirm ? [440, 660, 880] : [590, 790];
    notes.forEach((note, index) => {
      const tone = soundContext.createOscillator();
      const level = soundContext.createGain();
      const start = now + index * (confirm ? .045 : .021);
      tone.type = index === 0 ? "triangle" : "sine";
      tone.frequency.setValueAtTime(note, start);
      tone.frequency.exponentialRampToValueAtTime(note * .92, start + .11);
      level.gain.setValueAtTime(.001, start);
      level.gain.linearRampToValueAtTime(index === 0 ? .07 : .04, start + .006);
      level.gain.exponentialRampToValueAtTime(.001, start + .12);
      tone.connect(level).connect(soundContext.destination);
      tone.start(start);
      tone.stop(start + .125);
    });
  } catch {
    // Audio availability does not affect editor controls.
  }
}

function soundButton() {
  const toggle = document.querySelector("#sound-toggle");
  toggle.textContent = interfaceSound ? "Sound on" : "Sound off";
  toggle.setAttribute("aria-pressed", String(interfaceSound));
}

document.addEventListener("click", event => {
  const control = event.target.closest("a[href], button, summary, input[type=checkbox], input[type=radio]");
  if (!control || control.disabled) return;
  if (control.id === "sound-toggle") {
    interfaceSound = !interfaceSound;
    localStorage.setItem("cut-interface-sound", interfaceSound ? "on" : "off");
    soundButton();
  }
  playInterfaceSound(control.matches(".primary, [type=submit]"));
});
soundButton();

const toolNumber = (name, label, value, min, max, step = 1) =>
  `<label>${label}<input type="number" name="${name}" value="${value}" min="${min}" max="${max}" step="${step}" ${value === "" ? "" : "required"}></label>`;
const toolSelect = (name, label, options) =>
  `<label>${label}<select name="${name}">${choices(options, null)}</select></label>`;

function toolControls(tool) {
  switch (tool) {
    case "quality":
      return toolSelect("size","Maximum edge",[[2160,"2160 px"],[720,"720 px"],[1080,"1080 px"],[1440,"1440 px"],[3840,"3840 px"]]) +
        toolSelect("look","Look",[["clean","Clean"],["crisp","Crisp"],["vivid","Vivid"],["natural","Natural"]]);
    case "slow":
      return toolSelect("factor","Playback",[[2,"2× slower"],[4,"4× slower"],[8,"8× slower"],[1,"60 fps / original speed"]]);
    case "blur":
      return toolSelect("blur","Frame blending",[["medium","Medium"],["low","Low"],["high","High"]]);
    case "audio":
      return toolSelect("preset","Preset",[["original","Original"],["fast","Sped up"],["slow","Slowed + reverb"],["nightcore","Nightcore"],["bass","Bass boost"]]) +
        toolNumber("speed","Speed ×",1,.5,2,.01) + toolNumber("reverb","Reverb %",0,0,100) +
        toolNumber("bass","Bass gain dB",0,0,15) + toolNumber("fadeIn","Fade in seconds",0,0,20,.1) +
        toolNumber("fadeOut","Fade out seconds",0,0,20,.1);
    case "beats":
      return toolNumber("fps","Composition fps",30,1,120,.001) + toolNumber("sensitivity","Sensitivity",60,1,100) +
        toolNumber("offset","Offset ms",0,-2000,2000);
    case "ae":
      return toolSelect("version","Target AE major",[[24,"24.x"],[23,"23.x"],[25,"25.x"]]);
  }
}

const expressions = {
  wiggle: {label:"Wiggle", fields:[["frequency","Frequency",3,0,60,.1],["amount","Amount",20,0,1000,.1]],
    make: ({frequency, amount}) => `wiggle(${frequency}, ${amount});`},
  loop: {label:"Loop keyframes", fields:[], make: () => 'loopOut("cycle");'},
  pulse: {label:"Sine pulse", fields:[["frequency","Frequency",2,0,60,.1],["amount","Amount",10,0,1000,.1]],
    make: ({frequency, amount}) => `var offset = Math.sin(time * Math.PI * 2 * ${frequency}) * ${amount};
value instanceof Array ? value.map(function (v) { return v + offset; }) : value + offset;`},
  spin: {label:"Continuous rotation", fields:[["speed","Degrees per second",45,-720,720,1]],
    make: ({speed}) => `value + (time - inPoint) * ${speed};`},
};

function expressionFields(preset) {
  return expressions[preset].fields.map(args => toolNumber(...args)).join("");
}

function toolsView() {
  const [title, description] = cutTools[currentTool];
  const tabs = Object.entries(cutTools).map(([id, [name,, group]]) =>
    `<button type="button" class="tool-card" data-tool="${id}" aria-pressed="${currentTool === id}">
      <span class="eyebrow">${group}</span><strong>${name}</strong></button>`).join("");
  return heading("Tools", "Process media locally or prepare assets for After Effects.") +
    `<div class="tool-grid" role="group" aria-label="Editing tools">${tabs}</div>
    <section class="panel tool-panel" aria-labelledby="tool-title">
      <h2 id="tool-title">${title}</h2><p class="muted">${description}</p>
      ${currentTool === "expressions" ? expressionForm() : mediaToolForm(currentTool)}
    </section>
    <section class="tool-results" aria-labelledby="tool-results-title">
      <h2 id="tool-results-title">Recent tool jobs</h2><div id="tool-jobs">${toolJobs()}</div>
    </section>`;
}

function expressionForm() {
  return `<form id="expression-form">
    ${toolSelect("expression","Expression",Object.entries(expressions).map(([id, preset]) => [id, preset.label]))}
    <div class="form-grid" id="expression-fields">${expressionFields("wiggle")}</div>
    <label>After Effects expression<textarea name="code" class="expression-code" rows="5" readonly>wiggle(3, 20);</textarea></label>
    <div class="actions"><button class="button primary">Copy expression</button><span role="status" id="expression-status"></span></div>
  </form>`;
}

function mediaToolForm(tool) {
  const accept = {quality:"video/*,.png,.jpg,.jpeg", slow:"video/*", blur:"video/*",
    audio:"audio/*,video/*", beats:"audio/*,video/*", ae:".aep,.ffx"}[tool];
  return `<form id="tool-form">
    <label class="tool-file">${tool === "ae" ? "Project or preset (.aep, .ffx)" : "Source file · drop or browse"}
      <input type="file" name="file" accept="${accept}" required></label>
    ${tool === "audio" || tool === "beats" ? '<audio id="tool-preview" controls preload="metadata" hidden></audio>' : ""}
    <div class="form-grid">${toolControls(tool)}</div>
    ${tool !== "ae" ? `<details class="tool-range"><summary>Export a selected range</summary>
      <div class="form-grid">${toolNumber("start","Start seconds",0,0,86400,.001)}
      ${toolNumber("end","End seconds (optional)","",.001,86400,.001)}</div></details>` :
      '<p class="muted">Only the version marker changes. Test the copy in the target version of After Effects.</p>'}
    ${tool === "beats" ? '<p class="muted">In After Effects, open a composition with matching fps and run the downloaded JSX from File › Scripts › Run Script File.</p>' : ""}
    <div class="actions"><button class="button primary">Run ${cutTools[tool][0]}</button><span role="status" id="tool-status"></span></div>
  </form>`;
}

let previewUrl;

function clearToolPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
}

document.addEventListener("dragover", event => {
  if (event.target.closest(".tool-file") && event.dataTransfer.types.includes("Files")) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }
});

document.addEventListener("drop", event => {
  const input = event.target.closest(".tool-file")?.querySelector("input");
  const file = event.dataTransfer.files[0];
  if (!input || !file) return;
  event.preventDefault();
  const selection = new DataTransfer();
  selection.items.add(file);
  input.files = selection.files;
  input.dispatchEvent(new Event("change", {bubbles:true}));
});

function toolJobs() {
  return jobPanel(state.jobs.filter(job => job.type === "tool").slice(0, 6));
}

document.addEventListener("click", event => {
  const card = event.target.closest("[data-tool]");
  if (!card) return;
  if (currentTool !== card.dataset.tool) {
    currentTool = card.dataset.tool;
    draw();
    app.querySelector(`[data-tool="${currentTool}"]`).focus({preventScroll:true});
    animateView(app.querySelector(".tool-panel"));
  }
});

document.addEventListener("change", event => {
  const input = event.target;
  if (input instanceof HTMLSelectElement) playInterfaceSound();
  if (input.form?.id === "tool-form" && input.name === "file") {
    const preview = input.form.querySelector("#tool-preview");
    clearToolPreview();
    if (preview && input.files[0]) {
      previewUrl = URL.createObjectURL(input.files[0]);
      preview.src = previewUrl;
      preview.hidden = false;
    } else if (preview) {
      preview.removeAttribute("src");
      preview.load();
      preview.hidden = true;
    }
  }
  if (input.form?.id === "tool-form" && input.name === "preset") {
    const presets = {original:[1,0,0], fast:[1.25,0,0], slow:[.8,45,0], nightcore:[1.5,0,2], bass:[1,0,9]};
    ["speed","reverb","bass"].forEach((name, i) => input.form.elements[name].value = presets[input.value][i]);
  }
  if (input.form?.id === "expression-form" && input.name === "expression") {
    document.querySelector("#expression-fields").innerHTML = expressionFields(input.value);
    updateExpression(input.form);
  }
});

function updateExpression(form) {
  const preset = expressions[form.elements.expression.value];
  if (!form.checkValidity()) return;
  const parameters = Object.fromEntries(preset.fields.map(([name]) => [name, Number(form.elements[name].value)]));
  form.elements.code.value = preset.make(parameters);
}

document.addEventListener("input", event => {
  if (event.target.form?.id === "expression-form" && event.target.type === "number") updateExpression(event.target.form);
});

document.addEventListener("submit", async event => {
  const form = event.target;
  if (form.id === "expression-form") {
    event.preventDefault();
    const message = form.querySelector("#expression-status");
    try {
      await navigator.clipboard.writeText(form.elements.code.value);
      message.textContent = "Copied";
    } catch {
      form.elements.code.select();
      message.textContent = "Selected. Press Ctrl+C or Command+C to copy.";
    }
  }
  if (form.id !== "tool-form") return;
  event.preventDefault();
  const selected = currentTool;
  const data = new FormData(form);
  const settings = {tool:selected};
  const numeric = new Set(["start","end","size","factor","speed","bass","reverb","fadeIn","fadeOut","fps","sensitivity","offset","version"]);
  for (const [name, value] of data) {
    if (name === "file" || name === "preset" || value === "") continue;
    settings[name] = numeric.has(name) ? Number(value) : value;
  }
  const payload = new FormData();
  payload.set("settings", JSON.stringify(settings));
  payload.set("file", data.get("file"));
  const submit = form.querySelector("button");
  const message = form.querySelector("#tool-status");
  submit.disabled = true;
  message.textContent = "Sending to local queue…";
  try {
    await api("/api/studio/engine/api/tools", "POST", payload);
    message.textContent = "Added to Render Queue.";
    await refresh();
  } catch (error) {
    notify(error.message, true);
    message.textContent = "Could not queue the job.";
  } finally {
    submit.disabled = false;
  }
});

function animateView(element) {
  if (!element || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{opacity:.45, transform:"translateY(8px)"}, {opacity:1, transform:"translateY(0)"}],
                  {duration:240, easing:"cubic-bezier(.18,.85,.32,1)"});
}
// Shared with the integrated editor's deferred script.
window.toolsView = toolsView;
