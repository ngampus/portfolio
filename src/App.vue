<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import gsap from 'gsap'
import { contents, type Locale } from './content'
import { social } from './content/social'
import type { SceneHandle } from './three/networkScene'

let sceneHandle: SceneHandle | null = null

const stored = localStorage.getItem('portfolio-locale')
const locale = ref<Locale>(stored === 'id' ? 'id' : 'en')
const c = computed(() => contents[locale.value])

function toggleLocale() {
  locale.value = locale.value === 'en' ? 'id' : 'en'
  localStorage.setItem('portfolio-locale', locale.value)
  document.documentElement.lang = locale.value
}

onMounted(() => {
  document.documentElement.lang = locale.value
  // Lazy-init the immersive 3D background after first paint; a WebGL failure
  // simply leaves the CSS background in place.
  const startScene = () => {
    import('./three/networkScene')
      .then(({ initNetworkScene }) => {
        const canvas = document.getElementById('scene-bg') as HTMLCanvasElement | null
        if (canvas) {
          try {
            sceneHandle = initNetworkScene(canvas)
          } catch {
            sceneHandle = null
          }
        }
      })
      .catch(() => {
        sceneHandle = null
      })
  }
  if ('requestIdleCallback' in window) {
    ;(window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(startScene, { timeout: 1200 })
  } else {
    setTimeout(startScene, 250)
  }
  gsap.from('.reveal', {
    y: 28,
    opacity: 0,
    duration: 0.9,
    stagger: 0.08,
    ease: 'power3.out',
    clearProps: 'all',
  })
})

onBeforeUnmount(() => {
  sceneHandle?.destroy()
  sceneHandle = null
})
</script>

<template>
  <canvas id="scene-bg" aria-hidden="true"></canvas>
  <header class="site-header">
    <a class="brand" href="#top">Rangga Chandra Nugraha</a>
    <nav class="nav" :aria-label="locale === 'en' ? 'Main navigation' : 'Navigasi utama'">
      <a href="#about">{{ c.nav.about }}</a>
      <a href="#experience">{{ c.nav.experience }}</a>
      <a href="#skills">{{ c.nav.skills }}</a>
      <a href="#projects">{{ c.nav.projects }}</a>
      <a href="#certifications">{{ c.nav.certifications }}</a>
      <a href="#education">{{ c.nav.education }}</a>
      <a href="#contact">{{ c.nav.contact }}</a>
    </nav>
    <button
      type="button"
      class="lang-switch"
      :aria-label="c.langSwitchLabel"
      :aria-pressed="locale === 'id'"
      @click="toggleLocale"
    >
      {{ locale === 'en' ? 'ID' : 'EN' }}
    </button>
  </header>

  <main id="top">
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
      <div class="hero-photo reveal">
        <img src="/profile.jpg" :alt="c.hero.photoAlt" width="460" height="460" />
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
        <article v-for="project in c.projects.items" :key="project.slug" class="card">
          <div class="card-head">
            <h3>{{ project.title }}</h3>
            <span v-if="project.status" class="badge">{{ project.status }}</span>
          </div>
          <p>{{ project.description }}</p>
          <p class="tags">
            <span v-for="tag in project.tags" :key="tag" class="tag">{{ tag }}</span>
          </p>
          <a v-if="project.link" :href="project.link" target="_blank" rel="noopener noreferrer">{{ project.linkLabel }} →</a>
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
