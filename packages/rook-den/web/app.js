let csrf = "",
  selected = "corvid",
  activeProfile = localStorage.getItem("monster-profile") || "rook",
  soundsOn = localStorage.getItem("rook-sounds") === "on",
  audioContext = null,
  lastBirdSound = 0,
  replyTimer = null;
let preparedOutsidePhoto = "";
let preparedNestPhoto = "";
let activeEggCount = 0;
let flight = null;
let outsideOfferingsCache = null;
let photoCasesCache = null;
let latestPet = null;
let petName = "Rook";
let currentRoom = null;
let schemeGroup = localStorage.getItem("rook-scheme-group") || "preoccupation";
let flightMode = localStorage.getItem("rook-flight-mode") || "featherlight";
const flightModes = {
  featherlight: {
    gravity: 0.2,
    flap: -4.35,
    speed: 1.55,
    gap: 165,
    interval: 118,
  },
  balanced: { gravity: 0.25, flap: -5.0, speed: 1.9, gap: 145, interval: 103 },
  gremlin: { gravity: 0.31, flap: -5.8, speed: 2.25, gap: 125, interval: 92 },
};
const denRooms = new Set(["perch", "schemes", "cabinet", "nest", "chronicle"]);
const roomPlaques = {
  perch: ["◆", "The Perch", "Warm branches, offerings, and the bird himself."],
  schemes: ["✦", "The Scheming Table", "Dice, silver thread, and inadvisable plans."],
  cabinet: ["◇", "The Cabinet", "Shiny things with vigorously disputed provenance."],
  nest: ["✧", "The Nest", "A warm place for gifts and unlikely beginnings."],
  chronicle: ["✶", "The Chronicle Desk", "Ink, memory, and messages between keepers."],
};
const $ = (id) => document.getElementById(id);
const escapeHTML = (value) =>
  String(value).replace(
    /[&<>'"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        character
      ],
  );
