import fs from 'node:fs';
import * as hb from 'harfbuzzjs';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';
import { trace } from './trace.mjs';

const at = p => new URL(p, import.meta.url);
const cfg = JSON.parse(fs.readFileSync(at('config.json')));
const sample = !fs.existsSync(at('data/github.json'));
const day = i => new Date(Date.now() - (370 - i) * 864e5).toISOString().slice(0, 10);
const gh = !sample ? JSON.parse(fs.readFileSync(at('data/github.json'))) : {
  commits: 214, prs: 12, issues: 5, stars: 8, repos: 14, followers: 3, total: 342,
  days: Array.from({ length: 371 }, (_, i) => [day(i), Math.max(0, Math.round(Math.sin(i*1.7)*3 + Math.sin(i/13)*2))]),
  languages: { Python: 46, Java: 27, JavaScript: 15, HTML: 8, CSS: 4 } };

const themes = {
  dark:  { bg:'#0D0608', edge:'#2E1519', red:'#E02A33', gold:'#D9A93A', core:'#F2DDB8', text:'#F8ECE6', sub:'#B39A8E', faint:'#351B1E' },
  light: { bg:'#FFFAF3', edge:'#EFDCC4', red:'#C40D1A', gold:'#946800', core:null,      text:'#220D0E', sub:'#77605A', faint:'#F1E1CF' } };

const font = async (file, axes) => subsetFont(fs.readFileSync(at('../node_modules/' + file)),
  Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '–—’·%', { targetFormat: 'sfnt', variationAxes: axes });
const archivoFile = '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2';
const monoFile = '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2';
const archivo = await font(archivoFile, { wght: 760 });
const face = new hb.Face(new hb.Blob(archivo));
const hbFont = new hb.Font(face);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const n = v => +v.toFixed(1);

function letters(str, size) {
  const b = new hb.Buffer(); b.addText(str); b.guessSegmentProperties(); hb.shape(hbFont, b);
  const info = b.getGlyphInfos(), pos = b.getGlyphPositions(), k = size / face.upem;
  let x = 0; const out = [];
  info.forEach((g, i) => {
    const ox = x;
    const d = hbFont.glyphToPath(g.codepoint).replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g,
      (_, a, c) => `${n((+a + ox) * k)} ${n(-c * k)}`);
    if (d) out.push(d);
    x += pos[i].xAdvance;
  });
  return { out, width: x * k };
}

