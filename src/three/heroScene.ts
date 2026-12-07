/**
 * heroScene.ts — original 3D hero scene for Rangga's portfolio (v4, step 1).
 *
 * Concept: a low-poly desk scene built ONLY from Three.js primitives and
 * procedurally drawn canvas textures — desk, two code monitors, an abstract
 * seated figure, a plant, an easel pinboard with sticky notes, layered rugs —
 * on a warm cream backdrop. Scrolling from the hero into the About section
 * drives a GSAP ScrollTrigger story: the camera dollies and orbits, the
 * background lerps cream -> deep blue, the desk set sinks and fades, and a
 * translucent "hologram" version of the figure rises on a glowing platform
 * with rotating rings in the About zone. Past About, the fixed canvas fades
 * out so the remaining (dark) sections sit on the plain CSS background.
 *
 * All models and code are original. The reference portfolio was used only
 * for its interaction rhythm (fixed canvas + scroll-driven scene change).
 *
 * Fix pass (user preview review): the desk set is enlarged and shifted
 * right on desktop so it clears the hero text; the background reaches deep
 * blue early (p = 0.55) and the hologram stands beside the narrowed About
 * panel with a stronger glow (brighter disc/rings + a cyan point light);
 * the floor is warmer in both phases and its rim alpha-fades into the
 * background so there is no visible horizon line.
 *
 * Guardrails: DPR capped at 2 (1.5 on coarse pointers), rendering pauses
 * when the hero/About zone is off-screen, when the tab is hidden, or once
 * the canvas has faded out; prefers-reduced-motion renders static frames
 * only (no loop, updated on scroll/resize); any WebGL failure aborts
 * silently so the CSS cream-gradient fallback remains.
 */
import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export interface SceneHandle {
  destroy: () => void
}

const CREAM = new THREE.Color('#f3ead9')
const DEEP_BLUE = new THREE.Color('#0d2450')
const FLOOR_CREAM = new THREE.Color('#efdfba')
const FLOOR_BLUE = new THREE.Color('#122c5e')
const ORANGE = '#e8862e'
const BRIGHT_BLUE = '#2f6bd8'

interface FadeMat {
  mat: THREE.Material
  base: number
}

function collectMaterials(root: THREE.Object3D): FadeMat[] {
  const list: FadeMat[] = []
  const seen = new Set<THREE.Material>()
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.material) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of mats) {
      if (seen.has(m)) continue
      seen.add(m)
      m.transparent = true
      list.push({ mat: m, base: m.opacity })
    }
  })
  return list
}

function applyFade(list: FadeMat[], factor: number) {
  for (const f of list) f.mat.opacity = f.base * factor
}

/** Capsule stretched between two points (limbs). */
function limb(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = Math.max(dir.length() - r, 0.01)
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), mat)
  mesh.position.copy(a).addScaledVector(dir, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return mesh
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z)
  return mesh
}

function std(color: string, roughness = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 })
}

