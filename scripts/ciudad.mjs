// Dibuja el calendario de contribuciones como una cuadra de noche en pixel art.
// Cada edificio es un mes; cada columna de ventanas, una semana; cada ventana encendida, un día con actividad.
// Uso: GITHUB_TOKEN=... node scripts/ciudad.mjs <usuario> <carpeta de salida>
import { readFileSync, writeFileSync } from "node:fs";

const [user, dir] = process.argv.slice(2);
const query = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{weeks{contributionDays{date weekday contributionLevel}}}}}}`;
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, "content-type": "application/json", "user-agent": "ciudad" },
  body: JSON.stringify({ query, variables: { u: user } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(`GitHub respondió ${res.status}: ${JSON.stringify(json.errors ?? json)}`);
const weeks = json.data.user.contributionsCollection.contributionCalendar.weeks;

const file = (name) => readFileSync(new URL(name, import.meta.url));
const walkers = JSON.parse(file("./paseo.json"));
const background = file("./barrio.png").toString("base64"), letters = JSON.parse(file("./letras.json"));
const W = 423, H = 158, GROUND = 126, TOP = 44; // TOP = fila de ventanas del domingo
const NAMES = { es: ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"], en: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] };
// pared, borde claro, lado en sombra, ventana apagada, rótulo
const WALLS = [["#5a3a56", "#b0707c", "#3d2a4a", "#2a1d3c", "#ff9a84"], ["#2f5264", "#8fc0b8", "#233e54", "#182a42", "#9ff0d6"], ["#3a3a6a", "#8f88b8", "#2a2a54", "#1d1d40", "#b4c8ff"], ["#7a4a48", "#f0b07e", "#53334a", "#38223a", "#ffd38a"], ["#5a2e44", "#d07868", "#3a2038", "#281630", "#ffb0a0"]];
const LIT = { FIRST_QUARTILE: ["#d98a45", "#b8643a"], SECOND_QUARTILE: ["#f5b862", "#d98a45"], THIRD_QUARTILE: ["#ffcf7d", "#ffb24a"], FOURTH_QUARTILE: ["#fff3d3", "#ffd98c"] };

// un mes por edificio
const months = [];
for (const week of weeks) {
  const month = new Date(week.contributionDays[0].date + "T00:00Z").getUTCMonth();
  if (months.at(-1)?.month !== month) months.push({ month, weeks: [] });
  months.at(-1).weeks.push(week);
}

const paths = new Map(); // un solo trazo por color: el archivo pesa poco
const rect = (c, x, y, w, h) => paths.set(c, (paths.get(c) ?? "") + `M${x} ${y}h${w}v${h}h-${w}z`);
const flush = () => { const s = [...paths].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join(""); paths.clear(); return s; };
const word = (s, x, y, c) => { for (const ch of s) { const [w, rows] = letters[ch]; rows.forEach((r, j) => { for (const m of r.matchAll(/1+/g)) rect(c, x + m.index, y + j, m[0].length, 1); }); x += w; } };
const wordWidth = (s) => [...s].reduce((n, ch) => n + letters[ch][0], 0);

const total = weeks.length * 7 + months.length * 4 - 2;
function draw(lang) {
  let x = Math.round((W - total) / 2), lights = "", halo = "", k = 0;
  const signs = [];
  months.forEach(({ month, weeks: list }, i) => {
    const [wall, edge, shade, dark, neon] = WALLS[(month * 2 + 1) % 5], w = list.length * 7 + 2, crown = [6, 14, 9, 18, 4, 11][(month * 5) % 6], top = TOP - crown;
    rect(wall, x, top, w, GROUND - top); rect(shade, x + w - 2, top, 2, GROUND - top); rect(edge, x - 1, top, w + 2, 2); rect(shade, x, top + 2, w, 1);
    if (crown > 8) for (let u = x + 2; u < x + w - 3; u += 4) rect(shade, u, top + 5, 2, 2);
    if (w > 20) { // azoteas: tanque, antena, chimenea o jardín
      const c = x + (w >> 1) + (month % 2 ? 4 : -6);
      if (month % 4 === 0) { rect("#5a3826", c - 4, top - 11, 9, 8); rect("#8a5b3b", c - 4, top - 11, 2, 8); rect("#2b384a", c - 5, top - 12, 11, 1); rect("#2b384a", c - 3, top - 13, 7, 1); rect("#2b384a", c - 1, top - 14, 3, 1); rect("#18202e", c - 3, top - 3, 1, 3); rect("#18202e", c + 3, top - 3, 1, 3); }
      else if (month % 4 === 1) { rect("#465a6c", c, top - 13, 1, 13); rect("#465a6c", c - 3, top - 11, 7, 1); rect("#465a6c", c - 2, top - 8, 5, 1); lights += `<path class="b" fill="#ff6b57" d="M${c} ${top - 14}h1v1h-1z"/>`; }
      else if (month % 4 === 2) { rect("#5a2f2d", c, top - 6, 5, 6); rect("#86493b", c - 1, top - 7, 7, 1); for (let q = 0; q < 3; q++) lights += `<path class="s" style="animation-delay:-${q * 2}s" fill="#7b929c" d="M${c + 1 + q % 2} ${top - 9}h2v2h-2z"/>`; }
      else for (let u = x + 3; u < x + w - 5; u += 5) { rect("#2b4f4b", u, top - 3 - (u % 3), 3, 3 + (u % 3)); rect("#4b7a70", u, top - 3 - (u % 3), 1, 1); }
    }
    list.forEach((week, c) => { for (const d of week.contributionDays) {
      const wx = x + 2 + c * 7, wy = TOP + d.weekday * 9, lit = LIT[d.contributionLevel];
      rect(dark, wx, wy, 4, 6); rect(shade, wx, wy + 6, 4, 1);
      if (!lit) continue;
      halo += `M${wx - 2} ${wy - 1}h8v8h-8zM${wx - 1} ${wy - 2}h6v10h-6z`;
      lights += `<g class="w" style="animation-delay:-${(k++ * 3.7 % 30).toFixed(1)}s"><path fill="${lit[0]}" d="M${wx} ${wy}h4v6h-4z"/><path fill="${lit[1]}" d="M${wx} ${wy}h4v1h-4zM${wx} ${wy + 5}h4v1h-4z"/></g>`;
    } });
    const name = NAMES[lang][month], nw = wordWidth(name);
    rect("#17152f", x, GROUND - 17, w, 17); rect(edge, x, GROUND - 17, w, 1);
    if (nw <= w) signs.push([name, x + ((w - nw + 1) >> 1), GROUND - 14, neon]);
    x += w + 2;
  });
  const city = flush();
  for (const s of signs) word(...s);
  const neon = flush();
  let rain = "";
  for (let i = 0; i < 46; i++) { const a = (i * 97) % W, b = (i * 61) % H; rain += `M${a} ${b}h1v${3 + (i % 3)}h-1z`; }
  // autobús nocturno
  const bus = `<g class="bus"><path fill="#c9574a" d="M0 0h44v12h-44z"/><path fill="#ff6b57" d="M0 0h44v1h-44z"/><path fill="#eed9ab" d="M0 8h44v1h-44z"/><path fill="#ffd98c" d="M3 3h6v4h-6zM11 3h6v4h-6zM19 3h6v4h-6zM27 3h6v4h-6zM36 3h7v5h-7z"/><path fill="#0a0d15" d="M6 11h7v4h-7zM31 11h7v4h-7z"/><path fill="#7b929c" d="M8 12h3v2h-3zM33 12h3v2h-3z"/><path fill="#fff3d3" d="M43 10h2v2h-2z"/><path fill="#ffe6ae" opacity=".22" d="M45 9h8v5h-8zM53 10h8v5h-8zM61 11h8v4h-8z"/></g>`;
  const label = lang === "es" ? `Contribuciones de ${user} en el último año: cada edificio es un mes y cada ventana encendida, un día con actividad` : `${user}'s contributions over the last year: each building is a month and each lit window is an active day`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="846" height="316" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="${label}"><style>
