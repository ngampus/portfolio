/**
 * networkScene.ts — original immersive background scene for Rangga's portfolio.
 *
 * Concept: a network-topology constellation (fitting an IT/IoT generalist) —
 * drifting nodes with connecting links wrapped around a slowly rotating
 * wireframe icosahedron core, rendered on a fixed full-screen canvas behind
 * the page content.
 *
 * Interactions:
 *  - Pointer: smooth lerped camera parallax + nodes near the pointer's
 *    projected position are gently attracted toward it.
 *  - Scroll: page scroll progress (GSAP ScrollTrigger) dollies and rotates
 *    the camera rig across the whole page.
 *
 * Guardrails: DPR capped, rendering pauses when the tab is hidden and is
 * throttled when the hero is far off-screen (IntersectionObserver),
 * prefers-reduced-motion renders a single static frame, small/coarse-pointer
 * devices get fewer nodes, and any WebGL failure aborts silently so the CSS
 * background remains.
 */
import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export interface SceneHandle {
  destroy: () => void
}

const ACCENT = new THREE.Color('#6ea8fe')
const NODE_COLOR = new THREE.Color('#a9c6ff')
const LINK_DISTANCE = 7.5

function pickNodeCount(): number {
  const small = window.innerWidth < 760
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (small || coarse) return 90
  return 210
}

