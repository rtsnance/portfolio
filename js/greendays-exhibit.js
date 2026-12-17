/* Green Days exhibit on the case-study page.
   Reads assets/greendays-exhibit/data.json, a frozen snapshot made from the app
   repo by scripts/snapshot-green-days.mjs (the app's own data and season logic,
   read at the 15th of each month). No calls to greendays.day. External file on
   purpose: the CSP in _headers hashes inline scripts, and this adds none. */
(function () {
  var root = document.getElementById('gdx');
  if (!root) return;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var COUNTRY_ADJ = { PT: 'Portuguese', ES: 'Spanish', FR: 'French', IT: 'Italian', GR: 'Greek', DE: 'German', AT: 'Austrian', CH: 'Swiss', NL: 'Dutch', BE: 'Belgian', DK: 'Danish', GB: 'British', IE: 'Irish', SE: 'Swedish' };
  var KIND = {
    sourced: { title: 'Own national calendar', short: 'sourced' },
    inferred: { title: 'Borrowed from a neighbour', short: 'borrowed' },
    band: { title: 'Climate band only', short: 'band' },
  };
  var SWATCHES = [
    ['Seagrass', '#529d7f', '--color-accent', 'Primary actions, in-season states, the wordmark'],
    ['Jungle Teal', '#42917c', '--color-accent-strong', 'Accent text and pressed actions'],
    ['Deep Seagrass', '#2e7d63', '--color-accent-deep', 'Peak chips and selected filters, 4.96:1 with white'],
    ['Twilight Indigo', '#1f3661', '--color-background-inverted', 'Dark chrome, and the tint in every shadow'],
    ['Vanilla Custard', '#ead394', '--vanilla-custard', 'Warm highlight'],
    ['Metallic Gold', '#ddb140', '--color-warning', 'Going soon, the decision at the stall'],
    ['Spicy Paprika', '#e4572e', '--spicy-paprika', 'Errors and the rare loud moment'],
    ['Floral White', '#fcf8ee', '--color-background-body', 'The cream ground, and the paper of every print'],
    ['Frozen Water', '#d5ece6', '--color-background-accent-subtle', 'Quiet in-season fills'],
    ['Blue Slate', '#4d606b', '--color-text-secondary', 'Secondary text and icons'],
    ['Carbon Black', '#1a2023', '--color-text-primary', 'Body text'],
  ];
  var S = { code: 'PT', month: new Date().getMonth(), tab: 'All', all: false, open: null, sw: 0 };
  var D;

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'on') for (var ev in attrs.on) el.addEventListener(ev, attrs.on[ev]);
      else el.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  var $ = function (sel) { return root.querySelector(sel); };
  var nameOf = function (it, m) { return (m.lang !== 'en' && it.names[m.lang]) || it.en; };
  var printSrc = function (it, out) { return 'assets/greendays-exhibit/prints/' + it.print + (out ? '-off' : '') + '.webp'; };
  var countryOf = function (c) { return D.markets[c].country; };
  var bandName = function (b) { return (b === 'mediterranean' ? 'Mediterranean' : b) + ' band'; };

  /* ---- map ---- */
  function drawMap() {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', D.view.join(' '));
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', 'Map of the 14 Green Days markets, shaded by where their season dates come from');
    var defs = document.createElementNS(NS, 'defs');
    defs.innerHTML = '<pattern id="gdx-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#d5ece6"/><rect width="2.4" height="6" fill="#529d7f"/></pattern>';
    svg.appendChild(defs);
    Object.keys(D.borders).forEach(function (c) {
      var m = D.markets[c];
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', D.borders[c]);
      p.setAttribute('class', 'k-' + m.kind);
      p.setAttribute('data-code', c);
      p.setAttribute('tabindex', '0');
      p.setAttribute('role', 'button');
      p.setAttribute('aria-label', m.country + ', ' + KIND[m.kind].title.toLowerCase());
      var t = document.createElementNS(NS, 'title'); t.textContent = m.country + ': ' + KIND[m.kind].title; p.appendChild(t);
      p.addEventListener('click', function () { pick(c); });
      p.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(c); } });
      svg.appendChild(p);
    });
    $('.gdx-svg').appendChild(svg);

    var lg = $('.gdx-legend');
    ['sourced', 'inferred', 'band'].forEach(function (k) {
      var codes = Object.keys(D.markets).filter(function (c) { return D.markets[c].kind === k; });
      var chips = codes.map(function (c) {
        var m = D.markets[c];
        return h('button', { class: 'gdx-mk', type: 'button', 'data-code': c, 'aria-pressed': 'false', on: { click: function () { pick(c); } } },
          [m.country, k === 'inferred' ? h('small', { text: 'from ' + m.from }) : null]);
      });
      lg.appendChild(h('div', null, [
        h('div', { class: 'gdx-lg-h' }, [h('span', { class: 'gdx-key k-' + k, 'data-tok': k === 'sourced' ? '--seagrass' : k === 'inferred' ? 'seagrass hatch on --frozen-water' : '--gray-5, dashed --blue-slate' }), KIND[k].title + ' (' + codes.length + ')']),
        h('div', { class: 'gdx-chips' }, chips),
      ]));
    });
  }

  function pick(c) { S.code = c; S.open = null; S.all = false; render(); }

  /* ---- market panel ---- */
  function provText(m, c) {
    var total = D.count;
    if (m.kind === 'sourced') {
      var n = m.sources.length === 1 ? m.sources[0].label : m.sources.map(function (s) { return s.label + ' (' + s.n + ')'; }).join(', ');
      return m.items + ' of ' + total + ' items are dated by ' + (COUNTRY_ADJ[c] || m.country) + ' calendars: ' + n + '. The other ' + (total - m.items) + ' use the ' + bandName(m.band) + '.';
    }
    if (m.kind === 'inferred') {
      return 'No ' + (COUNTRY_ADJ[c] || m.country) + ' calendar recorded yet, so ' + m.items + ' items borrow ' + countryOf(m.from) + '\u2019s dates and the app says so. The other ' + (total - m.items) + ' use the ' + bandName(m.band) + '.';
    }
    return 'No ' + (COUNTRY_ADJ[c] || m.country) + ' calendar yet. Every item falls back to the generic ' + bandName(m.band) + ', a window derived from its season label. The honest gap on the map.';
  }

  function render() {
    var m = D.markets[S.code], st = D.states[S.code][S.month], pv = D.prov[S.code];
    root.querySelectorAll('.gdx-map path').forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-code') === S.code); });
    root.querySelectorAll('.gdx-mk').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-code') === S.code)); });
    root.querySelectorAll('.gdx-seg button').forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === S.month)); });

    var cnt = { P: 0, S: 0, I: 0, O: 0 };
    for (var i = 0; i < st.length; i++) cnt[st[i]]++;
    $('.gdx-country').textContent = m.country + ', ' + MONTH_LONG[S.month];
    var counts = $('.gdx-counts'); counts.textContent = '';
    counts.appendChild(h('b', { text: String(cnt.P + cnt.S + cnt.I) })); counts.appendChild(document.createTextNode(' in season'));
    if (cnt.S) { counts.appendChild(document.createTextNode(', ')); counts.appendChild(h('b', { text: String(cnt.S) })); counts.appendChild(document.createTextNode(' going soon')); }
    counts.appendChild(document.createTextNode(', ' + cnt.O + ' out'));
    var prov = $('.gdx-prov'); prov.textContent = '';
    prov.appendChild(h('span', { class: 'gdx-key k-' + m.kind }));
    prov.appendChild(h('span', { text: provText(m, S.code) }));

    var tabs = $('.gdx-tabs'); tabs.textContent = '';
    ['All', 'Veg', 'Fruit', 'Herb'].forEach(function (t) {
      var n = D.items.filter(function (it, i) { return (t === 'All' || it.tab === t) && st[i] !== 'O'; }).length;
      tabs.appendChild(h('button', { class: 'gdx-tab', type: 'button', 'aria-pressed': String(S.tab === t), 'data-tok': S.tab === t ? '--color-accent-deep' : null,
        on: { click: function () { S.tab = t; S.all = false; S.open = null; render(); } } }, [t === 'All' ? 'All' : t === 'Herb' ? 'Herbs' : t, h('small', { text: ' ' + n, style: 'opacity:.7;font-weight:400' })]));
    });

    var RANK = { P: 0, S: 1, I: 2, O: 3 };
    var list = D.items.map(function (it, i) { return { it: it, s: st[i], pv: pv[i], i: i }; })
      .filter(function (x) { return S.tab === 'All' || x.it.tab === S.tab; })
      .sort(function (a, b) { return RANK[a.s] - RANK[b.s] || nameOf(a.it, m).localeCompare(nameOf(b.it, m)); });
    var LIMIT = 12, shown = S.all ? list : list.slice(0, LIMIT);
    var grid = $('.gdx-cards'); grid.textContent = '';
    var tagged = {};
    var tagOnce = function (key, tok) { if (tagged[key]) return null; tagged[key] = 1; return tok; };
    shown.forEach(function (x, n) {
      var out = x.s === 'O', name = nameOf(x.it, m);
      var chip = x.s === 'P' ? h('span', { class: 'gdx-chip peak', text: 'PEAK SEASON', 'data-tok': tagOnce('P', '--color-accent-deep') })
        : x.s === 'S' ? h('span', { class: 'gdx-chip soon', text: 'GOING SOON', 'data-tok': tagOnce('S', '--color-warning') })
        : out ? h('span', { class: 'gdx-chip out', text: 'OUT OF SEASON' }) : null;
      var first = n === 0;
      var card = h('button', { class: 'gdx-card' + (out ? ' out' : ''), type: 'button', 'aria-expanded': String(S.open === x.it.id), 'data-tok': first ? '--radius-container + --shadow-low' : null,
        on: { click: function () { S.open = S.open === x.it.id ? null : x.it.id; render(); } } }, [
        h('div', { class: 'gdx-thumb', 'data-tok': out ? tagOnce('O', '-off print + dry-ink mask') : first ? '--color-background-body' : null }, [
          h('img', { src: printSrc(x.it, out), alt: '', loading: 'lazy', width: '240', height: '240' }), chip]),
        h('div', { class: 'gdx-cbody' }, [
          h('div', { class: 'gdx-name', text: name, 'data-tok': first ? 'Nunito 800, 15px' : null }),
          name !== x.it.en ? h('div', { class: 'gdx-gloss', text: x.it.en }) : null,
        ]),
      ]);
      grid.appendChild(card);
    });
    // The detail opens under the whole row the card sits in, not mid-row.
    var oi = shown.findIndex(function (x) { return x.it.id === S.open; });
    if (oi >= 0) {
      var cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length || 1;
      var after = Math.min(shown.length, (Math.floor(oi / cols) + 1) * cols) - 1;
      grid.insertBefore(detail(shown[oi], m), grid.children[after].nextSibling);
    }
    var more = $('.gdx-more'); more.textContent = '';
    if (list.length > LIMIT) more.appendChild(h('button', { class: 'gdx-btn', type: 'button', 'data-tok': '--radius-element, 44px touch target', on: { click: function () { S.all = !S.all; render(); } } },
      [S.all ? 'Show fewer' : 'Show all ' + list.length]));
  }

  function detail(x, m) {
    var it = x.it, out = x.s === 'O';
    var local = m.lang !== 'en' && it.selLocal[m.lang];
    var year = h('div', { class: 'gdx-year', 'aria-label': 'Season by month in ' + m.country }, MONTHS.map(function (mo, i) {
      var s = D.states[S.code][i][x.i];
      return h('span', { class: s + (i === S.month ? ' now' : ''), title: MONTH_LONG[i] + ': ' + (s === 'O' ? 'out of season' : s === 'P' ? 'peak' : 'in season'), text: mo[0] });
    }));
    var src = x.pv === 's' ? 'Dates from ' + (COUNTRY_ADJ[S.code] || m.country) + ' published calendars.'
      : x.pv === 'i' ? 'Dates borrowed from ' + countryOf(m.from) + ', marked as borrowed in the app.'
      : 'Dates from the ' + bandName(m.band) + ', derived from the item\u2019s season label.';
    return h('div', { class: 'gdx-detail', role: 'region', 'aria-label': nameOf(it, m) }, [
      h('img', { src: printSrc(it, out), alt: '', width: '96', height: '96' }),
      h('div', null, [
        h('p', { class: 'gdx-dname', text: nameOf(it, m) + (nameOf(it, m) !== it.en ? ' / ' + it.en : '') }),
        it.sel ? h('p', { class: 'gdx-sel' }, [local || it.sel, local ? h('i', { text: it.sel }) : null]) : null,
        year,
        h('div', { class: 'gdx-dsrc', text: src }),
      ]),
    ]);
  }

  /* ---- system strip ---- */
  function drawSystem() {
    var sw = $('.gdx-sw'), info = $('.gdx-swinfo');
    function show(i) {
      S.sw = i; var s = SWATCHES[i];
      sw.querySelectorAll('button').forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      info.textContent = '';
      info.appendChild(h('b', { text: s[0] + ' ' })); info.appendChild(h('code', { text: s[1] + '  ' + s[2] }));
      info.appendChild(h('br')); info.appendChild(document.createTextNode(s[3]));
    }
    SWATCHES.forEach(function (s, i) {
      sw.appendChild(h('button', { type: 'button', style: 'background:' + s[1], 'aria-label': s[0] + ' ' + s[1], 'aria-pressed': 'false', on: { click: function () { show(i); }, mouseenter: function () { show(i); } } }));
    });
    show(0);
  }

  function boot() {
    var seg = $('.gdx-seg');
    MONTHS.forEach(function (mo, i) {
      seg.appendChild(h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': MONTH_LONG[i], text: mo, on: { click: function () { S.month = i; S.open = null; render(); } } }));
    });
    var sw = $('.gdx-switch');
    sw.addEventListener('click', function () {
      var on = sw.getAttribute('aria-pressed') !== 'true';
      sw.setAttribute('aria-pressed', String(on)); root.classList.toggle('annotate', on);
    });
    drawMap(); drawSystem(); render();
    $('.gdx-stamp').textContent = 'Snapshot of the live catalogue, ' + D.generated + '. Season states are the app\u2019s own logic, read at the 15th of each month.';
    root.classList.add('ready');
  }

  fetch('assets/greendays-exhibit/data.json').then(function (r) { return r.json(); }).then(function (d) { D = d; boot(); })
    .catch(function () { root.classList.add('failed'); });
})();
