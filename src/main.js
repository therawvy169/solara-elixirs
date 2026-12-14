import "./styles/main.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FLAVORS, PACK_PRICING } from "./data/flavors.js";
import { SolaraCanScene } from "./three/SolaraCanScene.js";

gsap.registerPlugin(ScrollTrigger);

const state = {
  flavorIndex: 0,
  cansPerWeek: 7,
  cadence: "subscribe", // "subscribe" | "onetime"
  boxCounts: {
    "blood-orange-yuzu": 3,
    "alphonso-mango-saffron": 0,
    "matcha-mint-lime": 0,
    "wild-berry-hibiscus": 0
  }
};

const els = {
  canvas: document.getElementById("solara-canvas"),
  flavorButtons: document.getElementById("flavor-buttons"),
  heroBatch: document.getElementById("hero-batch"),
  heroSubtitle: document.getElementById("hero-subtitle"),
  specSugar: document.getElementById("spec-sugar"),
  specCalories: document.getElementById("spec-calories"),
  specAdaptogen: document.getElementById("spec-adaptogen"),
  heroCrackBtn: document.getElementById("hero-crack-btn"),
  heroCrackLabel: document.getElementById("hero-crack-label"),
  hudCrackBtn: document.getElementById("hud-crack-btn"),
  heroBuildBtn: document.getElementById("hero-build-btn"),
  botanicalTitle: document.getElementById("botanical-title"),
  botanicalOrigin: document.getElementById("botanical-origin"),
  tastingNotes: document.getElementById("tasting-notes"),
  formulaBatch: document.getElementById("formula-batch"),
  ingredientList: document.getElementById("ingredient-list"),
  prevFlavorBtn: document.getElementById("prev-flavor-btn"),
  nextFlavorBtn: document.getElementById("next-flavor-btn"),
  labCal: document.getElementById("lab-cal"),
  cansSlider: document.getElementById("cans-slider"),
  sliderCansLabel: document.getElementById("slider-cans-label"),
  saveSugarKg: document.getElementById("save-sugar-kg"),
  saveSugarCubes: document.getElementById("save-sugar-cubes"),
  saveKcal: document.getElementById("save-kcal"),
  saveAdaptogens: document.getElementById("save-adaptogens"),
  navPackCount: document.getElementById("nav-pack-count"),
  openDrawerNav: document.getElementById("open-drawer-nav"),
  closeDrawerBtn: document.getElementById("close-drawer-btn"),
  drawerBackdrop: document.getElementById("drawer-backdrop"),
  packDrawer: document.getElementById("pack-drawer"),
  drawerSlotLabel: document.getElementById("drawer-slot-label"),
  drawerRemainingLabel: document.getElementById("drawer-remaining-label"),
  packSlotsBar: document.getElementById("pack-slots-bar"),
  drawerFlavorList: document.getElementById("drawer-flavor-list"),
  fillFlightBtn: document.getElementById("fill-flight-btn"),
  fillRestBtn: document.getElementById("fill-rest-btn"),
  clearPackBtn: document.getElementById("clear-pack-btn"),
  cadenceSub: document.getElementById("cadence-sub"),
  cadenceOnce: document.getElementById("cadence-once"),
  drawerUnitPrice: document.getElementById("drawer-unit-price"),
  drawerTotalPrice: document.getElementById("drawer-total-price"),
  checkoutBtn: document.getElementById("checkout-btn"),
  checkoutFeedback: document.getElementById("checkout-feedback")
};

function getCurrentFlavor() {
  return FLAVORS[state.flavorIndex];
}

function applyThemeTokens(flavor) {
  const root = document.documentElement.style;
  root.setProperty("--accent", flavor.accent);
  root.setProperty("--accent-dark", flavor.accentDark);
  root.setProperty("--bg-surface", flavor.bgSurface);
  root.setProperty("--bg-elevated", flavor.bgElevated);
  root.setProperty("--bg-tint", flavor.bgTint);
  root.setProperty("--ink", flavor.ink);
  root.setProperty("--ink-muted", flavor.inkMuted);
}

