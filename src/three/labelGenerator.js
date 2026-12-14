import * as THREE from "three";

const textureCache = new Map();

export function clearTextureCache() {
  textureCache.forEach(({ colorTexture, roughnessTexture }) => {
    colorTexture.dispose();
    roughnessTexture.dispose();
  });
  textureCache.clear();
}

function drawBotanicalIllustration(ctx, flavor, cx, cy, radius) {
  ctx.save();
  ctx.translate(cx, cy);

  if (flavor.botanicalFocus === "citrus") {
    // Stylized blood orange & yuzu botanical wheel + leaves
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.arc(0, 0, radius * 0.72, -0.22, 0.22);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? flavor.accent : flavor.accentDark;
      ctx.globalAlpha = i % 2 === 0 ? 0.88 : 0.72;
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = flavor.accent;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = flavor.canSecondaryColor;
    ctx.globalAlpha = 0.45;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (flavor.botanicalFocus === "saffron") {
    // Golden mango crescent + Kashmiri saffron threads
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.76, -0.9, 2.5);
    ctx.arc(radius * 0.26, -radius * 0.16, radius * 0.62, 2.3, -0.7, true);
    ctx.closePath();
    ctx.fillStyle = flavor.accent;
    ctx.fill();

    // Saffron stigmas
    ctx.globalAlpha = 0.95;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-radius * 0.2 + i * 10, radius * 0.5);
      ctx.bezierCurveTo(
        i * 22,
        0,
        i * 34 + 18,
        -radius * 0.35,
        i * 42 + 10,
        -radius * 0.85
      );
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "#B8341B";
      ctx.stroke();
    }
  } else if (flavor.botanicalFocus === "mint") {
    // Ceremonial matcha circle + twin spearmint leaves + lime arc
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
    ctx.fillStyle = flavor.accent;
    ctx.fill();

    ctx.globalAlpha = 0.92;
    [-0.55, 0.45].forEach((angle, idx) => {
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.65);
      ctx.quadraticCurveTo(radius * 0.55, 0, 0, -radius * 0.75);
      ctx.quadraticCurveTo(-radius * 0.55, 0, 0, radius * 0.65);
      ctx.fillStyle = idx === 0 ? flavor.accent : "#40916C";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, radius * 0.55);
      ctx.lineTo(0, -radius * 0.62);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = flavor.canBaseColor;
      ctx.stroke();
      ctx.restore();
    });
  } else {
    // Wild berry & hibiscus five-petal symmetry
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(
        -radius * 0.45,
        -radius * 0.45,
        -radius * 0.32,
        -radius * 0.98,
        0,
        -radius * 0.92
      );
      ctx.bezierCurveTo(
        radius * 0.32,
        -radius * 0.98,
        radius * 0.45,
        -radius * 0.45,
        0,
        0
      );
      ctx.fillStyle = i % 2 === 0 ? flavor.accent : flavor.accentDark;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2;
      const r = j === 0 ? 0 : 18;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 9, 0, Math.PI * 2);
      ctx.fillStyle = "#F5D0DF";
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawBarcode(ctx, x, y, w, h, code, inkColor) {
  ctx.save();
  ctx.fillStyle = inkColor;
  const bars = 46;
  const step = w / bars;
  let seed = 0;
  for (let i = 0; i < code.length; i++) {
    seed += code.charCodeAt(i) * (i + 1);
  }
  for (let i = 0; i < bars; i++) {
    const val = (seed * (i + 7) + i * 31) % 10;
    if (i < 3 || i > bars - 4 || val > 3) {
      const barW = val % 3 === 0 ? step * 0.78 : step * 0.45;
      const barH = i < 3 || i > bars - 4 ? h : h - 18;
      ctx.fillRect(x + i * step, y, barW, barH);
    }
  }
  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.fillText(code, x + w / 2, y + h + 4);
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let curY = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + " ";
    if (ctx.measureText(testLine).width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, curY);
      line = words[n] + " ";
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, curY);
  }
  return curY + lineHeight;
}