// One card: collects markup and the keyframes that animate it.
function card(t, w, h, loop, off) {
  const css = new Map(), tubes = [], body = [], chars = { a: new Set(), m: new Set() };
  const pc = s => +(s / loop * 100).toFixed(2), O = off * 100, E = Math.min(99.5, O + 50 / loop);
  const cls = (kind, s, e) => {
    const a = Math.min(pc(s), O - 1), b = Math.max(a + .1, Math.min(pc(e), O - .5));
    const name = `${kind}${Math.round(a*100)}_${Math.round(b*100)}`;
    const frames = {
      d: `0%,${a}%{stroke-dashoffset:1;opacity:0}${a+.02}%{opacity:1}${b}%,${O}%{stroke-dashoffset:0;opacity:1}${E}%,100%{stroke-dashoffset:1;opacity:0}`,
      f: `0%,${a}%{opacity:0}${b}%,${O}%{opacity:1}${E}%,100%{opacity:0}`,
      t: `0%,${a}%{clip-path:inset(0 100% 0 0)}${b}%,${O}%{clip-path:inset(0 0 0 0)}${E}%,100%{clip-path:inset(0 100% 0 0)}`
    }[kind];
    css.set(name, `@keyframes ${name}{${frames}}.${name}{animation:${name} ${loop}s ${kind === 't' ? 'steps(30)' : 'linear'} infinite}`);
    return name;
  };
  const c = {
    tube(d, s, e, { color = t.red, width = 3, core = width >= 3, transform = '' } = {}) {
      const one = (col, sw) => `<path class="${cls('d', s, e)}" d="${d}" transform="${transform}" pathLength="1" stroke="${col}" stroke-width="${sw}"${col === t.core ? ' stroke-opacity=".45"' : ''} stroke-dasharray="1 1"/>`;
      tubes.push(one(color, width));
      if (core && t.core) tubes.push(one(t.core, n(width * .3)));
    },
    fade(markup, s, e = s + .6) { body.push(`<g class="${cls('f', s, e)}">${markup}</g>`); },
    text(str, x, y, { size = 20, color = t.text, head = false, anchor = 'start', s, type = false } = {}) {
      for (const ch of String(str)) chars[head ? 'a' : 'm'].add(ch);
      const m = `<text x="${n(x)}" y="${n(y)}" font-family="${head ? 'A' : 'M'}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${esc(str)}</text>`;
      body.push(s === undefined ? m : `<g class="${cls(type ? 't' : 'f', s, s + (type ? .9 : .6))}">${m}</g>`);
    },
    neon(str, x, y, size, s, e, { color = t.red, width = 3, anchor = 'start', fill = false, max = Infinity } = {}) {
      let l = letters(str, size);
      if (l.width > max) { size *= max / l.width; l = letters(str, size); }
      const x0 = anchor === 'middle' ? x - l.width / 2 : anchor === 'end' ? x - l.width : x;
      const move = d => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${n(+a + x0)} ${n(+b + y)}`);
      const step = (e - s) / (l.out.length + 1);
      l.out.forEach((d, i) => c.tube(move(d), s + i * step, s + (i + 2) * step, { color, width }));
      if (fill) c.fade(`<path d="${l.out.map(move).join('')}" fill="${color}" opacity=".22"/>`, e, e + .8);
      return l.width;
    },
    raw(m) { body.push(m); },
    async svg(label) {
      if (sample && label) c.text('Sample data', w - 24, h - 14, { size: 13, color: t.sub, anchor: 'end' });
      let faces = '';
      for (const [key, fam, buf] of [['a', 'A', archivo], ['m', 'M', fs.readFileSync(at('../node_modules/' + monoFile))]]) {
        if (!chars[key].size) continue;
        const sub = await subsetFont(buf, [...chars[key]].join(''), { targetFormat: 'woff2' });
        faces += `@font-face{font-family:${fam};src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`;
      }
      const glow = t.core ? `<filter id="g" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${faces}${[...css.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><defs>${glow}</defs><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="18" fill="${t.bg}" stroke="${t.edge}" stroke-width="2"/>${body.join('')}<g fill="none" stroke-linecap="round" stroke-linejoin="round"${glow ? ' filter="url(#g)"' : ''}>${tubes.join('')}</g></svg>`;
    }
  };
  return c;
}

const rrect = (x, y, w, h, r) => `M${x+r} ${y}H${x+w-r}Q${x+w} ${y} ${x+w} ${y+r}V${y+h-r}Q${x+w} ${y+h} ${x+w-r} ${y+h}H${x+r}Q${x} ${y+h} ${x} ${y+h-r}V${y+r}Q${x} ${y} ${x+r} ${y}Z`;
const circle = (x, y, r) => `M${x} ${y-r}a${r} ${r} 0 1 1 -.01 0Z`;
// Simple line icons (24x24) for logos simple-icons does not ship.
const drawn = {
  microsoftsqlserver: 'M4 6C4 2 20 2 20 6S4 10 4 6V18C4 22 20 22 20 18V6M4 12C4 16 20 16 20 12',
  oracle: 'M8 6H16C24 6 24 18 16 18H8C0 18 0 6 8 6Z',
  visualstudiocode: 'M17 2L21 4V20L17 22L7 13L3 16L2 15L5 12L2 9L3 8L7 11ZM17 7L11 12L17 17Z',
  linkedin: 'M3 3H21V21H3ZM7 10V17M7 7V7.1M11 17V10M11 13C11 9 17 9 17 13V17' };
function icon(c, slug, x, y, size, s, color) {
  const path = drawn[slug] ?? icons['si' + slug[0].toUpperCase() + slug.slice(1)]?.path ?? 'M8 6L2 12L8 18M16 6L22 12L16 18';
  const k = size / 24;
  c.tube(path, s, s + .9, { color, width: n(1.8 / k), core: false, transform: `translate(${x} ${y}) scale(${k})` });
}

const portraitFile = at(cfg.portrait);
const portrait = fs.existsSync(portraitFile) ? await trace(portraitFile.pathname) : null;
const today = new Date().toISOString().slice(0, 10);
const date = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';

async function build(mode) {
  const t = themes[mode], out = {};
  const save = async (name, c, label) => { out[name] = await c.svg(label); };

  let c = card(t, 1280, 440, 7.2, .917);
  if (portrait) {
    const k = Math.min(404 / portrait.h, 420 / portrait.w), dx = 40 + (420 - portrait.w * k) / 2, dy = 436 - portrait.h * k;
    const fit = d => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${n(a * k + dx)} ${n(b * k + dy)}`);
    portrait.paths.forEach((d, i) => { const s = i / portrait.paths.length * 3.6; c.tube(fit(d), s, s + .5, { width: 2.4, core: false }); });
  } else {
    c.tube(circle(250, 220, 165), 0, 2, { color: t.gold, width: 5 });
    c.neon('RP', 250, 272, 150, .6, 3, { anchor: 'middle', width: 5 });
  }
  const [first, ...rest] = cfg.name.split(' ');
  c.neon(first, 510, 148, 130, 1, 2.6, { width: 4.5, fill: true, max: 720 });
  c.neon(rest.join(' '), 510, 264, 112, 2, 3.8, { color: t.gold, width: 4, fill: true, max: 720 });
  c.text(cfg.role, 516, 328, { size: 28, s: 3.8, type: true });
  c.tube('M516 352H1180', 3.6, 4.6, { color: t.gold });
  if (cfg.location) c.tube('M526 396C512 380 514 368 526 368S540 380 526 396ZM526 377v.1', 4.2, 4.8, { color: t.gold, core: false });
  c.text([cfg.location, '@' + cfg.username].filter(Boolean).join('  '), cfg.location ? 552 : 516, 394, { size: 22, color: t.sub, s: 4.4 });
  await save('header', c);

  const ah = 130 + cfg.about.length * 66;
  c = card(t, 1280, ah, 6.7, .918);
  c.text('About', 56, 68, { size: 36, head: true }); c.tube('M56 86H170', 0, .5, { color: t.gold });
  c.tube(`M72 112V${ah - 40}`, .2, 2.4);
  cfg.about.forEach(([when, what], i) => {
    const y = 138 + i * 66, s = .4 + i * .4;
    if (!i) c.fade(`<circle cx="72" cy="${y}" r="7" fill="${t.gold}"/>`, s);
    c.tube(circle(72, y, 11), s, s + .4, { color: t.gold, core: false });
    c.text(when, 108, y + 7, { size: 20, color: t.gold, s });
    c.text(what, 312, y + 7, { size: 22, s: s + .3, type: true });
  });
  await save('about', c);

  const rows = Math.ceil(cfg.stack.length / 8);
  c = card(t, 1280, 110 + rows * 148, 13, .86);
  c.text('Stack', 56, 68, { size: 36, head: true }); c.tube('M56 86H164', 0, .5, { color: t.gold });
  cfg.stack.forEach(([name, slug], i) => {
    const x = 44 + (i % 8) * 150, y = 110 + ((i / 8) | 0) * 148, s = .3 + i * .3, col = i % 2 ? t.gold : t.red;
    c.tube(rrect(x, y, 138, 132, 16), s, s + .8, { color: col, width: 2.5 });
    icon(c, slug, x + 43, y + 24, 52, s + .5, col);
    c.text(name, x + 69, y + 112, { size: 16, anchor: 'middle', s: s + 1.2 });
  });
  await save('stack', c);

  c = card(t, 630, 440, 11, .84);
  c.text('Stats', 40, 62, { size: 30, head: true }); c.tube('M40 78H130', 0, .5, { color: t.gold });
  [['Commits (past year)', gh.commits], ['Pull requests', gh.prs], ['Issues', gh.issues], ['Stars', gh.stars], ['Public repos', gh.repos]]
    .forEach(([label, v], i) => {
      const y = 140 + i * 62, s = .4 + i * .5;
      c.text(label, 40, y - 6, { size: 20, color: t.sub, s });
      c.neon(String(v), 590, y + 4, 46, s, s + 1.2, { anchor: 'end', color: i % 2 ? t.gold : t.red, width: 2.5 });
    });
  await save('stats', c, true);

  c = card(t, 630, 440, 12, .85);
  c.text('Languages', 40, 62, { size: 30, head: true }); c.tube('M40 78H194', 0, .5, { color: t.gold });
  const all = Object.entries(gh.languages).sort((a, b) => b[1] - a[1]), sum = all.reduce((a, l) => a + l[1], 0) || 1;
  all.slice(0, 5).forEach(([name, size], i) => {
    const y = 126 + i * 60, share = size / sum, s = .4 + i * .4;
    c.text(name, 40, y, { size: 18, s }); c.text((share * 100).toFixed(1) + '%', 590, y, { size: 18, color: t.sub, anchor: 'end', s });
    c.raw(`<path d="M44 ${y+18}H586" stroke="${t.faint}" stroke-width="10" stroke-linecap="round"/>`);
    c.tube(`M44 ${y+18}H${n(44 + Math.max(2, 542 * share))}`, s, s + 1.4, { color: i % 2 ? t.gold : t.red, width: 8 });
  });
  await save('languages', c, true);

  c = card(t, 1280, 400, 13, .78);
  c.text('Contributions', 40, 58, { size: 30, head: true }); c.tube('M40 74H240', 0, .5, { color: t.gold });
  const days = gh.days, offset = new Date(days[0][0] + 'T00:00:00Z').getUTCDay(), max = Math.max(1, ...days.map(d => d[1]));
  const weeks = [];
  days.forEach(([, v], i) => { const k = i + offset; (weeks[(k / 7) | 0] ??= []).push([k % 7, v]); });
  const step = 1200 / weeks.length;
  weeks.forEach((wk, x) => c.fade(wk.map(([row, v]) =>
    `<rect x="${n(40 + x * step)}" y="${n(100 + row * 22)}" width="17" height="17" rx="4" fill="${t.red}" fill-opacity="${v ? n(.3 + .7 * v / max) : 0}" stroke="${v ? t.red : t.faint}" stroke-width="1.5"/>`).join(''), .3 + x * .07));
  c.raw(`<rect x="0" y="98" width="30" height="154" fill="${t.core ?? t.gold}" opacity="0"><animate attributeName="x" values="40;40;1224;1224" keyTimes="0;.36;.6;1" dur="13s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0;.28;.28;0;0" keyTimes="0;.36;.37;.59;.6;1" dur="13s" repeatCount="indefinite"/></rect>`);
  c.neon(String(gh.total), 40, 336, 52, 4, 5.5, { width: 2.5 });
  c.text('Total contributions', 40, 364, { size: 18, s: 4.5 });
  c.text(`${date(days[0][0])} ${days[0][0].slice(0,4)} to ${date(days.at(-1)[0])} ${days.at(-1)[0].slice(0,4)}`, 40, 386, { size: 14, color: t.sub, s: 4.8 });
  await save('contributions', c, true);

  c = card(t, 1280, 100, 10, .9);
  c.text('Projects', 40, 62, { size: 34, head: true }); c.tube('M214 52H1240', .2, 1.5, { color: t.gold });
  await save('projects', c);
  for (const [i, p] of cfg.projects.entries()) {
    c = card(t, 630, 250, 10, .9);
    const col = i % 2 ? t.gold : t.red;
    c.tube(rrect(14, 14, 602, 222, 14), .1, 1.8, { color: col });
    c.tube('M42 46H66V78H46Q40 78 40 72V52Q40 46 46 46M40 70Q40 66 46 66H66', .4, 1.4, { color: col, core: false, width: 2.5 });
    c.text(p.name, 84, 72, { size: 28, head: true, s: .8 });
    const words = p.text.split(' '), lines = [''];
    for (const w of words) { if ((lines.at(-1) + ' ' + w).length > 47) lines.push(''); lines[lines.length-1] = (lines.at(-1) + ' ' + w).trim(); }
    lines.slice(0, 2).forEach((l, k) => c.text(l, 40, 126 + k * 30, { size: 18, color: t.sub, s: 1.2 + k * .3 }));
    c.fade(`<circle cx="48" cy="201" r="7" fill="${col}"/>`, 1.8);
    c.text(p.language, 64, 207, { size: 17, s: 1.8 });
    await save(`project-${i + 1}`, c);
  }

  for (const [label, slug] of cfg.links) {
    c = card(t, 410, 110, 10, .9);
    c.tube(rrect(12, 12, 386, 86, 43), .1, 1.6, { color: slug === 'github' ? t.gold : t.red });
    icon(c, slug, 120, 37, 36, .6, t.gold);
    c.text(label, 176, 65, { size: 28, head: true, s: 1 });
    await save(`link-${label.toLowerCase()}`, c);
  }

  c = card(t, 1280, 190, 10, .88);
  c.neon(cfg.footer, 640, 104, 66, .2, 4, { anchor: 'middle', max: 1180, width: 2.5 });
  c.text(`Lit up ${date(today)} ${today.slice(0, 4)}. It refreshes every day.`, 640, 156, { size: 18, color: t.sub, anchor: 'middle', s: 4 });
  await save('footer', c);
  return out;
}

fs.mkdirSync(at('cards/'), { recursive: true });
for (const mode of ['dark', 'light'])
  for (const [name, svg] of Object.entries(await build(mode))) fs.writeFileSync(at(`cards/${name}-${mode}.svg`), svg);

const pic = (name, width, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
const link = (url, inner) => `<a href="${url}">${inner}</a>`;
const projects = cfg.projects.map((p, i) => link(`https://github.com/${cfg.username}/${p.repo}`, pic(`project-${i+1}`, '49%', `${p.name}: ${p.text}`)));
const pairs = []; for (let i = 0; i < projects.length; i += 2) pairs.push(projects.slice(i, i + 2).join('\n'));
const extra = fs.existsSync(at('extra.md')) ? '\n' + fs.readFileSync(at('extra.md'), 'utf8') : '';
const md = `<div align="center">

${pic('header', '100%', `${cfg.name}, ${cfg.role}`)}
${pic('about', '100%', 'About: ' + cfg.about.map(a => a.join(': ')).join('; '))}
${pic('stack', '100%', 'Stack: ' + cfg.stack.map(s => s[0]).join(', '))}
${pic('stats', '49%', 'GitHub stats')}
${pic('languages', '49%', 'Most used languages')}
${pic('contributions', '100%', 'Contributions over the past year')}
${pic('projects', '100%', 'Projects')}

${pairs.join('\n\n')}

${cfg.links.map(([l, , url]) => link(url, pic('link-' + l.toLowerCase(), '32%', l))).join('\n')}

</div>
${extra}
<div align="center">

${pic('footer', '100%', cfg.footer)}

</div>
`;
fs.writeFileSync(at('../README.md'), md);
const preview = m => md.replace(/<picture>.*?srcset="profile\/cards\/(.*?)-dark\.svg"><img src="[^"]*"(.*?)><\/picture>/g, `<img src="profile/cards/$1-${m}.svg"$2>`).split('</div>')[0];
fs.writeFileSync(at('../preview.html'), `<body style="margin:0">` + ['dark','light'].map(m =>
  `<div style="background:${m === 'dark' ? '#0d1117' : '#fff'};padding:24px"><div style="max-width:850px;margin:auto">${preview(m)}</div></div></div>`).join(''));
console.log('Rendered', sample ? '(sample data)' : '', portrait ? 'with portrait' : 'without portrait');
