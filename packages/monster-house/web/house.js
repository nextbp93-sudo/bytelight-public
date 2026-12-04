let activeId = null;
let activeProfile = null;
let allowNew = false;
let csrf = decodeURIComponent(document.cookie.match(/(?:^|; )monster_house_csrf=([^;]*)/)?.[1] || "");
const $ = (id) => document.getElementById(id);

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof Blob) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (!["GET", "HEAD"].includes(options.method || "GET") && csrf) headers.set("X-CSRF-Token", csrf);
  const response = await fetch(`/api/${path}`, { ...options, headers, credentials: "same-origin" });
  const body = response.headers.get("content-type")?.includes("json") ? await response.json() : await response.text();
  if (response.status === 401) { showLock(); }
  if (!response.ok) {
    const detail = Array.isArray(body?.detail) ? body.detail.map((d) => d.msg).join(" ") : body?.detail;
    throw Error(detail || (typeof body === "string" && body) || "The House went strangely quiet.");
  }
  return body;
}

function escapeHTML(value) {
  const node = document.createElement("span"); node.textContent = String(value ?? ""); return node.innerHTML;
}
const say = (text) => { $("reply").textContent = text; };
const fail = (error) => say(error.message);

/* ---------- lock ---------- */
function showLock() { $("lock").hidden = false; $("house").hidden = true; }
$("lock-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("lock-error").textContent = "";
  try {
    const result = await api("session/login", { method: "POST", body: JSON.stringify({ password: new FormData(event.currentTarget).get("password") }) });
    csrf = result.csrf_token;
    $("lock").hidden = true;
    await boot();
  } catch (error) { $("lock-error").textContent = error.message; }
});

/* ---------- tabs ---------- */
function go(tab) {
  document.querySelectorAll("[data-tab]").forEach((s) => (s.hidden = s.dataset.tab !== tab));
  document.querySelectorAll("[data-go]").forEach((b) => b.classList.toggle("active", b.dataset.go === tab));
  if (tab === "play") refreshGames().catch(fail);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));

/* ---------- profiles & room ---------- */
function renderProfiles(profiles) {
  const nav = $("profiles");
  nav.hidden = profiles.length < 2;
  nav.innerHTML = profiles.map((p) => `<button data-profile="${escapeHTML(p.id)}" class="${p.id === activeId ? "active" : ""}"><span>${p.kind === "tooth_cloud" ? "☁" : "✦"}</span>${escapeHTML(p.name)}</button>`).join("");
  nav.querySelectorAll("[data-profile]").forEach((button) => button.addEventListener("click", () => openProfile(button.dataset.profile).catch(fail)));
}

function applyRoom(room = {}) {
  const root = document.documentElement;
  root.style.setProperty("--accent", room.accent || "#d9a7ff");
  root.style.setProperty("--glow", room.glow || "#ff91d7");
  root.style.setProperty("--ink", room.ink || "#fff7ff");
  root.style.setProperty("--surface", room.surface || "#25192f");
  const form = $("room-form");
  form.name.value = room.name || "";
  for (const key of ["accent", "glow", "ink", "surface"]) form[key].value = room[key] || "#000000";
}

function renderMedia(media, name) {
  const portrait = $("portrait");
  portrait.querySelectorAll("img,video").forEach((node) => node.remove());
  $("fallback-face").hidden = Boolean(media.idle || media.face);
  if (media.idle) {
    const video = document.createElement("video"); video.src = media.idle.url; video.autoplay = true; video.loop = true; video.muted = true; video.playsInline = true; video.setAttribute("aria-label", `${name} moving in their room`); portrait.prepend(video);
  } else if (media.face) {
    const image = document.createElement("img"); image.src = media.face.url; image.alt = `${name}'s portrait`; portrait.prepend(image);
  }
  $("wallpaper").style.backgroundImage = media.wallpaper ? `url("${media.wallpaper.url}")` : "";
}

function renderChemistry(state) {
  $("bond").textContent = `Bond ${state.bond}`;
  $("mood").textContent = state.mood;
  $("chemistry").innerHTML = Object.entries(state.chemistry).map(([name, value]) => `<div><span>${escapeHTML(name)}</span><i><b style="width:${Math.max(0, Math.min(100, value))}%"></b></i><em>${value}</em></div>`).join("");
}