function renderFlavorButtons() {
  els.flavorButtons.innerHTML = "";
  FLAVORS.forEach((flavor, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `flavor-btn${idx === state.flavorIndex ? " active" : ""}`;
    btn.style.setProperty("--btn-accent", flavor.accent);
    btn.innerHTML = `
      <span class="flavor-swatch" style="background:${flavor.accent};"></span>
      <span class="flavor-btn-text">
        <span class="flavor-btn-name">${flavor.name}</span>
        <span class="flavor-btn-sub mono">${flavor.calories} KCAL · ${flavor.adaptogenDose.toUpperCase()}</span>
      </span>
    `;
    btn.addEventListener("click", () => selectFlavor(idx));
    els.flavorButtons.appendChild(btn);
  });
}

function updateFlavorContent(flavor) {
  els.heroBatch.textContent = flavor.batchCode;
  els.heroSubtitle.textContent = flavor.botanicalLead;
  els.specSugar.textContent = `${flavor.sugar}g`;
  els.specCalories.textContent = `${flavor.calories} KCAL`;
  els.specAdaptogen.textContent = flavor.adaptogenDose.toUpperCase();

  els.botanicalTitle.textContent = flavor.name;
  els.botanicalOrigin.textContent = flavor.origin;
  els.formulaBatch.textContent = flavor.batchCode;
  els.labCal.textContent = String(flavor.calories);

  els.tastingNotes.innerHTML = "";
  flavor.tastingNotes.forEach((note) => {
    const span = document.createElement("span");
    span.className = "tasting-chip mono";
    span.textContent = note.toUpperCase();
    els.tastingNotes.appendChild(span);
  });

  els.ingredientList.innerHTML = "";
  flavor.ingredients.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    els.ingredientList.appendChild(li);
  });

  const buttons = els.flavorButtons.querySelectorAll(".flavor-btn");
  buttons.forEach((btn, idx) => {
    btn.classList.toggle("active", idx === state.flavorIndex);
  });

  updateSavingsCalculator();
}

function updateSavingsCalculator() {
  const flavor = getCurrentFlavor();
  const weekly = state.cansPerWeek;
  const annualCans = weekly * 52;
  const sugarGramsSaved = annualCans * 39;
  const sugarKg = (sugarGramsSaved / 1000).toFixed(1);
  const cubes = Math.round(sugarGramsSaved / 4).toLocaleString();
  const kcalSaved = (annualCans * (150 - flavor.calories)).toLocaleString();

  const mgMatch = flavor.adaptogenDose.match(/(\d+)/);
  const mgPerCan = mgMatch ? Number(mgMatch[1]) : 150;
  const adaptogensGrams = ((annualCans * mgPerCan) / 1000).toFixed(1);

  els.sliderCansLabel.textContent = `${weekly} ${weekly === 1 ? "can" : "cans"} / week`;
  els.saveSugarKg.textContent = `${sugarKg} kg`;
  els.saveSugarCubes.textContent = `≈ ${cubes} sugar cubes skipped`;
  els.saveKcal.textContent = kcalSaved;
  els.saveAdaptogens.textContent = `${adaptogensGrams}g clean adaptogens gained`;
}

function getTotalCans() {
  return Object.values(state.boxCounts).reduce((sum, n) => sum + n, 0);
}

