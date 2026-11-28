(() => {
  const WEIGHTS = [
    ["loft", "Character (genuine loft / historic)", 22],
    ["laundry", "In-unit washer/dryer", 18],
    ["light", "Brightness & windows", 16],
    ["cats", "Cat compatibility (3 cats)", 14],
    ["price", "Price & value", 12],
    ["bedroom", "True bedroom usability", 8],
    ["location", "Preferred location", 6],
    ["amenities", "Amenities & convenience", 4],
  ];
  const ACTIVE = new Set(["Available", "Status Unverified"]);
  const ARCHIVED = new Set(["Rented", "In Contract", "Delisted"]);
  const STATUS_CLASS = {
    "Available": "s-available", "Status Unverified": "s-unverified",
    "Rented": "s-rented", "In Contract": "s-contract", "Delisted": "s-delisted",
  };

  let inv = { listings: [] };
  const state = { borough: "Manhattan", category: "loft", q: "", laundry: "", status: "", maxRent: "", beds: "", cats: "", sort: "score", dir: -1, open: null };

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
  const listLabel = (b, c) => `${b} ${c === "loft" ? "Lofts" : "Apartments"}`;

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

  const inScope = (b, c) => inv.listings.filter((l) => l.borough === b && (!c || l.category === c));

  // ---------- Header / summary ----------
  function renderMeta() {
    const all = inv.listings;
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
      return `<b>${b}:</b> ${parts.join(", ")}`;
    };
    $("#summary").innerHTML = `
      <h2>Executive summary</h2>
      ${inv.summary ? `<p>${esc(inv.summary)}</p>` : ""}
      <p>${boroughLine("Manhattan")}<br>${boroughLine("Brooklyn")}</p>
      ${inv.comparisonNote ? `<p class="note">${esc(inv.comparisonNote)}</p>` : ""}`;
    $("#weights").innerHTML = WEIGHTS.map(([, l, w]) => `<li>${esc(l)} — <b>${w}</b> pts</li>`).join("");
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
    ];
    $("#boroughStats").innerHTML = stats.map(([n, l]) => `<div class="stat"><div class="n">${n}</div><div class="l">${esc(l)}</div></div>`).join("");
    document.querySelectorAll("#listTabs button").forEach((b) => {
      const n = inScope(state.borough, b.dataset.category).filter((l) => ACTIVE.has(l.status)).length;
      b.innerHTML = `${b.dataset.category === "loft" ? "Lofts" : "Apartments"}<span class="count">${n}</span>`;
    });
  }

  // ---------- List view ----------
  function pickCard(l, i) {
    const s = score(l);
    return `<article class="pick">
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="rank">#${i + 1} overall</span><span class="score ${scoreClass(s)}">${s}</span></div>
      <h3>${esc(l.title || l.address)}</h3>
      <div class="addr">${esc(l.address)}${l.unit ? ", Unit " + esc(l.unit) : ""} · ${esc(l.neighborhood)}</div>
      <div class="price">${priceBlock(l)}</div>
      <div class="chips">${statusBadge(l.status)} <span class="chip">${esc(l.bedLabel || "?")}${l.sqft ? " · " + esc(l.sqft) + " ft²" : ""}</span> ${laundryChip(l.laundry)} ${catChip(l)} ${isNew(l) ? '<span class="chip good">New today</span>' : ""}</div>
      <p class="fit">${esc(l.fit)}</p>
      ${(l.concerns || []).length ? `<ul class="concerns">${l.concerns.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
      <div class="links">${(l.sources || []).map((s) => link(s.url, s.label + " ↗")).join("")}</div>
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
    return `<tr class="detail"><td colspan="9">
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
    const cols = [["score", "Score"], ["address", "Listing"], ["neighborhood", "Area"], ["rent", "Rent"], [null, "Layout"], [null, "Laundry"], [null, "Cats"], ["status", "Status"], [null, "Link"]];
    const head = cols.map(([k, l]) => k
      ? `<th data-sort="${k}">${l} <span class="arrow">${state.sort === k ? (state.dir > 0 ? "▲" : "▼") : ""}</span></th>`
      : `<th class="nosort">${l}</th>`).join("");
    if (!rows.length) return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead></table><div class="empty-state">No listings match these filters.</div></div>`;
    const body = rows.map((l) => {
      const s = score(l), ch = lastChange(l);
      const rent = `${money(l.rent)}${ch ? `<br><span class="${ch.to < ch.from ? "down" : "up"}">${ch.to < ch.from ? "▼" : "▲"} from ${money(ch.from)}</span>` : ""}${l.netEffective && l.netEffective !== l.rent ? `<br><span class="a">${money(l.netEffective)} net</span>` : ""}`;
      return `<tr class="row" id="row-${esc(l.id)}" data-id="${esc(l.id)}">
        <td><span class="score ${scoreClass(s)}">${s}</span></td>
        <td><div class="t">${esc(l.address)}${l.unit ? " #" + esc(l.unit) : ""} ${isNew(l) ? '<span class="chip good">New</span>' : ""}</div><div class="a">${esc(l.title)}</div></td>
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

  function renderList() {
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

    const addr = (l) => `<a href="#row-${esc(l.id)}" data-open="${esc(l.id)}">${esc(l.address)}${l.unit ? " #" + esc(l.unit) : ""}</a><div class="a">${esc(l.neighborhood)}</div>`;

    $("#listView").innerHTML = `
      <div class="section-head"><h2>${esc(label)} — Best overall matches</h2><span class="sub">${active.length} current option${active.length === 1 ? "" : "s"} · ranked by overall fit</span></div>
      ${ranked.length ? `<div class="picks">${ranked.slice(0, 3).map(pickCard).join("")}</div>` : `<div class="card empty-state">No current ${esc(label.toLowerCase())} yet.</div>`}

      <div class="section-head"><h2>Highlights</h2><span class="sub">${esc(label)} only</span></div>
      <div class="highlights">
        ${highlight(isLoft ? "Best authentic-loft candidates" : "Best character / prewar", by((x, y) => (y.scores?.loft || 0) - (x.scores?.loft || 0) || score(y) - score(x)), (l) => `character ${l.scores?.loft ?? "?"}/10`)}
        ${highlight("Best lower-priced options", by((x, y) => (score(y) >= 55) - (score(x) >= 55) || (x.rent || 1e9) - (y.rent || 1e9)), (l) => money(l.rent))}
        ${highlight("Best bright apartments", by((x, y) => (y.scores?.light || 0) - (x.scores?.light || 0) || score(y) - score(x)), (l) => `light ${l.scores?.light ?? "?"}/10`)}
        ${highlight("Best in-unit-laundry options", active.filter((l) => l.laundry === "In-unit").sort((x, y) => score(y) - score(x)).slice(0, 5), (l) => `${money(l.rent)} · score ${score(l)}`, "No in-unit W/D listings yet.")}
      </div>

      <div class="section-head"><h2>New Today</h2><span class="sub">${esc(label)} first found on ${fmtDate(inv.searchDate)}</span></div>
      ${newToday.length ? `<div class="highlights"><div class="card highlight"><ol>${newToday.sort((x, y) => score(y) - score(x)).map((l) => `<li>${addr(l)} <span class="val">${money(l.rent)} · score ${score(l)}</span></li>`).join("")}</ol></div></div>` : `<div class="card empty-state">No new listings today.</div>`}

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
    on("#fQ", "q"); on("#fLaundry", "laundry"); on("#fStatus", "status"); on("#fBeds", "beds"); on("#fCats", "cats"); on("#fMax", "maxRent");
  }

  document.addEventListener("click", (e) => {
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
      state.q = state.laundry = state.status = state.maxRent = state.beds = state.cats = "";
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

  function setHash() { history.replaceState(null, "", `#${state.borough.toLowerCase()}-${state.category}`); }
  function readHash() {
    const m = location.hash.match(/^#(manhattan|brooklyn)-(loft|apartment)$/);
    if (m) { state.borough = m[1] === "manhattan" ? "Manhattan" : "Brooklyn"; state.category = m[2]; }
  }
  function syncTabs() {
    document.querySelectorAll("#boroughTabs button").forEach((b) => b.classList.toggle("active", b.dataset.borough === state.borough));
    document.querySelectorAll("#listTabs button").forEach((b) => b.classList.toggle("active", b.dataset.category === state.category));
  }
  function renderAll() { syncTabs(); renderBoroughStats(); renderList(); }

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
    .then((data) => { inv = data; readHash(); renderMeta(); renderAll(); })
    .catch(() => { $("#summary").innerHTML = "<h2>Executive summary</h2><p>Could not load the inventory data.</p>"; });
})();
