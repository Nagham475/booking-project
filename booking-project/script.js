// ===== البيانات (قابلة للتعديل) =====
const settings = { start: "08:00", end: "15:00", breakStart: "11:00", breakEnd: "12:00", duration: 20 };
const courses = [
  { id: "web", name: "برمجة صفحات الويب", code: "MIS 231", lecturers: ["ahmad", "sara"] },
  { id: "db", name: "قواعد البيانات", code: "MIS 232", lecturers: ["sara", "mohammad"] },
  { id: "sa", name: "تحليل وتصميم النظم", code: "MIS 331", lecturers: ["ahmad", "mohammad"] }
];
const lecturers = {
  ahmad: { name: "د. أحمد علي", days: ["2027-01-10", "2027-01-11"] },
  sara: { name: "د. سارة محمود", days: ["2027-01-12", "2027-01-13"] },
  mohammad: { name: "د. محمد حسن", days: ["2027-01-11", "2027-01-14"] }
};
const STORAGE_KEY = "discussionBookings";
const titles = ["اختر المساق", "اختر المحاضر", "اختر يوم المناقشة", "اختر موعد المناقشة"];
const state = { step: 0, course: null, lecturer: null, day: null, slot: null };
const $ = (id) => document.getElementById(id);
const form = $("form");

// ===== التخزين المحلي =====
function getBookings() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// الحجز مرتبط بالمحاضر واليوم والوقت (حتى لو اختلف المساق)
function isBooked(time) {
  return getBookings().some(b => b.lecturer === state.lecturer && b.day === state.day && b.time === time);
}

// ===== توليد الفترات =====
const toMinutes = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (n) => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");

function generateSlots() {
  const slots = [];
  const end = toMinutes(settings.end);
  const breakStart = toMinutes(settings.breakStart);
  const breakEnd = toMinutes(settings.breakEnd);
  let t = toMinutes(settings.start);
  while (t + settings.duration <= end) {
    if (t < breakEnd && t + settings.duration > breakStart) {
      slots.push({ isBreak: true });
      t = breakEnd; // القفز إلى نهاية الاستراحة
      continue;
    }
    slots.push({ time: toTime(t) + " - " + toTime(t + settings.duration) });
    t += settings.duration;
  }
  return slots;
}

// ===== العرض =====
function showMessage(text, isError = false) {
  $("message").textContent = text;
  $("message").className = isError ? "error" : "";
  $("message").hidden = !text;
}

function addButton(parent, html, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.innerHTML = html;
  button.addEventListener("click", onClick);
  parent.appendChild(button);
  return button;
}

function goTo(step) {
  state.step = step;
  state.slot = null;
  form.reset();
  clearErrors();
  showMessage("");
  render();
}

function choose(key, value) {
  state[key] = value;
  goTo(state.step + 1);
}

function render() {
  const course = courses.find(c => c.id === state.course);
  const lecturer = lecturers[state.lecturer];
  $("title").textContent = titles[state.step];
  $("path").textContent = [course?.name, lecturer?.name, state.day].slice(0, state.step).join(" / ");
  $("back").hidden = state.step === 0;
  form.hidden = !state.slot;
  $("chosen").textContent = "الموعد المختار: " + state.slot;

  $("steps").innerHTML = "";
  ["المساق", "المحاضر", "اليوم", "الموعد"].forEach((name, i) => {
    const b = addButton($("steps"), `${i + 1}. ${name}`, i === state.step ? "active" : "", () => goTo(i));
    b.disabled = i > state.step;
  });

  const box = $("content");
  box.innerHTML = "";
  box.className = state.step === 3 ? "slots" : "cards";

  if (state.step === 0) {
    courses.forEach(c => addButton(box, `<strong>${c.name}</strong><span>${c.code}</span>`, "card", () => choose("course", c.id)));
  } else if (state.step === 1) {
    course.lecturers.forEach(id => addButton(box, `<strong>${lecturers[id].name}</strong>`, "card", () => choose("lecturer", id)));
  } else if (state.step === 2) {
    lecturer.days.forEach(day => {
      const weekday = new Date(day + "T00:00").toLocaleDateString("ar", { weekday: "long" });
      addButton(box, `<strong>${weekday}</strong><span>${day}</span>`, "card", () => choose("day", day));
    });
  } else {
    renderSlots(box);
  }
}

function renderSlots(box) {
  generateSlots().forEach(slot => {
    if (slot.isBreak) {
      box.insertAdjacentHTML("beforeend", `<div class="break">استراحة ${settings.breakStart} - ${settings.breakEnd}</div>`);
      return;
    }
    const booked = isBooked(slot.time);
    const selected = state.slot === slot.time;
    const status = booked ? "محجوز" : selected ? "مختار" : "متاح";
    const css = "slot" + (booked ? " booked" : selected ? " selected" : "");
    const button = addButton(box, `<bdi dir="ltr">${slot.time}</bdi><br>${status}`, css, () => {
      state.slot = slot.time;
      showMessage("");
      render();
    });
    button.disabled = booked;
  });
}

// ===== التحقق والحفظ =====
const errors = {
  fullName: "اكتب اسماً من 3 إلى 100 حرف، دون أرقام أو رموز.",
  studentId: "الرقم الجامعي 8 أرقام فقط.",
  email: "اكتب بريداً صحيحاً مثل student@example.com",
  project: "عنوان المشروع من 5 إلى 100 حرف."
};
const rules = {
  fullName: v => v.length >= 3 && v.length <= 100 && /^[A-Za-z\u0621-\u0652 ]+$/.test(v),
  studentId: v => /^[0-9]{8}$/.test(v),
  email: v => v.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  project: v => v.length >= 5 && v.length <= 100
};

function setError(input, text) {
  input.setAttribute("aria-invalid", Boolean(text));
  input.parentElement.querySelector("small").textContent = text;
}

function clearErrors() {
  form.querySelectorAll("input").forEach(input => setError(input, ""));
}

function validateForm() {
  let valid = true;
  form.querySelectorAll("input").forEach(input => {
    input.value = input.value.trim().replace(/\s+/g, " ");
    // فحص خصائص HTML ثم إعادة الفحص بـ JavaScript
    const ok = input.validity.valid && rules[input.name](input.value);
    setError(input, ok ? "" : errors[input.name]);
    if (!ok) valid = false;
  });
  return valid;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateForm()) return showMessage("صحّح الحقول المشار إليها ثم أعد المحاولة.", true);
  if (isBooked(state.slot)) {
    state.slot = null;
    render();
    return showMessage("هذه الفترة حُجزت للتو، اختر فترة أخرى.", true);
  }
  const booking = {
    course: state.course, lecturer: state.lecturer, day: state.day, time: state.slot,
    ...Object.fromEntries(new FormData(form))
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...getBookings(), booking]));
  } catch {
    return showMessage("تعذّر حفظ الحجز. تأكد من سماح المتصفح بالتخزين.", true);
  }
  const done = `تم تأكيد حجزك يوم ${booking.day} من ${booking.time.replace(" - ", " إلى ")}.`;
  state.slot = null;
  form.reset();
  render();
  showMessage(done);
});

$("back").addEventListener("click", () => goTo(state.step - 1));
render();
