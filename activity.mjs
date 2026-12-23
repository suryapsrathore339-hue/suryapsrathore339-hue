// Build a public contribution graphic. The workflow supplies a GitHub GraphQL
// contribution calendar on stdin. All streaks refer to this displayed window.
import { readFileSync } from 'node:fs';
const result = JSON.parse(readFileSync(0, 'utf8'));
const calendar = result.data.user.contributionsCollection.contributionCalendar;
// GitHub aligns the year to weeks, so keep its actual date boundaries.
const today = new Date().toISOString().slice(0,10);
const days = calendar.weeks.flatMap(w => w.contributionDays).filter(d => d.date <= today);
console.error('Public contribution window:', days.length, days[0]?.date, days.at(-1)?.date);
const colors = ['#172d48', '#14578a', '#148ac2', '#15bbcc', '#6bf4e1'];
const levels = ['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'];
if (!days.length || calendar.weeks.length > 54 || !Number.isInteger(calendar.totalContributions) || !days.every(d =>
    Number.isInteger(d.contributionCount) &&
    d.contributionCount >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(d.date))) {
  throw Error('Invalid calendar data. Keeping the last valid graphic.');
}
const active = days.filter(d => d.contributionCount > 0).length;
let streak = 0, best = 0, previous = 0;
for (const day of days) {
  previous = streak;
  streak = day.contributionCount ? streak + 1 : 0;
  best = Math.max(best, streak);
}
// Leave the current day open until it has ended.
if (days.at(-1).date === today && streak === 0) streak = previous;
const stats = [
  [calendar.totalContributions, 'Contributions'],
  [active, 'Active days'],
  [streak, 'Current streak (days)'],
  [best, 'Best streak (days)'],
];
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="352" viewBox="0 0 1200 352" role="img">
<title>Contribution window through ${days.at(-1).date} · ${calendar.totalContributions} contributions on ${active} days</title>
<style>text{font-family:Arial,Helvetica,sans-serif;fill:#c4d7eb;font-size:22px}
.num{font-size:45px;font-weight:700;fill:#f4faff}
.snake{animation:travel 21s linear infinite;transform:translate(-80px,0)}
@media(prefers-reduced-motion:reduce){.snake{display:none}}</style>
<rect width="1200" height="352" rx="19" fill="#0a172a"/>`];
for (let i=0;i<4;i++) {
  const x=43+285*i;
  svg.push(`<text x="${x}" y="64" class="num">${stats[i][0]}</text><text x="${x}" y="97">${stats[i][1]}</text>`);
}
const step=1116/calendar.weeks.length, origin=42;
for (let i=0; i<calendar.weeks.length; i++) {
  for (const day of calendar.weeks[i].contributionDays) {
    const x=Math.round(origin+i*step), y=130+day.weekday*21;
    if (!Number.isInteger(day.weekday) || day.weekday<0 || day.weekday>6) throw Error('Invalid weekday');
    const shade=colors[levels.indexOf(day.contributionLevel)] ?? colors[day.contributionCount ? 1 : 0];
    svg.push(`<rect x="${x}" y="${y}" width="17" height="17" rx="4" fill="${shade}"/>`);
  }
}
// Visit a high-activity cell in each active week, following grid edges.
let row=3;
const points=[[-150,201.5,0]];
function stepTo(x,y) {
  const [a,b,s]=points.at(-1);
  points.push([x,y,s+Math.abs(x-a)+Math.abs(y-b)]);
}
for (let i=0;i<calendar.weeks.length;i++) {
  const week=calendar.weeks[i].contributionDays;
  const peak=week.reduce((a,b)=>b.contributionCount>a.contributionCount?b:a);
  const x=Math.round(origin+i*step)+8.5;
  stepTo(x,138.5+21*row);
  if (peak.contributionCount && peak.weekday!==row) {
    row=peak.weekday;
    stepTo(x,138.5+21*row);
  }
}
stepTo(1400,138.5+21*row);
const distance = points.at(-1)[2];
const keyframes = points.map(([x,y,s]) =>
  `${(100*s/distance).toFixed(4)}%{transform:translate(${x}px,${y}px)}`
).join('');
svg.push(`<style>@keyframes travel{${keyframes}}</style>`);
const segments=['#ef765c','#f08560','#ff9968','#ffaa72','#ffbc7b','#ffd496','#ffedb1'];
segments.forEach((fill,i)=>{
  const r=4.3+i*0.85;
  const delay=-10+(segments.length-1-i)*18*21/distance;
  svg.push(`<g class="snake" style="animation-delay:${delay.toFixed(3)}s"><rect x="-${r}" y="-${r}" width="${2*r}" height="${2*r}" rx="4" fill="${fill}"/>`);
  if (i===segments.length-1) svg.push('<circle cx="4" cy="-4" r="1.85" fill="#071326"/><circle cx="4" cy="4" r="1.85" fill="#071326"/>');
  svg.push('</g>');
});
const fmt = iso=>new Date(iso+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
svg.push(`<text x="42" y="319">${fmt(days[0].date)} – ${fmt(days.at(-1).date)}</text><text x="908" y="319">Less</text>`);
colors.forEach((c,i)=>svg.push(`<rect x="${969+i*23}" y="302" width="17" height="17" rx="4" fill="${c}"/>`));
svg.push('<text x="1097" y="319">More</text></svg>');
console.log(svg.join('\n'));
