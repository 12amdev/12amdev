// Dibuja el calendario de contribuciones como una ciudad de noche.
// Cada edificio es una semana; cada ventana encendida, un día con actividad.
// Uso: GITHUB_TOKEN=... node scripts/ciudad.mjs <usuario> <salida.svg>
import { readFileSync, writeFileSync } from "node:fs";

const [user, out] = process.argv.slice(2);
const query = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{weeks{contributionDays{date weekday contributionCount contributionLevel}}}}}}`;
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, "content-type": "application/json", "user-agent": "ciudad" },
  body: JSON.stringify({ query, variables: { u: user } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(`GitHub respondió ${res.status}: ${JSON.stringify(json.errors ?? json)}`);
const weeks = json.data.user.contributionsCollection.contributionCalendar.weeks;

const W = 1024, H = 320, GROUND = 278, STEP = 18, X0 = Math.round((W - weeks.length * STEP) / 2);
const LIT = { FIRST_QUARTILE: "#c08a45", SECOND_QUARTILE: "#e8ae58", THIRD_QUARTILE: "#ffcf7d", FOURTH_QUARTILE: "#ffe9b8" };
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // misma ciudad en cada ejecución
const between = (a, b) => Math.round(a + rnd() * (b - a));
const photo = readFileSync(new URL("../assets/fondo-ciudad.jpg", import.meta.url)).toString("base64");

let city = "", lights = "", labels = "", lastMonth = -1, lastX = -99;
weeks.forEach((week, i) => {
  const x = X0 + i * STEP, total = week.contributionDays.reduce((n, d) => n + d.contributionCount, 0);
  const crown = between(2, 78) + Math.min(56, total * 3), top = GROUND - 7 * 12 - 12 - crown;
  const body = ["#0e1013", "#13151a", "#181b20", "#101216"][between(0, 3)], w = STEP - (rnd() < 0.3 ? 1 : 0);
  if (crown > 40) { // remate escalonado
    const step = between(10, 20);
    city += `<path d="M${x} ${GROUND}V${top + step}h3V${top}h${w - 6}v${step}h3V${GROUND}z" fill="${body}"/>`;
  } else city += `<path d="M${x} ${GROUND}V${top}h${w}V${GROUND}z" fill="${body}"/>`;
  const roof = rnd();
  if (roof < 0.16) city += `<path d="M${x + 5} ${top - 11}l4-4 4 4v8h-8zM${x + 6} ${top - 3}v4M${x + 12} ${top - 3}v4" fill="${body}" stroke="${body}"/>`; // depósito de agua
  else if (roof < 0.28) city += `<path d="M${x + 9} ${top}v-${between(12, 26)}" stroke="${body}" stroke-width="1.6"/>`;
  for (let y = top + (crown > 40 ? 24 : 8); y < GROUND - 7 * 12 - 14; y += 14) city += `<path d="M${x + 4} ${y}h4v7h-4zM${x + 10} ${y}h4v7h-4z" fill="#23272d"/>`;
  for (const d of week.contributionDays) {
    const y = GROUND - 7 * 12 - 6 + d.weekday * 12, pane = `M${x + 4} ${y}h4v7h-4zM${x + 10} ${y}h4v7h-4z`;
    city += `<path d="${pane}" fill="#262a31"/>`;
    const color = LIT[d.contributionLevel];
    if (color) lights += `<g class="on" style="animation-delay:${((i / weeks.length) * 7 - 24).toFixed(1)}s"><circle cx="${x + 9}" cy="${y + 4}" r="24" fill="url(#glow)"/><path d="${pane}" fill="${color}"/></g>`;
  }
  const month = new Date(week.contributionDays[0].date + "T00:00Z").getUTCMonth();
  if (month !== lastMonth && x - lastX > 44) { labels += `<text x="${x}" y="${H - 9}">${MONTHS[month]}</text>`; lastX = x; }
  lastMonth = month;
});

let cars = "";
for (let i = 0; i < 9; i++) {
  const right = i % 2 === 0, t = between(15, 30);
  cars += `<g class="${right ? "r" : "l"}" style="animation-duration:${t}s;animation-delay:-${between(0, t)}s"><path d="M0 ${right ? 290 : 285}h${right ? 9 : 7}" stroke="${right ? "#ff4b3a" : "#fff0cf"}" stroke-width="2.4" stroke-linecap="round"/></g>`;
}

writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Contribuciones de ${user} dibujadas como una ciudad de noche"><style>
@keyframes on{0%,2%{opacity:0}3%{opacity:.9}3.6%{opacity:.25}4.4%,72%{opacity:1}75%,100%{opacity:0}}.on{animation:on 24s linear infinite}
@keyframes r{from{transform:translateX(-20px)}to{transform:translateX(${W + 20}px)}}@keyframes l{from{transform:translateX(${W + 20}px)}to{transform:translateX(-20px)}}.r{animation:r 20s linear infinite}.l{animation:l 20s linear infinite}
text{font:12px Helvetica,Arial,sans-serif;fill:#a9abb0}@media (prefers-reduced-motion:reduce){.r,.l{display:none}}</style>
<defs><radialGradient id="glow"><stop stop-color="#ffc36b" stop-opacity=".5"/><stop offset="1" stop-color="#ffb04d" stop-opacity="0"/></radialGradient><linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e09a55" stop-opacity="0"/><stop offset="1" stop-color="#e09a55" stop-opacity=".34"/></linearGradient><clipPath id="c"><rect width="${W}" height="${H}" rx="6"/></clipPath></defs>
<g clip-path="url(#c)"><image href="data:image/jpeg;base64,${photo}" width="${W}" height="300"/><rect y="60" width="${W}" height="220" fill="url(#haze)"/>${city}<path d="M0 ${GROUND}H${W}V${H}H0z" fill="#0c0d0f"/>${lights}${cars}${labels}</g></svg>\n`);
