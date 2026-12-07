<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { contents, type Locale } from './content'
import { social } from './content/social'
import { initHeroScene, type SceneHandle } from './three/heroScene'

gsap.registerPlugin(ScrollTrigger)

let sceneHandle: SceneHandle | null = null

const stored = localStorage.getItem('portfolio-locale')
const locale = ref<Locale>(stored === 'id' ? 'id' : 'en')
const c = computed(() => contents[locale.value])

function toggleLocale() {
  locale.value = locale.value === 'en' ? 'id' : 'en'
  localStorage.setItem('portfolio-locale', locale.value)
  document.documentElement.lang = locale.value
  // v4 step 5: a language switch re-renders content (some v-for lists are
  // keyed by translated titles, so cards are re-created). Rebuild the home
  // animation context against the fresh DOM so no trigger points at a
  // removed node and no new node is left without one, then refresh.
  void nextTick(() => {
    if (route.value === 'home' && homeLive) setupHomeAnimations()
    ScrollTrigger.refresh()
  })
}

// v4 step 2: floating pill nav — section list + scroll-spy + mobile menu.
const SECTION_IDS = ['about', 'experience', 'skills', 'projects', 'certifications', 'education', 'contact'] as const
const navItems = computed(() =>
  SECTION_IDS.map((id) => ({ id, label: c.value.nav[id] })),
)
const activeSection = ref<string | null>(null)
const menuOpen = ref(false)
let spyObserver: IntersectionObserver | null = null

// v4 step 3: hash-routed project detail pages. `#/project/<slug>` swaps the
// home <main> for a detail <main>; any section hash (`#about`, …) means
// home + scroll to that section. No router dependency — one hashchange
// listener drives everything, so back/forward buttons work naturally.
const route = ref<'home' | 'project'>('home')
const routeSlug = ref<string | null>(null)
const HOME_TITLE = 'Rangga Chandra Nugraha — Portfolio'

const detailProject = computed(() => {
  if (route.value !== 'project' || !routeSlug.value) return null
  return c.value.projects.items.find((p) => p.slug === routeSlug.value) ?? null
})
const nextProject = computed(() => {
  const current = detailProject.value
  if (!current) return null
  const items = c.value.projects.items
  const i = items.findIndex((p) => p.slug === current.slug)
  return items[(i + 1) % items.length]
})

let homeLive = false

// v4 step 5: GSAP ScrollTrigger animation system (replaces the one-shot
// '.reveal' fade). All home triggers/tweens live in ONE gsap.Context that
// is created in setupHome() and reverted in teardownHome(), so route
// switches can never leak or duplicate triggers; detail pages get their
// own small context for the enter animation. Safety rules: everything is
// a gsap.from (elements always END at their natural visible state), every
// tween clears its inline props on completion, there are no CSS-hidden
// initial states, and with prefers-reduced-motion nothing is created at
// all — the page is simply visible.
let homeAnimCtx: gsap.Context | null = null
let detailAnimCtx: gsap.Context | null = null

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function teardownHomeAnimations() {
  homeAnimCtx?.revert()
  homeAnimCtx = null
}

function teardownDetailAnimations() {
  detailAnimCtx?.revert()
  detailAnimCtx = null
}

