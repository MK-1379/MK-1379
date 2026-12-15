// Genera el calendario de contribuciones en morado (claro y oscuro)
// a partir de los datos públicos del perfil. Uso: node scripts/contributions.mjs <usuario>
import { writeFile } from 'node:fs/promises'

const user = process.argv[2]
if (!user) throw new Error('Falta el usuario de GitHub')

const res = await fetch(`https://github.com/users/${user}/contributions`)
if (!res.ok) throw new Error(`GitHub respondió ${res.status}`)
const html = await res.text()

const days = [...html.matchAll(/<td[^>]*ContributionCalendar-day[^>]*>/g)]
  .map(([td]) => ({
    date: td.match(/data-date="([\d-]+)"/)?.[1],
    level: Number(td.match(/data-level="(\d)"/)?.[1]),
  }))
  .filter((day) => day.date)
  .sort((a, b) => a.date.localeCompare(b.date))
const total = html.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1]

// Si GitHub cambia la página, se falla aquí y se conserva la última imagen buena.
if (days.length < 350 || !total || days.some((day) => !(day.level <= 4))) {
  throw new Error('No se han podido leer las contribuciones')
}

const themes = {
  dark: { title: '#a78bfa', text: '#c9c5de', border: '#6d4bd0', levels: ['#1c1730', '#46278f', '#6d3fd6', '#9a78f5', '#d0bfff'] },
  light: { title: '#6d28d9', text: '#3f3a5c', border: '#8b5cf6', levels: ['#eeeafa', '#d3c4fb', '#a988f5', '#7c3aed', '#4c1d95'] },
}

const STEP = 15
const LEFT = 58
const TOP = 84
const WIDTH = 880
const HEIGHT = 234
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const start = new Date(days[0].date)
const cells = days.map(({ date, level }) => {
  const day = new Date(date)
  const offset = Math.round((day - start) / 86_400_000) + start.getUTCDay()
  return { level, month: day.getUTCMonth(), week: Math.floor(offset / 7), weekday: offset % 7 }
})

// Etiqueta en la primera semana de cada mes, salvo que no quepa junto a la anterior.
const labels = []
for (const { month, week } of cells) {
  const last = labels.at(-1)
  if (last?.month === month) continue
  if (last && week - last.week < 3) labels.pop()
  labels.push({ month, week })
}

function render({ title, text, border, levels }) {
  const square = (x, y, level) => `<rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${levels[level]}"/>`
  const legend = WIDTH - 24 - 34 - 5 * STEP
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${total} contributions in the last year">
  <style>text { font: 500 12px 'Segoe UI', Ubuntu, Helvetica, Arial, sans-serif; fill: ${text} } .title { font-size: 20px; font-weight: 600; fill: ${title} }</style>
  <rect x=".75" y=".75" width="${WIDTH - 1.5}" height="${HEIGHT - 1.5}" rx="16" fill="none" stroke="${border}" stroke-opacity=".5" stroke-width="1.5"/>
  <text class="title" x="24" y="40">${total} contributions in the last year</text>
  ${labels.map(({ month, week }) => `<text x="${LEFT + week * STEP}" y="${TOP - 9}">${MONTHS[month]}</text>`).join('')}
  ${['Mon', 'Wed', 'Fri'].map((name, i) => `<text x="24" y="${TOP + (i * 2 + 1) * STEP + 10}">${name}</text>`).join('')}
  ${cells.map(({ week, weekday, level }) => square(LEFT + week * STEP, TOP + weekday * STEP, level)).join('')}
  <text x="${legend - 8}" y="${HEIGHT - 18}" text-anchor="end">Less</text>
  ${levels.map((_, level) => square(legend + level * STEP, HEIGHT - 28, level)).join('')}
  <text x="${legend + 5 * STEP + 5}" y="${HEIGHT - 18}">More</text>
</svg>
`
}

for (const [name, theme] of Object.entries(themes)) {
  await writeFile(`profile/contributions-${name}.svg`, render(theme))
}
console.log(`${days.length} días, ${total} contribuciones`)