const when = (iso) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

async function openProfile(id) {
  activeId = id;
  const data = await api(`profiles/${id}`);
  activeProfile = data.profile;
  applyRoom(data.profile.room);
  $("monster-name").textContent = data.profile.name;
  $("room-name").textContent = (data.profile.room.name || `${data.profile.name}'s room`).toUpperCase();
  document.title = `${data.profile.name} · ${data.profile.room.name || "Monster House"}`;
  $("kept-by").textContent = `Kept by ${data.profile.keeper_names.join(" & ") || "their people"}`;
  $("talk-title").textContent = `Tell ${data.profile.name} something`;
  renderChemistry(data.state);
  renderMedia(data.media, data.profile.name);
  $("treasures").innerHTML = data.treasures.length ? data.treasures.map((x) => `<div><strong>${escapeHTML(x.name)}</strong><small>${escapeHTML(x.note)}</small></div>`).join("") : "Nothing tucked away yet.";
  $("history").innerHTML = data.activity.map((x) => `<div><strong>${escapeHTML(x.summary)}</strong><small>${when(x.occurred_at)}</small></div>`).join("");
  const modules = data.profile.modules || [];
  $("tug-panel").hidden = !modules.includes("tug");
  $("dice-panel").hidden = !modules.includes("crooked_dice");
}

/* ---------- care ---------- */
async function interact(action, text = "") {
  if (!activeId) return;
  const result = await api(`profiles/${activeId}/actions/${action}`, { method: "POST", body: JSON.stringify({ text }) });
  await openProfile(activeId);
  say(result.message);
}
document.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => {
  if (button.dataset.action === "talk") return $("talk-dialog").showModal();
  interact(button.dataset.action).catch(fail);
}));
$("talk-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = new FormData(event.currentTarget).get("text") || "";
  $("talk-dialog").close(); event.currentTarget.reset();
  interact("talk", text).catch(fail);
});

/* ---------- games ---------- */
const nameOf = (players, id) => players.find((p) => p.id === id)?.name || id;

function renderTug(tug, comment) {
  const [left, right] = tug.players;
  $("tug-round").textContent = `Round ${tug.round}`;
  $("tug-left").textContent = left?.name || "—";
  $("tug-right").textContent = right?.name || "—";
  $("tug-score").textContent = `${tug.wins[left?.id] ?? 0} – ${tug.wins[right?.id] ?? 0}`;
  $("tug-knot").style.left = `${((tug.position + tug.goal) / (tug.goal * 2)) * 100}%`;
  $("tug-comment").textContent = comment || (tug.position
    ? `${tug.position < 0 ? left.name : right.name} leads by ${Math.abs(tug.position)} pull${Math.abs(tug.position) === 1 ? "" : "s"}.`
    : `${activeProfile?.name || "The monster"} holds the middle of the rope and waits.`);
}

function renderDice(game) {
  const [left, right] = game.players;
  $("dice-round").textContent = `Round ${game.round}`;
  $("dice-left").textContent = left?.name || "—";
  $("dice-right").textContent = right?.name || "—";
  $("dice-score").textContent = `${game.wins[left?.id] ?? 0} – ${game.wins[right?.id] ?? 0} · ${game.pushes} push${game.pushes === 1 ? "" : "es"}`;
  $("dice-result").textContent = game.dice ? `${game.dice[0]} + ${game.dice[1]} = ${game.total}` : "? + ?";
  $("dice-message").textContent = game.message || `The dice wait under ${activeProfile?.name || "someone"}'s paw.`;
  $("dice-stake-view").textContent = game.stake ? `Stake: ${game.stake}` : "";
  const me = left?.id;
  $("dice-open").hidden = ["open", "ready"].includes(game.status);
  $("dice-accept").hidden = !(game.status === "open" && game.opener !== me);
  $("dice-waiting").hidden = !(game.status === "open" && game.opener === me);
  $("dice-roll").hidden = game.status !== "ready";
  $("dice-history").innerHTML = game.history.map((r) =>
    `<div><strong>Round ${r.round}: ${r.total}${r.winner ? ` · ${escapeHTML(nameOf(game.players, r.winner))}` : " · push"}</strong><small>${escapeHTML(r.message)}${r.stake ? ` — stake: ${escapeHTML(r.stake)}` : ""}</small></div>`).join("");
}

