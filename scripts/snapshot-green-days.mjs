// Freezes a snapshot of the Green Days catalogue for the case-study exhibit.
// Reads the app repo's own data and its own season.js, so the portfolio shows
// exactly what the app would show for a market and month. Nothing is fetched
// from greendays.day at view time.
//
//   node scripts/snapshot-green-days.mjs <path to code/green-days>
//
// Writes assets/greendays-exhibit/data.json. Prints are made separately by
// scripts/snapshot-green-days-prints.py.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const app = resolve(process.argv[2] || '../green-days');
const read = (f) => JSON.parse(readFileSync(join(app, f), 'utf8'));
const { seasonalityOf, seasonEntryFor, daysLeftIn } = await import(pathToFileURL(join(app, 'src/season.js')).href);

const produce = read('data/produce.json');
const markets = read('data/markets.json');
const borders = read('data/borders.json');

// Short display names for the calendars, written by hand from data/sources.json.
const SOURCE_LABEL = {
  apn_2021: 'APN, Calendários de Produção Nacional',
  continente_2024: 'Continente, Fruta e legumes da época',
  deco_proteste_2024: 'DECO PROteste, calendário anual',
  bbc_good_food_2024: 'BBC Good Food, Seasonal calendar',
  vegetarian_society_2022: 'Vegetarian Society, UK grown produce',
  eroski_hortalizas_2026: 'Eroski Consumer, calendarios',
  eroski_frutas_2026: 'Eroski Consumer, calendarios',
  ademe_impactco2_2026: 'ADEME, Impact CO2 fruits et légumes',
  vlam_groenten_2026: 'VLAM, Lekker van bij ons',
  vlam_fruit_2026: 'VLAM, Lekker van bij ons',
  vsgp_2026: 'VSGP, Saisonkalender Schweiz',
  taenk_2024: 'Forbrugerrådet Tænk',
  ica_2026: 'ICA, Säsongskalender',
};
const GOING_SOON_DAYS = 21; // same threshold as the app's home grid
const printOf = (it) => it.print || it.illustration;

const items = produce.map((it) => ({
  id: it.id,
  print: printOf(it),
  tab: it.tab,
  en: it.name_en,
  names: it.name_local || {},
  sel: it.selection || '',
  selLocal: it.selection_local || {},
}));

const out = { generated: new Date().toISOString().slice(0, 10), count: items.length, items, markets: {}, states: {}, borders: {} };

for (const [code, m] of Object.entries(markets)) {
  // What kind of calendar this market runs on, from the items that answer for it.
  const kinds = { sourced: 0, inferred: 0, band: 0 };
  const srcCount = {}; let from = null;
  for (const it of produce) {
    const own = it.season_ranges && it.season_ranges[code];
    const e = seasonEntryFor(it, m.band, code);
    if (!e) continue;
    if (!own) { kinds.band++; continue; }
    if (e.provenance === 'sourced') { kinds.sourced++; const l = SOURCE_LABEL[e.source_id] || e.source_id; srcCount[l] = (srcCount[l] || 0) + 1; }
    else { kinds.inferred++; from = from || e.inferred_from; }
  }
  // Per item, whose dates answer here: s sourced for this market, i borrowed
  // from a neighbour, b the climate band's generic window.
  out.prov = out.prov || {};
  out.prov[code] = produce.map((it) => {
    const own = it.season_ranges && it.season_ranges[code];
    if (!own) return 'b';
    const e = seasonEntryFor(it, m.band, code);
    return e && e.provenance === 'sourced' ? 's' : 'i';
  }).join('');
  const kind = kinds.sourced ? 'sourced' : kinds.inferred ? 'inferred' : 'band';
  out.markets[code] = {
    country: m.country, lang: m.lang, band: m.band, kind, from,
    items: kind === 'band' ? 0 : kinds.sourced + kinds.inferred,
    sources: Object.entries(srcCount).sort((a, b) => b[1] - a[1]).map(([label, n]) => ({ label, n })),
  };
  // One string per month, one character per item, in catalogue order:
  // P peak, I in season, S in season but leaving within three weeks, O out.
  out.states[code] = Array.from({ length: 12 }, (_, i) => {
    const mmdd = String(i + 1).padStart(2, '0') + '-15';
    return produce.map((it) => {
      const s = seasonalityOf(it, mmdd, m.band, code);
      if (s === 'out') return 'O';
      if (s === 'peak') return 'P';
      const d = daysLeftIn(it, mmdd, m.band, code);
      return d != null && d <= GOING_SOON_DAYS ? 'S' : 'I';
    }).join('');
  });
}

// Country outlines: the app's own simplified rings, projected once here so the
// page only draws paths. Equirectangular with a cos(50°) squeeze.
const K = Math.cos(50 * Math.PI / 180);
const feats = borders.features || borders.countries || borders;
const rings = {};
const pushRings = (code, geom) => {
  const polys = geom.type === 'MultiPolygon' ? geom.coordinates : geom.type === 'Polygon' ? [geom.coordinates] : geom;
  // Atlantic islands (Azores, Madeira, Canaries) would stretch the frame to
  // twice its width for a few specks, so the map shows the mainland and near seas.
  const far = (r) => r.every(([x, y]) => x < -10.5 || y < 35.5);
  rings[code] = (rings[code] || []).concat(polys.map((p) => (Array.isArray(p[0][0]) ? p[0] : p)).filter((r) => !far(r)));
};
if (Array.isArray(feats)) feats.forEach((f) => pushRings(f.properties?.code || f.code || f.id, f.geometry || f.rings || f.coordinates));
else for (const [code, g] of Object.entries(feats)) if (code.length === 2) pushRings(code, g.geometry || g.rings || g);
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
for (const rs of Object.values(rings)) for (const r of rs) for (const [x, y] of r) { const X = x * K, Y = -y; minX = Math.min(minX, X); maxX = Math.max(maxX, X); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y); }
const W = 600, S = W / (maxX - minX), H = Math.round((maxY - minY) * S);
for (const [code, rs] of Object.entries(rings)) {
  out.borders[code] = rs.map((r) => 'M' + r.map(([x, y]) => ((x * K - minX) * S).toFixed(1) + ' ' + ((-y - minY) * S).toFixed(1)).join('L') + 'Z').join('');
}
out.view = [0, 0, W, H];

const dir = resolve('assets/greendays-exhibit');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'data.json'), JSON.stringify(out));
console.log('items', items.length, 'markets', Object.keys(out.markets).length, 'borders', Object.keys(out.borders).length, 'view', out.view.join(' '));
for (const [c, m] of Object.entries(out.markets)) console.log(c, m.kind, m.from || '', m.items, m.sources.map((s) => s.label + ' ' + s.n).join('; '));
