import { easternNow, parseDate, scheduleError } from "./schedule.mjs";

const byId = (id) => document.getElementById(id);
const date = byId("visitDate"),
  time = byId("visitTime"),
  preference = byId("when");
const calendar = byId("visitCalendar"),
  days = byId("visitDays"),
  month = byId("visitMonth");
const flexible = byId("visitFlexible"),
  error = byId("visitError");
const format = (d, options) =>
  d.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
let cursor;
function sync(report = false) {
  const optional = byId("reqType").value !== "Free Spotlight visit";
  const flex = flexible.getAttribute("aria-pressed") === "true";
  for (const pill of byId("timePills").children)
    pill.setAttribute(
      "aria-pressed",
      String(!flex && time.value === pill.dataset.time),
    );
  const blank = !date.value && !time.value;
  const value = flex ? "Flexible" : date.value + " " + time.value + " ET";
  const issue = optional && blank && !flex ? "" : scheduleError(value);
  preference.value = issue || (optional && blank && !flex) ? "" : value;
  const badDate =
    !parseDate(date.value) ||
    parseDate(date.value) < parseDate(easternNow().date);
  date.setAttribute("aria-invalid", String(report && !!issue && badDate));
  time.setAttribute("aria-invalid", String(report && !!issue && !badDate));
  error.textContent = report ? issue : "";
  return !issue;
}
preference.validateSchedule = () => sync(true);
function specific() {
  flexible.setAttribute("aria-pressed", "false");
  sync();
}
date.addEventListener("input", () => {
  if (/^\d{3,8}$/.test(date.value) || /^\d{2}\/\d{3,6}$/.test(date.value)) {
    const digits = date.value.replaceAll("/", "");
    date.value = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
      .filter(Boolean)
      .join("/");
  }
  specific();
});
time.addEventListener("input", specific);
for (const pill of byId("timePills").children) {
  pill.onclick = () => {
    time.value = pill.dataset.time;
    specific();
    sync(true);
  };
}
byId("clearTime").onclick = () => {
  time.value = "";
  specific();
  time.focus();
};
flexible.onclick = () => {
  const active = flexible.getAttribute("aria-pressed") !== "true";
  flexible.setAttribute("aria-pressed", String(active));
  byId("visitFields").disabled = active;
  sync();
};
function draw() {
  const today = parseDate(easternNow().date);
  const year = cursor.getUTCFullYear(),
    index = cursor.getUTCMonth();
  month.textContent = format(cursor, { month: "long", year: "numeric" });
  byId("prevMonth").disabled = cursor <= today;
  byId("nextMonth").disabled = year === 9999 && index === 11;
  days.replaceChildren();
  const total = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  for (let n = 1; n <= total; n++) {
    const day = new Date(Date.UTC(year, index, n));
    const value = format(day, {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    });
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = String(n);
    button.disabled = day < today;
    button.setAttribute("aria-label", format(day, { dateStyle: "full" }));
    button.setAttribute("aria-pressed", String(value === date.value));
    if (day.getTime() === today.getTime())
      button.setAttribute("aria-current", "date");
    if (n === 1) button.style.gridColumnStart = String(day.getUTCDay() + 1);
    button.onclick = () => {
      date.value = value;
      specific();
      calendar.close();
    };
    days.appendChild(button);
  }
}
byId("openCalendar").onclick = () => {
  const today = parseDate(easternNow().date),
    selected = parseDate(date.value);
  cursor = selected && selected >= today ? selected : today;
  cursor.setUTCDate(1);
  draw();
  calendar.showModal();
  (
    days.querySelector("[aria-pressed=true]:enabled") ||
    days.querySelector(":enabled")
  )?.focus();
};
byId("prevMonth").onclick = () => {
  cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  draw();
};
byId("nextMonth").onclick = () => {
  cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  draw();
};
byId("closeCalendar").onclick = () => calendar.close();
calendar.onclose = () => byId("openCalendar").focus({ preventScroll: true });