@keyframes w{0%,3%{opacity:.25}4%,100%{opacity:1}}.w{animation:w 30s step-end infinite}@keyframes b{50%{opacity:.15}}.b{animation:b 2s step-end infinite}
@keyframes s{from{transform:translateY(0);opacity:.6}to{transform:translateY(-14px);opacity:0}}.s{animation:s 6s steps(12) infinite}
@keyframes r{to{transform:translate(-20px,${H}px)}}.r{animation:r 1.1s steps(22) infinite}@keyframes bus{0%{transform:translate(-80px,${GROUND + 14}px)}55%,100%{transform:translate(${W + 20}px,${GROUND + 14}px)}}.bus{animation:bus 22s steps(500) infinite}@keyframes walk{from{transform:translate(-40px,${GROUND - 14}px)}to{transform:translate(${W + 10}px,${GROUND - 14}px)}}.walk{animation:walk 44s steps(460) infinite}@keyframes f{50%{opacity:0}}.f1{animation:f .6s step-end infinite}.f2{animation:f .6s step-end -.3s infinite}
@media (prefers-reduced-motion:reduce){.r,.s,.bus,.walk,.f1,.f2{animation:none}.f2{display:none}.walk{transform:translate(60px,${GROUND - 14}px)}.bus{transform:translate(300px,${GROUND + 14}px)}}</style>
<image href="data:image/png;base64,${background}" width="${W}" height="${H}" style="image-rendering:pixelated"/>
<defs><g id="l"><path fill="#ffb24a" opacity=".2" d="${halo}"/>${lights}</g><clipPath id="f"><path d="M0 ${GROUND + 17}h${W}v${H - GROUND - 17}h-${W}z"/></clipPath></defs>
${city}${neon}<use href="#l"/>
<path fill="#3a3560" d="M0 ${GROUND}h${W}v14h-${W}z"/><path fill="#77688e" d="M0 ${GROUND}h${W}v1h-${W}zM0 ${GROUND + 14}h${W}v1h-${W}z"/><path fill="#2f2b52" d="M0 ${GROUND + 7}h${W}v1h-${W}z${Array.from({ length: 20 }, (_, i) => `M${8 + i * 22} ${GROUND + 1}h1v6h-1zM${19 + i * 22} ${GROUND + 8}h1v6h-1z`).join("")}"/><path fill="#15183a" d="M0 ${GROUND + 15}h${W}v17h-${W}z"/><path fill="#0d0f28" d="M0 ${GROUND + 15}h${W}v2h-${W}z"/>
<g clip-path="url(#f)"><use href="#l" opacity=".4" transform="matrix(1 0 0 -.2 0 ${GROUND + 15 + (GROUND - 17) * 0.2})"/><path fill="#6a6480" d="${Array.from({ length: 13 }, (_, i) => `M${6 + i * 34} ${GROUND + 24}h16v1h-16z`).join("")}"/></g>
<g class="walk"><g class="f1">${walkers[0]}</g><g class="f2">${walkers[1]}</g></g>${bus}
<g class="r" fill="#9fc4d8" opacity=".28"><path d="${rain}"/><path transform="translate(20 -${H})" d="${rain}"/></g></svg>\n`;
}
for (const lang of ["es", "en"]) writeFileSync(`${dir}/ciudad-${lang}.svg`, draw(lang));
