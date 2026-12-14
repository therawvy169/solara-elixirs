import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { createCanTextures, clearTextureCache } from "./labelGenerator.js";

function createSoftShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
  grad.addColorStop(0, "rgba(18, 14, 12, 0.38)");
  grad.addColorStop(0.45, "rgba(18, 14, 12, 0.16)");
  grad.addColorStop(1, "rgba(18, 14, 12, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createCitrusSliceTexture(rindColor, pulpColor) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);

  // Outer rind
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fillStyle = rindColor;
  ctx.fill();

  // White pith
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.fillStyle = "#FAF6EE";
  ctx.fill();

  // Pulp wedges
  const wedges = 9;
  for (let i = 0; i < wedges; i++) {
    const a1 = (i / wedges) * Math.PI * 2 + 0.05;
    const a2 = ((i + 1) / wedges) * Math.PI * 2 - 0.05;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.arc(128, 128, 102, a1, a2);
    ctx.closePath();
    ctx.fillStyle = pulpColor;
    ctx.fill();
  }

  // Center core
  ctx.beginPath();
  ctx.arc(128, 128, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#FAF6EE";
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPullTabGeometry() {
  const shape = new THREE.Shape();
  // Elongated rounded capsule for pull-tab
  const w = 0.14;
  const len = 0.42;
  shape.moveTo(-w, -0.06);
  shape.lineTo(-w, len - w);
  shape.absarc(0, len - w, w, Math.PI, 0, true);
  shape.lineTo(w, -0.06);
  shape.absarc(0, -0.06, w, 0, Math.PI, true);

  // Finger hole at the lift end
  const hole = new THREE.Path();
  hole.absarc(0, len - w - 0.02, 0.075, 0, Math.PI * 2, false);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createMintLeafMesh(material) {
  const geo = new THREE.PlaneGeometry(0.28, 0.54, 6, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (y + 0.27) / 0.54; // 0 at stem, 1 at tip
    const widthScale = Math.sin(t * Math.PI) * (1 - t * 0.15);
    const arch = Math.sin(t * Math.PI) * 0.08 - Math.abs(x) * 0.22;
    pos.setX(i, x * widthScale);
    pos.setZ(i, arch);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function playCanCrackSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. Metallic tab snap click
    const osc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
    clickGain.gain.setValueAtTime(0.18, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(clickGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);

    // 2. Crisp effervescent CO2 hiss
    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(4200, now + 0.03);
    filter.Q.setValueAtTime(1.1, now + 0.03);

    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.001, now);
    hissGain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    noise.connect(filter).connect(hissGain).connect(ctx.destination);
    noise.start(now + 0.02);
    noise.stop(now + 0.56);

    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // Ignore audio context restrictions cleanly
  }
}

export class SolaraCanScene {
  constructor(canvas, initialFlavor, onOpenChange) {
    this.canvas = canvas;
    this.currentFlavor = initialFlavor;
    this.onOpenChange = onOpenChange;
    this.isOpen = false;
    this.disposed = false;

    this.pointer = {
      isDragging: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      velY: 0,
      velX: 0,
      targetRotY: 0,
      targetRotX: 0.06,
      spinOffset: 0
    };

    this.scrollState = {
      posX: 1.15,
      posY: 0.05,
      scale: 1.0,
      tiltZ: -0.07,
      rotYOffset: 0
    };

    this.clock = new THREE.Clock();
    this._initRenderer();
    this._initScene();
    this._buildCan();
    this._buildCondensation();
    this._buildBotanicals();
    this._buildBubbles();
    this._bindEvents();

    this.setFlavor(initialFlavor, { immediate: true });
    this._resize();
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();

    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    this.camera.position.set(0, 0.12, 8.6);

    // Procedural studio environment for crisp aluminum reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.035);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.85;
    pmremGenerator.dispose();

    // Studio three-point + dynamic flavor rim lighting
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf3, 2.2);
    this.keyLight.position.set(4.5, 6.2, 5.5);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xdce8ff, 0.95);
    this.fillLight.position.set(-5.5, 2.0, 4.0);
    this.scene.add(this.fillLight);

    this.rimLightPrimary = new THREE.PointLight(
      new THREE.Color(this.currentFlavor.rimColor),
      18,
      14,
      1.6
    );
    this.rimLightPrimary.position.set(3.2, 1.4, -2.8);
    this.scene.add(this.rimLightPrimary);

    this.rimLightSecondary = new THREE.PointLight(
      new THREE.Color(this.currentFlavor.secondaryRim),
      12,
      12,
      1.6
    );
    this.rimLightSecondary.position.set(-3.0, -1.6, -2.2);
    this.scene.add(this.rimLightSecondary);

    // Root stage container moved by scroll choreography
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);

    // Levitation + drag rotation container
    this.canPivotGroup = new THREE.Group();
    this.stageGroup.add(this.canPivotGroup);

    // Soft floating floor shadow
    const shadowGeo = new THREE.PlaneGeometry(3.2, 3.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createSoftShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = -2.25;
    this.stageGroup.add(this.shadowMesh);
  }

  _buildCan() {
    this.aluminumMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#e8ecef"),
      metalness: 0.92,
      roughness: 0.21,
      envMapIntensity: 1.25
    });

    this.darkCavityMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#141212"),
      metalness: 0.55,
      roughness: 0.45
    });

    // Sleek 330ml can Lathe profile (concave base + body core + necked shoulder + curled seam)
    const pts = [
      new THREE.Vector2(0.0, -1.64),
      new THREE.Vector2(0.32, -1.68),
      new THREE.Vector2(0.52, -1.78),
      new THREE.Vector2(0.57, -1.77),
      new THREE.Vector2(0.64, -1.64),
      new THREE.Vector2(0.716, -1.49),
      new THREE.Vector2(0.716, 1.35),
      new THREE.Vector2(0.675, 1.52),
      new THREE.Vector2(0.625, 1.67),
      new THREE.Vector2(0.646, 1.74),
      new THREE.Vector2(0.632, 1.785),
      new THREE.Vector2(0.592, 1.782),
      new THREE.Vector2(0.575, 1.70),
      new THREE.Vector2(0.52, 1.685),
      new THREE.Vector2(0.0, 1.685)
    ];
    const shellGeo = new THREE.LatheGeometry(pts, 96);
    this.canShell = new THREE.Mesh(shellGeo, this.aluminumMat);
    this.canPivotGroup.add(this.canShell);

    // Body label wrap cylinder (thetaStart = PI so center x=1024 faces +Z camera)
    const { colorTexture, roughnessTexture } = createCanTextures(this.currentFlavor);
    this.labelMat = new THREE.MeshPhysicalMaterial({
      map: colorTexture,
      roughnessMap: roughnessTexture,
      metalness: 0.34,
      roughness: 0.32,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.05
    });
    const labelGeo = new THREE.CylinderGeometry(0.721, 0.721, 2.81, 96, 1, true, Math.PI);
    this.labelMesh = new THREE.Mesh(labelGeo, this.labelMat);
    this.labelMesh.position.y = -0.07;
    this.canPivotGroup.add(this.labelMesh);

    // Top lid details: dark drinking aperture underneath score flap
    const apertureGeo = new THREE.CircleGeometry(0.155, 28);
    apertureGeo.rotateX(-Math.PI / 2);
    const apertureMesh = new THREE.Mesh(apertureGeo, this.darkCavityMat);
    apertureMesh.position.set(0, 1.689, 0.25);
    apertureMesh.scale.set(0.88, 1, 1.18);
    this.canPivotGroup.add(apertureMesh);

    // Score flap hinged at inner edge so it dips down when cracked open
    this.flapPivot = new THREE.Group();
    this.flapPivot.position.set(0, 1.693, 0.09);
    const flapGeo = new THREE.CircleGeometry(0.148, 28);
    flapGeo.rotateX(-Math.PI / 2);
    const flapMesh = new THREE.Mesh(flapGeo, this.aluminumMat);
    flapMesh.position.set(0, 0, 0.16);
    flapMesh.scale.set(0.84, 1, 1.12);
    this.flapPivot.add(flapMesh);
    this.canPivotGroup.add(this.flapPivot);

    // Central aluminum rivet
    const rivetGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.04, 24);
    const rivetMesh = new THREE.Mesh(rivetGeo, this.aluminumMat);
    rivetMesh.position.set(0, 1.702, -0.02);
    this.canPivotGroup.add(rivetMesh);

    // Articulated pull-tab pivoted around rivet
    this.tabPivot = new THREE.Group();
    this.tabPivot.position.set(0, 1.72, -0.02);
    const tabGeo = createPullTabGeometry();
    const tabMesh = new THREE.Mesh(tabGeo, this.aluminumMat);
    // Rotate so finger loop faces -Z and nose points +Z over the score flap
    tabMesh.rotation.y = Math.PI;
    tabMesh.position.set(0, 0, 0.08);
    this.tabPivot.add(tabMesh);
    this.canPivotGroup.add(this.tabPivot);
  }

  _buildCondensation() {
    const count = 156;
    const dropGeo = new THREE.SphereGeometry(1, 10, 8);
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.05,
      transmission: 0.85,
      ior: 1.333,
      thickness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.92
    });

    this.dropletMesh = new THREE.InstancedMesh(dropGeo, dropMat, count);
    const dummy = new THREE.Object3D();

    // Deterministic LCG for crisp repeatable droplets without frame jitter
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2;
      const y = -1.36 + rand() * 2.64;
      const r = 0.721;
      const baseScale = 0.012 + Math.pow(rand(), 2) * 0.024;

      dummy.position.set(Math.sin(theta) * r, y, Math.cos(theta) * r);
      dummy.lookAt(Math.sin(theta) * 2, y, Math.cos(theta) * 2);
      dummy.scale.set(baseScale, baseScale * (1.05 + rand() * 0.45), baseScale * 0.58);
      dummy.updateMatrix();
      this.dropletMesh.setMatrixAt(i, dummy.matrix);
    }
    this.dropletMesh.instanceMatrix.needsUpdate = true;
    this.canPivotGroup.add(this.dropletMesh);
  }

  _buildBotanicals() {
    this.botanicalGroup = new THREE.Group();
    this.stageGroup.add(this.botanicalGroup);
    this.botanicalItems = [];

    // 2 Citrus slices
    this.citrusMat = new THREE.MeshStandardMaterial({
      map: createCitrusSliceTexture("#E85D3F", "#F28B6B"),
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      roughness: 0.45,
      metalness: 0.04
    });

    const sliceGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.045, 32);
    const sliceConfigs = [
      { radius: 1.85, angle: 0.4, y: 0.95, speed: 0.24, tilt: 0.5 },
      { radius: 2.05, angle: 3.6, y: -0.95, speed: -0.19, tilt: -0.45 }
    ];
    sliceConfigs.forEach((cfg, idx) => {
      const mesh = new THREE.Mesh(sliceGeo, this.citrusMat);
      mesh.rotation.set(0.6 + idx * 0.4, 0, cfg.tilt);
      this.botanicalGroup.add(mesh);
      this.botanicalItems.push({ mesh, ...cfg, phase: idx * 1.9, kind: "citrus" });
    });

    // 3 Mint leaves
    this.leafMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#2D6A4F"),
      roughness: 0.42,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    const leafConfigs = [
      { radius: 1.62, angle: 1.4, y: 1.35, speed: 0.28 },
      { radius: 1.75, angle: 2.8, y: -0.25, speed: -0.22 },
      { radius: 1.55, angle: 4.9, y: -1.35, speed: 0.26 }
    ];
    leafConfigs.forEach((cfg, idx) => {
      const mesh = createMintLeafMesh(this.leafMat);
      mesh.rotation.set(0.4 * idx, idx, 0.3);
      this.botanicalGroup.add(mesh);
      this.botanicalItems.push({ mesh, ...cfg, phase: idx * 2.4 + 0.7, kind: "leaf" });
    });

    // 3 Translucent ice cubes
    this.iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4fbff,
      roughness: 0.08,
      metalness: 0.02,
      transmission: 0.78,
      ior: 1.31,
      thickness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.88
    });
    const iceGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const iceConfigs = [
      { radius: 1.95, angle: 2.1, y: 0.42, speed: 0.18 },
      { radius: 1.78, angle: 4.3, y: 1.25, speed: -0.21 },
      { radius: 2.1, angle: 5.7, y: -0.68, speed: 0.2 }
    ];
    iceConfigs.forEach((cfg, idx) => {
      const mesh = new THREE.Mesh(iceGeo, this.iceMat);
      mesh.rotation.set(0.5 + idx * 0.6, 0.8 * idx, 0.3);
      this.botanicalGroup.add(mesh);
      this.botanicalItems.push({ mesh, ...cfg, phase: idx * 1.5 + 2.1, kind: "ice" });
    });
  }

  _buildBubbles() {
    this.bubbleCount = 96;
    const bubbleGeo = new THREE.SphereGeometry(1, 10, 10);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.08,
      transmission: 0.72,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78
    });
    this.bubbleMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, this.bubbleCount);
    this.bubbleDummy = new THREE.Object3D();

    this.bubbles = Array.from({ length: this.bubbleCount }, (_, i) => ({
      active: false,
      x: 0,
      y: 1.72,
      z: 0.22,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 0.015 + (i % 6) * 0.008,
      life: 0,
      maxLife: 1.8 + (i % 5) * 0.35,
      delay: (i / this.bubbleCount) * 1.6
    }));

    this.canPivotGroup.add(this.bubbleMesh);
    this._syncHiddenBubbles();
  }

  _syncHiddenBubbles() {
    this.bubbleDummy.scale.set(0, 0, 0);
    this.bubbleDummy.updateMatrix();
    for (let i = 0; i < this.bubbleCount; i++) {
      this.bubbleMesh.setMatrixAt(i, this.bubbleDummy.matrix);
    }
    this.bubbleMesh.instanceMatrix.needsUpdate = true;
  }

  _resetBubble(b, burst = false) {
    b.active = true;
    b.life = 0;
    const angle = Math.random() * Math.PI * 2;
    const spread = Math.random() * 0.09;
    b.x = Math.cos(angle) * spread;
    b.y = 1.71;
    b.z = 0.24 + Math.sin(angle) * spread;
    b.vx = (Math.random() - 0.5) * (burst ? 0.45 : 0.22);
    b.vy = (burst ? 1.8 : 0.95) + Math.random() * 1.15;
    b.vz = (Math.random() - 0.5) * (burst ? 0.45 : 0.22);
  }

  setFlavor(flavor, options = {}) {
    this.currentFlavor = flavor;
    const { immediate = false } = options;
    const { colorTexture, roughnessTexture } = createCanTextures(flavor);

    // Update citrus & leaf accent colors dynamically
    const citrusPulpMap = {
      "blood-orange-yuzu": ["#E85D3F", "#F28B6B"],
      "alphonso-mango-saffron": ["#D99B26", "#F7C552"],
      "matcha-mint-lime": ["#2D6A4F", "#7AC79C"],
      "wild-berry-hibiscus": ["#8E244D", "#D15B88"]
    };
    const [rind, pulp] = citrusPulpMap[flavor.id] || [flavor.accent, flavor.rimColor];

    const swapMaterials = () => {
      this.labelMat.map = colorTexture;
      this.labelMat.roughnessMap = roughnessTexture;
      this.labelMat.needsUpdate = true;

      if (this.citrusMat.map) this.citrusMat.map.dispose();
      this.citrusMat.map = createCitrusSliceTexture(rind, pulp);
      this.citrusMat.needsUpdate = true;

      gsap.to(this.leafMat.color, {
        r: new THREE.Color(flavor.id === "matcha-mint-lime" ? "#2D6A4F" : "#3A7D5C").r,
        g: new THREE.Color(flavor.id === "matcha-mint-lime" ? "#2D6A4F" : "#3A7D5C").g,
        b: new THREE.Color(flavor.id === "matcha-mint-lime" ? "#2D6A4F" : "#3A7D5C").b,
        duration: 0.6
      });
    };

    const primaryRim = new THREE.Color(flavor.rimColor);
    const secondaryRim = new THREE.Color(flavor.secondaryRim);

    if (immediate) {
      swapMaterials();
      this.rimLightPrimary.color.copy(primaryRim);
      this.rimLightSecondary.color.copy(secondaryRim);
      return;
    }

    // Smooth 360° spin with mid-spin texture swap
    let swapped = false;
    const startSpin = this.pointer.spinOffset;
    gsap.to(this.pointer, {
      spinOffset: startSpin + Math.PI * 2,
      duration: 1.05,
      ease: "power3.out",
      onUpdate: () => {
        if (!swapped && this.pointer.spinOffset - startSpin >= Math.PI * 0.8) {
          swapped = true;
          swapMaterials();
        }
      }
    });

    gsap.to(this.rimLightPrimary.color, {
      r: primaryRim.r,
      g: primaryRim.g,
      b: primaryRim.b,
      duration: 0.85
    });
    gsap.to(this.rimLightSecondary.color, {
      r: secondaryRim.r,
      g: secondaryRim.g,
      b: secondaryRim.b,
      duration: 0.85
    });
  }

  toggleOpen(forceState) {
    const nextState = typeof forceState === "boolean" ? forceState : !this.isOpen;
    this.isOpen = nextState;

    if (this.isOpen) {
      playCanCrackSound();

      // Pull-tab lifts up, score flap dips inward
      gsap.to(this.tabPivot.rotation, {
        x: -0.58,
        duration: 0.34,
        ease: "back.out(2.2)"
      });
      gsap.to(this.flapPivot.rotation, {
        x: 0.62,
        duration: 0.28,
        delay: 0.08,
        ease: "power2.out"
      });

      // Micro-recoil impulse on the can
      gsap.fromTo(
        this.canPivotGroup.position,
        { y: this.canPivotGroup.position.y },
        {
          y: this.canPivotGroup.position.y - 0.14,
          duration: 0.14,
          yoyo: true,
          repeat: 1,
          ease: "power2.out"
        }
      );

      // Trigger immediate effervescent burst
      this.bubbles.forEach((b, i) => {
        b.delay = (i / this.bubbleCount) * 0.8;
        b.active = i < 28;
        if (b.active) this._resetBubble(b, true);
      });
    } else {
      gsap.to(this.tabPivot.rotation, {
        x: 0,
        duration: 0.4,
        ease: "power2.inOut"
      });
      gsap.to(this.flapPivot.rotation, {
        x: 0,
        duration: 0.32,
        ease: "power2.inOut"
      });
    }

    if (this.onOpenChange) {
      this.onOpenChange(this.isOpen);
    }
    return this.isOpen;
  }

  setScrollChoreography({ posX, posY, scale, tiltZ, rotYOffset }) {
    gsap.to(this.scrollState, {
      posX,
      posY,
      scale,
      tiltZ,
      rotYOffset,
      duration: 0.85,
      ease: "power3.out",
      overwrite: "auto"
    });
  }

  _bindEvents() {
    this._onPointerDown = (e) => {
      this.pointer.isDragging = true;
      this.pointer.startX = e.clientX;
      this.pointer.startY = e.clientY;
      this.pointer.lastX = e.clientX;
      this.pointer.lastY = e.clientY;
      this.pointer.velY = 0;
      this.pointer.velX = 0;
    };

    this._onPointerMove = (e) => {
      if (!this.pointer.isDragging) return;
      const dx = e.clientX - this.pointer.lastX;
      const dy = e.clientY - this.pointer.lastY;
      this.pointer.lastX = e.clientX;
      this.pointer.lastY = e.clientY;

      this.pointer.velY = dx * 0.011;
      this.pointer.velX = dy * 0.006;

      this.pointer.targetRotY += this.pointer.velY;
      this.pointer.targetRotX = THREE.MathUtils.clamp(
        this.pointer.targetRotX + this.pointer.velX,
        -0.48,
        0.52
      );
    };

    this._onPointerUp = () => {
      this.pointer.isDragging = false;
    };

    this._onResize = () => this._resize();

    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
    window.addEventListener("pointerup", this._onPointerUp, { passive: true });
    window.addEventListener("resize", this._onResize, { passive: true });
  }

  _resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const width = parent.clientWidth || window.innerWidth;
    const height = parent.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;

    // Adaptive framing on narrow mobile viewports
    if (width < 768) {
      this.camera.fov = 38;
      this.camera.position.z = 9.4;
    } else if (width < 1100) {
      this.camera.fov = 36;
      this.camera.position.z = 9.0;
    } else {
      this.camera.fov = 34;
      this.camera.position.z = 8.4;
    }

    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  _animate() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    // Smooth inertia & idle studio rotation
    if (!this.pointer.isDragging) {
      this.pointer.targetRotY += this.pointer.velY;
      this.pointer.targetRotX = THREE.MathUtils.clamp(
        this.pointer.targetRotX + this.pointer.velX,
        -0.42,
        0.48
      );
      this.pointer.velY *= 0.93;
      this.pointer.velX *= 0.9;
      // Gentle resting micro-drift
      this.pointer.targetRotY += dt * 0.16;
    }

    // Apply scroll choreography to stage
    const isMobile = window.innerWidth < 1024;
    const targetX = isMobile ? 0 : this.scrollState.posX;
    const targetY = isMobile ? 0.18 : this.scrollState.posY;
    const targetScale = isMobile ? Math.min(this.scrollState.scale, 0.86) : this.scrollState.scale;

    this.stageGroup.position.x = THREE.MathUtils.lerp(this.stageGroup.position.x, targetX, 0.08);
    this.stageGroup.position.y = THREE.MathUtils.lerp(this.stageGroup.position.y, targetY, 0.08);
    this.stageGroup.scale.setScalar(THREE.MathUtils.lerp(this.stageGroup.scale.x, targetScale, 0.08));

    // Levitation + rotation
    const floatY = Math.sin(t * 1.65) * 0.11;
    this.canPivotGroup.position.y = floatY;
    this.canPivotGroup.rotation.y =
      this.pointer.targetRotY + this.pointer.spinOffset + this.scrollState.rotYOffset;
    this.canPivotGroup.rotation.x = THREE.MathUtils.lerp(
      this.canPivotGroup.rotation.x,
      this.pointer.targetRotX,
      0.1
    );
    this.canPivotGroup.rotation.z = THREE.MathUtils.lerp(
      this.canPivotGroup.rotation.z,
      this.scrollState.tiltZ + Math.cos(t * 1.1) * 0.02,
      0.08
    );

    // Shadow reacts inversely to levitation height
    const shadowScale = 1.0 - floatY * 0.45;
    this.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    this.shadowMesh.material.opacity = 0.68 - floatY * 0.55;

    // Orbiting 3D botanicals
    for (const item of this.botanicalItems) {
      const a = item.angle + t * item.speed;
      item.mesh.position.set(
        Math.cos(a) * item.radius,
        item.y + Math.sin(t * 1.4 + item.phase) * 0.16,
        Math.sin(a) * item.radius * 0.72
      );
      item.mesh.rotation.x += dt * 0.35;
      item.mesh.rotation.y += dt * 0.48;
    }

    // Effervescent bubbles when open
    let needsBubbleUpdate = false;
    for (let i = 0; i < this.bubbleCount; i++) {
      const b = this.bubbles[i];
      if (!b.active) {
        if (this.isOpen) {
          b.delay -= dt;
          if (b.delay <= 0) {
            this._resetBubble(b, false);
          }
        }
        continue;
      }

      needsBubbleUpdate = true;
      b.life += dt;
      if (b.life >= b.maxLife) {
        if (this.isOpen) {
          this._resetBubble(b, false);
        } else {
          b.active = false;
          this.bubbleDummy.scale.set(0, 0, 0);
          this.bubbleDummy.updateMatrix();
          this.bubbleMesh.setMatrixAt(i, this.bubbleDummy.matrix);
          continue;
        }
      }

      b.x += (b.vx + Math.sin(t * 6 + i) * 0.18) * dt;
      b.y += b.vy * dt;
      b.z += (b.vz + Math.cos(t * 5 + i) * 0.18) * dt;

      const fade = 1 - b.life / b.maxLife;
      const s = b.size * Math.sin(Math.min(b.life * 6, Math.PI / 2)) * (0.4 + 0.6 * fade);
      this.bubbleDummy.position.set(b.x, b.y, b.z);
      this.bubbleDummy.scale.setScalar(s);
      this.bubbleDummy.updateMatrix();
      this.bubbleMesh.setMatrixAt(i, this.bubbleDummy.matrix);
    }

    if (needsBubbleUpdate) {
      this.bubbleMesh.instanceMatrix.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
  }

  refreshActiveTexture() {
    clearTextureCache();
    const { colorTexture, roughnessTexture } = createCanTextures(this.currentFlavor);
    this.labelMat.map = colorTexture;
    this.labelMat.roughnessMap = roughnessTexture;
    this.labelMat.needsUpdate = true;
  }

  dispose() {
    this.disposed = true;
    this.canvas.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    window.removeEventListener("resize", this._onResize);
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose();
  }
}