async function refreshGames() {
  if (!activeId || !activeProfile) return;
  const modules = activeProfile.modules || [];
  if (modules.includes("tug")) renderTug(await api(`profiles/${activeId}/tug`));
  if (modules.includes("crooked_dice")) renderDice(await api(`profiles/${activeId}/dice`));
}

$("tug-pull").addEventListener("click", async () => {
  try {
    const result = await api(`profiles/${activeId}/tug/pull`, { method: "POST", body: "{}" });
    renderTug(result.tug, result.message);
    $("tug-knot").animate([{ transform: "translate(-50%,-50%) scale(1.35)" }, { transform: "translate(-50%,-50%) scale(1)" }], { duration: 260 });
  } catch (error) { $("tug-comment").textContent = error.message; }
});
document.querySelectorAll("[data-side]").forEach((button) => button.addEventListener("click", async () => {
  try {
    const result = await api(`profiles/${activeId}/dice/open`, { method: "POST", body: JSON.stringify({ side: button.dataset.side, stake: $("dice-stake").value }) });
    $("dice-stake").value = ""; renderDice(result.dice);
  } catch (error) { $("dice-message").textContent = error.message; }
}));
for (const [id, verb] of [["dice-accept", "accept"], ["dice-roll", "roll"]]) {
  $(id).addEventListener("click", async () => {
    try {
      const result = await api(`profiles/${activeId}/dice/${verb}`, { method: "POST", body: "{}" });
      renderDice(result.dice);
      if (verb === "roll") $("dice-result").animate([{ transform: "rotate(-8deg) scale(1.15)" }, { transform: "none" }], { duration: 380 });
    } catch (error) { $("dice-message").textContent = error.message; }
  });
}
$("dice-refresh").addEventListener("click", () => refreshGames().catch((e) => ($("dice-message").textContent = e.message)));

/* ---------- keepsakes & customize ---------- */
async function upload(kind, file) {
  if (!file || !activeId) return;
  say(`Giving ${file.name} to the House…`);
  await api(`profiles/${activeId}/media/${kind}`, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  await openProfile(activeId);
  say("There they are.");
}
for (const kind of ["face", "idle", "wallpaper"]) {
  $(`${kind}-file`).addEventListener("change", (e) => upload(kind, e.target.files[0]).catch(fail));
}
$("room-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget));
  try {
    await api(`profiles/${activeId}/room`, { method: "PATCH", body: JSON.stringify(values) });
    await openProfile(activeId);
    say("The room has been rearranged to everyone's satisfaction. Mostly.");
  } catch (error) { fail(error); }
});
$("add-treasure").addEventListener("click", () => $("treasure-dialog").showModal());
$("treasure-form").addEventListener("submit", async (event) => {
  event.preventDefault(); const values = new FormData(event.currentTarget);
  try {
    await api(`profiles/${activeId}/treasures`, { method: "POST", body: JSON.stringify({ name: values.get("name"), note: values.get("note") }) });
    $("treasure-dialog").close(); event.currentTarget.reset(); await openProfile(activeId);
  } catch (error) { fail(error); }
});
$("add-monster").addEventListener("click", () => $("welcome-dialog").showModal());
$("welcome-form").addEventListener("submit", async (event) => {
  event.preventDefault(); const values = new FormData(event.currentTarget);
  try {
    const profile = await api("profiles", { method: "POST", body: JSON.stringify({ name: values.get("name"), keeper_names: values.get("keepers").split(",").map((x) => x.trim()).filter(Boolean), temperament: values.get("temperament"), kind: values.get("kind") }) });
    $("welcome-dialog").close(); event.currentTarget.reset();
    renderProfiles((await api("bootstrap")).profiles);
    await openProfile(profile.id);
  } catch (error) { fail(error); }
});

/* ---------- boot ---------- */
async function boot() {
  const session = await api("session");
  if (!session.unlocked) return showLock();
  const data = await api("bootstrap");
  allowNew = data.allow_new_monsters;
  $("add-monster").hidden = !allowNew;
  activeId = data.active;
  renderProfiles(data.profiles);
  $("house").hidden = false;
  if (activeId) await openProfile(activeId);
}
boot().catch(fail);
