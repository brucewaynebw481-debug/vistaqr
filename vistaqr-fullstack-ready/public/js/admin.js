// Interface 1: Restaurant Owner / Admin Portal Controller

const TOKEN_KEY = "vistaqr_admin_token";

function formatPKR(n) {
  return `PKR ${Number(n || 0).toLocaleString("en-PK")}`;
}

function showToast(msg) {
  let el = document.getElementById("admin-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "admin-toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__at);
  window.__at = setTimeout(() => el.classList.remove("show"), 2800);
}

function makeQrSvg(text, size = 104) {
  if (typeof window.qrcode !== "function") return "<span>QR</span>";
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const svg = qr.createSvgTag({ scalable: true, margin: 4 });
  return svg.replace("<svg ", `<svg style="width:${size}px;height:${size}px;display:block;" `);
}

function downloadQrPng(text, filename) {
  if (typeof window.qrcode !== "function") return;
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const m = 4;
  const scale = Math.max(8, Math.floor(600 / (count + m * 2)));
  const sz = (count + m * 2) * scale;
  const cv = document.createElement("canvas");
  cv.width = sz; cv.height = sz;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, sz, sz);
  ctx.fillStyle = "#0C0F14";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + m) * scale, (r + m) * scale, scale, scale);
    }
  }
  const a = document.createElement("a");
  a.download = `${filename}.png`;
  a.href = cv.toDataURL("image/png");
  a.click();
  showToast(`Saved ${filename}.png`);
}