function updateDrawerUI() {
  const total = getTotalCans();
  const remaining = Math.max(0, PACK_PRICING.packSize - total);
  const casePrice =
    state.cadence === "subscribe" ? PACK_PRICING.subscribePrice : PACK_PRICING.oneTimePrice;
  const unitPrice = (casePrice / PACK_PRICING.packSize).toFixed(2);

  els.navPackCount.textContent = `${total}/${PACK_PRICING.packSize}`;
  els.drawerSlotLabel.textContent = `${total} / ${PACK_PRICING.packSize} CANS SELECTED`;
  els.drawerRemainingLabel.textContent =
    remaining === 0 ? "CASE COMPLETE" : `ADD ${remaining} MORE`;

  // Render 12 color-coded slots
  els.packSlotsBar.innerHTML = "";
  const slotColors = [];
  FLAVORS.forEach((flavor) => {
    const qty = state.boxCounts[flavor.id] || 0;
    for (let i = 0; i < qty; i++) {
      slotColors.push(flavor.accent);
    }
  });

  for (let i = 0; i < PACK_PRICING.packSize; i++) {
    const slot = document.createElement("div");
    slot.className = "pack-slot";
    if (slotColors[i]) {
      slot.style.backgroundColor = slotColors[i];
    }
    els.packSlotsBar.appendChild(slot);
  }

  // Render flavor quantity rows
  els.drawerFlavorList.innerHTML = "";
  FLAVORS.forEach((flavor) => {
    const qty = state.boxCounts[flavor.id] || 0;
    const row = document.createElement("div");
    row.className = "drawer-flavor-row";
    row.innerHTML = `
      <div class="drawer-flavor-info">
        <span class="drawer-swatch" style="background:${flavor.accent};"></span>
        <div>
          <h4>${flavor.name}</h4>
          <p class="mono">${flavor.calories} KCAL · ${flavor.adaptogenDose.toUpperCase()}</p>
        </div>
      </div>
      <div class="qty-controls">
        <button type="button" class="qty-btn" data-action="dec" data-id="${flavor.id}" aria-label="Decrease ${flavor.name}" ${qty === 0 ? "disabled" : ""}>−</button>
        <span class="qty-val mono">${qty}</span>
        <button type="button" class="qty-btn" data-action="inc" data-id="${flavor.id}" aria-label="Increase ${flavor.name}" ${total >= PACK_PRICING.packSize ? "disabled" : ""}>+</button>
      </div>
    `;
    els.drawerFlavorList.appendChild(row);
  });

  els.drawerFlavorList.querySelectorAll(".qty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      const currentTotal = getTotalCans();
      if (action === "inc" && currentTotal < PACK_PRICING.packSize) {
        state.boxCounts[id] += 1;
      } else if (action === "dec" && state.boxCounts[id] > 0) {
        state.boxCounts[id] -= 1;
      }
      els.checkoutFeedback.hidden = true;
      updateDrawerUI();
    });
  });

  els.cadenceSub.classList.toggle("active", state.cadence === "subscribe");
  els.cadenceOnce.classList.toggle("active", state.cadence === "onetime");

  els.drawerUnitPrice.textContent = `$${unitPrice} / CAN`;
  els.drawerTotalPrice.textContent = `$${casePrice}.00`;
  els.checkoutBtn.disabled = total !== PACK_PRICING.packSize;
  els.checkoutBtn.textContent =
    total === PACK_PRICING.packSize
      ? `Reserve 12-Pack — $${casePrice}.00`
      : `Add ${remaining} More Can${remaining === 1 ? "" : "s"} to Reserve`;
}

function openDrawer() {
  els.drawerBackdrop.hidden = false;
  els.packDrawer.classList.add("open");
  els.packDrawer.setAttribute("aria-hidden", "false");
}

function closeDrawer() {
  els.drawerBackdrop.hidden = true;
  els.packDrawer.classList.remove("open");
  els.packDrawer.setAttribute("aria-hidden", "true");
}

function applyPreset(preset) {
  if (preset === "flight") {
    state.boxCounts = {
      "blood-orange-yuzu": 3,
      "alphonso-mango-saffron": 3,
      "matcha-mint-lime": 3,
      "wild-berry-hibiscus": 3
    };
  } else if (preset === "sun") {
    state.boxCounts = {
      "blood-orange-yuzu": 6,
      "alphonso-mango-saffron": 0,
      "matcha-mint-lime": 6,
      "wild-berry-hibiscus": 0
    };
  }
  els.checkoutFeedback.hidden = true;
  updateDrawerUI();
  openDrawer();
}

// =========================================================
// INITIALIZE 3D STUDIO & INTERACTIONS
// =========================================================
const initialFlavor = getCurrentFlavor();
applyThemeTokens(initialFlavor);
renderFlavorButtons();
updateFlavorContent(initialFlavor);
updateDrawerUI();

const scene = new SolaraCanScene(els.canvas, initialFlavor, (isOpen) => {
  els.heroCrackBtn.classList.toggle("is-open", isOpen);
  els.hudCrackBtn.classList.toggle("is-open", isOpen);
  els.heroCrackLabel.textContent = isOpen ? "Close Can Tab" : "Crack Open Can";
  els.hudCrackBtn.textContent = isOpen ? "CLOSE CAN TAB" : "CRACK OPEN CAN";
});

// Re-render 2048x1024 label canvas once Google Fonts load cleanly
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    scene.refreshActiveTexture();
  });
}