/** Code-editor screen texture drawn procedurally on a canvas. */
function makeCodeTexture(variant: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 256
  cv.height = 160
  const g = cv.getContext('2d')
  if (g) {
    g.fillStyle = '#0d1524'
    g.fillRect(0, 0, 256, 160)
    g.fillStyle = '#182036'
    g.fillRect(0, 0, 256, 18)
    const dots = ['#ff5f57', '#febc2e', '#28c840']
    dots.forEach((c, i) => {
      g.fillStyle = c
      g.beginPath()
      g.arc(12 + i * 16, 9, 4, 0, Math.PI * 2)
      g.fill()
    })
    const palette = ['#6ea8fe', '#e8862e', '#7bd88f', '#e8ecf3', '#c792ea', '#5ad0e6']
    let y = 30
    for (let row = 0; row < 9; row++) {
      const indent = ((row * 37 + variant * 53) % 3) * 14
      let x = 12 + indent
      const segs = 2 + ((row + variant) % 3)
      for (let s = 0; s < segs; s++) {
        const w = 18 + ((row * 29 + s * 47 + variant * 13) % 52)
        g.fillStyle = palette[(row + s + variant) % palette.length]
        g.fillRect(x, y, w, 6)
        x += w + 8
        if (x > 225) break
      }
      y += 14
    }
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/**
 * Radial alpha gradient for the floor disc: fully opaque in the middle,
 * fading to transparent at the rim so the floor melts into the scene
 * background (which lerps cream -> deep blue) with no visible horizon
 * line in either phase. The material colour is multiplied over the
 * white gradient, so the per-frame floor colour lerp still works.
 */
function makeFloorTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 512
  const g = cv.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(256, 256, 40, 256, 256, 256)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.55, 'rgba(255,255,255,1)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 512, 512)
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

interface Palette {
  shirt: THREE.Material
  skin: THREE.Material
  hair: THREE.Material
  pants: THREE.Material
  shoe: THREE.Material
  chair: THREE.Material
}

function figureHead(p: Palette): THREE.Group {
  const head = new THREE.Group()
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 22), p.skin)
  skull.position.y = 0.02
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.315, 28, 22), p.hair)
  hair.scale.set(1, 0.86, 1)
  hair.position.set(0, 0.09, 0.045)
  head.add(skull, hair)
  return head
}

/** Abstract seated figure + chair, facing -z. Origin: floor under the chair. */
function buildSeatedFigure(p: Palette): THREE.Group {
  const g = new THREE.Group()
  // Chair
  const seat = box(0.64, 0.09, 0.58, p.chair, 0, 0.6, 0.03)
  const back = box(0.6, 0.78, 0.08, p.chair, 0, 1.08, 0.33)
  back.rotation.x = 0.1
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 12), p.chair)
  post.position.set(0, 0.3, 0.05)
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.05, 24), p.chair)
  baseDisc.position.set(0, 0.03, 0.05)
  g.add(seat, back, post, baseDisc)
  // Torso (capsule leaning slightly toward the desk, i.e. -z)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.42, 6, 16), p.shirt)
  torso.position.set(0, 1.08, 0.02)
  torso.rotation.x = -0.14
  g.add(torso)
  // Head
  const head = figureHead(p)
  head.position.set(0, 1.56, -0.06)
  g.add(head)
  // Arms: shoulder -> elbow -> hand (reaching the keyboard)
  for (const s of [-1, 1]) {
    g.add(limb(new THREE.Vector3(s * 0.4, 1.32, -0.02), new THREE.Vector3(s * 0.47, 1.04, -0.2), 0.105, p.shirt))
    g.add(limb(new THREE.Vector3(s * 0.47, 1.04, -0.2), new THREE.Vector3(s * 0.27, 1.05, -0.52), 0.085, p.skin))
    // Thigh + shin + shoe
    g.add(limb(new THREE.Vector3(s * 0.17, 0.68, 0.02), new THREE.Vector3(s * 0.18, 0.62, -0.46), 0.13, p.pants))
    g.add(limb(new THREE.Vector3(s * 0.18, 0.62, -0.46), new THREE.Vector3(s * 0.18, 0.1, -0.4), 0.1, p.pants))
    const shoe = box(0.16, 0.09, 0.3, p.shoe, s * 0.18, 0.05, -0.46)
    g.add(shoe)
  }
  return g
}

