const el = (id) => document.getElementById(id);
const menu = el("siteMenu"),
  jump = el("setJump"),
  recovery = el("resumeDialog");
const endpoint = recovery.dataset.endpoint;
const resumeStatus = el("resumeStatus"),
  entry = el("returnContact"),
  code = el("resumeCode");
const pages = Array.from(jump.options);
for (const [group, options] of [
  ["Home", pages.slice(0, 4)],
  ["About", pages.slice(4, 8)],
  ["Features", pages.slice(8)],
]) {
  const section = document.createElement("details"),
    heading = document.createElement("summary");
  heading.textContent = group;
  if (group !== "Features") {
    const first = options.shift();
    const title = document.createElement("button");
    title.type = "button";
    title.dataset.page = first.value;
    title.onclick = (e) => {
      e.preventDefault();
      menu.close();
      jump.value = first.value;
      jump.dispatchEvent(new Event("change"));
    };
    heading.replaceChildren(title);
    heading.setAttribute("aria-label", group + " pages");
  }
  section.open = group !== "About";
  section.append(heading);
  if (group === "Features") {
    const enter = document.createElement("button");
    enter.textContent = "Enter email code";
    enter.setAttribute("data-resume-open", "");
    section.append(enter);
  }
  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.onclick = () => {
      menu.close();
      if (option.disabled) {
        window.explainFeature(button.querySelector("small").textContent);
        return;
      }
      jump.value = option.value;
      jump.dispatchEvent(new Event("change"));
    };
    button.dataset.page = option.value;
    section.append(button);
  }
  el("menuGroups").append(section);
}
function refresh() {
  for (const b of menu.querySelectorAll("[data-page]")) {
    const option = pages[Number(b.dataset.page)];
    b.textContent = option.textContent;
    if (option.disabled) {
      const why = document.createElement("small");
      why.textContent = [
        "Claim your free Spotlight to open this.",
        "Build your package and finish four demo tasks to see your price.",
        "Finish the demo to compare plans or stay free.",
        "Choose a paid tier to open checkout.",
      ][Number(b.dataset.page) - 8];
      b.append(why);
    }
    b.setAttribute("aria-current", option.selected ? "page" : "false");
    if (option.selected) b.closest("details").open = true;
  }
}
el("menuSlot").append(el("menuOpen"));
function openMenu(group) {
  refresh();
  if (group !== undefined) {
    const section = el("menuGroups").children[group];
    section.open = true;
    menu.showModal();
    section.querySelector("summary").focus();
  } else menu.showModal();
}
for (const stop of document.querySelectorAll("#ownerRail button")) {
  stop.onclick = () => openMenu(Number(stop.dataset.group));
}
code.oninput = () => {
  code.value = code.value.replace(/\D/g, "").slice(0, 6);
};
el("menuOpen").onclick = () => {
  refresh();
  menu.showModal();
};
el("menuClose").onclick = () => menu.close();
menu.onclick = (e) => {
  if (e.target === menu) menu.close();
};
for (const b of document.querySelectorAll("[data-resume-open]"))
  b.onclick = () => {
    menu.close();
    recovery.showModal();
  };
el("resumeClose").onclick = () => recovery.close();
el("resumeContact").onclick = () => recovery.close();
el("newCode").onclick = () => request(true);
async function run(body) {
  const submit = el("resumeSubmit");
  if (submit.disabled) return;
  submit.disabled = el("newCode").disabled = true;
  resumeStatus.textContent = "Checking…";
  try {
    const result = await window.irRequest(endpoint, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (!result.ok) {
      resumeStatus.textContent =
        result.status === 429
          ? "Too many attempts. Please try again later."
          : result.status === 410
            ? "That code or link expired or was already used. Send a new one."
            : result.status === 400
              ? "Check your email and code."
              : "Delivery is unavailable. Please try email or contact us.";
      return;
    }
    if (body.action === "email") {
      resumeStatus.textContent =
        "If your email matches a saved request, check your inbox. The code lasts 10 minutes and the link lasts 24 hours.";
      code.value = "";
      code.focus();
    } else {
      const saved = await result.json();
      recovery.close();
      window.restoreSpotlight(saved);
      entry.value = code.value = "";
      resumeStatus.textContent = "";
    }
  } catch {
    resumeStatus.textContent =
      "We couldn’t resume your progress. Try again or contact us.";
  } finally {
    submit.disabled = el("newCode").disabled = false;
  }
}
function request(resend) {
  const email = entry.value.trim();
  if (!entry.validity.valid) {
    resumeStatus.textContent = "Enter the email on your request.";
    entry.focus();
    return;
  }
  if (!resend && !/^\d{6}$/.test(code.value)) {
    resumeStatus.textContent = "Enter all six digits.";
    code.focus();
    return;
  }
  run(
    resend
      ? { action: "email", email }
      : { action: "code", email, code: code.value },
  );
}
el("resumeForm").onsubmit = (e) => {
  e.preventDefault();
  request(false);
};
const token = window.spotlightReturn;
delete window.spotlightReturn;
if (token) {
  recovery.showModal();
  run({ action: "verify", token });
}