function setupHomeAnimations() {
  if (prefersReducedMotion()) return
  teardownHomeAnimations()
  try {
    homeAnimCtx = gsap.context(() => {
      const FROM = { ease: 'power3.out', clearProps: 'transform,opacity' } as const

      // Hero intro on load: eyebrow -> name -> tagline -> sub -> location
      // -> CTAs, in sequence.
      gsap
        .timeline({ defaults: { ...FROM } })
        .from('.hero-role', { y: 22, opacity: 0, duration: 0.55 })
        .from('.hero h1', { y: 34, opacity: 0, duration: 0.8 }, '-=0.3')
        .from('.hero-tagline', { y: 24, opacity: 0, duration: 0.6 }, '-=0.45')
        .from('.hero-sub', { y: 20, opacity: 0, duration: 0.55 }, '-=0.35')
        .from('.hero-location', { y: 16, opacity: 0, duration: 0.5 }, '-=0.35')
        .from('.hero-cta', { y: 16, opacity: 0, duration: 0.5 }, '-=0.3')

      for (const section of document.querySelectorAll<HTMLElement>('main .section')) {
        // Heading slides up + fades in; its orange bar (::after) scales
        // in from the left via the --bar-scale CSS variable.
        const h2 = section.querySelector('h2')
        if (h2) {
          gsap.from(h2, {
            ...FROM,
            y: 36,
            opacity: 0,
            duration: 0.8,
            scrollTrigger: { trigger: h2, start: 'top 86%', once: true },
          })
          gsap.fromTo(
            h2,
            { '--bar-scale': 0 },
            {
              '--bar-scale': 1,
              duration: 0.9,
              ease: 'power3.out',
              delay: 0.15,
              clearProps: '--bar-scale',
              scrollTrigger: { trigger: h2, start: 'top 86%', once: true },
            },
          )
        }

        for (const intro of section.querySelectorAll('.section-intro, .subheading')) {
          gsap.from(intro, {
            ...FROM,
            y: 20,
            opacity: 0,
            duration: 0.65,
            scrollTrigger: { trigger: intro, start: 'top 88%', once: true },
          })
        }

        // Timeline cards (Experience / Education) slide in alternately
        // from left/right as each one enters.
        section.querySelectorAll('.timeline-item').forEach((item, i) => {
          gsap.from(item, {
            ...FROM,
            x: i % 2 === 0 ? -44 : 44,
            opacity: 0,
            duration: 0.75,
            scrollTrigger: { trigger: item, start: 'top 90%', once: true },
          })
        })

        // Card grids (Skills / Projects / Certifications) stagger in
        // when the grid enters.
        for (const grid of section.querySelectorAll('.grid')) {
          const cards = grid.querySelectorAll('.card')
          if (!cards.length) continue
          gsap.from(cards, {
            ...FROM,
            y: 34,
            opacity: 0,
            duration: 0.7,
            stagger: 0.08,
            scrollTrigger: { trigger: grid, start: 'top 86%', once: true },
          })
        }
      }

      // Loose flow content: About paragraphs, Contact body + actions.
      for (const sel of ['#about p', '#contact p, #contact .contact-actions']) {
        const els = document.querySelectorAll(sel)
        if (!els.length) continue
        gsap.from(els, {
          ...FROM,
          y: 22,
          opacity: 0,
          duration: 0.65,
          stagger: 0.09,
          scrollTrigger: { trigger: els[0], start: 'top 88%', once: true },
        })
      }

      const footer = document.querySelector('.site-footer')
      if (footer) {
        gsap.from(footer, {
          ...FROM,
          y: 16,
          opacity: 0,
          duration: 0.8,
          scrollTrigger: { trigger: footer, start: 'top 97%', once: true },
        })
      }
    })
    ScrollTrigger.refresh()
  } catch {
    // A partial GSAP failure must never leave content hidden: reverting
    // the context restores every element to its natural visible state.
    teardownHomeAnimations()
  }
}

function setupDetailAnimations() {
  if (prefersReducedMotion()) return
  teardownDetailAnimations()
  try {
    detailAnimCtx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out', clearProps: 'transform,opacity' } })
      const add = (sel: string, vars: gsap.TweenVars, pos?: string) => {
        if (document.querySelector(sel)) tl.from(sel, vars, pos)
      }
      add('.back-link', { y: 14, opacity: 0, duration: 0.45 })
      add('.detail-thumb', { opacity: 0, scale: 0.965, duration: 0.7 }, '-=0.2')
      add('.detail-head', { y: 24, opacity: 0, duration: 0.55 }, '-=0.35')
      add('.project-detail .detail-p', { y: 18, opacity: 0, duration: 0.5, stagger: 0.07 }, '-=0.3')
      add('.project-detail .tags', { y: 14, opacity: 0, duration: 0.45 }, '-=0.3')
      add('.project-detail .detail-actions', { y: 14, opacity: 0, duration: 0.45 }, '-=0.3')
      add('.project-detail .subheading', { y: 16, opacity: 0, duration: 0.45 }, '-=0.25')
      add('.feature-list li', { y: 16, opacity: 0, duration: 0.45, stagger: 0.06 }, '-=0.25')
      add('.next-card', { y: 22, opacity: 0, duration: 0.55 }, '-=0.2')
    })
  } catch {
    teardownDetailAnimations()
  }
}