function selectFlavor(nextIndex) {
  const normalized = (nextIndex + FLAVORS.length) % FLAVORS.length;
  if (normalized === state.flavorIndex) return;
  state.flavorIndex = normalized;
  const flavor = getCurrentFlavor();
  applyThemeTokens(flavor);
  updateFlavorContent(flavor);
  scene.setFlavor(flavor);
}

// Crack Open triggers
els.heroCrackBtn.addEventListener("click", () => scene.toggleOpen());
els.hudCrackBtn.addEventListener("click", () => scene.toggleOpen());

// Botanical prev/next
els.prevFlavorBtn.addEventListener("click", () => selectFlavor(state.flavorIndex - 1));
els.nextFlavorBtn.addEventListener("click", () => selectFlavor(state.flavorIndex + 1));

// Savings slider
els.cansSlider.addEventListener("input", (e) => {
  state.cansPerWeek = Number(e.target.value);
  updateSavingsCalculator();
});

// Drawer & Preset controls
els.openDrawerNav.addEventListener("click", openDrawer);
els.heroBuildBtn.addEventListener("click", openDrawer);
els.closeDrawerBtn.addEventListener("click", closeDrawer);
els.drawerBackdrop.addEventListener("click", closeDrawer);

document.querySelectorAll(".preset-card").forEach((card) => {
  card.addEventListener("click", () => applyPreset(card.dataset.preset));
});

els.fillFlightBtn.addEventListener("click", () => applyPreset("flight"));

els.fillRestBtn.addEventListener("click", () => {
  const total = getTotalCans();
  const remaining = PACK_PRICING.packSize - total;
  if (remaining > 0) {
    const activeId = getCurrentFlavor().id;
    state.boxCounts[activeId] += remaining;
    els.checkoutFeedback.hidden = true;
    updateDrawerUI();
  }
});

els.clearPackBtn.addEventListener("click", () => {
  Object.keys(state.boxCounts).forEach((k) => {
    state.boxCounts[k] = 0;
  });
  els.checkoutFeedback.hidden = true;
  updateDrawerUI();
});

els.cadenceSub.addEventListener("click", () => {
  state.cadence = "subscribe";
  updateDrawerUI();
});

els.cadenceOnce.addEventListener("click", () => {
  state.cadence = "onetime";
  updateDrawerUI();
});

els.checkoutBtn.addEventListener("click", () => {
  if (getTotalCans() !== PACK_PRICING.packSize) return;
  const casePrice =
    state.cadence === "subscribe" ? PACK_PRICING.subscribePrice : PACK_PRICING.oneTimePrice;
  const breakdown = FLAVORS.filter((f) => state.boxCounts[f.id] > 0)
    .map((f) => `${state.boxCounts[f.id]}× ${f.shortName}`)
    .join(" · ");

  els.checkoutFeedback.hidden = false;
  els.checkoutFeedback.innerHTML = `
    <strong>Reservation Ready — $${casePrice}.00</strong><br />
    <span class="mono" style="font-size:0.7rem;">${breakdown}</span><br />
    <span>Cold-chain dispatch allocation locked for 24 hours.</span>
  `;
});

// Scroll-driven 3D choreography across the 4 editorial sections
const sectionPoses = {
  hero: { posX: 1.22, posY: 0.04, scale: 1.0, tiltZ: -0.07, rotYOffset: 0 },
  botanicals: { posX: -1.2, posY: 0.06, scale: 1.04, tiltZ: 0.08, rotYOffset: -0.65 },
  lab: { posX: 1.22, posY: 0.02, scale: 0.98, tiltZ: -0.05, rotYOffset: 1.45 },
  pack: { posX: 0, posY: 0.72, scale: 0.82, tiltZ: 0.02, rotYOffset: 0.15 }
};

document.querySelectorAll("[data-section]").forEach((section) => {
  const key = section.dataset.section;
  const pose = sectionPoses[key];
  if (!pose) return;

  ScrollTrigger.create({
    trigger: section,
    start: "top 58%",
    end: "bottom 42%",
    onEnter: () => scene.setScrollChoreography(pose),
    onEnterBack: () => scene.setScrollChoreography(pose)
  });
});

// Escape closes drawer cleanly
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeDrawer();
});