export function initNetworkScene(canvas: HTMLCanvasElement): SceneHandle | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
  } catch {
    return null // WebGL unavailable — CSS background stays, no errors thrown.
  }
  if (!renderer.getContext()) {
    renderer.dispose()
    return null
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const isCoarse = window.matchMedia('(pointer: coarse)').matches

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2))
  renderer.setSize(window.innerWidth, window.innerHeight)

  const scene = new THREE.Scene()
  // v3: fog density cut substantially (0.016 → 0.007) so the scene reads as a
  // bold foreground experience instead of a dimmed wallpaper.
  scene.fog = new THREE.FogExp2(0x0b0e13, 0.007)

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 200)
  camera.position.set(0, 0, 27)

  const rig = new THREE.Group() // scroll-driven rig
  const world = new THREE.Group() // pointer-parallax group inside the rig
  rig.add(world)
  scene.add(rig)

  // --- Node constellation -------------------------------------------------
  const count = pickNodeCount()
  const base = new Float32Array(count * 3) // resting positions
  const pos = new Float32Array(count * 3) // live positions
  const phase = new Float32Array(count)
  const RADIUS = 17
  for (let i = 0; i < count; i++) {
    // Even-ish distribution in a flattened sphere shell.
    const u = Math.random() * 2 - 1
    const theta = Math.random() * Math.PI * 2
    const r = RADIUS * (0.35 + 0.65 * Math.cbrt(Math.random()))
    const s = Math.sqrt(1 - u * u)
    base[i * 3] = r * s * Math.cos(theta)
    base[i * 3 + 1] = r * u * 0.62
    base[i * 3 + 2] = r * s * Math.sin(theta)
    phase[i] = Math.random() * Math.PI * 2
  }
  pos.set(base)

  // Soft round glow sprite, generated procedurally on a canvas — without a
  // map, PointsMaterial renders hard squares (visible in the v2 inspection).
  const spriteCanvas = document.createElement('canvas')
  spriteCanvas.width = 64
  spriteCanvas.height = 64
  const sctx = spriteCanvas.getContext('2d')
  if (sctx) {
    const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.35, 'rgba(255,255,255,0.85)')
    grad.addColorStop(0.7, 'rgba(255,255,255,0.25)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    sctx.fillStyle = grad
    sctx.fillRect(0, 0, 64, 64)
  }
  const spriteTexture = new THREE.CanvasTexture(spriteCanvas)

  const pointsGeo = new THREE.BufferGeometry()
  pointsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const pointsMat = new THREE.PointsMaterial({
    color: NODE_COLOR,
    size: 0.62,
    sizeAttenuation: true,
    map: spriteTexture,
    transparent: true,
    alphaTest: 0.01,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const points = new THREE.Points(pointsGeo, pointsMat)
  world.add(points)

  // Precompute link pairs (neighbours within LINK_DISTANCE at rest).
  const pairs: Array<[number, number]> = []
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const dx = base[i * 3] - base[j * 3]
      const dy = base[i * 3 + 1] - base[j * 3 + 1]
      const dz = base[i * 3 + 2] - base[j * 3 + 2]
      if (dx * dx + dy * dy + dz * dz < LINK_DISTANCE * LINK_DISTANCE) pairs.push([i, j])
    }
  }
  const linkPos = new Float32Array(pairs.length * 6)
  const linksGeo = new THREE.BufferGeometry()
  linksGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3))
  const linksMat = new THREE.LineBasicMaterial({
    color: ACCENT,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const links = new THREE.LineSegments(linksGeo, linksMat)
  world.add(links)

  // --- Wireframe core -------------------------------------------------------
  const core = new THREE.Group()
  const wire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(5.2, 1),
    new THREE.MeshBasicMaterial({ color: ACCENT, wireframe: true, transparent: true, opacity: 0.85 }),
  )
  const innerWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(3.1, 0),
    new THREE.MeshBasicMaterial({ color: 0xd7e5ff, wireframe: true, transparent: true, opacity: 0.9 }),
  )
  const coreGlow = new THREE.Mesh(
    new THREE.IcosahedronGeometry(5.35, 1),
    new THREE.MeshBasicMaterial({
      color: ACCENT,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  core.add(wire, innerWire, coreGlow)
  // v3: scale the core up ~1.4× so it reads as a hero object, not a detail
  // half-hidden behind the nodes.
  core.scale.setScalar(1.4)
  world.add(core)

  // --- Interaction state ----------------------------------------------------
  const pointer = { x: 0, y: 0 } // normalised -1..1
  const pointerWorld = new THREE.Vector3(999, 999, 999)
  const camTarget = { x: 0, y: 0 }
  let scrollTarget = 0 // 0..1 across the whole page
  let scrollSmooth = 0

  const onPointerMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    // Project the pointer onto the z=0 plane for node attraction.
    const v = new THREE.Vector3(pointer.x, -pointer.y, 0.5).unproject(camera)
    const dir = v.sub(camera.position).normalize()
    const dist = -camera.position.z / dir.z
    pointerWorld.copy(camera.position).addScaledVector(dir, dist)
  }
  if (!isCoarse && !reducedMotion) window.addEventListener('pointermove', onPointerMove, { passive: true })

  const scrollTrig = reducedMotion
    ? null
    : ScrollTrigger.create({
        start: 0,
        end: () => document.documentElement.scrollHeight - window.innerHeight,
        onUpdate: (self) => {
          scrollTarget = self.progress
        },
      })

  // --- Render loop with visibility guardrails --------------------------------
  let raf = 0
  let running = true
  let heroVisible = true
  let frame = 0
  const clock = new THREE.Clock()

  const hero = document.querySelector('.hero')
  const io =
    hero && 'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            heroVisible = entries[0]?.isIntersecting ?? true
          },
          { threshold: 0 },
        )
      : null
  if (io && hero) io.observe(hero)

  const onVisibility = () => {
    if (document.hidden) {
      stop()
    } else if (!reducedMotion) {
      start()
    }
  }
  document.addEventListener('visibilitychange', onVisibility)

  function renderFrame() {
    const t = clock.getElapsedTime()
    frame++

    // Node drift + pointer attraction (skip heavy CPU work on throttled frames).
    const attract = !isCoarse
    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const drift = Math.sin(t * 0.35 + phase[i]) * 0.55
      let x = base[ix] + drift
      let y = base[ix + 1] + Math.cos(t * 0.28 + phase[i] * 1.7) * 0.55
      let z = base[ix + 2] + Math.sin(t * 0.22 + phase[i] * 0.6) * 0.55
      if (attract) {
        const dx = pointerWorld.x - x
        const dy = pointerWorld.y - y
        const d2 = dx * dx + dy * dy
        if (d2 < 30) {
          const pull = (1 - d2 / 30) * 0.14
          x += dx * pull
          y += dy * pull
        }
      }
      pos[ix] = x
      pos[ix + 1] = y
      pos[ix + 2] = z
    }
    pointsGeo.attributes.position.needsUpdate = true
    for (let p = 0; p < pairs.length; p++) {
      const [a, b] = pairs[p]
      linkPos[p * 6] = pos[a * 3]
      linkPos[p * 6 + 1] = pos[a * 3 + 1]
      linkPos[p * 6 + 2] = pos[a * 3 + 2]
      linkPos[p * 6 + 3] = pos[b * 3]
      linkPos[p * 6 + 4] = pos[b * 3 + 1]
      linkPos[p * 6 + 5] = pos[b * 3 + 2]
    }
    linksGeo.attributes.position.needsUpdate = true

    // Core rotation.
    core.rotation.y = t * 0.07
    core.rotation.x = Math.sin(t * 0.11) * 0.22
    innerWire.rotation.y = -t * 0.13
    innerWire.rotation.z = t * 0.05

    // Scroll rig: dolly in, sink and turn as the page scrolls.
    scrollSmooth += (scrollTarget - scrollSmooth) * 0.06
    rig.position.z = scrollSmooth * 7
    rig.position.y = -scrollSmooth * 6.5
    rig.rotation.y = scrollSmooth * Math.PI * 0.85
    rig.rotation.x = scrollSmooth * 0.28

    // Pointer parallax on the camera (lerped). v3: amplitude raised ~3×
    // (2.4 → 7.2 x, 1.5 → 4.5 y) — v2's was imperceptible in live testing.
    camTarget.x += (pointer.x * 7.2 - camTarget.x) * 0.05
    camTarget.y += (-pointer.y * 4.5 - camTarget.y) * 0.05
    camera.position.x = camTarget.x
    camera.position.y = camTarget.y
    camera.lookAt(0, rig.position.y * 0.4, 0)

    world.rotation.y = t * 0.012

    renderer.render(scene, camera)
  }

  function loop() {
    if (!running) return
    raf = requestAnimationFrame(loop)
    // Hero far off-screen: keep the scroll-driven scene alive but at ~20fps.
    if (!heroVisible && frame % 3 !== 0) {
      frame++
      return
    }
    renderFrame()
  }
  function start() {
    if (running) return
    running = true
    clock.getDelta()
    raf = requestAnimationFrame(loop)
  }
  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2))
    renderer.setSize(window.innerWidth, window.innerHeight)
    if (reducedMotion) renderFrame()
  }
  window.addEventListener('resize', onResize)

  if (reducedMotion) {
    // One static frame only — no loop, no scroll/pointer animation.
    scrollSmooth = scrollTarget
    renderFrame()
    running = false
  } else {
    running = true
    raf = requestAnimationFrame(loop)
  }

  return {
    destroy() {
      stop()
      io?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', onResize)
      scrollTrig?.kill()
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const mat = (mesh as THREE.Mesh).material as THREE.Material | undefined
        if (mat) mat.dispose()
      })
      spriteTexture.dispose()
      renderer.dispose()
    },
  }
}
