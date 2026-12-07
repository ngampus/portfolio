export interface ExperienceItem {
  role: string
  company: string
  period: string
  location: string
  points: string[]
}

export interface SkillCluster {
  title: string
  items: string
}

export interface Project {
  slug: string
  title: string
  description: string
  /** One-line summary shown on the grid card and the Next Project card. */
  summary: string
  /** Hand-built SVG thumbnail, e.g. /thumbs/<slug>.svg */
  thumb: string
  /** Extra paragraphs for the detail page (after `description`). */
  detail: string[]
  /** Highlights list for the detail page. */
  features: string[]
  tags: string[]
  link?: string
  linkLabel?: string
  status?: string
}

/** In-progress GitHub entries stay simple rows: no detail page needed. */
export interface SimpleProject {
  slug: string
  title: string
  description: string
  tags: string[]
  link?: string
  linkLabel?: string
  status?: string
}

export interface Certification {
  name: string
  issuer: string
  year: string
  description: string
}

export interface EducationItem {
  school: string
  degree: string
  period: string
}

export interface SiteContent {
  nav: { about: string; experience: string; skills: string; projects: string; certifications: string; education: string; contact: string }
  hero: { role: string; tagline: string; sub: string; location: string; ctaExperience: string; ctaContact: string; photoAlt: string }
  about: { heading: string; paragraphs: string[] }
  experience: { heading: string; items: ExperienceItem[] }
  skills: { heading: string; intro: string; clusters: SkillCluster[] }
  projects: {
    heading: string
    intro: string
    inProgressHeading: string
    viewProjectLabel: string
    backLabel: string
    liveViewLabel: string
    featuresHeading: string
    nextProjectLabel: string
    items: Project[]
    inProgress: SimpleProject[]
  }
  certifications: { heading: string; items: Certification[] }
  education: { heading: string; items: EducationItem[] }
  contact: { heading: string; body: string; emailLabel: string; locationLabel: string }
  footer: { rights: string; attributionPrefix: string; attributionLinkText: string; attributionRepoText: string }
  langSwitchLabel: string
}