document.addEventListener("DOMContentLoaded", () => {
  let token = sessionStorage.getItem(TOKEN_KEY) || "";
  let catalog = { venue: {}, dishes: [] };
  let printFormat = "tent"; // 'tent' or 'coaster'
  let selectedFile = null;

  const loginView = document.getElementById("login-view");
  const dashView  = document.getElementById("dashboard-view");
  const logoutBtn = document.getElementById("btn-logout");
  const originIn  = document.getElementById("qr-origin-input");
  const warnBox   = document.getElementById("admin-local-warn");

  originIn.value = window.location.origin;

  function getOrigin() {
    return (originIn.value.trim() || window.location.origin).replace(/\/+$/, "");
  }

  function authHeaders(extra = {}) {
    return { Authorization: `Bearer ${token}`, ...extra };
  }

  function setLoggedIn(state) {
    loginView.style.display = state ? "none" : "grid";
    dashView.style.display  = state ? "block" : "none";
    logoutBtn.style.display = state ? "inline-flex" : "none";
  }

  async function loadCatalog() {
    const res = await fetch("/api/catalog");
    catalog = await res.json();

    // Populate Venue form
    document.getElementById("v-name").value    = catalog.venue.name || "";
    document.getElementById("v-city").value    = catalog.venue.city || "";
    document.getElementById("v-tagline").value = catalog.venue.tagline || "";

    // KPI counts
    const totalScans = catalog.dishes.reduce((s, d) => s + (d.scans || 0), 0);
    const totalAr    = catalog.dishes.reduce((s, d) => s + (d.arTaps || 0), 0);
    document.getElementById("kpi-dishes").textContent = String(catalog.dishes.length);
    document.getElementById("kpi-scans").textContent  = String(totalScans);
    document.getElementById("kpi-ar").textContent     = String(totalAr);

    renderManageList();
    renderPrintableCards();
  }

  function renderManageList() {
    const listEl = document.getElementById("manage-dishes-list");
    const origin = getOrigin();
    listEl.innerHTML = "";

    catalog.dishes.forEach(d => {
      const url = `${origin}/c/${encodeURIComponent(d.id)}`;
      const row = document.createElement("div");
      row.className = "manage-row";
      row.innerHTML = `
        <div class="manage-meta" style="flex:1; min-width: 200px;">
          <strong>${d.nameEn} <span style="color:var(--gold-bright); font-weight:700;">&bull; ${formatPKR(d.pricePkr)}</span></strong>
          <span>${d.sourceType === "photo-ar-frame" ? "3D AR Photo Frame" : "3D .GLB Model"} &bull; ${d.scale}</span>
          <div class="manage-stats">
            <span class="stat-pill">Scans: ${d.scans || 0}</span>
            <span class="stat-pill-ar">AR Taps: ${d.arTaps || 0}</span>
          </div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <a href="/c/${encodeURIComponent(d.id)}" target="_blank" class="btn btn-ghost btn-sm">View</a>
          <button type="button" class="btn btn-gold btn-sm btn-qr-dl">QR PNG</button>
          <button type="button" class="btn btn-ghost btn-sm btn-edit-price">Edit PKR</button>
          <button type="button" class="btn btn-danger btn-sm btn-del-dish">Delete</button>
        </div>
      `;

      row.querySelector(".btn-qr-dl").addEventListener("click", () => downloadQrPng(url, `vistaqr-${d.id}`));

      row.querySelector(".btn-edit-price").addEventListener("click", async () => {
        const nextPrice = prompt(`Enter new PKR price for "${d.nameEn}":`, String(d.pricePkr));
        if (nextPrice === null) return;
        const val = Number(nextPrice);
        if (!Number.isFinite(val) || val < 0) return showToast("Invalid price");
        const r = await fetch(`/api/dishes/${encodeURIComponent(d.id)}`, {
          method: "PUT",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ pricePkr: val })
        });
        if (r.ok) { showToast("Price updated!"); loadCatalog(); }
        else showToast("Update failed — please sign in again.");
      });

      row.querySelector(".btn-del-dish").addEventListener("click", async () => {
        if (!confirm(`Delete "${d.nameEn}" from your live AR menu?`)) return;
        const r = await fetch(`/api/dishes/${encodeURIComponent(d.id)}`, {
          method: "DELETE",
          headers: authHeaders()
        });
        if (r.ok) { showToast("Dish removed."); loadCatalog(); }
      });

      listEl.appendChild(row);
    });
  }

  function renderPrintableCards() {
    const area   = document.getElementById("printable-card-area");
    const origin = getOrigin();
    const top4   = catalog.dishes.slice(0, 4);
    const vName  = catalog.venue.name || "Brew & Bite";
    const vCity  = catalog.venue.city || "Lahore, Pakistan";

    if (/localhost|127\.0\.0\.1/i.test(origin)) {
      warnBox.style.display = "block";
      warnBox.innerHTML = `Currently encoding <code>${origin}</code>. To scan these QR codes from customer phones, deploy free on <strong>Render.com</strong> (no credit card) or run <code>npm run tunnel</code> and paste your public <code>https://</code> link above!`;
    } else {
      warnBox.style.display = "none";
    }

    if (printFormat === "coaster") {
      // 4-Up Cut-Out Square Coaster Cards
      area.innerHTML = `
        <div class="coaster-sheet">
          ${top4.map(d => {
            const u = `${origin}/c/${encodeURIComponent(d.id)}`;
            return `
              <div class="coaster-card">
                <div style="font-size:0.62rem; letter-spacing:0.16em; text-transform:uppercase; color:#D6A44B; font-weight:800;">${vName} &bull; AR COASTER</div>
                <div class="qr-box">${makeQrSvg(u, 100)}</div>
                <strong style="display:block; font-size:0.86rem; color:#F8F4EC;">${d.nameEn}</strong>
                <div style="font-size:0.78rem; color:#ECC87E; font-weight:700; margin-top:2px;">${formatPKR(d.pricePkr)}</div>
                <div style="font-size:0.65rem; color:#94A3B8; margin-top:3px;">Scan to view life-size on table</div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    } else {
      // Exotic A5 Acrylic Tabletop Menu Tent
      area.innerHTML = `
        <div class="tent-sheet">
          <div style="font-size:0.68rem; font-weight:800; letter-spacing:0.18em; text-transform:uppercase; color:#D6A44B;">SMART AR RESTAURANT MENU</div>
          <h3 style="font-family:var(--font-display); font-size:2rem; margin:6px 0 2px; color:#F8F4EC;">${vName}</h3>
          <div style="font-size:0.82rem; color:#B6AFA2;">${vCity}</div>
          <div class="gold-rule"></div>
          <div style="font-size:0.86rem; font-weight:700;">Scan Any QR Code &rarr; See Dish Life-Size on Table</div>
          <div style="font-size:0.72rem; color:#94A3B8; margin-top:2px;">Zero App Download &bull; iPhone &amp; Android</div>
          <div class="qr-grid-4">
            ${top4.map(d => {
              const u = `${origin}/c/${encodeURIComponent(d.id)}`;
              return `
                <div class="qr-slot">
                  <div class="qr-box">${makeQrSvg(u, 102)}</div>
                  <strong>${d.nameEn}</strong>
                  <span>${formatPKR(d.pricePkr)}</span>
                </div>
              `;
            }).join("")}
          </div>
          <div style="margin-top:16px; padding-top:10px; border-top:1px solid rgba(214,164,75,0.22); font-size:0.7rem; color:#94A3B8;">
            Powered by <strong style="color:#ECC87E;">VistaQR Pakistan</strong>
          </div>
        </div>
      `;
    }
  }

  // Login Form
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("login-error");
    errEl.style.display = "none";
    const pin = document.getElementById("pin-input").value.trim();
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin })
    });
    const data = await r.json();
    if (!r.ok) {
      errEl.textContent = data.error || "Invalid PIN";
      errEl.style.display = "block";
      return;
    }
    token = data.token;
    sessionStorage.setItem(TOKEN_KEY, token);
    setLoggedIn(true);
    loadCatalog();
    showToast("Signed in to Owner Portal");
  });

  logoutBtn.addEventListener("click", () => {
    token = "";
    sessionStorage.removeItem(TOKEN_KEY);
    setLoggedIn(false);
  });

  // Dropzone for .glb or .jpg/.png Photo
  const dz = document.getElementById("file-dropzone");
  const fileIn = document.getElementById("dish-file");
  const fileLbl = document.getElementById("file-picked-label");

  function pickFile(f) {
    if (!f) return;
    selectedFile = f;
    const isPhoto = /\.(jpg|jpeg|png)$/i.test(f.name);
    fileLbl.textContent = isPhoto
      ? `Photo selected: ${f.name} — will auto-convert to 3D Gold AR Frame (.glb)!`
      : `3D Model selected: ${f.name} (${(f.size / 1024).toFixed(0)} KB)`;
  }

  dz.addEventListener("click", () => fileIn.click());
  fileIn.addEventListener("change", (e) => pickFile(e.target.files[0]));
  dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
  dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
  dz.addEventListener("drop", (e) => {
    e.preventDefault();
    dz.classList.remove("dragover");
    pickFile(e.dataTransfer.files[0]);
  });

  // Publish New Dish to Backend Server
  document.getElementById("add-dish-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("btn-publish-dish");
    btn.disabled = true;
    btn.textContent = "Uploading & Building AR Asset…";

    try {
      const fd = new FormData();
      fd.append("nameEn", document.getElementById("f-name-en").value.trim());
      fd.append("nameUr", document.getElementById("f-name-ur").value.trim());
      fd.append("pricePkr", document.getElementById("f-price").value);
      fd.append("category", document.getElementById("f-category").value);
      fd.append("scale", document.getElementById("f-scale").value.trim());
      fd.append("badge", document.getElementById("f-badge").value.trim());
      fd.append("descEn", document.getElementById("f-desc").value.trim());
      if (selectedFile) fd.append("file", selectedFile);

      const r = await fetch("/api/dishes", {
        method: "POST",
        headers: authHeaders(),
        body: fd
      });
      const data = await r.json();
      if (!r.ok) {
        showToast(data.error || "Upload failed");
      } else {
        showToast(`Published "${data.dish.nameEn}" — live QR ready!`);
        e.target.reset();
        selectedFile = null;
        fileLbl.textContent = "Max 15 MB • Photos auto-convert to 3D AR Frame (.glb)";
        loadCatalog();
      }
    } finally {
      btn.disabled = false;
      btn.textContent = "+ Upload & Publish Live AR Dish";
    }
  });

  // Update Venue Branding
  document.getElementById("venue-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await fetch("/api/venue", {
      method: "PUT",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        name: document.getElementById("v-name").value.trim(),
        city: document.getElementById("v-city").value.trim(),
        tagline: document.getElementById("v-tagline").value.trim()
      })
    });
    if (r.ok) { showToast("Restaurant info saved!"); loadCatalog(); }
  });

  // Print Format Tabs & Buttons
  document.querySelectorAll(".print-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      printFormat = tab.dataset.fmt;
      document.querySelectorAll(".print-tab").forEach(t => t.classList.toggle("active", t === tab));
      renderPrintableCards();
    });
  });

  originIn.addEventListener("input", () => { renderManageList(); renderPrintableCards(); });
  document.getElementById("btn-print-cards").addEventListener("click", () => window.print());
  document.getElementById("btn-refresh-stats").addEventListener("click", () => { loadCatalog(); showToast("Counts refreshed"); });
  document.getElementById("btn-export-csv").addEventListener("click", () => {
    window.open(`/api/analytics/csv?token=${encodeURIComponent(token)}`, "_blank");
  });

  // Auto-restore session if already logged in this tab
  if (token) {
    setLoggedIn(true);
    loadCatalog();
  }
});
