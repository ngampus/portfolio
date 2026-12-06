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
  projects: { heading: string; intro: string; inProgressHeading: string; items: Project[]; inProgress: Project[] }
  certifications: { heading: string; items: Certification[] }
  education: { heading: string; items: EducationItem[] }
  contact: { heading: string; body: string; emailLabel: string; locationLabel: string }
  footer: { rights: string; attributionPrefix: string; attributionLinkText: string; attributionRepoText: string }
  langSwitchLabel: string
}