/** Abstract standing figure (hologram pose). Origin: floor under the feet. */
function buildStandingFigure(p: Palette): THREE.Group {
  const g = new THREE.Group()
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.5, 6, 16), p.shirt)
  torso.position.set(0, 1.22, 0)
  g.add(torso)
  const head = figureHead(p)
  head.position.set(0, 1.86, 0)
  g.add(head)
  for (const s of [-1, 1]) {
    g.add(limb(new THREE.Vector3(s * 0.4, 1.46, 0), new THREE.Vector3(s * 0.5, 1.08, 0.03), 0.105, p.shirt))
    g.add(limb(new THREE.Vector3(s * 0.5, 1.08, 0.03), new THREE.Vector3(s * 0.52, 0.76, 0.05), 0.085, p.skin))
    g.add(limb(new THREE.Vector3(s * 0.17, 0.98, 0), new THREE.Vector3(s * 0.18, 0.54, 0.02), 0.13, p.pants))
    g.add(limb(new THREE.Vector3(s * 0.18, 0.54, 0.02), new THREE.Vector3(s * 0.18, 0.1, 0.02), 0.1, p.pants))
    g.add(box(0.16, 0.09, 0.3, p.shoe, s * 0.18, 0.05, -0.04))
  }
  return g
}

export function initHeroScene(canvas: HTMLCanvasElement): SceneHandle | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
  } catch {
    return null // WebGL unavailable — CSS cream-gradient fallback stays.
  }
  if (!renderer.getContext()) {
    renderer.dispose()
    return null
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const isCoarse = window.matchMedia('(pointer: coarse)').matches
  const isSmall = () => window.innerWidth < 760

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new THREE.Scene()
  scene.background = new THREE.Color().copy(CREAM)
  scene.fog = new THREE.Fog(CREAM.getHex(), 16, 58)

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120)

  // --- Lights ---------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xfff6e0, 0x8a6f4d, 0.95))
  const key = new THREE.DirectionalLight(0xffffff, 1.7)
  key.position.set(6, 9, 7)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xbfd4ff, 0.45)
  fill.position.set(-6, 4, -3)
  scene.add(fill)

  // --- Floor ------------------------------------------------------------------
  // Large disc whose alpha gradient rim + matched fog blend it seamlessly
  // into the background in both the cream and the deep-blue phase.
  const floorMat = new THREE.MeshStandardMaterial({
    color: FLOOR_CREAM.getHex(),
    roughness: 1,
    metalness: 0,
    map: makeFloorTexture(),
    transparent: true,
  })
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), floorMat)
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  // ==========================================================================
  // Desk set
  // ==========================================================================
  const deskSet = new THREE.Group()
  // Framing (fix pass): on desktop the set is enlarged (~1.28x) and pushed
  // well right so its tall elements (plant, monitors, pinboard) clear the
  // hero text column on the left; the right edge of the set may bleed
  // slightly off-frame, which is intentional. Mid widths get a milder
  // shift (the hero text gets a backing panel there, see style.css).
  const isMid = () => !isSmall() && window.innerWidth < 1150
  const wideAspect = () => window.innerWidth / window.innerHeight >= 1.6
  const deskX = () => {
    if (isSmall()) return 0.15
    if (isMid()) return 3.6
    return wideAspect() ? 4.85 : 4.35
  }
  const deskScale = () => (isSmall() ? 1 : isMid() ? 1.12 : 1.28)
  deskSet.position.x = deskX()
  deskSet.scale.setScalar(deskScale())
  deskSet.rotation.y = -0.32
  scene.add(deskSet)

  const wood = std('#b07a45', 0.7)
  const darkMetal = std('#2b3242', 0.6)
  const chairMat = std('#3a4356', 0.7)

  // Layered rugs
  const rugOuter = box(5.8, 0.05, 3.6, std(ORANGE, 0.95), 0, 0.026, 0.35)
  const rugInner = box(4.9, 0.05, 2.8, std('#f0a24a', 0.95), 0, 0.052, 0.35)
  deskSet.add(rugOuter, rugInner)
  // Soft fake contact shadow on the rug
  const blobMat = new THREE.MeshBasicMaterial({ color: 0x40301a, transparent: true, opacity: 0.12, depthWrite: false })
  const blob = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), blobMat)
  blob.rotation.x = -Math.PI / 2
  blob.scale.set(1.45, 0.85, 1)
  blob.position.set(0, 0.08, 0.3)
  deskSet.add(blob)

  // Desk: top + legs
  deskSet.add(box(3.8, 0.12, 1.5, wood, 0, 1.02, 0))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      deskSet.add(box(0.1, 0.98, 0.1, darkMetal, sx * 1.78, 0.5, sz * 0.62))
    }
  }

  // Monitors with procedural code screens
  const codeTextures: THREE.CanvasTexture[] = []
  function monitor(x: number, rotY: number, variant: number): THREE.Group {
    const m = new THREE.Group()
    m.position.set(x, 0, -0.38)
    m.rotation.y = rotY
    const frame = box(1.36, 0.88, 0.05, darkMetal, 0, 1.66, 0)
    const tex = makeCodeTexture(variant)
    codeTextures.push(tex)
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.26, 0.78),
      new THREE.MeshBasicMaterial({ map: tex }),
    )
    screen.position.set(0, 1.66, 0.032)
    const neck = box(0.09, 0.36, 0.09, darkMetal, 0, 1.26, -0.03)
    const foot = box(0.52, 0.04, 0.32, darkMetal, 0, 1.1, 0)
    m.add(frame, screen, neck, foot)
    return m
  }
  deskSet.add(monitor(-0.82, 0.3, 0))
  deskSet.add(monitor(0.82, -0.3, 1))

  // Keyboard + mug
  deskSet.add(box(0.98, 0.04, 0.32, std('#d8dde6', 0.5), 0, 1.1, 0.3))
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 20), std(ORANGE, 0.5))
  mug.position.set(1.42, 1.14, 0.28)
  deskSet.add(mug)

  // Seated figure on its chair (chair at z ~ +0.88 relative to desk centre)
  const deskPalette: Palette = {
    shirt: std(BRIGHT_BLUE, 0.8),
    skin: std('#f2c29b', 0.65),
    hair: std('#3a2a20', 0.9),
    pants: std('#33404f', 0.85),
    shoe: std('#22262e', 0.6),
    chair: chairMat,
  }
  const seated = buildSeatedFigure(deskPalette)
  seated.position.set(0, 0, 0.9)
  deskSet.add(seated)

  // Floor plant (left of the desk)
  const plant = new THREE.Group()
  plant.position.set(-2.7, 0, 0.5)
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.44, 20), std('#c96f3f', 0.8))
  pot.position.y = 0.22
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 10), std('#5d7a3a', 0.9))
  stem.position.y = 0.68
  plant.add(pot, stem)
  const leafMat = std('#4d9b5f', 0.9)
  const leafOffsets: Array<[number, number, number, number]> = [
    [0, 1.12, 0, 0.44],
    [0.3, 0.95, 0.1, 0.33],
    [-0.28, 0.98, -0.08, 0.35],
    [0.05, 0.9, 0.28, 0.28],
    [-0.08, 1.02, -0.3, 0.3],
  ]
  for (const [lx, ly, lz, r] of leafOffsets) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), leafMat)
    leaf.position.set(lx, ly, lz)
    leaf.scale.y = 0.82
    plant.add(leaf)
  }
  deskSet.add(plant)

  // Easel pinboard with sticky notes (behind the desk, right side)
  const boardGroup = new THREE.Group()
  boardGroup.position.set(2.55, 0, -1.35)
  boardGroup.rotation.y = -0.38
  const boardFrame = box(1.7, 1.12, 0.05, darkMetal, 0, 1.98, 0)
  const board = box(1.58, 1.0, 0.03, std('#c9a06a', 0.95), 0, 1.98, 0.02)
  boardGroup.add(boardFrame, board)
  for (const s of [-1, 1]) {
    const leg = box(0.07, 2.5, 0.07, darkMetal, s * 0.68, 1.22, -0.06)
    leg.rotation.z = -s * 0.07
    boardGroup.add(leg)
  }
  const noteColors = ['#ffd94d', '#ff9fb2', '#8fd0ff', '#c3f584', '#ffffff', '#ffc46b']
  const notePositions: Array<[number, number]> = [
    [-0.5, 2.22], [-0.05, 2.28], [0.42, 2.18],
    [-0.42, 1.78], [0.08, 1.82], [0.5, 1.74],
  ]
  notePositions.forEach(([nx, ny], i) => {
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.27, 0.27),
      std(noteColors[i % noteColors.length], 0.9),
    )
    note.position.set(nx, ny, 0.045)
    note.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.06 * (1 + (i % 3) * 0.4)
    boardGroup.add(note)
  })
  deskSet.add(boardGroup)

  // ==========================================================================
  // Hologram set (About zone)
  // ==========================================================================
  const holoGroup = new THREE.Group()
  // On desktop the hologram stands at roughly 72% of the screen width —
  // beside the narrowed, left-aligned About panel, not behind it.
  const holoX = () => {
    if (isSmall()) return 0.15
    if (isMid()) return 3.3
    return wideAspect() ? 3.9 : 3.5
  }
  holoGroup.position.set(holoX(), -2.6, 0)
  scene.add(holoGroup)

  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.58, 0.16, 48),
    new THREE.MeshStandardMaterial({ color: '#10294f', roughness: 0.4, metalness: 0.3, emissive: '#1c4d8f', emissiveIntensity: 0.95 }),
  )
  platform.position.y = 0.08
  holoGroup.add(platform)
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.28, 48),
    new THREE.MeshBasicMaterial({ color: '#57b6ff', transparent: true, opacity: 0.95 }),
  )
  disc.rotation.x = -Math.PI / 2
  disc.position.y = 0.17
  holoGroup.add(disc)
  const holoBlob = new THREE.Mesh(
    new THREE.CircleGeometry(1.8, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }),
  )
  holoBlob.rotation.x = -Math.PI / 2
  holoBlob.position.y = 0.012
  holoGroup.add(holoBlob)

  // Rotating rings with orbiting dots
  const ringGroups: THREE.Group[] = []
  const ringSpecs: Array<{ r: number; tilt: number; speed: number }> = [
    { r: 1.85, tilt: 0.1, speed: 0.5 },
    { r: 2.2, tilt: -0.07, speed: -0.34 },
    { r: 2.55, tilt: 0.05, speed: 0.22 },
  ]
  for (const spec of ringSpecs) {
    const rg = new THREE.Group()
    rg.position.y = 0.18
    rg.rotation.x = spec.tilt
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(spec.r, 0.016, 10, 90),
      new THREE.MeshBasicMaterial({ color: '#6fc4ff', transparent: true, opacity: 0.9 }),
    )
    torus.rotation.x = Math.PI / 2
    rg.add(torus)
    for (const a of [0, Math.PI * 0.8]) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#aee2ff', transparent: true, opacity: 0.95 }),
      )
      dot.position.set(Math.cos(a) * spec.r, 0, Math.sin(a) * spec.r)
      rg.add(dot)
    }
    rg.userData.speed = spec.speed
    ringGroups.push(rg)
    holoGroup.add(rg)
  }

  // Cyan point light: pools on the floor around the platform and lifts the
  // platform's emissive trim once the hologram is in (intensity follows
  // holoIn in the render loop).
  const holoLight = new THREE.PointLight('#5eb8ff', 0, 11, 1.8)
  holoLight.position.set(0, 1.4, 0)
  holoGroup.add(holoLight)

  // Hologram figure: translucent solid + wireframe overlay
  const holoSolid = new THREE.MeshBasicMaterial({ color: '#79d4ff', transparent: true, opacity: 0.55 })
  const holoPalette: Palette = {
    shirt: holoSolid,
    skin: holoSolid,
    hair: holoSolid,
    pants: holoSolid,
    shoe: holoSolid,
    chair: holoSolid,
  }
  const holoFigure = buildStandingFigure(holoPalette)
  holoFigure.position.y = 0.16
  holoFigure.scale.setScalar(0.98)
  const holoWireMat = new THREE.MeshBasicMaterial({
    color: '#bfeaff',
    transparent: true,
    opacity: 0.38,
    wireframe: true,
  })
  const holoWirePalette: Palette = {
    shirt: holoWireMat,
    skin: holoWireMat,
    hair: holoWireMat,
    pants: holoWireMat,
    shoe: holoWireMat,
    chair: holoWireMat,
  }
  const holoWire = buildStandingFigure(holoWirePalette)
  holoWire.position.y = 0.16
  holoWire.scale.setScalar(0.995)
  holoGroup.add(holoFigure, holoWire)

  const deskMats = collectMaterials(deskSet)
  const holoMats = collectMaterials(holoGroup)

  // ==========================================================================
  // Scroll choreography
  // ==========================================================================
  let progressTarget = 0 // 0 = desk/cream, 1 = hologram/deep blue
  let progress = 0
  let canvasGone = false

  const storyTrig = reducedMotion
    ? ScrollTrigger.create({
        trigger: '#about',
        start: 'top bottom',
        end: 'top 30%',
        onUpdate: (self) => {
          progressTarget = self.progress
          progress = self.progress
          renderFrame()
        },
      })
    : ScrollTrigger.create({
        trigger: '#about',
        start: 'top bottom',
        end: 'top 30%',
        onUpdate: (self) => {
          progressTarget = self.progress
        },
      })

  const fadeTrig = ScrollTrigger.create({
    trigger: '#experience',
    start: 'top 92%',
    end: 'top 50%',
    onUpdate: (self) => {
      canvas.style.opacity = String(1 - self.progress)
      canvasGone = self.progress >= 0.98
      canvas.style.visibility = canvasGone ? 'hidden' : 'visible'
      if (reducedMotion && !canvasGone) renderFrame()
    },
  })

  // ==========================================================================
  // Interaction + render loop
  // ==========================================================================
  const pointer = { x: 0, y: 0 }
  const camOffset = { x: 0, y: 0 }
  const onPointerMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1
  }
  if (!isCoarse && !reducedMotion) window.addEventListener('pointermove', onPointerMove, { passive: true })

  let inRange = true
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            inRange = entries.some((en) => en.isIntersecting)
          },
          { rootMargin: '120px' },
        )
      : null
  const heroEl = document.querySelector('.hero')
  const aboutEl = document.getElementById('about')
  if (io) {
    if (heroEl) io.observe(heroEl)
    if (aboutEl) io.observe(aboutEl)
  }

  const camStart = new THREE.Vector3()
  const camEnd = new THREE.Vector3()
  const lookStart = new THREE.Vector3()
  const lookEnd = new THREE.Vector3()
  const camPos = new THREE.Vector3()
  const lookPos = new THREE.Vector3()
  const bgColor = new THREE.Color()
  const floorColor = new THREE.Color()

  function layoutCamera() {
    if (isSmall()) {
      camStart.set(0, 2.55, 12.6)
      camEnd.set(0.6, 2.1, 9.6)
      lookStart.set(0.1, 1.25, 0)
      lookEnd.set(0.15, 1.15, 0)
    } else if (isMid()) {
      camStart.set(0.2, 2.8, 10.4)
      camEnd.set(0.3, 2.1, 9.8)
      lookStart.set(0.2, 1.3, 0)
      lookEnd.set(0.15, 1.1, 0)
    } else {
      // Desktop: closer and higher than v4's first pass, looking almost
      // straight ahead — the enlarged desk set fills the right half of the
      // hero (raised in frame), and the end framing centres the view so
      // the right-shifted hologram lands beside the About panel.
      camStart.set(0.3, 3.0, 9.3)
      camEnd.set(0.6, 2.2, 8.6)
      lookStart.set(0.2, 1.35, 0)
      lookEnd.set(0.6, 1.05, 0)
    }
  }
  layoutCamera()

  const clock = new THREE.Clock()

  function renderFrame() {
    const t = clock.getElapsedTime()
    const p = progress

    // Colour story runs AHEAD of the set swap (fix pass): the background
    // and floor are fully deep blue by p = 0.55, so the hologram — which
    // finishes rising at p = 0.82 — performs against deep blue, not cream.
    const bgP = THREE.MathUtils.smoothstep(p, 0.05, 0.55)
    bgColor.copy(CREAM).lerp(DEEP_BLUE, bgP)
    scene.background = bgColor
    if (scene.fog) scene.fog.color.copy(bgColor)
    floorColor.copy(FLOOR_CREAM).lerp(FLOOR_BLUE, bgP)
    floorMat.color.copy(floorColor)

    // Desk set: sinks + fades out across the first part of the story.
    const deskFade = 1 - THREE.MathUtils.smoothstep(p, 0.05, 0.62)
    deskSet.visible = deskFade > 0.01
    deskSet.position.y = -3.3 * (1 - deskFade)
    deskSet.rotation.y = -0.32 - 0.3 * p
    applyFade(deskMats, deskFade)

    // Hologram: rises + fades in across the second part.
    const holoIn = THREE.MathUtils.smoothstep(p, 0.25, 0.82)
    holoGroup.visible = holoIn > 0.01
    holoGroup.position.y = -2.6 * (1 - holoIn)
    holoGroup.rotation.y = t * 0.12
    holoLight.intensity = 16 * holoIn
    applyFade(holoMats, holoIn)
    for (const rg of ringGroups) {
      rg.rotation.y = t * (rg.userData.speed as number)
    }

    // Idle life: gentle figure bob + plant sway (frozen for reduced motion).
    if (!reducedMotion) {
      seated.position.y = Math.sin(t * 1.4) * 0.012
      plant.rotation.z = Math.sin(t * 0.9) * 0.02
      holoFigure.position.y = 0.16 + Math.sin(t * 1.1) * 0.02
      holoWire.position.y = holoFigure.position.y
    }

    // Camera: dolly + orbit along the story, plus lerped pointer parallax.
    camOffset.x += (pointer.x * 0.4 - camOffset.x) * 0.045
    camOffset.y += (-pointer.y * 0.32 - camOffset.y) * 0.045
    camPos.lerpVectors(camStart, camEnd, p)
    camPos.x += camOffset.x
    camPos.y += camOffset.y
    camera.position.copy(camPos)
    lookPos.lerpVectors(lookStart, lookEnd, p)
    camera.lookAt(lookPos)

    renderer.render(scene, camera)
  }

  let raf = 0
  let running = false
  function loop() {
    if (!running) return
    raf = requestAnimationFrame(loop)
    if (document.hidden || !inRange || canvasGone) return
    progress += (progressTarget - progress) * 0.07
    if (Math.abs(progressTarget - progress) < 0.0005) progress = progressTarget
    renderFrame()
  }
  function start() {
    if (running || reducedMotion) return
    running = true
    clock.getDelta()
    raf = requestAnimationFrame(loop)
  }
  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }
  const onVisibility = () => {
    if (document.hidden) stop()
    else start()
  }
  document.addEventListener('visibilitychange', onVisibility)

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2))
    renderer.setSize(window.innerWidth, window.innerHeight)
    deskSet.position.x = deskX()
    deskSet.scale.setScalar(deskScale())
    holoGroup.position.x = holoX()
    layoutCamera()
    if (reducedMotion) renderFrame()
  }
  window.addEventListener('resize', onResize)

  if (reducedMotion) {
    progress = progressTarget
    renderFrame()
  } else {
    start()
  }

  return {
    destroy() {
      stop()
      io?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', onResize)
      storyTrig.kill()
      fadeTrig.kill()
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const mat = mesh.material as THREE.Material | undefined
        if (mat) {
          const withMap = mat as THREE.MeshBasicMaterial
          if (withMap.map) withMap.map.dispose()
          mat.dispose()
        }
      })
      for (const tex of codeTextures) tex.dispose()
      renderer.dispose()
    },
  }
}
