/**
 * Author and site details, used in the footer, the About page, the dashboard and page metadata.
 * Edit this one file to change your name or links. Leave a link as "" to hide it.
 */
export const AUTHOR = {
  name: "Joha",
  role: "Full-stack developer",
  location: "Dhaka, Bangladesh",
  github: "https://github.com/joha786",
  linkedin: "",
  portfolio: "",
  email: "",
};

export const SITE = {
  name: "CareQueue",
  tagline: "Smart clinic appointments and live queues",
  url: "https://carequeue-wine.vercel.app",
  repo: "https://github.com/joha786/carequeue",
  year: 2026,
  license: "All rights reserved",
};

export function copyrightLine() {
  return `© ${SITE.year} ${AUTHOR.name}. All rights reserved.`;
}