function cookie(name) {
  return (
    document.cookie
      .split("; ")
      .find((x) => x.startsWith(name + "="))
      ?.slice(name.length + 1) || ""
  );
}
async function api(path, opts = {}) {
  csrf = cookie("corvid_csrf") || csrf;
  const { headers: extraHeaders = {}, ...requestOptions } = opts;
  const r = await fetch("/api/" + path, {
    ...requestOptions,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf,
      "X-Pet-Profile": activeProfile,
      ...extraHeaders,
    },
  });
  const contentType = r.headers.get("content-type") || "";
  const d = contentType.includes("application/json") ? await r.json() : { detail: await r.text() };
  if (!r.ok) throw Error(d.detail || "Something went wrong.");
  if (path === "bootstrap" && d.pet?.name) petName=d.pet.name;
  return personalizePayload(d);
}
function personalizePayload(value) {
  if (typeof value === "string" && petName !== "Rook") return value.replaceAll("Rook's", `${petName}'s`).replaceAll("Rook",petName);
  if (Array.isArray(value)) return value.map(personalizePayload);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,personalizePayload(item)]));
  return value;
}
async function login() {
  try {
    const d = await api("session/login", {
      method: "POST",
      body: JSON.stringify({ password: $("password").value }),
    });
    csrf = d.csrf_token;
    $("login").hidden = true;
    load();
  } catch (e) {
    alert(e.message);
  }
}
function species(list) {
  $("species").innerHTML = list
    .map(
      (s) =>
        `<button class="${s.id === selected ? "selected" : ""}" onclick="choose('${s.id}')">${s.emoji} <b>${s.name}</b><br><small>${s.description}</small></button>`,
    )
    .join("");
  const creator=$("new-monster-species");
  if (creator) {
    creator.innerHTML=list.map((s)=>`<option value="${escapeHTML(s.id)}">${s.emoji} ${escapeHTML(s.name)}</option>`).join("");
    creator.onchange=toggleCustomMonsterFields; toggleCustomMonsterFields();
  }
}
function toggleCustomMonsterFields() {
  const custom=$("new-monster-species")?.value === "custom_monster";
  $("new-monster-temperament-wrap").hidden=!custom;
  $("new-monster-face-wrap").hidden=!custom;
}
function choose(id) {
  selected = id;
  load();
}
async function hatch() {
  try {
    await api("setup", {
      method: "POST",
      body: JSON.stringify({ name: $("pet-name").value, species_id: selected }),
    });
    load();
  } catch (e) {
    alert(e.message);
  }
}
async function load() {
  try {
    const d = await api("bootstrap");
    $("login").hidden = true;
    species(d.species);
    renderProfiles(d.profiles || [], d.profile);
    $("onboarding").hidden = !!d.pet;
    $("pet").hidden = !d.pet;
    if (!d.pet) return;
    render(d.pet);
    loadAppearance();
    const [
      n,
      a,
      keeperNotes,
      ritual,
      rookThread,
      memories,
      awayEvent,
      outsideOfferings,
      tug,
      crookedDice,
      evidenceCase,
      flightRecords,
      market,
      photoCases,
      nesting,
    ] = await Promise.all([
      api("nest"),
      api("activity"),
      api("caretaker-notes"),
      api("ritual"),
      api("rook-thread"),
      api("memories"),
      api("away-event"),
      outsideOfferingsCache || api("outside-offerings"),
      api("tug-of-war"),
      api("crooked-dice"),
      api("evidence-case"),
      api("shiny-flight"),
      api("market"),
      photoCasesCache || api("photo-cases"),
      api("nesting"),
    ]);
    renderNest(n);
    renderCaretakerNotes(keeperNotes);
    renderRitual(ritual);
    renderRookThread(rookThread);
    renderMemories(memories);
    renderAwayEvent(awayEvent);
    outsideOfferingsCache = outsideOfferings;
    photoCasesCache = photoCases;
    renderOutsideOfferings(outsideOfferings, evidenceCase);
    renderTug(tug);
    renderCrookedDice(crookedDice);
    renderEvidenceCase(evidenceCase);
    renderFlightRecords(flightRecords);
    renderMarket(market);
    renderPhotoCases(photoCases);
    renderNesting(nesting);
    renderChronicle(a);
    openDenRoom(roomFromHash(), false);
  } catch (e) {
    $("login").hidden = false;
  }
}
function renderProfiles(profiles, profile) {
  const bar = $("monster-profiles");
  if (!bar) return;
  bar.innerHTML = profiles.map((item) => `<button type="button" class="monster-chip ${item.id === activeProfile ? "selected" : ""}" onclick="switchProfile('${escapeHTML(item.id)}')">${escapeHTML(item.name)}</button>`).join("") + `<button type="button" class="monster-chip monster-add" onclick="openMonsterCreator()" aria-label="Add another monster">＋</button>`;
  if (!profile && profiles.length && !profiles.some((item) => item.id === activeProfile)) {
    activeProfile = profiles[0].id;
    localStorage.setItem("monster-profile", activeProfile);
    return load();
  }
  if (!profile) return;
  petName=profile.name;
  personalizeStaticCopy(profile.name);
  $("profile-name").value = profile.name || "";
  $("profile-keepers").value = (profile.keeper_names || []).join(", ");
  $("profile-space-name").value = profile.theme?.space_name || "Den";
  $("profile-effect").value = profile.theme?.effect || "none";
  const defaults = { ink: "#181719", paper: "#ead9bd", accent: "#c49a4e", secondary: "#427f7d", glow: "#a94b38" };
  Object.entries(defaults).forEach(([key,value]) => { const input=$("theme-"+key); if (input) input.value=(profile.theme || {})[key] || value; });
  applyProfileTheme(profile.theme || {});
  document.querySelector(".den-mark .eyebrow").textContent = `Kept by ${(profile.keeper_names || []).join(" & ") || "their people"}`;
  document.querySelector(".perch .kept").childNodes[0].nodeValue = `Kept by ${(profile.keeper_names || []).join(" & ") || "their people"} `;
}
function personalizeStaticCopy(name) {
  document.querySelectorAll("[data-rook-copy]").forEach((node)=>{ node.textContent=node.dataset.rookCopy.replaceAll("Rook's",`${name}'s`).replaceAll("Rook",name); });
  const walker=document.createTreeWalker(document.querySelector("main"),NodeFilter.SHOW_TEXT);
  const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node)=>{
    if (node.parentElement?.closest("script,style") || node.parentElement?.matches("input,textarea")) return;
    if (node._rookCopy === undefined && node.nodeValue.includes("Rook")) node._rookCopy=node.nodeValue;
    if (node._rookCopy !== undefined) node.nodeValue=node._rookCopy.replaceAll("Rook's",`${name}'s`).replaceAll("Rook",name);
  });
  document.querySelectorAll("[aria-label],[title],[placeholder]").forEach((node)=>["aria-label","title","placeholder"].forEach((attr)=>{
    if (!node.hasAttribute(attr)) return; node._rookAttrs ||= {};
    if (node._rookAttrs[attr] === undefined && node.getAttribute(attr).includes("Rook")) node._rookAttrs[attr]=node.getAttribute(attr);
    if (node._rookAttrs[attr] !== undefined) node.setAttribute(attr,node._rookAttrs[attr].replaceAll("Rook's",`${name}'s`).replaceAll("Rook",name));
  }));
}
function applyProfileTheme(theme) {
  const root=document.documentElement;
  const map={ink:"--ink",paper:"--paper",accent:"--gold",secondary:"--teal",glow:"--ember"};
  Object.entries(map).forEach(([key,variable]) => theme[key] ? root.style.setProperty(variable,theme[key]) : root.style.removeProperty(variable));
  document.body.dataset.profileEffect=theme.effect || "none";
  const place=theme.space_name || "Den";
  document.querySelector(".den-mark h1").textContent = `${petName}'s ${place}`;
  const kicker=$("room-plaque-kicker"); if (kicker) kicker.textContent=`${petName}'s ${place}`;
  if (theme.ink) document.querySelector('meta[name="theme-color"]')?.setAttribute("content",theme.ink);
}
function switchProfile(id) {
  activeProfile=id; localStorage.setItem("monster-profile",id); document.cookie=`corvid_pet_profile=${encodeURIComponent(id)}; path=/; SameSite=Strict`;
  outsideOfferingsCache=null; photoCasesCache=null; dismissReply(); load();
}
function openMonsterCreator() { $("monster-creator").showModal(); }
function closeMonsterCreator() { $("monster-creator").close(); }
async function createMonster() {
  try {
    const speciesId=$("new-monster-species").value;
    const result=await api("profiles",{method:"POST",body:JSON.stringify({name:$("new-monster-name").value, species_id:speciesId, keeper_names:$("new-monster-keepers").value.split(",").map(x=>x.trim()).filter(Boolean), temperament:$("new-monster-temperament").value})});
    activeProfile=result.id; localStorage.setItem("monster-profile",activeProfile); document.cookie=`corvid_pet_profile=${encodeURIComponent(activeProfile)}; path=/; SameSite=Strict`;
    const face=$("new-monster-face").files[0];
    if (speciesId === "custom_monster" && face) {
      const slot=face.type.startsWith("video/") ? "idle" : "face";
      await api(`appearance/${slot}`,{method:"PUT",headers:{"Content-Type":face.type},body:face});
    }
    closeMonsterCreator(); outsideOfferingsCache=null; photoCasesCache=null; load();
  } catch(error) { alert(error.message); }
}
async function saveMonsterProfile() {
  const theme={}; ["ink","paper","accent","secondary","glow"].forEach(key=>theme[key]=$("theme-"+key).value);
  theme.effect=$("profile-effect").value; theme.space_name=$("profile-space-name").value;
  try {
    await api("profile",{method:"PUT",body:JSON.stringify({name:$("profile-name").value,keeper_names:$("profile-keepers").value.split(",").map(x=>x.trim()).filter(Boolean),theme})});
    showReply("This monster's name, people, and colors are theirs now."); load();
  } catch(error) { alert(error.message); }
}
function treasureMark(item) {
  if (item.treasured) return "♛";
  if (item.source.startsWith("gift_from_")) return "♡";
  if (item.source.startsWith("talk_from_")) return "❝";
  if (item.source === "found_word") return "✦";
  return "◇";
}
function treasureLabel(item) {
  if (item.treasured) return "Treasured by Rook";
  if (item.accepted) return "Accepted gift";
  if (item.source.startsWith("gift_from_"))
    return `Gift from ${sourceName(item.source.replace("gift_from_", ""))}`;
  if (item.source.startsWith("talk_from_"))
    return `Words kept from ${sourceName(item.source.replace("talk_from_", ""))}`;
  if (item.source === "found_word") return "A word Rook found shiny";
  if (item.source === "found_object") return "Found without adequate explanation";
  return "Kept in the Cabinet";
}
function renderNest(nest) {
  const items = [...nest.items]
    .sort((left, right) => right.collected_at - left.collected_at)
    .slice(0, 10);
  $("nest").innerHTML = items.length
    ? items
        .map(
          (item) =>
            `<button class="shelf-treasure" type="button" data-content="${escapeHTML(item.content)}" data-label="${escapeHTML(treasureLabel(item))}" data-mood="${escapeHTML(item.mood_when_found || "unknown")}" onclick="inspectTreasure(this)"><span aria-hidden="true">${treasureMark(item)}</span><strong>${escapeHTML(item.content)}</strong><small>${escapeHTML(treasureLabel(item))}</small></button>`,
        )
        .join("")
    : `<p class="cabinet-empty">A patient little shelf, waiting for its first shine.</p>`;
}
function inspectTreasure(item) {
  const mood = item.dataset.mood;
  showReply(
    `${item.dataset.label}. Rook kept “${item.dataset.content}”${mood && mood !== "unknown" ? ` while he was ${mood}` : ""}.`,
  );
}
function keeperNoteCard(note) {
  const author = sourceName(note.author);
  const recipient = sourceName(note.recipient);
  const marks = { pinned: "Pinned above the desk", cabinet: "Filed by Rook", delivered: `For ${recipient}` };
  return `<article class="keeper-note keeper-note-${escapeHTML(note.author)}"><header><span aria-hidden="true">${note.author === "jaclyn" ? "✧" : "☥"}</span><strong>${escapeHTML(author)}</strong><small>${escapeHTML(marks[note.rook_mark] || `For ${recipient}`)} · ${new Date(note.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small></header><p class="keeper-note-text">${escapeHTML(note.text)}</p>${note.rook_annotation ? `<em>Rook's margin: ${escapeHTML(note.rook_annotation)}</em>` : ""}</article>`;
}
function renderCaretakerNotes(notes) {
  $("keeper-note-count").textContent = notes.length
    ? `${notes.length} note${notes.length === 1 ? "" : "s"} kept`
    : "No notes waiting";
  $("keeper-notes-list").innerHTML = notes.length
    ? notes.slice(0, 4).map(keeperNoteCard).join("")
    : `<p class="keeper-notes-empty">The desk is clear. Rook is sitting on the blotting paper anyway.</p>`;
  const older = notes.slice(4);
  $("keeper-notes-archive").hidden = !older.length;
  $("keeper-notes-older").innerHTML = older.map(keeperNoteCard).join("");
}
async function leaveCaretakerNote() {
  const field = $("keeper-note-text");
  const button = $("keeper-note-submit");
  const text = field.value.trim();
  if (!text) return showReply("Give Ash at least one word to find.");
  button.disabled = true;
  button.textContent = "Giving it to Rook…";
  try {
    const result = await api("caretaker-notes", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    field.value = "";
    renderCaretakerNotes(result.notes);
    showReply(result.message);
    const activity = await api("activity");
    renderChronicle(activity);
  } catch (error) {
    showReply(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Pin it for Ash";
  }
}
function photoCaseCard(item, rulings) {
  return `<article class="photo-case"><img src="${item.image_data}" alt="${escapeHTML(item.name)}" /><div><h3>${escapeHTML(item.rook_name)}</h3><p>${escapeHTML(item.theory)}</p>${item.ruling ? `<strong>Ruling: ${escapeHTML(item.ruling)}</strong>` : `<button type="button" onclick="questionPhotoCase(${item.offering_id})">Question Rook</button><div class="photo-rulings">${rulings.map((r) => `<button type="button" onclick='rulePhotoCase(${item.offering_id},${JSON.stringify(r)})'>${escapeHTML(r)}</button>`).join("")}</div>`}</div></article>`;
}
function renderPhotoCases(cases) {
  $("schemes-badge").textContent = cases.unresolved.length || "";
  $("schemes-badge").hidden = !cases.unresolved.length;
  $("scheme-case-count").textContent =
    `${cases.unresolved.length} unresolved case${cases.unresolved.length === 1 ? "" : "s"}`;
  $("photo-cases-open").innerHTML = cases.unresolved.length
    ? cases.unresolved
        .map((item) => photoCaseCard(item, cases.rulings))
        .join("")
    : `<p class="case-empty">No unresolved photographs. Rook finds this administratively disappointing.</p>`;
  $("photo-cases-closed").innerHTML = cases.closed.length
    ? cases.closed.map((item) => photoCaseCard(item, [])).join("")
    : `<p>No rulings entered yet.</p>`;
}
async function questionPhotoCase(offeringId) {
  try {
    const result = await api("photo-cases/question", {
      method: "POST",
      body: JSON.stringify({ offering_id: offeringId }),
    });
    photoCasesCache = result.cases;
    renderPhotoCases(result.cases);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
async function rulePhotoCase(offeringId, ruling) {
  try {
    const result = await api("photo-cases/rule", {
      method: "POST",
      body: JSON.stringify({ offering_id: offeringId, ruling }),
    });
    photoCasesCache = result.cases;
    renderPhotoCases(result.cases);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
function renderMarket(market) {
  $("market-merchant").textContent = market.merchant;
  $("market-restock").textContent = market.rotation_note;
  $("market-balance").textContent = market.coin_balance;
  $("scheme-coin-count").textContent = `${market.coin_balance} coins available`;
  $("market-goal").innerHTML = market.coveted_relic
    ? `<div class="coveted-heading"><span><small>Rook covets</small><strong>${escapeHTML(market.coveted_relic.name)}</strong></span><b>${market.coveted_relic.coins.toLocaleString()} / ${market.coveted_relic.price.toLocaleString()}</b></div><div class="coveted-track"><i style="width:${market.coveted_relic.percent}%"></i></div><p>${escapeHTML(market.coveted_relic.rook_opinion)} ${market.coveted_relic.available_now ? "The fox has it behind the velvet rope now." : "It is not in the locked case this week, but Rook remembers."}</p>`
    : `<p class="market-goal-empty">Rook has not chosen a legendary obsession yet.</p>`;
  $("market-wares").innerHTML = market.wares.length
    ? market.wares
        .map(
          (item) =>
            `<article class="market-ware"><span aria-hidden="true">&#10022;</span><div><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.detail)}</p><small>${item.price} coins</small></div><button type="button" onclick="buyMarketItem('${item.id}')" ${!item.affordable ? "disabled" : ""}>${item.affordable ? "Buy from the fox" : "Need more coins"}</button></article>`,
        )
        .join("")
    : `<p>The cloth is bare. Rook has purchased every scrap of contraband and looks intolerably pleased.</p>`;
  $("market-relic").innerHTML = market.rare_ware
    ? `<article class="market-ware market-ware-rare"><span aria-hidden="true">&#10022;</span><div><small>Behind the velvet rope</small><h3>${escapeHTML(market.rare_ware.name)}</h3><p>${escapeHTML(market.rare_ware.detail)}</p><em>${escapeHTML(market.rare_ware.rook_opinion)}</em><strong>${market.rare_ware.price.toLocaleString()} coins</strong></div><div class="relic-actions"><button type="button" onclick="covetMarketItem('${market.rare_ware.id}')" ${market.rare_ware.coveted ? "disabled" : ""}>${market.rare_ware.coveted ? "Rook covets this" : "Covet this relic"}</button><button type="button" onclick="buyMarketItem('${market.rare_ware.id}')" ${!market.rare_ware.affordable ? "disabled" : ""}>${market.rare_ware.affordable ? "Claim the relic" : "Keep hoarding"}</button></div></article>`
    : `<p class="market-relic-empty">Rook owns every relic the fox was prepared to admit existed.</p>`;
  const ownedRelics = market.owned.filter((item) => item.kind === "relic");
  const ownedWares = market.owned.filter((item) => item.kind !== "relic");
  $("market-owned").innerHTML = market.owned.length
    ? `${ownedRelics.map((item) => `<article class="owned-relic"><span aria-hidden="true">&#10022;</span><div><small>Legendary relic</small><strong>${escapeHTML(item.name)}</strong><p>${escapeHTML(item.rook_opinion)}</p><em>${purchaseByline(item.purchase)}</em></div></article>`).join("")}${ownedWares.map((item) => `<div class="owned-ware"><span aria-hidden="true">&#10022;</span><div><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.detail)}</small><em>${purchaseByline(item.purchase)}</em></div></div>`).join("")}`
    : `<p>Nothing purchased yet. The fox taps the empty cloth meaningfully.</p>`;
}
function sourceName(source) {
  return {
    mobile: "Jaclyn",
    jaclyn: "Jaclyn",
    ash: "Ash",
    chatgpt: "Ash",
    rook: "Rook",
    system: "The Den",
  }[String(source).toLowerCase()] || source;
}
function purchaseByline(purchase) {
  if (!purchase) return "Acquired before the fox began keeping receipts.";
  return `Acquired by ${sourceName(purchase.purchased_by)} · ${new Date(purchase.purchased_at).toLocaleDateString()}`;
}
async function covetMarketItem(itemId) {
  try {
    const result = await api("market/covet", {
      method: "POST",
      body: JSON.stringify({ item_id: itemId }),
    });
    renderMarket(result.market);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
async function buyMarketItem(itemId) {
  try {
    const result = await api("market/buy", {
      method: "POST",
      body: JSON.stringify({ item_id: itemId }),
    });
    renderMarket(result.market);
    renderFlightRecords(await api("shiny-flight"));
    showReply(result.message);
    chime("trade");
  } catch (e) {
    showReply(e.message);
  }
}
function renderFlightRecords(records) {
  $("flight-best").textContent = records.high_score;
  $("flight-bank").textContent = records.coin_balance ?? records.lifetime_coins;
}
function setFlightMode(mode) {
  if (!flightModes[mode] || flight?.running) return;
  flightMode = mode;
  localStorage.setItem("rook-flight-mode", mode);
  document
    .querySelectorAll("[data-flight-mode]")
    .forEach((button) =>
      button.classList.toggle("selected", button.dataset.flightMode === mode),
    );
  $("flight-status").textContent =
    mode === "featherlight"
      ? "Gentle lift, wide gaps, slower branches."
      : mode === "balanced"
        ? "A fair little challenge."
        : "Rook has chosen violence.";
}
function flightBackground() {
  return {
    ember: "#3b2020",
    rain: "#17242d",
    winter: "#454038",
    clearflame: "#3b2b11",
  }[document.body.dataset.denMood] || "#17242d";
}
function drawFlightIdle() {
  const canvas = $("flight-canvas"),
    x = canvas?.getContext("2d");
  if (!x) return;
  x.fillStyle = flightBackground();
  x.fillRect(0, 0, 320, 420);
  x.fillStyle = "#6f492f";
  x.fillRect(0, 0, 38, 142);
  x.fillRect(282, 270, 38, 150);
  x.fillStyle = "#e0b654";
  [
    [225, 110],
    [258, 190],
    [210, 285],
  ].forEach(([cx, cy]) => {
    x.beginPath();
    x.arc(cx, cy, 9, 0, Math.PI * 2);
    x.fill();
  });
  x.save();
  x.translate(110, 210);
  x.fillStyle = "#080b0e";
  x.beginPath();
  x.ellipse(0, 0, 24, 18, -0.15, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = "#d5a642";
  x.beginPath();
  x.moveTo(20, -4);
  x.lineTo(38, 1);
  x.lineTo(20, 6);
  x.fill();
  x.restore();
  x.textAlign = "center";
  x.fillStyle = "#ead9bd";
  x.font = "bold 22px Georgia";
  x.fillText("SHINY FLIGHT", 160, 55);
  x.font = "15px system-ui";
  x.fillStyle = "#c9ae82";
  x.fillText("Tap to fly. Steal the coins.", 160, 355);
  x.textAlign = "start";
}
function startShinyFlight() {
  if (flight?.running) return flapShinyFlight();
  const canvas = $("flight-canvas"),
    ctx = canvas.getContext("2d");
  flight = {
    y: 190,
    vy: 0,
    score: 0,
    coins: 0,
    frame: 0,
    obstacles: [],
    running: true,
    ctx,
    canvas,
    tuning: flightModes[flightMode],
  };
  $("flight-start").hidden = true;
  $("flight-status").textContent =
    "Tap! Rook requires lift and plausible deniability.";
  requestAnimationFrame(stepShinyFlight);
}
function handleFlightPointer(event) {
  if (event.pointerType === "touch") return;
  event.preventDefault();
  performFlightInput();
}
function handleFlightTouch(event) {
  event.preventDefault();
  if (event.touches.length === 1) performFlightInput();
}
function preventFlightGesture(event) {
  event.preventDefault();
}
function performFlightInput() {
  if (flight?.running) flapShinyFlight();
  else startShinyFlight();
}
function flapShinyFlight() {
  if (flight?.running) flight.vy = flight.tuning.flap;
}
function stepShinyFlight() {
  if (!flight?.running || flight.paused) return;
  const f = flight,
    c = f.canvas,
    x = f.ctx;
  f.frame++;
  f.vy += f.tuning.gravity;
  f.y += f.vy;
  if (f.frame % f.tuning.interval === 0)
    f.obstacles.push({
      x: 340,
      top: 55 + Math.random() * 190,
      gap: f.tuning.gap,
      passed: false,
      coin: true,
    });
  f.obstacles.forEach((o) => (o.x -= f.tuning.speed));
  f.obstacles = f.obstacles.filter((o) => o.x > -45);
  x.clearRect(0, 0, c.width, c.height);
  x.fillStyle = flightBackground();
  x.fillRect(0, 0, c.width, c.height);
  f.obstacles.forEach((o) => {
    x.fillStyle = "#8b5d38";
    x.fillRect(o.x, 0, 34, o.top);
    x.fillRect(o.x, o.top + o.gap, 34, c.height);
    if (o.coin) {
      x.beginPath();
      x.fillStyle = "#e0b654";
      x.arc(o.x + 17, o.top + o.gap / 2, 8, 0, Math.PI * 2);
      x.fill();
    }
    if (!o.passed && o.x + 34 < 68) {
      o.passed = true;
      f.score++;
    }
    if (o.coin && Math.hypot(o.x + 17 - 68, o.top + o.gap / 2 - f.y) < 22) {
      o.coin = false;
      f.coins++;
    }
  });
  x.save();
  x.translate(68, f.y);
  x.fillStyle = "#080b0e";
  x.beginPath();
  x.ellipse(0, 0, 17, 13, -0.15, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = "#d5a642";
  x.beginPath();
  x.moveTo(14, -3);
  x.lineTo(27, 1);
  x.lineTo(14, 4);
  x.fill();
  x.restore();
  x.fillStyle = "#ead9bd";
  x.font = "bold 16px system-ui";
  x.fillText(`Score ${f.score}   Coins ${f.coins}`, 12, 25);
  const hit =
    f.y < 0 ||
    f.y > c.height ||
    f.obstacles.some(
      (o) =>
        o.x < 85 &&
        o.x + 34 > 51 &&
        (f.y - 12 < o.top || f.y + 12 > o.top + o.gap),
    );
  if (hit) return endShinyFlight();
  requestAnimationFrame(stepShinyFlight);
}
async function endShinyFlight() {
  const result = { score: flight.score, coins: flight.coins };
  flight.running = false;
  $("flight-start").hidden = false;
  $("flight-start").textContent = "Fly again";
  try {
    const saved = await api("shiny-flight", {
      method: "POST",
      body: JSON.stringify(result),
    });
    renderFlightRecords(saved);
    $("flight-status").textContent = saved.message;
    showReply(saved.message);
  } catch (e) {
    $("flight-status").textContent = e.message;
  }
}
function renderTug(tug, comment = "Rook has the rope and several opinions.") {
  $("jaclyn-wins").textContent = tug.jaclyn_wins;
  $("ash-wins").textContent = tug.ash_wins;
  $("tug-round").textContent = `Round ${tug.round}`;
  $("tug-comment").textContent =
    comment === "Rook has the rope and several opinions." && tug.position
      ? `${tug.position < 0 ? "Jaclyn" : "Ash"} leads by ${Math.abs(tug.position)} pull${Math.abs(tug.position) === 1 ? "" : "s"}.`
      : comment;
  $("tug-knot").style.left =
    `${((tug.position + tug.goal) / (tug.goal * 2)) * 100}%`;
}
function renderCrookedDice(game) {
  $("dice-jaclyn-wins").textContent = game.jaclyn_wins;
  $("dice-ash-wins").textContent = game.ash_wins;
  $("dice-pushes").textContent = game.pushes;
  $("dice-round").textContent = `Round ${game.round}`;
  $("dice-message").textContent =
    game.message || "The dice wait beneath Rook's left foot.";
  $("dice-result").textContent = game.dice
    ? `${game.dice[0]} + ${game.dice[1]} = ${game.total}`
    : "? + ?";
  $("dice-open-controls").hidden = ["open", "ready"].includes(game.status);
  $("dice-accept").hidden = !(
    game.status === "open" && game.opener === "ash"
  );
  $("dice-waiting").hidden = !(
    game.status === "open" && game.opener === "jaclyn"
  );
  $("dice-roll").hidden = game.status !== "ready";
  $("dice-sync").textContent = `Server status: ${game.status}. Checked ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}.`;
  $("dice-stake-view").textContent = game.stake
    ? `Stake: ${game.stake}`
    : "Pride is sufficient collateral.";
  $("dice-history").innerHTML = game.history.length
    ? game.history
        .map(
          (round) =>
            `<div class="dice-history-item"><strong>Round ${round.round}: ${round.total}</strong><span>${escapeHTML(round.message)}</span>${round.stake ? `<small>Stake: ${escapeHTML(round.stake)}</small>` : ""}</div>`,
        )
        .join("")
    : `<p>No prior rolls. Rook claims this means his record is spotless.</p>`;
}
async function refreshCrookedDice(showConfirmation = false) {
  const button = $("dice-refresh");
  if (button) {
    button.disabled = true;
    button.textContent = "Refreshing…";
  }
  try {
    const game = await api("crooked-dice");
    renderCrookedDice(game);
    if (showConfirmation)
      showReply(`Rook checked the table. Its server status is ${game.status}.`);
  } catch (e) {
    $("dice-sync").textContent = `Refresh failed: ${e.message}`;
    if (showConfirmation) showReply(e.message);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Refresh the dice table";
    }
  }
}
async function openCrookedDice(side) {
  try {
    const result = await api("crooked-dice/open", {
      method: "POST",
      body: JSON.stringify({ side, stake: $("dice-stake").value }),
    });
    renderCrookedDice(result.odds);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
async function acceptCrookedDice() {
  try {
    const result = await api("crooked-dice/accept", { method: "POST", body: "{}" });
    renderCrookedDice(result.odds);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
async function rollCrookedDice() {
  try {
    const result = await api("crooked-dice/roll", { method: "POST", body: "{}" });
    renderCrookedDice(result.odds);
    showReply(result.message);
    chime("play");
  } catch (e) {
    showReply(e.message);
  }
}
function renderEvidenceCase(caseState) {
  $("case-special-label").textContent =
    caseState.status === "closed"
      ? "Archived Special Mystery"
      : "Active Mystery";
  $("special-case").open = caseState.status !== "closed";
  $("case-title").textContent = caseState.title;
  $("case-theory").textContent = caseState.theory;
  $("case-evidence").innerHTML = caseState.evidence.length
    ? caseState.evidence
        .map(
          (item) =>
            `<figure><img src="${item.image_data}" alt="${escapeHTML(item.name)}" /><figcaption>${escapeHTML(item.rook_name)}</figcaption></figure>`,
        )
        .join("")
    : `<p class="case-empty">No evidence pinned. Visit the Cabinet and present a relic.</p>`;
  $("case-question").hidden = caseState.status === "closed";
  $("case-rulings").innerHTML = caseState.rulings
    .map(
      (ruling) =>
        `<button type="button" onclick='ruleCase(${JSON.stringify(ruling)})'>Rule: ${escapeHTML(ruling)}</button>`,
    )
    .join("");
}
async function questionCase() {
  try {
    const result = await api("evidence-case/question", {
      method: "POST",
      body: "{}",
    });
    renderEvidenceCase(result.case);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
async function presentEvidence(offeringId) {
  try {
    const result = await api("evidence-case/present", {
      method: "POST",
      body: JSON.stringify({ offering_id: offeringId }),
    });
    renderEvidenceCase(result.case);
    showReply(result.message);
    openDenRoom("schemes");
    showSchemeGroup("cases");
  } catch (e) {
    showReply(e.message);
  }
}
async function ruleCase(ruling) {
  try {
    const result = await api("evidence-case/rule", {
      method: "POST",
      body: JSON.stringify({ ruling }),
    });
    renderEvidenceCase(result.case);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
async function pullTug(actor) {
  try {
    const result = await api("tug-of-war/pull", {
      method: "POST",
      body: JSON.stringify({ actor }),
    });
    renderTug(result.tug, result.message);
    showReply(result.message);
    chime("play");
  } catch (e) {
    showReply(e.message);
  }
}
async function prepareOutsidePhoto(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/"))
    return showReply("Rook requires an image, not mysterious paperwork.");
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    preparedOutsidePhoto = canvas.toDataURL("image/webp", 0.72);
    if (!preparedOutsidePhoto.startsWith("data:image/webp;base64,"))
      preparedOutsidePhoto = canvas.toDataURL("image/jpeg", 0.72);
    if (preparedOutsidePhoto.length > 1400000)
      preparedOutsidePhoto = canvas.toDataURL("image/jpeg", 0.52);
    bitmap.close();
    if (
      !preparedOutsidePhoto.startsWith("data:image/webp;base64,") &&
      !preparedOutsidePhoto.startsWith("data:image/jpeg;base64,")
    )
      throw Error(
        "Your phone could not prepare that photo. Try choosing a screenshot of it instead.",
      );
    if (preparedOutsidePhoto.length > 1400000)
      throw Error("That photograph stayed too large. Try a simpler crop.");
    $("outside-preview").src = preparedOutsidePhoto;
    $("outside-preview").hidden = false;
    $("outside-photo-label").textContent = "Photograph ready for inspection";
    $("outside-submit").disabled = false;
  } catch (e) {
    showReply(e.message || "Rook could not inspect that photograph.");
  }
}
async function submitOutsideOffering() {
  try {
    if (!preparedOutsidePhoto) throw Error("Choose a photograph first.");
    const result = await api("outside-offerings", {
      method: "POST",
      body: JSON.stringify({
        name: $("outside-name").value,
        note: $("outside-note").value,
        image_data: preparedOutsidePhoto,
      }),
    });
    showReply(result.message);
    preparedOutsidePhoto = "";
    $("outside-photo").value = "";
    $("outside-name").value = "";
    $("outside-note").value = "";
    $("outside-preview").hidden = true;
    $("outside-submit").disabled = true;
    $("outside-photo-label").textContent = "Choose or take a photograph";
    const [offerings, photoCases, evidenceCase] = await Promise.all([
      api("outside-offerings"),
      api("photo-cases"),
      api("evidence-case"),
    ]);
    outsideOfferingsCache = offerings;
    photoCasesCache = photoCases;
    renderOutsideOfferings(offerings, evidenceCase);
    renderPhotoCases(photoCases);
    showReply(
      `${result.message} The photograph has been filed under Unresolved Evidence.`,
    );
    load();
  } catch (e) {
    showReply(e.message);
  }
}
function renderOutsideOfferings(offerings, evidenceCase = null) {
  $("outside-photo-count").textContent = offerings.length
    ? `${offerings.length} photograph${offerings.length === 1 ? "" : "s"} kept`
    : "No photographs yet";
  const pinned = new Set((evidenceCase?.evidence || []).map((item) => item.id));
  $("outside-collection").innerHTML = offerings.length
    ? offerings
        .map(
          (item) =>
            `<article class="outside-relic"><img src="${item.image_data}" alt="${escapeHTML(item.name)}" /><div><small>Rook named it</small><h3>${escapeHTML(item.rook_name)}</h3><p>${escapeHTML(item.verdict)}</p>${item.note ? `<em>${escapeHTML(item.note)}</em>` : ""}${evidenceCase?.status === "investigating" ? `<button type="button" onclick="presentEvidence(${item.id})" ${pinned.has(item.id) ? "disabled" : ""}>${pinned.has(item.id) ? "Pinned as evidence" : "Present as evidence"}</button>` : ""}</div></article>`,
        )
        .join("")
    : `<p class="outside-empty">No outside-world relics yet. Rook is prepared to judge the first.</p>`;
}
function nestWaitLabel(egg) {
  if (egg.stage === "hatched") return "Safely hatched";
  if (egg.stage === "ready") return "The shell is ready";
  return {
    warming: "Rook keeps it close. He refuses to predict a date.",
    stirring: "Something moved inside. Rook denies hearing it first.",
    cracking: "A hairline crack! Rook has cancelled every other appointment.",
  }[egg.stage] || "Rook is listening to the shell.";
}
function renderNesting(nesting) {
  const active = nesting.active_count || 0;
  activeEggCount = active;
  const ready = nesting.eggs.filter((egg) => egg.stage === "ready").length;
  $("nest-capacity").textContent = active
    ? `${active} of 3 warm places occupied${ready ? ` · ${ready} shell${ready === 1 ? "" : "s"} ready` : ""}`
    : "The nest is warm and waiting for its first egg.";
  $("nest-badge").hidden = ready === 0;
  $("nest-badge").textContent = ready ? String(ready) : "";
  $("nest-submit").disabled = !preparedNestPhoto || active >= 3;
  $("nest-eggs").innerHTML = nesting.eggs.length
    ? nesting.eggs.map((egg) => {
        const creature = egg.creature;
        return `<article class="nest-egg nest-egg--${escapeHTML(egg.stage)}">
          <img src="${egg.image_data}" alt="Egg gifted by ${escapeHTML(egg.gift_from)}" />
          <div class="nest-egg-story">
            <small class="nest-stage">${escapeHTML(egg.stage)}</small>
            <h3>${creature ? `${escapeHTML(creature.mark)} ${escapeHTML(creature.name)}` : "An egg under Rook's wing"}</h3>
            <p class="nest-giver">Gifted by ${escapeHTML(egg.gift_from)}</p>
            ${egg.note ? `<p>${escapeHTML(egg.note)}</p>` : ""}
            ${creature ? `<p>${escapeHTML(creature.description)}</p><blockquote>${escapeHTML(creature.rook_says)}</blockquote>` : `<p>${escapeHTML(nestWaitLabel(egg))}</p><div class="nest-progress" aria-label="Hatching progress"><i style="width:${Math.round(egg.progress * 100)}%"></i></div>`}
            ${egg.stage === "ready" ? `<button type="button" onclick="welcomeHatchling(${egg.id})">Welcome the hatchling</button>` : ""}
          </div>
        </article>`;
      }).join("")
    : `<p class="nest-empty">Rook has constructed a lavish nest for an egg nobody has given us yet. He calls this foresight.</p>`;
}
async function prepareNestPhoto(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) return showReply("Rook needs a photograph of the egg.");
  preparedNestPhoto = "";
  $("nest-submit").disabled = true;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.72, 0.56, 0.4]) {
        const webp = canvas.toDataURL("image/webp", quality);
        const candidate = webp.startsWith("data:image/webp;base64,") ? webp : canvas.toDataURL("image/jpeg", quality);
        if (candidate.length <= 600000) {
          preparedNestPhoto = candidate;
          break;
        }
      }
    } finally {
      bitmap.close();
    }
    if (!preparedNestPhoto) throw Error("That photograph is still too large. Try a closer crop of the egg.");
    $("nest-preview").src = preparedNestPhoto;
    $("nest-preview").hidden = false;
    $("nest-submit").disabled = activeEggCount >= 3;
  } catch (e) {
    showReply(e.message || "The photograph could not be prepared.");
  }
}
async function submitNestEgg() {
  try {
    if (!preparedNestPhoto) throw Error("Choose an egg photograph first.");
    const result = await api("nesting", {
      method: "POST",
      body: JSON.stringify({
        gift_from: $("nest-gift-from").value,
        note: $("nest-note").value,
        image_data: preparedNestPhoto,
      }),
    });
    preparedNestPhoto = "";
    $("nest-photo").value = "";
    $("nest-gift-from").value = "";
    $("nest-note").value = "";
    $("nest-preview").hidden = true;
    $("nest-submit").disabled = true;
    showReply(result.message);
    renderNesting(await api("nesting"));
  } catch (e) {
    showReply(e.message);
  }
}
async function welcomeHatchling(eggId) {
  try {
    const result = await api(`nesting/${eggId}/hatch`, { method: "POST" });
    showReply(result.message);
    chime("play");
    renderNesting(await api("nesting"));
  } catch (e) {
    showReply(e.message);
  }
}
function rookWhereabouts(p) {
  const places = {
    neutral: "Rook is changing rooms without filing the proper paperwork.",
    content: "Rook is polishing something he refuses to identify.",
    calm: "Rook is settled high above the candlelight.",
    curious: "Rook is rifling through the Cabinet.",
    restless: "Rook is prowling beneath the Scheming Table.",
    lonely: "Rook is waiting beside the locket.",
    exhausted: "Rook is asleep above the Chronicle Desk.",
    drowsy: "Rook is pretending not to nap above the Chronicle Desk.",
    ravenous: "Rook is auditing the offering bowl.",
    agitated: "Rook is rearranging the evidence very loudly.",
    wary: "Rook is watching the doorway from the highest perch.",
  };
  return places[p?.mood] || `${p?.name || "Rook"} is somewhere nearby, being suspicious.`;
}
function render(p) {
  latestPet = p;
  renderWeather(p.den_mood || "seasonal");
  $("name").textContent = p.name;
  $("mood").textContent = p.mood;
  $("behavior").textContent = p.behavior;
  $("mini-rook-state").textContent = rookWhereabouts(p);
  const details = {
    content: "A coin catches the candlelight.",
    calm: "His feathers have settled soft and sleek.",
    curious: "One bright eye is considering trouble.",
    restless: "The perch is not quite enough room for him.",
    lonely: "He is listening for you.",
    exhausted: "A tiny yawn is imminent.",
    ravenous: "The beak has opinions about snacks.",
    agitated: "Feathers askew. Dignity offended.",
    wary: "He is watching. Obviously.",
  };
  const detail = details[p.mood] || "A small star glints near his wing.";
  $("portrait").dataset.mood = p.mood;
  $("portrait-detail").textContent = detail;
  $("portrait").setAttribute(
    "aria-label",
    `Give ${p.name} a gentle touch. ${detail}`,
  );
  const readings = [
    ["Fullness", 1 - p.drives.hunger],
    ["Rested", p.drives.energy],
    ["Contentment", p.drives.happiness],
    ["Calm", 1 - p.drives.stress],
    ["Curiosity", p.drives.curiosity],
    ["Trust", p.drives.trust],
    ["Companionship", 1 - p.drives.loneliness],
    ["Engagement", 1 - p.drives.boredom],
    ["Ease", 1 - p.drives.wariness],
  ];
  $("meters").innerHTML = readings
    .map(
      ([label, value]) =>
        `<div class="meter">${label}<div class="bar"><i style="width:${Math.round(Math.max(0, Math.min(1, value)) * 100)}%"></i></div></div>`,
    )
    .join("");
}
function openDenRoom(room, updateHash = true) {
  if (!denRooms.has(room)) room = "perch";
  const changed = currentRoom && currentRoom !== room;
  currentRoom = room;
  document.body.dataset.denRoom = room;
  const plaque = roomPlaques[room];
  $("room-plaque-mark").textContent = plaque[0];
  $("room-plaque-title").textContent = plaque[1];
  $("room-plaque-detail").textContent = plaque[2];
  document.querySelectorAll("[data-den-room]").forEach((section) => {
    section.hidden = section.dataset.denRoom !== room;
  });
  document.querySelectorAll("[data-room-target]").forEach((button) => {
    const active = button.dataset.roomTarget === room;
    button.classList.toggle("selected", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  $("mini-perch").hidden = room === "perch";
  if (room === "nest" && changed)
    api("nesting").then(renderNesting).catch((error) => showReply(error.message));
  if (latestPet) $("mini-rook-state").textContent = rookWhereabouts(latestPet);
  if (room === "schemes") showSchemeGroup(schemeGroup, false);
  if (flight?.running) {
    const wasPaused = flight.paused;
    flight.paused = room !== "schemes" || document.hidden;
    if (wasPaused && !flight.paused) requestAnimationFrame(stepShinyFlight);
  }
  const rookVideo = $("rook-video");
  if (rookVideo) {
    if (
      room === "perch" &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      rookVideo.play().catch(() => {});
    else rookVideo.pause();
  }
  if (updateHash) history.replaceState(null, "", `#${room}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (changed && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.body.classList.remove("room-arriving");
    void $("room-veil").offsetWidth;
    document.body.classList.add("room-arriving");
    setTimeout(() => document.body.classList.remove("room-arriving"), 520);
  }
}
function showSchemeGroup(group, remember = true) {
  const groups = new Set(["preoccupation", "games", "cases", "flight"]);
  if (!groups.has(group)) group = "preoccupation";
  schemeGroup = group;
  if (remember) localStorage.setItem("rook-scheme-group", group);
  document.querySelectorAll("[data-scheme-group]").forEach((section) => {
    section.hidden =
      section.dataset.schemeGroup !== group ||
      (section.id === "ritual" && !$("ritual-title").textContent);
  });
  document.querySelectorAll("[data-scheme-target]").forEach((button) => {
    const selected = button.dataset.schemeTarget === group;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", selected ? "true" : "false");
  });
}
function roomFromHash() {
  const room = location.hash.slice(1);
  return denRooms.has(room) ? room : "perch";
}
function renderWeather(mood) {
  const seasonal = [
    "winter",
    "winter",
    "rain",
    "rain",
    "clearflame",
    "clearflame",
    "clearflame",
    "clearflame",
    "ember",
    "ember",
    "ember",
    "winter",
  ];
  const active = mood === "seasonal" ? seasonal[new Date().getMonth()] : mood;
  document.body.dataset.denMood = active;
  const choices = [
    ["seasonal", "Follow the year"],
    ["rain", "Rain-dark"],
    ["ember", "Emberfall"],
    ["winter", "Candlewinter"],
    ["clearflame", "Clearflame"],
  ];
  $("weather-choices").innerHTML = choices
    .map(
      ([value, label]) =>
        `<button class="${mood === value ? "selected" : ""}" type="button" onclick="setDenMood('${value}')">${label}</button>`,
    )
    .join("");
}
async function setDenMood(mood) {
  try {
    const pet = await api("den/mood", {
      method: "POST",
      body: JSON.stringify({ mood }),
    });
    render(pet);
    showReply(
      `The Den has settled into ${mood === "seasonal" ? "the turning year" : mood}.`,
    );
    load();
  } catch (e) {
    showReply(e.message);
  }
}
async function act(kind, body = {}) {
  try {
    if (soundsOn) primeSound();
    if (["feed", "play", "gift", "trade"].includes(kind)) playBird();
    if (["talk", "gift", "trade"].includes(kind) && !body.text.trim())
      throw Error("Give the pet a few words first.");
    const d = await api("actions/" + kind, {
      method: "POST",
      body: JSON.stringify(body),
    });
    chime(kind);
    showReply(d.message);
    render(d.pet);
    load();
  } catch (e) {
    showReply(e.message);
  }
}
function renderRitual(ritual) {
  $("ritual").hidden = false;
  $("ritual-title").textContent = ritual.title;
  $("ritual-detail").textContent = ritual.detail;
  $("ritual-button").textContent = ritual.button;
  $("ritual-button").onclick = () =>
    act("play", { play_type: ritual.play_type });
}
function renderRookThread(thread) {
  $("thread-title").textContent = thread.title;
  $("thread-detail").textContent = thread.detail;
  $("thread-request").textContent = thread.request;
  $("thread-progress").textContent = thread.completed
    ? "Case closed"
    : `Clue ${thread.stage + 1} of ${thread.total_stages}`;
  $("thread-updated-by").textContent = thread.updated_by
    ? `Last advanced by ${thread.updated_by}.`
    : "Rook opened this case himself.";
  $("rook-thread").classList.toggle("completed", thread.completed);
  $("thread-nudge").hidden = !thread.completed;
  $("thread-history").innerHTML = thread.history.length
    ? [...thread.history]
        .reverse()
        .map(
          (item) =>
            `<div class="thread-history-item"><strong>${escapeHTML(item.title)}</strong><small>Closed by ${escapeHTML(item.completed_by || "Rook")}.</small></div>`,
        )
        .join("")
    : `<p>No closed preoccupations yet.</p>`;
  if (thread.completed && thread.available_at) {
    const next = new Date(thread.available_at * 1000);
    $("thread-request").textContent = `${thread.request} Another preoccupation should emerge around ${next.toLocaleDateString(undefined, { month: "short", day: "numeric" })}.`;
  }
}
async function nudgeRookThread() {
  try {
    const result = await api("rook-thread/nudge", { method: "POST", body: "{}" });
    renderRookThread(result.thread);
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  }
}
function renderAwayEvent(event) {
  $("away-event").hidden = !event;
  if (!event) return;
  $("away-title").textContent = event.title;
  $("away-detail").textContent = event.detail;
}
async function dismissAwayEvent() {
  try {
    await api("away-event/acknowledge", { method: "POST", body: "{}" });
    $("away-event").hidden = true;
  } catch (e) {
    showReply(e.message);
  }
}
function urlBase64ToBytes(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}
async function refreshNotificationButton() {
  const button = $("notification-toggle");
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    button.hidden = true;
    return;
  }
  const config = await api("push/config");
  if (!config.enabled) {
    button.textContent = "Rook's notes need one last key";
    button.disabled = true;
    return;
  }
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    await api("push/subscribe", {
      method: "POST",
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    });
  }
  button.disabled = false;
  button.textContent = subscription
    ? "Stop Rook's phone notes"
    : "Let Rook send a rare note";
  $("notification-test").hidden = !subscription;
}
async function testNotifications() {
  const button = $("notification-test");
  button.disabled = true;
  button.textContent = "Rook is composing…";
  try {
    const result = await api("push/test", { method: "POST", body: "{}" });
    showReply(result.message);
  } catch (e) {
    showReply(e.message);
  } finally {
    button.disabled = false;
    button.textContent = "Send a test note now";
  }
}
async function toggleNotifications() {
  const button = $("notification-toggle");
  button.disabled = true;
  button.textContent = "Asking your phone\u2026";
  try {
    const config = await api("push/config");
    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      await api("push/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ endpoint: existing.endpoint }),
      });
      await existing.unsubscribe();
      showReply("Rook will keep his updates inside the Den.");
    } else {
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        throw Error("Notifications stayed closed. Rook will not pester you.");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToBytes(config.public_key),
      });
      await api("push/subscribe", {
        method: "POST",
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      showReply("Rook may now send a rare note when something matters.");
    }
    await refreshNotificationButton();
  } catch (e) {
    showReply(e.message);
    await refreshNotificationButton().catch(() => {
      button.disabled = false;
      button.textContent = "Try Rook's phone note again";
    });
  }
}
function showReply(message) {
  $("reply").textContent = message;
  $("rook-response-text").textContent = message;
  $("rook-response").hidden = false;
  clearTimeout(replyTimer);
  replyTimer = setTimeout(dismissReply, 9000);
}
function dismissReply() {
  clearTimeout(replyTimer);
  $("rook-response").hidden = true;
}
function renderMemories(memories) {
  $("memory-opinion").textContent = memories.opinion;
  const shelf = [];
  if (memories.recent)
    shelf.push(
      `<div class="memory"><span>Most recent little thing</span><strong>${escapeHTML(memories.recent.label)}${memories.recent.mood ? ` Rook was ${escapeHTML(memories.recent.mood)}.` : ""}</strong></div>`,
    );
  if (memories.favorite_game)
    shelf.push(
      `<div class="memory"><span>Favorite mischief</span><strong>${escapeHTML(memories.favorite_game)}</strong></div>`,
    );
  if (memories.words.length)
    shelf.push(
      `<div class="memory"><span>Words he kept</span><strong>${memories.words.map((word) => `“${escapeHTML(word)}”`).join(" · ")}</strong></div>`,
    );
  if (memories.treasures.length)
    shelf.push(
      `<div class="memory"><span>Most treasured</span><strong>${memories.treasures.map(escapeHTML).join(" · ")}</strong></div>`,
    );
  if (memories.moments.length)
    shelf.push(
      `<div class="memory"><span>Little milestones</span><strong>${memories.moments.map(escapeHTML).join(" · ")}</strong></div>`,
    );
  $("memory-shelf").innerHTML = shelf.length
    ? shelf.join("")
    : `<div class="memory empty-memory"><span>The shelf is waiting</span><strong>Give Rook words, gifts, and small adventures to keep.</strong></div>`;
}
async function openLocket() {
  try {
    if (soundsOn) primeSound();
    if (soundsOn) playBird();
    const note = await api("locket-note");
    $("locket-text").textContent = `“${note.text}”`;
    $("locket-note").showModal();
    chime("talk");
  } catch (e) {
    showReply(e.message);
  }
}
function closeLocket() {
  $("locket-note").close();
}
function renderChronicle(entries) {
  const meaningfulEntries = entries.filter(
    (entry) => entry.action !== "lifecycle_tick",
  );
  $("activity").innerHTML =
    renderChronicleGroups(meaningfulEntries.slice(0, 6)) ||
    `<div class="log">The ink is resting. Rook is waiting for something worth recording.</div>`;
  $("activity-archive").innerHTML =
    renderChronicleGroups(meaningfulEntries.slice(6)) ||
    `<div class="log">The older pages are still waiting for ink.</div>`;
}
function renderChronicleGroups(entries) {
  const groups = entries.reduce((result, entry) => {
    const day = new Date(entry.at).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
    (result[day] ||= []).push(entry);
    return result;
  }, {});
  return Object.entries(groups)
    .map(
      ([day, notes]) =>
        `<div class="chronicle-day">${day}</div>${notes.map((note) => `<div class="log chronicle-${escapeHTML(String(note.source).toLowerCase())}">${escapeHTML(note.summary)}<br><small><i aria-hidden="true"></i>${escapeHTML(sourceName(note.source))} · ${new Date(note.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small></div>`).join("")}`,
    )
    .join("");
}
function toggleSound() {
  soundsOn = !soundsOn;
  localStorage.setItem("rook-sounds", soundsOn ? "on" : "off");
  $("sound-toggle").setAttribute("aria-pressed", soundsOn);
  $("sound-toggle").title = soundsOn
    ? "Turn Den sounds off"
    : "Turn Den sounds on";
  $("sound-toggle").textContent = soundsOn ? "♪" : "♩";
  if (soundsOn) {
    primeSound();
    chime("pet");
  }
}
function primeSound() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return false;
  audioContext ||= new Context();
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext.state !== "closed";
}
function chime(kind) {
  if (!soundsOn || !primeSound()) return;
  const ctx = audioContext,
    osc = ctx.createOscillator(),
    gain = ctx.createGain();
  const notes = {
    feed: 523,
    pet: 659,
    play: 784,
    talk: 587,
    gift: 698,
    trade: 440,
  };
  osc.frequency.setValueAtTime(notes[kind] || 587, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(
    (notes[kind] || 587) * 1.18,
    ctx.currentTime + 0.12,
  );
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.25);
}
function playBird() {
  if (!soundsOn || Date.now() - lastBirdSound < 850) return;
  const bird = $("rook-caw");
  if (!bird) return;
  lastBirdSound = Date.now();
  bird.pause();
  bird.currentTime = 0;
  bird.volume = 0.16;
  bird
    .play()
    .then(() => setTimeout(() => bird.pause(), 1450))
    .catch(() => {});
}
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .then((registration) => registration.update())
    .catch(() => {});
window.addEventListener("DOMContentLoaded", () => {
  document.cookie=`corvid_pet_profile=${encodeURIComponent(activeProfile)}; path=/; SameSite=Strict`;
  const signIn = $("den-login-submit");
  if (signIn) {
    signIn.addEventListener("click", login);
    signIn.disabled = false;
  }
  csrf = cookie("corvid_csrf");
  $("sound-toggle").setAttribute("aria-pressed", soundsOn);
  $("sound-toggle").textContent = soundsOn ? "♪" : "♩";
  $("sound-toggle").title = soundsOn
    ? "Turn Den sounds off"
    : "Turn Den sounds on";
  const rookVideo = $("rook-video");
  if (rookVideo) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      rookVideo.pause();
  }
  const flightStage = document.querySelector(".flight-stage");
  flightStage.addEventListener("touchstart", handleFlightTouch, {
    passive: false,
  });
  flightStage.addEventListener("touchmove", preventFlightGesture, {
    passive: false,
  });
  flightStage.addEventListener("gesturestart", preventFlightGesture, {
    passive: false,
  });
  flightStage.addEventListener("gesturechange", preventFlightGesture, {
    passive: false,
  });
  drawFlightIdle();
  setFlightMode(flightMode);
  openDenRoom(roomFromHash(), false);
  refreshNotificationButton().catch(() => {});
  load();
});
window.addEventListener("hashchange", () => openDenRoom(roomFromHash(), false));
document.addEventListener("visibilitychange", () => {
  if (flight?.running) {
    flight.paused = document.hidden || roomFromHash() !== "schemes";
    if (!flight.paused) requestAnimationFrame(stepShinyFlight);
  }
  if (!document.hidden && !$("pet").hidden) {
    outsideOfferingsCache = null;
    photoCasesCache = null;
    load();
  }
});

// --- The pet's own look (keeper uploads) ---------------------------------
const LOOK_EXT_TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", wav: "audio/wav" };
let lookDefaults = null;
function rememberLookDefaults() {
  if (lookDefaults) return;
  const video = $("rook-video");
  const bird = $("rook-caw");
  lookDefaults = {
    videoSrc: video?.getAttribute("src") || "",
    poster: video?.getAttribute("poster") || "",
    birdSrc: bird?.getAttribute("src") || "",
  };
}
function setLookState(kind, info, fallback) {
  const el = $(`look-${kind}-state`);
  if (el) el.textContent = info ? `Yours · ${(info.size / 1024 / 1024).toFixed(1)} MB` : fallback;
}
function applyAppearance(look) {
  rememberLookDefaults();
  const video = $("rook-video");
  const bird = $("rook-caw");
  if (video) {
    const poster = look.face?.url || lookDefaults.poster;
    if (poster) video.setAttribute("poster", poster);
    const src = look.idle?.url || (look.face ? "" : lookDefaults.videoSrc);
    if ((video.getAttribute("src") || "") !== src) {
      if (src) video.setAttribute("src", src);
      else video.removeAttribute("src");
      video.load();
      if (src) video.play().catch(() => {});
    }
  }
  if (bird) {
    if (look.call) bird.setAttribute("src", look.call.url);
    else if (lookDefaults.birdSrc) bird.setAttribute("src", lookDefaults.birdSrc);
    else bird.removeAttribute("src");
    bird.load();
  }
  if (look.wallpaper?.url) document.body.style.setProperty("--room-wallpaper",`url("${look.wallpaper.url}")`);
  else document.body.style.removeProperty("--room-wallpaper");
  setLookState("face", look.face, "Using the Den's art");
  setLookState("idle", look.idle, "Using the Den's art");
  setLookState("call", look.call, "Using the Den's sound");
  setLookState("wallpaper", look.wallpaper, "Using the Den's room");
}
async function loadAppearance() {
  try {
    applyAppearance(await api("appearance"));
  } catch (e) {
    /* the Den's own art stays */
  }
}
async function uploadLook(kind, input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const type = file.type || LOOK_EXT_TYPES[ext] || "application/octet-stream";
  const state = $(`look-${kind}-state`);
  if (state) state.textContent = "Uploading…";
  try {
    csrf = cookie("corvid_csrf") || csrf;
    const r = await fetch("/api/appearance/" + kind, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": type, "X-CSRF-Token": csrf, "X-Pet-Profile": activeProfile },
      body: file,
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.detail || "That upload did not take.");
    applyAppearance(d);
  } catch (e) {
    alert(e.message);
    loadAppearance();
  } finally {
    input.value = "";
  }
}
async function clearLook(kind) {
  try {
    applyAppearance(await api("appearance/" + kind, { method: "DELETE" }));
  } catch (e) {
    alert(e.message);
  }
}
