(() => {
  const WEIGHTS = [
    ["loft", "Character (loft / classic NY building)", 18, "Character"],
    ["laundry", "In-unit washer/dryer", 15, "Laundry"],
    ["light", "Brightness & windows", 13, "Light"],
    ["space", "Space (size, ceilings, windows)", 12, "Space"],
    ["proximity", "Near your favorite buildings", 10, "Near favs"],
    ["cats", "Cat compatibility (3 cats)", 10, "Cats"],
    ["price", "Price & value", 10, "Price"],
    ["bedroom", "True bedroom usability", 6, "Bedroom"],
    ["location", "Preferred location", 3, "Location"],
    ["amenities", "Amenities & convenience", 3, "Amenities"],
  ];
  const ACTIVE = new Set(["Available", "Status Unverified"]);
  const ARCHIVED = new Set(["Rented", "In Contract", "Delisted"]);
  const STATUS_CLASS = {
    "Available": "s-available", "Status Unverified": "s-unverified",
    "Rented": "s-rented", "In Contract": "s-contract", "Delisted": "s-delisted",
  };

  let inv = { listings: [] };
  const state = { borough: "Manhattan", category: "loft", q: "", laundry: "", status: "", maxRent: "", beds: "", cats: "", saved: "", sort: "score", dir: -1, open: null };

  const SAVED_KEY = "loftHunt.saved";
  const saved = new Set((() => { try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; } catch { return []; } })());
  const persistSaved = () => { try { localStorage.setItem(SAVED_KEY, JSON.stringify([...saved])); } catch {} };
  const heart = (l) => `<button type="button" class="heart ${saved.has(l.id) ? "on" : ""}" data-heart="${esc(l.id)}" aria-pressed="${saved.has(l.id)}" title="${saved.has(l.id) ? "Remove from saved" : "Save this listing"}">${saved.has(l.id) ? "♥" : "♡"}</button>`;

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "#");
  const money = (n) => (n == null || n === "" ? "—" : "$" + Number(n).toLocaleString());
  const link = (url, label) => `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  const fmtDate = (d) => {
    if (!d) return "—";
    const t = new Date(d + (d.length === 10 ? "T12:00:00" : ""));
    return isNaN(t) ? esc(d) : t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const score = (l) => {
    const s = l.scores || {};
    return Math.round(WEIGHTS.reduce((sum, [k, , w]) => sum + (Number(s[k]) || 0) * w / 10, 0));
  };
  const scoreClass = (n) => (n >= 75 ? "hi" : n >= 55 ? "mid" : "lo");
  const lastChange = (l) => {
    const h = l.priceHistory || [];
    if (h.length < 2) return null;
    const a = h[h.length - 2].rent, b = h[h.length - 1].rent;
    return a && b && a !== b ? { from: a, to: b, date: h[h.length - 1].date } : null;
  };
  const isNew = (l) => l.firstSeen && l.firstSeen === inv.searchDate;
  const needsPetCheck = (l) => l.threeCats !== "Explicitly allowed";
  const needsWindowCheck = (l) => l.bedroomWindow !== "Yes" || (l.flags || []).some((f) => /flex|window|legal|alcove|sleep/i.test(f));
  const statusBadge = (s) => `<span class="badge ${STATUS_CLASS[s] || "s-unverified"}">${esc(s || "Status Unverified")}</span>`;
  const MAX_RENT = 6000;
  const MIN_SQFT = 600;
  const UNICORN_SQFT = 700;
  const BOROUGHS = ["Manhattan"];
  const tooSmall = (l) => Number(l.sqft) > 0 && Number(l.sqft) < MIN_SQFT;
  const TAB_NAMES = { loft: "Lofts", apartment: "Apartments", unicorn: "🦄 Unicorns", premium: "Above $6K" };
  const listLabel = (b, c) => `${b} ${TAB_NAMES[c] || "Apartments"}`;
  const isStudio = (l) => (Number(l.beds) || 0) < 1 || /studio/i.test(l.bedLabel || "");
  const isPremium = (l) => Number(l.rent) > MAX_RENT;
  const passesHard = (l) => ACTIVE.has(l.status) && !isStudio(l) && l.rent && !isPremium(l) && l.laundry === "In-unit" && (Number(l.scores?.light) || 0) >= 7;
  const bigEnough = (l) => Number(l.sqft) >= UNICORN_SQFT;
  const isUnicorn = (l) => passesHard(l) && bigEnough(l) && l.renovated === "Yes" && !l.unicornBlocker;
  const nearMissReason = (l) => [
    !bigEnough(l) ? (l.sqft ? `Only ${l.sqft} ft² (unicorns need ${UNICORN_SQFT}+)` : "Size not stated") : "",
    l.renovated !== "Yes" ? "Renovation not confirmed" : "",
    l.unicornBlocker || "",
  ].filter(Boolean).join(" · ");

  const laundryChip = (v) => {
    const cls = v === "In-unit" ? "good" : v === "In building" ? "warn" : v === "None" ? "bad" : "";
    return `<span class="chip ${cls}">Laundry: ${esc(v || "Unknown")}</span>`;
  };
  const catChip = (l) => {
    const cls = l.threeCats === "Explicitly allowed" ? "good" : l.pets === "Unknown" ? "bad" : "warn";
    const txt = l.threeCats === "Explicitly allowed" ? "3 cats OK" : `${l.pets || "Pets ?"} · 3 cats: ${l.threeCats || "Unclear"}`;
    return `<span class="chip ${cls}">${esc(txt)}</span>`;
  };
  const priceBlock = (l) => {
    let h = `${money(l.rent)}<small> /mo base</small>`;
    if (l.netEffective && l.netEffective !== l.rent) h += `<br><small>${money(l.netEffective)} net effective</small>`;
    return h;
  };

  const inScope = (b, c) => inv.listings.filter((l) => {
    if (l.borough !== b || isStudio(l) || tooSmall(l)) return false;
    if (!c) return true;
    if (c === "premium") return isPremium(l);
    if (c === "unicorn") return isUnicorn(l);
    return l.category === c && !isPremium(l);
  });

  // ---------- Header / summary ----------
  function renderMeta() {
    const all = inv.listings.filter((l) => BOROUGHS.includes(l.borough) && !isStudio(l) && !tooSmall(l));
    const reviewed = Object.values(inv.listingsReviewed || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const active = all.filter((l) => ACTIVE.has(l.status)).length;
    const verified = all.filter((l) => l.status === "Available").length;
    $("#meta").innerHTML = [
      `Search date <b>${fmtDate(inv.searchDate)}</b>`,
      `Listings reviewed <b>${reviewed || "—"}</b>`,
      `Tracked <b>${all.length}</b>`,
      `Current options <b>${active}</b>`,
      `Verified available <b>${verified}</b>`,
    ].map((t) => `<span class="pill">${t}</span>`).join("");

    const boroughLine = (b) => {
      const parts = ["loft", "apartment"].map((c) => {
        const ls = inScope(b, c).filter((l) => ACTIVE.has(l.status));
        return `${ls.length} ${c === "loft" ? "lofts" : "apartments"} (${ls.filter((l) => l.status === "Available").length} verified)`;
      });
      parts.push(`<b>${inScope(b, "unicorn").length} 🦄 unicorns</b>`, `${inScope(b, "premium").filter((l) => ACTIVE.has(l.status)).length} above $6K`);
      return `<b>${b}:</b> ${parts.join(", ")}`;
    };
    $("#summary").innerHTML = `
      <h2>Executive summary</h2>
      ${inv.summary ? `<p>${esc(inv.summary)}</p>` : ""}
      <p>${BOROUGHS.map(boroughLine).join("<br>")}</p>
      ${inv.comparisonNote ? `<p class="note">${esc(inv.comparisonNote)}</p>` : ""}`;
    $("#weights").innerHTML = WEIGHTS.map(([, l, w]) => `<li>${esc(l)} — <b>${w}</b> pts</li>`).join("");
  }

  const watchHits = () => inv.listings.filter((l) => l.watchBuilding && ACTIVE.has(l.status) && !isStudio(l));
  const watchBuildings = () => [...(inv.watchlist || [])].sort((x, y) => (x.rank ?? 99) - (y.rank ?? 99));

  function renderWatchlist() {
    const host = $("#watchlist");
    const buildings = watchBuildings();
    if (!buildings.length) return;
    const hits = watchHits();
    const urgent = hits.filter((l) => buildings.some((w) => w.name === l.watchBuilding && w.priority === "urgent"));
    host.hidden = false;
    host.innerHTML = `<div class="watch-strip">
      <span>⭐ <b>${hits.length}</b> unit${hits.length === 1 ? "" : "s"} available across your <b>${buildings.length}</b> favorite &amp; watchlist buildings</span>
      <button type="button" class="btn" data-goto="Favorites">Open Favorites →</button></div>
      ${urgent.length ? `<p class="watch-alert">🚨 Priority alert: ${urgent.map((l) => `${esc(l.watchBuilding)} #${esc(l.unit || "?")} (${esc(l.bedLabel)}, ${money(l.rent)})`).join(" · ")}</p>` : ""}`;
  }

  function unitRow(l, urgent) {
    return `<div class="watch-unit ${urgent ? "urgent" : ""}">${heart(l)}
      <b>${link((l.sources || [])[0]?.url, `#${l.unit || "?"} · ${l.bedLabel || "?"}`)}</b>
      <span>${money(l.rent)}${l.netEffective && l.netEffective !== l.rent ? ` (${money(l.netEffective)} net)` : ""}</span>
      ${statusBadge(l.status)} ${laundryChip(l.laundry)} <span class="score ${scoreClass(score(l))}">${score(l)}</span>
      ${isUnicorn(l) ? '<span class="chip good">🦄 Unicorn</span>' : ""}
      ${isPremium(l) ? '<span class="chip warn">Above $6K</span>' : ""}
      ${isNew(l) ? '<span class="chip good">New today</span>' : ""}</div>`;
  }

  const removedByRule = (l) => /removed\s*[—-]/i.test(`${l.statusEvidence || ""} ${(l.flags || []).join(" ")}`);
  const isTala = (l) => BOROUGHS.includes(l.borough) && !isStudio(l) && !removedByRule(l)
    && l.laundry === "In-unit" && Number(l.rent) > 0 && !isPremium(l) && Number(l.sqft) >= MIN_SQFT
    && /pets allowed|cats allowed/i.test(l.pets || "") && ((Number(l.scores?.light) || 0) >= 7 || l.talaPick === true);
  const AMENITY_WORDS = [
    [/high ceiling|\b1[0-9](\.5)?[- ](ft|foot)|1[0-9]['’]/i, "High ceilings"], [/oversized|floor-to-ceiling|large windows|huge windows|casement/i, "Large windows"],
    [/exposed brick/i, "Exposed brick"], [/(?<!no )elevator/i, "Elevator"], [/doorman|concierge/i, "Doorman / concierge"],
    [/(?<!no )dishwasher/i, "Dishwasher"], [/roof ?deck|roof ?top|terrace|balcony|backyard|private outdoor/i, "Outdoor space"],
    [/gym|fitness/i, "Gym"], [/fireplace/i, "Fireplace"], [/corner unit|corner bedroom/i, "Corner unit"],
    [/park view|skyline|empire state/i, "Views"], [/hardwood/i, "Hardwood floors"],
  ];
  const amenities = (l) => {
    const txt = [l.title, l.loftEvidence, l.light, l.buildingType].join(" ");
    const out = ["In-unit washer/dryer", `${l.sqft} ft²`, l.pets];
    const yr = Number(l.yearBuilt);
    if (yr && yr < 1940) out.push(`Prewar (${yr})`); else if (yr >= 2000) out.push(`Newer building (${yr})`);
    if (l.renovated === "Yes") out.push("Renovated");
    AMENITY_WORDS.forEach(([re, label]) => { if (re.test(txt)) out.push(label); });
    if ((Number(l.scores?.proximity) || 0) >= 7) out.push("Near your favorite buildings");
    if (l.concession) out.push(`Deal: ${l.concession}`);
    return out;
  };
  const TALA_ORDER = { Available: 0, "Status Unverified": 1, "In Contract": 2, Rented: 3, Delisted: 4 };

  function renderTala() {
    const ls = inv.listings.filter(isTala).sort((x, y) => (TALA_ORDER[x.status] ?? 5) - (TALA_ORDER[y.status] ?? 5) || x.rent - y.rent);
    const open = ls.filter((l) => ACTIVE.has(l.status)).length;
    const cards = ls.map((l) => `<article class="tala-card ${ACTIVE.has(l.status) ? "" : "watching"}">
        <div class="tala-top">${heart(l)}<h3>${link((l.sources || [])[0]?.url, `${l.address}${l.unit ? " #" + l.unit : ""}`)}</h3>${statusBadge(l.status)}</div>
        <div class="a">${esc(l.neighborhood)} · ${esc(l.category === "loft" ? "Loft" : "Apartment")}</div>
        <div class="tala-facts"><b>${money(l.rent)}</b><small>/mo</small>${l.netEffective && l.netEffective !== l.rent ? ` <small>(${money(l.netEffective)} net)</small>` : ""}
          <span>${esc(l.bedLabel || "")}${l.baths ? ` · ${esc(l.baths)} bath` : ""}</span><span>${esc(l.sqft)} ft²</span>
          <span>Available ${l.availableDate ? esc(l.availableDate) : "—"}</span></div>
        <div class="chips">${amenities(l).map((a) => `<span class="chip good">${esc(a)}</span>`).join("")}</div>
        ${l.light ? `<p class="muted"><b>Light:</b> ${esc(l.light)}</p>` : ""}
        ${(() => { const c = (l.flags || []).filter((f) => /unconfirm|not stated|confirm|conflict/i.test(f)); return c.length ? `<p class="tala-check"><b>To confirm:</b> ${esc(c.join(" · "))}</p>` : ""; })()}
        ${l.unicornBlocker ? `<p class="tala-warn"><b>Heads-up:</b> ${esc(l.unicornBlocker)}</p>` : ""}
        ${ACTIVE.has(l.status) ? "" : `<p class="muted">Not available right now — kept here to monitor the building. ${esc(l.statusEvidence || "")}</p>`}
        <div class="a">Checked ${fmtDate(l.lastChecked)} · ${(l.sources || []).slice(0, 3).map((s) => link(s.url, s.label || "Listing")).join(" · ")}</div>
      </article>`).join("");
    $("#listView").innerHTML = `
      <div class="section-head"><h2>Tala <span class="count-pill">${ls.length}</span></h2><span class="sub">${open} on the market now · every apartment here has everything on your list</span></div>
      <div class="card tala-rules"><div class="chips">
        ${["Manhattan", "1 bedroom or more", "Unfurnished", "600+ ft² stated", "In-unit washer/dryer", "Pets / cats allowed", "Bright", "$6,000 or less", "Good shape"].map((r) => `<span class="chip">${r}</span>`).join("")}
      </div><p class="muted">No scores or ranking. Each apartment appears once, available first, then by price. Units that rent or go into contract stay here so you can watch the building.</p></div>
      ${cards ? `<div class="tala-grid">${cards}</div>` : `<div class="card"><p class="muted">Nothing meets every rule yet.</p></div>`}`;
  }

  function renderFavorites() {
    const buildings = watchBuildings();
    const hits = watchHits();
    const cards = buildings.map((w) => {
      const units = hits.filter((l) => l.watchBuilding === w.name).sort((x, y) => (x.rent || 0) - (y.rent || 0));
      const urgent = w.priority === "urgent";
      return `<article class="fav-building ${units.length ? "has-units" : ""} ${units.length && urgent ? "alert" : ""}">
        <div class="fav-rank">${w.rank ? "#" + esc(w.rank) : urgent ? "🚨" : "⭐"}</div>
        <div class="fav-body">
          <h3>${esc(w.name)} ${urgent ? '<span class="chip bad">Priority</span>' : ""}</h3>
          <div class="a">${esc(w.units || "")}${w.checked ? " · checked " + fmtDate(w.checked) : ""}</div>
          ${units.length ? units.map((l) => unitRow(l, urgent)).join("") : `<p class="muted fav-none">${esc(w.note || "Nothing available")}</p>`}
        </div></article>`;
    }).join("");
    const savedList = (b) => inv.listings.filter((l) => l.borough === b && saved.has(l.id)).sort((x, y) => score(y) - score(x));
    const savedBlock = (b) => {
      const ls = savedList(b);
      return `<h3 style="margin-top:14px">${esc(b)} <span class="count-pill">${ls.length}</span></h3>
        ${ls.length ? ls.map((l) => `<div class="watch-unit">${heart(l)}<b>${link((l.sources || [])[0]?.url, `${l.address}${l.unit ? " #" + l.unit : ""}`)}</b><span class="a">${esc(l.neighborhood)} · ${esc(l.bedLabel)}</span><span>${money(l.rent)}</span>${statusBadge(l.status)} ${laundryChip(l.laundry)} <span class="score ${scoreClass(score(l))}">${score(l)}</span></div>`).join("")
          : `<p class="muted">Nothing hearted yet.</p>`}`;
    };
    $("#listView").innerHTML = `
      <div class="section-head"><h2>⭐ Favorite buildings <span class="count-pill">${hits.length} available</span></h2><span class="sub">Your ranked buildings plus watchlist · checked directly every run · units shown even if they break other filters (no studios or furnished-only)</span></div>
      <div class="fav-grid">${cards}</div>
      <div class="section-head"><h2>♥ Your hearted listings</h2><span class="sub">Every listing you tapped ♡ on · saved in this browser only</span></div>
      <div class="card">${BOROUGHS.map(savedBlock).join("")}</div>`;
  }

  function renderBoroughStats() {
    const ls = inScope(state.borough);
    const act = ls.filter((l) => ACTIVE.has(l.status));
    const stats = [
      [act.length, `${state.borough} current options`],
      [act.filter((l) => l.status === "Available").length, "Verified available"],
      [act.filter(isNew).length, "New today"],
      [act.filter(lastChange).length, "Price changes"],
      [ls.filter((l) => l.status === "Status Unverified").length, "Needs reverification"],
      [ls.filter((l) => ARCHIVED.has(l.status)).length, "Archived"],
      [ls.filter((l) => saved.has(l.id)).length, "♥ Saved"],
      [inScope(state.borough, "unicorn").length, "🦄 Unicorns"],
    ];
    $("#boroughStats").innerHTML = stats.map(([n, l]) => `<div class="stat"><div class="n">${n}</div><div class="l">${esc(l)}</div></div>`).join("");
    document.querySelectorAll("#listTabs button").forEach((b) => {
      const n = inScope(state.borough, b.dataset.category).filter((l) => ACTIVE.has(l.status)).length;
      b.innerHTML = `${TAB_NAMES[b.dataset.category]}<span class="count">${n}</span>`;
    });
  }

  // ---------- List view ----------
  function pickCard(l, i) {
    const s = score(l);
    return `<article class="pick">
      <div class="pick-top"><span class="rank">#${i + 1} overall</span><span class="pick-actions">${heart(l)}<span class="score ${scoreClass(s)}">${s}</span></span></div>
      <h3>${esc(l.title || l.address)}</h3>
      <div class="addr">${esc(l.address)}${l.unit ? ", Unit " + esc(l.unit) : ""} · ${esc(l.neighborhood)}</div>
      <div class="price">${priceBlock(l)}</div>
      <div class="chips">${statusBadge(l.status)} <span class="chip">${esc(l.bedLabel || "?")}${l.sqft ? " · " + esc(l.sqft) + " ft²" : ""}</span> ${laundryChip(l.laundry)} ${catChip(l)} ${isNew(l) ? '<span class="chip good">New today</span>' : ""}</div>
      <p class="fit">${esc(l.fit)}</p>
      ${(l.concerns || []).length ? `<ul class="concerns">${l.concerns.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
      <div class="links">${(l.sources || []).map((s) => link(s.url, s.label + " ↗")).join("")}</div>
    </article>`;
  }

  function newCard(l, rank, total, tag = "New") {
    const s = score(l), sc = l.scores || {};
    const verdict = s >= 75 ? "Strong match" : s >= 55 ? "Good match" : "Weaker match";
    const name = `${esc(l.address)}${l.unit ? " #" + esc(l.unit) : ""}`;
    const title = tag === "New"
      ? `<a href="#row-${esc(l.id)}" data-open="${esc(l.id)}">${name}</a>`
      : link((l.sources || [])[0]?.url, `${l.address}${l.unit ? " #" + l.unit : ""}`);
    return `<article class="newcard">
      <div class="newcard-score ${scoreClass(s)}"><div class="big">${s}</div><div class="of">/100</div><div class="verdict">${verdict}</div></div>
      <div class="newcard-body">
        <div class="pick-top"><span class="rank">${esc(tag)} · ranks #${rank} of ${total}</span>${heart(l)}</div>
        <h3>${title}</h3>
        <div class="addr">${esc(l.neighborhood)} · ${esc(l.bedLabel || "?")}${l.sqft ? " · " + esc(l.sqft) + " ft²" : ""}</div>
        <div class="price">${priceBlock(l)}</div>
        <div class="chips">${statusBadge(l.status)} ${laundryChip(l.laundry)} ${catChip(l)}</div>
        <div class="bars">${WEIGHTS.map(([k, label, w, short]) => {
          const v = Number(sc[k]) || 0;
          return `<div class="bar" title="${esc(label)}: ${v}/10 × ${w} pts"><span>${esc(short)}</span><i><em style="width:${v * 10}%"></em></i><b>${Math.round(v * w / 10)}<small>/${w}</small></b></div>`;
        }).join("")}</div>
        <p class="fit">${esc(l.fit)}</p>
        ${(l.concerns || []).length ? `<ul class="concerns">${l.concerns.slice(0, 3).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
        <div class="links">${(l.sources || []).map((x) => link(x.url, x.label + " ↗")).join("")}</div>
      </div>
    </article>`;
  }

  function highlight(title, items, valFn, emptyMsg) {
    return `<div class="card highlight"><h3>${esc(title)}</h3>${
      items.length
        ? `<ol>${items.map((l) => `<li><a href="#row-${esc(l.id)}" data-open="${esc(l.id)}">${esc(l.address)}${l.unit ? " #" + esc(l.unit) : ""}</a> <span class="val">· ${valFn(l)}</span></li>`).join("")}</ol>`
        : `<p class="empty">${esc(emptyMsg || "None yet.")}</p>`
    }</div>`;
  }

  function miniTable(title, sub, rows, cols) {
    return `<div class="section-head"><h2>${esc(title)}</h2><span class="sub">${esc(sub)}</span></div>
      <div class="table-wrap">${
        rows.length
          ? `<table class="mini"><thead><tr>${cols.map((c) => `<th class="nosort">${esc(c[0])}</th>`).join("")}</tr></thead><tbody>${rows.map((l) => `<tr>${cols.map((c) => `<td>${c[1](l)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
          : `<div class="empty-state">Nothing here.</div>`
      }</div>`;
  }

  function filtered(list) {
    const q = state.q.toLowerCase();
    let out = list.filter((l) => ACTIVE.has(l.status));
    if (q) out = out.filter((l) => [l.title, l.address, l.unit, l.neighborhood, l.loftEvidence, l.light, l.fit, l.buildingType].join(" ").toLowerCase().includes(q));
    if (state.laundry) out = out.filter((l) => l.laundry === state.laundry);
    if (state.status) out = out.filter((l) => l.status === state.status);
    if (state.maxRent) out = out.filter((l) => l.rent && l.rent <= Number(state.maxRent));
    if (state.beds === "1+") out = out.filter((l) => (l.beds || 0) >= 1);
    if (state.beds === "studio") out = out.filter((l) => (l.beds || 0) < 1);
    if (state.cats === "3ok") out = out.filter((l) => l.threeCats === "Explicitly allowed");
    if (state.cats === "confirm") out = out.filter((l) => l.threeCats !== "Explicitly allowed");
    if (state.saved === "saved") out = out.filter((l) => saved.has(l.id));
    if (state.saved === "new") out = out.filter(isNew);
    const key = {
      score: score, rent: (l) => l.rent ?? 1e9, net: (l) => l.netEffective ?? l.rent ?? 1e9,
      sqft: (l) => l.sqft ?? 0, address: (l) => l.address || "", neighborhood: (l) => l.neighborhood || "",
      status: (l) => l.status || "", available: (l) => l.availableDate || "9999",
    }[state.sort] || score;
    return out.sort((a, b) => {
      const x = key(a), y = key(b);
      return (x > y ? 1 : x < y ? -1 : 0) * state.dir;
    });
  }

  function detailRow(l) {
    const s = l.scores || {};
    const d = (label, v) => `<div><b>${esc(label)}</b>${v == null || v === "" ? "—" : v}</div>`;
    return `<tr class="detail"><td colspan="10">
      <p style="margin:0 0 12px">${esc(l.fit)}</p>
      <div class="detail-grid">
        ${d("Base rent", money(l.rent))}
        ${d("Net effective", l.netEffective ? money(l.netEffective) : "Same as base / not stated")}
        ${d("Concession", esc(l.concession))}
        ${d("Broker fee", esc(l.brokerFee))}
        ${d("Required monthly fees", esc(l.monthlyFees))}
        ${d("Beds / baths / size", `${esc(l.bedLabel)} · ${esc(l.baths ?? "?")} BA · ${l.sqft ? esc(l.sqft) + " ft²" : "size unknown"}`)}
        ${d("Laundry", esc(l.laundry))}
        ${d("Pets", `${esc(l.pets)} · three cats: ${esc(l.threeCats)}`)}
        ${d("Light & windows", esc(l.light))}
        ${d("Bedroom window", esc(l.bedroomWindow))}
        ${d("Character evidence", esc(l.loftEvidence))}
        ${d("Building", `${esc(l.buildingType)}${l.yearBuilt ? " · " + esc(l.yearBuilt) : ""}`)}
        ${d("Available", fmtDate(l.availableDate))}
        ${d("Status evidence", esc(l.statusEvidence))}
        ${d("First seen / last checked", `${fmtDate(l.firstSeen)} / ${fmtDate(l.lastChecked)}`)}
        ${d("Price history", (l.priceHistory || []).map((p) => `${fmtDate(p.date)}: ${money(p.rent)}`).join(" → "))}
        ${d("Sources", (l.sources || []).map((x) => link(x.url, x.label)).join(" · "))}
      </div>
      ${(l.flags || []).length ? `<div class="chips" style="margin-top:12px">${l.flags.map((f) => `<span class="chip warn">⚑ ${esc(f)}</span>`).join("")}</div>` : ""}
      ${(l.concerns || []).length ? `<ul class="concerns" style="margin-top:10px">${l.concerns.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
      <div class="subscores">${WEIGHTS.map(([k, label]) => `<span>${esc(label.split(" (")[0])}: <b>${esc(s[k] ?? "—")}</b>/10</span>`).join("")}</div>
    </td></tr>`;
  }

  function tableHtml(rows) {
    const cols = [[null, "♥"], ["score", "Score"], ["address", "Listing"], ["neighborhood", "Area"], ["rent", "Rent"], [null, "Layout"], [null, "Laundry"], [null, "Cats"], ["status", "Status"], [null, "Link"]];
    const head = cols.map(([k, l]) => k
      ? `<th data-sort="${k}">${l} <span class="arrow">${state.sort === k ? (state.dir > 0 ? "▲" : "▼") : ""}</span></th>`
      : `<th class="nosort">${l}</th>`).join("");
    if (!rows.length) return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead></table><div class="empty-state">No listings match these filters.</div></div>`;
    const body = rows.map((l) => {
      const s = score(l), ch = lastChange(l);
      const rent = `${money(l.rent)}${ch ? `<br><span class="${ch.to < ch.from ? "down" : "up"}">${ch.to < ch.from ? "▼" : "▲"} from ${money(ch.from)}</span>` : ""}${l.netEffective && l.netEffective !== l.rent ? `<br><span class="a">${money(l.netEffective)} net</span>` : ""}`;
      return `<tr class="row ${isNew(l) ? "is-new" : ""}" id="row-${esc(l.id)}" data-id="${esc(l.id)}">
        <td>${heart(l)}</td>
        <td><span class="score ${scoreClass(s)}">${s}</span></td>
        <td><div class="t">${esc(l.address)}${l.unit ? " #" + esc(l.unit) : ""} ${isNew(l) ? '<span class="chip good">New</span>' : ""}</div><div class="a">${state.category === "premium" ? (l.category === "loft" ? "Loft · " : "Apartment · ") : ""}${esc(l.title)}</div></td>
        <td>${esc(l.neighborhood)}</td>
        <td class="num">${rent}</td>
        <td>${esc(l.bedLabel)}${l.sqft ? `<div class="a">${esc(l.sqft)} ft²</div>` : ""}${(l.flags || []).length ? `<div class="a">⚑ ${l.flags.length} flag${l.flags.length > 1 ? "s" : ""}</div>` : ""}</td>
        <td>${esc(l.laundry)}</td>
        <td>${esc(l.threeCats === "Explicitly allowed" ? "3 cats OK" : l.pets)}<div class="a">${esc(l.threeCats === "Explicitly allowed" ? "" : "3 cats: " + (l.threeCats || "?"))}</div></td>
        <td>${statusBadge(l.status)}</td>
        <td>${(l.sources || []).slice(0, 1).map((x) => link(x.url, "View ↗")).join("")}</td>
      </tr>${state.open === l.id ? detailRow(l) : ""}`;
    }).join("");
    return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  const addr = (l) => `<a href="#row-${esc(l.id)}" data-open="${esc(l.id)}">${esc(l.address)}${l.unit ? " #" + esc(l.unit) : ""}</a><div class="a">${esc(l.neighborhood)}</div>`;

  function savedHtml() {
    const label = listLabel(state.borough, state.category);
    const mine = inScope(state.borough, state.category).filter((l) => saved.has(l.id)).sort((x, y) => score(y) - score(x));
    const head = `<div class="section-head"><h2>♥ Your saved ${esc(label)} <span class="count-pill">${mine.length}</span></h2><span class="sub">Tap ♡ on any listing to save it · kept in this browser only</span></div>`;
    if (!mine.length) return head + `<div class="card empty-state">Nothing saved yet — tap the ♡ on a listing you like.</div>`;
    return head + `<div class="table-wrap"><table class="mini"><thead><tr><th class="nosort"></th><th class="nosort">Score</th><th class="nosort">Listing</th><th class="nosort">Rent</th><th class="nosort">Laundry</th><th class="nosort">Cats</th><th class="nosort">Status</th><th class="nosort">Link</th></tr></thead><tbody>${mine.map((l) => {
      const ch = lastChange(l);
      return `<tr><td>${heart(l)}</td><td><span class="score ${scoreClass(score(l))}">${score(l)}</span></td><td>${addr(l)}</td><td>${money(l.rent)}${ch ? `<div class="${ch.to < ch.from ? "down" : "up"}">was ${money(ch.from)}</div>` : ""}</td><td>${esc(l.laundry)}</td><td>${esc(l.threeCats === "Explicitly allowed" ? "3 cats OK" : l.pets)}</td><td>${statusBadge(l.status)}</td><td>${(l.sources || []).slice(0, 1).map((x) => link(x.url, "View ↗")).join("")}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  }

  function renderUnicorns() {
    const b = state.borough;
    const pool = inv.listings.filter((l) => l.borough === b && passesHard(l) && !tooSmall(l));
    const unicorns = pool.filter(isUnicorn).sort((x, y) => score(y) - score(x));
    const near = pool.filter((l) => !isUnicorn(l)).sort((x, y) => score(y) - score(x));
    const group = (c, title) => {
      const ls = unicorns.filter((l) => l.category === c);
      return `<div class="section-head"><h2>${esc(title)} <span class="count-pill">${ls.length}</span></h2><span class="sub">highest score first</span></div>
        ${ls.length ? `<div class="newcards">${ls.map((l, i) => newCard(l, i + 1, ls.length, "🦄 Unicorn")).join("")}</div>`
          : `<div class="card empty-state">No ${esc(title.toLowerCase())} pass every rule right now.</div>`}`;
    };
    $("#listView").innerHTML = `
      <div class="card unicorn-rules">
        <h2>🦄 ${esc(b)} Unicorn Shortlist <span class="count-pill">${unicorns.length}</span></h2>
        <p>Only current listings that pass <b>every</b> rule:</p>
        <div class="chips">
          <span class="chip good">1 bedroom or more — no studios</span>
          <span class="chip good">${UNICORN_SQFT}+ ft² (stated)</span>
          <span class="chip good">Base rent ≤ $6,000</span>
          <span class="chip good">Washer/dryer in the unit</span>
          <span class="chip good">Bright — light score 7+/10</span>
          <span class="chip good">Renovated or new finishes</span>
          <span class="chip good">Good, safe neighborhood</span>
          <span class="chip good">Pet-friendly</span>
        </div>
        <p class="muted" style="margin-top:10px">Three-cat approval is still never explicit, so confirm with the broker before applying.</p>
      </div>
      ${group("loft", `${b} unicorn lofts`)}
      ${group("apartment", `${b} unicorn apartments`)}
      ${miniTable("Almost unicorns", `${b} · pass the hard rules but miss one check`, near, [
        ["", heart], ["Score", (l) => `<span class="score ${scoreClass(score(l))}">${score(l)}</span>`], ["Listing", (l) => `${esc(l.address)}${l.unit ? " #" + esc(l.unit) : ""}<div class="a">${esc(l.neighborhood)} · ${l.category === "loft" ? "Loft" : "Apartment"}</div>`],
        ["Rent", (l) => money(l.rent)], ["What's missing", (l) => esc(nearMissReason(l))], ["Link", (l) => (l.sources || []).slice(0, 1).map((x) => link(x.url, "View ↗")).join("")],
      ])}
    `;
  }

  function renderList() {
    if (state.category === "unicorn") return renderUnicorns();
    const { borough: b, category: c } = state;
    const label = listLabel(b, c);
    const all = inScope(b, c);
    const active = all.filter((l) => ACTIVE.has(l.status));
    const ranked = [...active].sort((x, y) => score(y) - score(x));
    const by = (fn) => [...active].sort(fn).slice(0, 5);
    const archived = all.filter((l) => ARCHIVED.has(l.status));
    const unverified = all.filter((l) => l.status === "Status Unverified");
    const newToday = active.filter(isNew);
    const changed = all.filter(lastChange);
    const isLoft = c === "loft";

    $("#listView").innerHTML = `
      <div class="section-head"><h2>${esc(label)} — Best overall matches</h2><span class="sub">${active.length} current option${active.length === 1 ? "" : "s"} · ranked by overall fit</span></div>
      ${ranked.length ? `<div class="picks">${ranked.slice(0, 3).map(pickCard).join("")}</div>` : `<div class="card empty-state">No current ${esc(label.toLowerCase())} yet.</div>`}

      <div class="section-head"><h2>New Today <span class="count-pill">${newToday.length}</span></h2><span class="sub">${esc(label)} first found ${fmtDate(inv.searchDate)} · highest score first · bars show points earned per category</span></div>
      ${newToday.length
        ? `<div class="newcards">${[...newToday].sort((x, y) => score(y) - score(x)).map((l) => newCard(l, ranked.indexOf(l) + 1, ranked.length)).join("")}</div>`
        : `<div class="card empty-state">No new ${esc(label.toLowerCase())} today.</div>`}

      <div id="savedHost">${savedHtml()}</div>

      <div class="section-head"><h2>Highlights</h2><span class="sub">${esc(label)} only</span></div>
      <div class="highlights">
        ${highlight(isLoft ? "Best authentic-loft candidates" : "Best character / prewar", by((x, y) => (y.scores?.loft || 0) - (x.scores?.loft || 0) || score(y) - score(x)), (l) => `character ${l.scores?.loft ?? "?"}/10`)}
        ${highlight("Best lower-priced options", by((x, y) => (score(y) >= 55) - (score(x) >= 55) || (x.rent || 1e9) - (y.rent || 1e9)), (l) => money(l.rent))}
        ${highlight("Best bright apartments", by((x, y) => (y.scores?.light || 0) - (x.scores?.light || 0) || score(y) - score(x)), (l) => `light ${l.scores?.light ?? "?"}/10`)}
        ${highlight("Best in-unit-laundry options", active.filter((l) => l.laundry === "In-unit").sort((x, y) => score(y) - score(x)).slice(0, 5), (l) => `${money(l.rent)} · score ${score(l)}`, "No in-unit W/D listings yet.")}
      </div>

      ${miniTable("Price Changes", `${label} · verified increases and reductions`, changed, [
        ["Listing", addr], ["Was", (l) => money(lastChange(l).from)], ["Now", (l) => `<span class="${lastChange(l).to < lastChange(l).from ? "down" : "up"}">${money(lastChange(l).to)}</span>`], ["Changed", (l) => fmtDate(lastChange(l).date)], ["Status", (l) => statusBadge(l.status)],
      ])}

      <div class="section-head"><h2>All current ${esc(label)}</h2><span class="sub">Search, filter, sort · click a row for full details</span></div>
      <div class="filters">
        <input id="fQ" type="search" placeholder="Search address, neighborhood, features…" value="${esc(state.q)}">
        <select id="fLaundry"><option value="">Any laundry</option>${["In-unit", "In building", "None", "Unknown"].map((v) => `<option ${state.laundry === v ? "selected" : ""}>${v}</option>`).join("")}</select>
        <select id="fStatus"><option value="">Any status</option>${["Available", "Status Unverified"].map((v) => `<option ${state.status === v ? "selected" : ""}>${v}</option>`).join("")}</select>
        <select id="fBeds"><option value="">Any layout</option><option value="1+" ${state.beds === "1+" ? "selected" : ""}>1 BR or more</option><option value="studio" ${state.beds === "studio" ? "selected" : ""}>Studio / alcove</option></select>
        <select id="fCats"><option value="">Any cat policy</option><option value="3ok" ${state.cats === "3ok" ? "selected" : ""}>3 cats explicitly OK</option><option value="confirm" ${state.cats === "confirm" ? "selected" : ""}>Needs confirmation</option></select>
        <select id="fSaved"><option value="">All listings</option><option value="saved" ${state.saved === "saved" ? "selected" : ""}>♥ Saved only</option><option value="new" ${state.saved === "new" ? "selected" : ""}>New today only</option></select>
        <select id="fMax"><option value="">Any rent</option>${[4000, 4500, 5000, 5500, 6000, 7000, 8000].map((v) => `<option value="${v}" ${String(state.maxRent) === String(v) ? "selected" : ""}>≤ $${v.toLocaleString()}</option>`).join("")}</select>
      </div>
      <div id="tableHost">${tableHtml(filtered(all))}</div>

      ${miniTable("Listings requiring pet-policy confirmation", `${label} · three-cat approval not explicit`, active.filter(needsPetCheck), [
        ["Listing", addr], ["Stated policy", (l) => esc(l.pets)], ["Three cats", (l) => esc(l.threeCats)], ["Link", (l) => (l.sources || []).slice(0, 1).map((x) => link(x.url, "View ↗")).join("")],
      ])}

      ${miniTable("Listings requiring bedroom / window verification", `${label} · flex walls, unclear bedroom windows, possible non-legal bedrooms`, active.filter(needsWindowCheck), [
        ["Listing", addr], ["Layout", (l) => esc(l.bedLabel)], ["Bedroom window", (l) => esc(l.bedroomWindow)], ["Flags", (l) => esc((l.flags || []).join("; ") || "—")],
      ])}

      ${miniTable("Needs Reverification", `${label} · current status could not be confirmed directly`, unverified, [
        ["Listing", addr], ["Rent", (l) => money(l.rent)], ["Why", (l) => esc(l.statusEvidence)], ["Last checked", (l) => fmtDate(l.lastChecked)], ["Link", (l) => (l.sources || []).slice(0, 1).map((x) => link(x.url, "View ↗")).join("")],
      ])}

      ${miniTable("Archived — No Longer Available", `${label} · history preserved`, archived, [
        ["Listing", addr], ["Status", (l) => statusBadge(l.status)], ["Last rent", (l) => money(l.rent)], ["First seen", (l) => fmtDate(l.firstSeen)], ["Last checked", (l) => fmtDate(l.lastChecked)], ["Evidence", (l) => esc(l.statusEvidence)],
      ])}
    `;
    bindList();
  }

  function refreshTable() {
    $("#tableHost").innerHTML = tableHtml(filtered(inScope(state.borough, state.category)));
  }

  function bindList() {
    const on = (id, key) => $(id).addEventListener("input", (e) => { state[key] = e.target.value; refreshTable(); });
    on("#fQ", "q"); on("#fLaundry", "laundry"); on("#fStatus", "status"); on("#fBeds", "beds"); on("#fCats", "cats"); on("#fSaved", "saved"); on("#fMax", "maxRent");
  }

  document.addEventListener("click", (e) => {
    const h = e.target.closest("[data-heart]");
    if (h) {
      e.preventDefault(); e.stopPropagation();
      const id = h.dataset.heart;
      saved.has(id) ? saved.delete(id) : saved.add(id);
      persistSaved();
      const l = inv.listings.find((x) => x.id === id);
      document.querySelectorAll(`[data-heart="${CSS.escape(id)}"]`).forEach((btn) => { btn.outerHTML = heart(l); });
      const host = document.getElementById("savedHost");
      if (host) host.innerHTML = savedHtml();
      if (state.saved === "saved") refreshTable();
      if (state.borough === "Favorites") renderFavorites(); else if (state.borough !== "Tala") renderBoroughStats();
      return;
    }
    const go = e.target.closest("[data-goto]");
    if (go) {
      state.borough = go.dataset.goto; state.open = null; setHash(); renderAll();
      document.getElementById("boroughTabs").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const th = e.target.closest("th[data-sort]");
    if (th) {
      const k = th.dataset.sort;
      state.dir = state.sort === k ? -state.dir : (k === "score" ? -1 : 1);
      state.sort = k;
      return refreshTable();
    }
    const jump = e.target.closest("[data-open]");
    if (jump) {
      e.preventDefault();
      state.open = jump.dataset.open;
      state.q = state.laundry = state.status = state.maxRent = state.beds = state.cats = state.saved = "";
      renderList();
      const row = document.getElementById("row-" + state.open);
      if (row) row.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const row = e.target.closest("tr.row");
    if (row && !e.target.closest("a")) {
      state.open = state.open === row.dataset.id ? null : row.dataset.id;
      refreshTable();
    }
  });

  function setHash() { history.replaceState(null, "", state.borough === "Favorites" ? "#favorites" : state.borough === "Tala" ? "#tala" : `#${state.borough.toLowerCase()}-${state.category}`); }
  function readHash() {
    if (location.hash === "#favorites") { state.borough = "Favorites"; return; }
    if (location.hash === "#tala") { state.borough = "Tala"; return; }
    const m = location.hash.match(/^#(manhattan|brooklyn)-(loft|apartment|unicorn|premium)$/);
    if (m) { state.borough = "Manhattan"; state.category = m[2]; }
  }
  function syncTabs() {
    document.querySelectorAll("#boroughTabs button").forEach((b) => b.classList.toggle("active", b.dataset.borough === state.borough));
    document.querySelectorAll("#listTabs button").forEach((b) => b.classList.toggle("active", b.dataset.category === state.category));
  }
  function renderAll() {
    syncTabs();
    const fav = state.borough === "Favorites", tala = state.borough === "Tala";
    $("#listTabs").hidden = fav || tala;
    $("#boroughStats").hidden = fav || tala;
    if (fav) return renderFavorites();
    if (tala) return renderTala();
    renderBoroughStats(); renderList();
  }

  $("#boroughTabs").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    state.borough = b.dataset.borough; state.open = null; setHash(); renderAll();
  });
  $("#listTabs").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    state.category = b.dataset.category; state.open = null; setHash(); renderAll();
  });

  fetch("data/inventory.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((data) => { inv = data; readHash(); renderMeta(); renderWatchlist(); renderAll(); })
    .catch(() => { $("#summary").innerHTML = "<h2>Executive summary</h2><p>Could not load the inventory data.</p>"; });
})();
