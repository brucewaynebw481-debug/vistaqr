// Interface 2: Customer AR Viewer Controller (Zero Admin Clutter)

function formatPKR(n) {
  return `PKR ${Number(n || 0).toLocaleString("en-PK")}`;
}

function showToast(msg) {
  let el = document.getElementById("cust-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "cust-toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__ct);
  window.__ct = setTimeout(() => el.classList.remove("show"), 2600);
}

function getRequestedDishId() {
  const pathMatch = window.location.pathname.match(/^\/(?:c|view)\/([^/?#]+)/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  const params = new URLSearchParams(window.location.search);
  return params.get("item") || "";
}

async function trackEvent(dishId, type) {
  try {
    await fetch(`/api/dishes/${encodeURIComponent(dishId)}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type })
    });
  } catch {
    // Non-blocking telemetry
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  let dishes = [];
  let venue  = { name: "Brew & Bite", city: "Gulberg III, Lahore" };
  let active = null;
  let lang   = "en";

  const viewer   = document.getElementById("ar-model");
  const badgeEl  = document.getElementById("dish-badge");
  const scaleEl  = document.getElementById("dish-scale");
  const titleEl  = document.getElementById("dish-title");
  const urduEl   = document.getElementById("dish-urdu");
  const priceEl  = document.getElementById("dish-price");
  const descEl   = document.getElementById("dish-desc");
  const catEl    = document.getElementById("dish-cat");
  const stripEl  = document.getElementById("menu-strip");

  function renderDish(trackScan = false) {
    if (!active) return;
    viewer.src = active.modelUrl;
    viewer.alt = `3D model of ${active.nameEn}`;
    badgeEl.textContent = active.badge || "3D / AR";
    scaleEl.textContent = `${active.scale || "1:1 Scale"}`;
    priceEl.textContent = formatPKR(active.pricePkr);
    catEl.textContent   = `${active.category || "Signature"} • ${active.sourceType === "photo-ar-frame" ? "3D AR Photo Frame" : "True-Scale 3D"}`;

    if (lang === "ur") {
      titleEl.textContent = active.nameUr || active.nameEn;
      titleEl.classList.add("urdu");
      urduEl.textContent = active.nameEn;
      urduEl.classList.remove("urdu");
      descEl.textContent = active.descUr || active.descEn;
      descEl.classList.add("urdu");
      document.getElementById("btn-launch-ar").textContent = "میز پر اصلی سائز دیکھیں (AR)";
      document.getElementById("strip-heading").textContent = "دیگر ڈشز 3D میں دیکھیں";
    } else {
      titleEl.textContent = active.nameEn;
      titleEl.classList.remove("urdu");
      urduEl.textContent = active.nameUr || "";
      urduEl.classList.add("urdu");
      descEl.textContent = active.descEn;
      descEl.classList.remove("urdu");
      document.getElementById("btn-launch-ar").textContent = "View Dish Life-Size on Table (AR)";
      document.getElementById("strip-heading").textContent = "Explore Restaurant Menu in 3D";
    }

    stripEl.innerHTML = "";
    dishes.forEach(d => {
      const btn = document.createElement("button");
      btn.className = `strip-item${d.id === active.id ? " active" : ""}`;
      btn.innerHTML = `
        <div>
          <strong>${lang === "ur" && d.nameUr ? d.nameUr : d.nameEn}</strong>
          <small>${d.scale} &bull; ${d.badge || "3D"}</small>
        </div>
        <span class="p-tag">${formatPKR(d.pricePkr)}</span>
      `;
      btn.addEventListener("click", () => {
        active = d;
        window.history.replaceState({}, "", `/c/${encodeURIComponent(d.id)}`);
        renderDish(true);
      });
      stripEl.appendChild(btn);
    });

    if (trackScan) trackEvent(active.id, "scan");
  }

  // Load Live Catalog from Backend Database
  try {
    const res = await fetch("/api/catalog");
    const data = await res.json();
    venue  = data.venue || venue;
    dishes = data.dishes || [];

    document.getElementById("venue-name").textContent = venue.name;
    document.getElementById("venue-city").textContent = venue.city;
    document.title = `${venue.name} — Smart AR Menu`;

    const reqId = getRequestedDishId();
    active = dishes.find(d => d.id === reqId) || dishes[0] || null;
    renderDish(true);
  } catch (err) {
    titleEl.textContent = "Menu temporarily unavailable";
    descEl.textContent  = "Please refresh or check your internet connection.";
  }

  // Dark / Light Mode Toggle (app-ar-viewer inspired)
  const themeBtn = document.getElementById("btn-theme");
  themeBtn.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("theme-light");
    themeBtn.textContent = isLight ? "Dark Mode" : "Light Mode";
  });

  // Bilingual Toggle
  const langBtn = document.getElementById("btn-lang");
  langBtn.addEventListener("click", () => {
    lang = lang === "en" ? "ur" : "en";
    langBtn.textContent = lang === "en" ? "اردو / EN" : "EN / اردو";
    renderDish(false);
    showToast(lang === "ur" ? "اردو موڈ فعال" : "Switched to English");
  });

  // Reset Camera
  document.getElementById("btn-reset-cam").addEventListener("click", () => {
    viewer.cameraOrbit = "auto auto auto";
    viewer.fieldOfView = "auto";
  });

  // Launch AR + Track Real AR Tap in Database
  const launchAr = () => {
    if (active) trackEvent(active.id, "ar_tap");
    if (viewer.canActivateAR) {
      viewer.activateAR();
    } else {
      showToast("Open this link over HTTPS on an iPhone or Android to place life-size on your table!");
    }
  };
  document.getElementById("btn-launch-ar").addEventListener("click", launchAr);
  document.getElementById("btn-ar-native").addEventListener("click", () => {
    if (active) trackEvent(active.id, "ar_tap");
  });
});