export function createCanTextures(flavor) {
  if (textureCache.has(flavor.id)) {
    return textureCache.get(flavor.id);
  }

  const width = 2048;
  const height = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // 1. Base editorial background with subtle vertical metallic gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, flavor.canBaseColor);
  bgGrad.addColorStop(0.5, "#FFFFFF");
  bgGrad.addColorStop(1, flavor.canBaseColor);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal brushed-aluminum micro-lines
  ctx.strokeStyle = "rgba(0,0,0,0.025)";
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Top & bottom metallic color trim bands
  ctx.fillStyle = flavor.accent;
  ctx.fillRect(0, 0, width, 26);
  ctx.fillRect(0, height - 26, width, 26);

  // Swiss editorial grid hairlines
  ctx.strokeStyle = flavor.canSecondaryColor;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 52, width - 96, height - 104);

  // Vertical column dividers (Left Wing | Front Hero | Right Nutrition Wing)
  [540, 1508].forEach((vx) => {
    ctx.beginPath();
    ctx.moveTo(vx, 52);
    ctx.lineTo(vx, height - 52);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // =========================================================
  // FRONT PANEL (Centered at x = 1024)
  // =========================================================
  const cx = 1024;

  // Top metadata strip
  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textAlign = "left";
  ctx.fillText(`NO. ${flavor.index}`, 584, 102);
  ctx.textAlign = "right";
  ctx.fillText(flavor.batchCode, 1464, 102);

  // Thin rule
  ctx.strokeStyle = flavor.accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(584, 124);
  ctx.lineTo(1464, 124);
  ctx.stroke();

  // Brand Name: SOLARA
  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.textAlign = "center";
  ctx.font = '700 132px "Playfair Display", Georgia, serif';
  ctx.fillText("SOLARA", cx, 268);

  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = flavor.accent;
  ctx.fillText("COLD-PRESSED BOTANICAL ELIXIR", cx, 314);

  // Central Botanical Art Emblem
  drawBotanicalIllustration(ctx, flavor, cx, 504, 136);

  // Flavor Name (editorial split on '&' if long)
  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.font = '600 54px "Playfair Display", Georgia, serif';
  ctx.fillText(flavor.name, cx, 718);

  ctx.fillStyle = flavor.inkMuted;
  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(flavor.subtitle, cx, 760);

  // Tasting notes pill tags
  ctx.font = '500 18px "JetBrains Mono", monospace';
  const pillsText = flavor.tastingNotes.join("   ·   ").toUpperCase();
  ctx.fillStyle = flavor.accent;
  ctx.fillText(pillsText, cx, 814);

  // Bottom clinical telemetry bar
  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.fillRect(584, 856, 880, 84);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '600 22px "JetBrains Mono", monospace';
  const metrics = [
    `${flavor.sugar}G SUGAR`,
    `${flavor.calories} KCAL`,
    flavor.adaptogenDose.toUpperCase(),
    "330 ML"
  ];
  const colW = 880 / metrics.length;
  metrics.forEach((m, idx) => {
    ctx.textAlign = "center";
    ctx.fillText(m, 584 + colW * idx + colW / 2, 906);
  });

  // =========================================================
  // LEFT WING (x = 48 .. 540): Craft Provenance & Story
  // =========================================================
  ctx.save();
  ctx.fillStyle = flavor.accent;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textAlign = "left";
  ctx.fillText("BOTANICAL PROVENANCE", 88, 114);

  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.font = '700 40px "Playfair Display", Georgia, serif';
  ctx.fillText("Zero-Sugar", 88, 178);
  ctx.fillText("Formulation", 88, 224);

  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = flavor.inkMuted;
  let nextY = wrapText(ctx, flavor.botanicalLead, 88, 290, 410, 34);

  ctx.fillStyle = flavor.accent;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText("ORIGIN", 88, nextY + 34);

  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  wrapText(ctx, flavor.origin, 88, nextY + 68, 410, 30);

  // Large vertical watermark
  ctx.translate(150, 910);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '700 64px "Playfair Display", Georgia, serif';
  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.globalAlpha = 0.08;
  ctx.fillText("SPARKLING ELIXIR", 0, 0);
  ctx.restore();

  // =========================================================
  // RIGHT WING (x = 1508 .. 2000): Nutrition Facts & Barcode
  // =========================================================
  ctx.save();
  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.textAlign = "left";
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Nutrition Facts", 1546, 114);

  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillStyle = flavor.inkMuted;
  ctx.fillText(`Serving Size: 1 Can (${flavor.nutrition.serving})`, 1546, 148);

  ctx.fillStyle = flavor.canSecondaryColor;
  ctx.fillRect(1546, 166, 414, 6);

  const rows = [
    ["Calories", flavor.nutrition.calories],
    ["Total Sugars", flavor.nutrition.totalSugars],
    ["Added Sugars", flavor.nutrition.addedSugars],
    ["Total Carbs", flavor.nutrition.carbs],
    ["Sodium", flavor.nutrition.sodium],
    ["Vitamin C", flavor.nutrition.vitaminC],
    ["Active Botanical", flavor.nutrition.active]
  ];

  let ry = 208;
  rows.forEach(([label, val], idx) => {
    ctx.font = idx === 0 || idx === 1 ? '700 20px "JetBrains Mono", monospace' : '500 19px "JetBrains Mono", monospace';
    ctx.fillStyle = idx === 1 ? flavor.accent : flavor.canSecondaryColor;
    ctx.textAlign = "left";
    ctx.fillText(label, 1546, ry);
    ctx.textAlign = "right";
    ctx.fillText(val, 1960, ry);

    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(1546, ry + 14);
    ctx.lineTo(1960, ry + 14);
    ctx.stroke();
    ry += 44;
  });

  ctx.textAlign = "left";
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillStyle = flavor.accent;
  ctx.fillText("INGREDIENTS", 1546, ry + 26);

  ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = flavor.inkMuted;
  wrapText(ctx, flavor.ingredients.join(", ") + ".", 1546, ry + 58, 414, 26);

  // Barcode at bottom right
  drawBarcode(ctx, 1560, 816, 386, 108, flavor.barcode, flavor.canSecondaryColor);
  ctx.restore();

  const colorTexture = new THREE.CanvasTexture(canvas);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  colorTexture.anisotropy = 8;
  colorTexture.needsUpdate = true;

  // Companion roughness map: satin paper body, glossy accents & top/bottom metallic bands
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = 512;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext("2d");
  rctx.fillStyle = "#5c5c5c"; // satin label ~0.36 roughness
  rctx.fillRect(0, 0, 512, 256);
  rctx.fillStyle = "#262626"; // glossier top/bottom bands
  rctx.fillRect(0, 0, 512, 8);
  rctx.fillRect(0, 248, 512, 8);
  rctx.fillRect(146, 214, 220, 22); // glossy bottom telemetry bar
  const roughnessTexture = new THREE.CanvasTexture(roughCanvas);
  roughnessTexture.needsUpdate = true;

  const result = { colorTexture, roughnessTexture };
  textureCache.set(flavor.id, result);
  return result;
}