function setupHome() {
  if (homeLive) return
  homeLive = true
  // Init the 3D hero scene IMMEDIATELY (lesson from v2's idle-deferred
  // init, kept from v3). A WebGL failure simply leaves the CSS
  // cream-gradient fallback in place.
  const canvas = document.getElementById('scene-bg') as HTMLCanvasElement | null
  if (canvas) {
    try {
      sceneHandle = initHeroScene(canvas)
    } catch {
      sceneHandle = null
    }
  }
  setupHomeAnimations()
  // Scroll-spy: whichever section crosses the middle band of the viewport
  // becomes the highlighted link in the pill nav.
  spyObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) activeSection.value = entry.target.id
      }
    },
    { rootMargin: '-38% 0px -55% 0px', threshold: 0 },
  )
  for (const id of SECTION_IDS) {
    const el = document.getElementById(id)
    if (el) spyObserver.observe(el)
  }
}

function teardownHome() {
  if (!homeLive) return
  homeLive = false
  teardownHomeAnimations()
  spyObserver?.disconnect()
  spyObserver = null
  sceneHandle?.destroy()
  sceneHandle = null
  activeSection.value = null
}

interface ParsedHash {
  view: 'home' | 'project'
  slug: string | null
  anchor: string | null
}

function parseHash(): ParsedHash {
  const h = window.location.hash
  const m = h.match(/^#\/project\/([\w-]+)$/)
  if (m) {
    // Slugs are identical across locales, so validate against EN.
    const known = contents.en.projects.items.some((p) => p.slug === m[1])
    if (known) return { view: 'project', slug: m[1], anchor: null }
    return { view: 'home', slug: null, anchor: 'projects' }
  }
  const anchor = h.replace(/^#/, '')
  return { view: 'home', slug: null, anchor: anchor || null }
}

async function applyRoute() {
  const r = parseHash()
  if (r.view === 'project') {
    route.value = 'project'
    routeSlug.value = r.slug
    teardownHome()
    teardownDetailAnimations()
    document.body.classList.add('route-detail')
    const project = contents.en.projects.items.find((p) => p.slug === r.slug)
    document.title = project ? `${project.title} — Rangga Chandra Nugraha` : HOME_TITLE
    await nextTick()
    window.scrollTo(0, 0)
    setupDetailAnimations()
    return
  }
  const wasProject = route.value === 'project'
  teardownDetailAnimations()
  route.value = 'home'
  routeSlug.value = null
  document.body.classList.remove('route-detail')
  document.title = HOME_TITLE
  await nextTick()
  if (wasProject) setupHome()
  if (r.anchor === 'top') {
    window.scrollTo(0, 0)
  } else if (r.anchor) {
    document.getElementById(r.anchor)?.scrollIntoView()
  }
}

function onHashChange() {
  void applyRoute()
}

onMounted(() => {
  document.documentElement.lang = locale.value
  window.addEventListener('hashchange', onHashChange)
  if (parseHash().view === 'home') {
    route.value = 'home'
    setupHome()
    const anchor = parseHash().anchor
    if (anchor && anchor !== 'top') {
      // Deep link to a section on first load: let layout settle first.
      requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView())
    }
  } else {
    void applyRoute()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', onHashChange)
  teardownHome()
  teardownDetailAnimations()
})
</script>

<template>
  <canvas id="scene-bg" aria-hidden="true"></canvas>
  <header class="site-header">
    <a class="brand-mark" href="#top" aria-label="Rangga Chandra Nugraha">RCN</a>
    <nav
      id="main-nav"
      class="nav-pill"
      :class="{ open: menuOpen }"
      :aria-label="locale === 'en' ? 'Main navigation' : 'Navigasi utama'"
    >
      <a
        v-for="item in navItems"
        :key="item.id"
        :href="`#${item.id}`"
        :class="{ active: activeSection === item.id }"
        :aria-current="activeSection === item.id ? 'true' : undefined"
        @click="menuOpen = false"
      >
        {{ item.label }}
      </a>
    </nav>
    <div class="header-actions">
      <button
        type="button"
        class="lang-switch"
        :aria-label="c.langSwitchLabel"
        :aria-pressed="locale === 'id'"
        @click="toggleLocale"
      >
        {{ locale === 'en' ? 'ID' : 'EN' }}
      </button>
      <a class="btn-cta" href="#contact">{{ c.hero.ctaContact }}</a>
      <button
        type="button"
        class="menu-btn"
        :aria-label="locale === 'en' ? 'Toggle navigation menu' : 'Buka/tutup menu navigasi'"
        :aria-expanded="menuOpen"
        aria-controls="main-nav"
        @click="menuOpen = !menuOpen"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
    </div>
  </header>

  <main v-if="route === 'home'" id="top">
    <!-- HERO -->
    <section class="hero">
      <div class="hero-text reveal">
        <p class="hero-role">{{ c.hero.role }}</p>
        <h1>Rangga Chandra Nugraha</h1>
        <p class="hero-tagline">{{ c.hero.tagline }}</p>
        <p class="hero-sub">{{ c.hero.sub }}</p>
        <p class="hero-location">{{ c.hero.location }}</p>
        <div class="hero-cta">
          <a class="btn btn-primary" href="#experience">{{ c.hero.ctaExperience }}</a>
          <a class="btn btn-ghost" href="#contact">{{ c.hero.ctaContact }}</a>
        </div>
      </div>
    </section>

    <!-- ABOUT -->
    <section id="about" class="section reveal">
      <h2>{{ c.about.heading }}</h2>
      <p v-for="(p, i) in c.about.paragraphs" :key="i">{{ p }}</p>
    </section>

    <!-- EXPERIENCE -->
    <section id="experience" class="section reveal">
      <h2>{{ c.experience.heading }}</h2>
      <div class="timeline">
        <article v-for="item in c.experience.items" :key="item.company" class="timeline-item">
          <div class="timeline-meta">
            <span class="period">{{ item.period }}</span>
            <span class="location">{{ item.location }}</span>
          </div>
          <h3>{{ item.role }}</h3>
          <p class="company">{{ item.company }}</p>
          <ul>
            <li v-for="(point, i) in item.points" :key="i">{{ point }}</li>
          </ul>
        </article>
      </div>
    </section>

    <!-- SKILLS -->
    <section id="skills" class="section reveal">
      <h2>{{ c.skills.heading }}</h2>
      <p class="section-intro">{{ c.skills.intro }}</p>
      <div class="grid">
        <article v-for="cluster in c.skills.clusters" :key="cluster.title" class="card">
          <h3>{{ cluster.title }}</h3>
          <p>{{ cluster.items }}</p>
        </article>
      </div>
    </section>

    <!-- PROJECTS -->
    <section id="projects" class="section reveal">
      <h2>{{ c.projects.heading }}</h2>
      <p class="section-intro">{{ c.projects.intro }}</p>
      <div class="grid">
        <article v-for="project in c.projects.items" :key="project.slug" class="card project-card">
          <a class="thumb-link" :href="`#/project/${project.slug}`" :aria-label="`${c.projects.viewProjectLabel}: ${project.title}`">
            <img class="card-thumb" :src="project.thumb" :alt="project.title" width="800" height="600" loading="lazy" />
          </a>
          <div class="card-body">
            <div class="card-head">
              <h3>{{ project.title }}</h3>
              <span v-if="project.status" class="badge">{{ project.status }}</span>
            </div>
            <p>{{ project.summary }}</p>
            <p class="tags">
              <span v-for="tag in project.tags" :key="tag" class="tag">{{ tag }}</span>
            </p>
            <div class="card-links">
              <a :href="`#/project/${project.slug}`">{{ c.projects.viewProjectLabel }} →</a>
              <a v-if="project.link" :href="project.link" target="_blank" rel="noopener noreferrer">{{ project.linkLabel }} ↗</a>
            </div>
          </div>
        </article>
      </div>
      <h3 class="subheading">{{ c.projects.inProgressHeading }}</h3>
      <div class="grid">
        <article v-for="project in c.projects.inProgress" :key="project.slug" class="card">
          <div class="card-head">
            <h3>{{ project.title }}</h3>
            <span v-if="project.status" class="badge badge-muted">{{ project.status }}</span>
          </div>
          <p>{{ project.description }}</p>
          <p class="tags">
            <span v-for="tag in project.tags" :key="tag" class="tag">{{ tag }}</span>
          </p>
          <a v-if="project.link" :href="project.link" target="_blank" rel="noopener noreferrer">{{ project.linkLabel }} →</a>
        </article>
      </div>
    </section>

    <!-- CERTIFICATIONS -->
    <section id="certifications" class="section reveal">
      <h2>{{ c.certifications.heading }}</h2>
      <div class="grid">
        <article v-for="cert in c.certifications.items" :key="cert.name" class="card">
          <h3>{{ cert.name }}</h3>
          <p class="company">{{ cert.issuer }} · {{ cert.year }}</p>
          <p>{{ cert.description }}</p>
        </article>
      </div>
    </section>

    <!-- EDUCATION -->
    <section id="education" class="section reveal">
      <h2>{{ c.education.heading }}</h2>
      <div class="timeline">
        <article v-for="item in c.education.items" :key="item.school" class="timeline-item">
          <div class="timeline-meta"><span class="period">{{ item.period }}</span></div>
          <h3>{{ item.school }}</h3>
          <p class="company">{{ item.degree }}</p>
        </article>
      </div>
    </section>

    <!-- CONTACT -->
    <section id="contact" class="section reveal">
      <h2>{{ c.contact.heading }}</h2>
      <p>{{ c.contact.body }}</p>
      <p><strong>{{ c.contact.emailLabel }}:</strong> <a :href="`mailto:${social.email}`">{{ social.email }}</a></p>
      <p><strong>{{ c.contact.locationLabel }}:</strong> {{ social.location }}</p>
      <div class="contact-actions">
        <a class="btn btn-whatsapp" :href="social.whatsapp" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5s.8 1.9.8 2c.1.1.1.3 0 .5-.3.6-.6.8-.4 1.1.7 1.2 1.6 2 2.8 2.6.3.2.5.1.7-.1l.9-1c.2-.3.4-.2.7-.1l2 .9c.3.2.5.3.6.4 0 .1 0 .4-.1.8z"/></svg>
          WhatsApp
        </a>
        <a class="btn btn-ghost" :href="social.linkedin" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a class="btn btn-ghost" :href="social.github" target="_blank" rel="noopener noreferrer">GitHub</a>
      </div>
    </section>
  </main>

  <!-- v4 step 3: project detail page (hash route #/project/<slug>) -->
  <main v-else-if="detailProject" class="project-main">
    <article class="project-detail">
      <a class="back-link" href="#projects">← {{ c.projects.backLabel }}</a>
      <img class="detail-thumb" :src="detailProject.thumb" :alt="detailProject.title" width="800" height="600" />
      <div class="detail-head">
        <h2 class="detail-title">{{ detailProject.title }}</h2>
        <span v-if="detailProject.status" class="badge">{{ detailProject.status }}</span>
      </div>
      <p class="detail-p">{{ detailProject.description }}</p>
      <p v-for="(p, i) in detailProject.detail" :key="i" class="detail-p">{{ p }}</p>
      <p class="tags">
        <span v-for="tag in detailProject.tags" :key="tag" class="tag">{{ tag }}</span>
      </p>
      <div v-if="detailProject.link" class="detail-actions">
        <a
          v-if="detailProject.status === 'Live'"
          class="btn btn-primary"
          :href="detailProject.link"
          target="_blank"
          rel="noopener noreferrer"
        >{{ c.projects.liveViewLabel }} ↗</a>
        <a
          v-else
          class="btn"
          :href="detailProject.link"
          target="_blank"
          rel="noopener noreferrer"
        >{{ detailProject.linkLabel }} ↗</a>
      </div>
      <h3 class="subheading">{{ c.projects.featuresHeading }}</h3>
      <ul class="feature-list">
        <li v-for="(feature, i) in detailProject.features" :key="i">{{ feature }}</li>
      </ul>
      <a v-if="nextProject" class="next-card" :href="`#/project/${nextProject.slug}`">
        <img :src="nextProject.thumb" alt="" width="800" height="600" loading="lazy" />
        <span class="next-body">
          <span class="next-label">{{ c.projects.nextProjectLabel }} →</span>
          <span class="next-title">{{ nextProject.title }}</span>
          <span class="next-desc">{{ nextProject.summary }}</span>
        </span>
      </a>
    </article>
  </main>

  <footer class="site-footer">
    <p>{{ c.footer.rights }}</p>
    <p>
      {{ c.footer.attributionPrefix }}
      <a href="https://david-hckh.com" target="_blank" rel="noopener noreferrer">{{ c.footer.attributionLinkText }}</a>
      ·
      <a href="https://github.com/davidhckh/portfolio-2025" target="_blank" rel="noopener noreferrer">{{ c.footer.attributionRepoText }}</a>
    </p>
  </footer>
</template>
