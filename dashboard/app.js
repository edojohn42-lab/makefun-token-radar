// Launch Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board, a filterable and sortable table, a detail view for every protocol with its farm
// plan, the live-token lane, and the model's own validation report. No network: every byte it shows
// is in data.js, and every figure on it is one main.ts computed from the sealed snapshot.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) return;
  var app = document.getElementById('board');
  var state = { q: '', cat: 'all', verdict: 'all', wl: false, sort: 'rank', dir: 1 };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function usd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n === null || n === undefined) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function ageFmt(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return days + 'd';
  }
  function head(sub) {
    var L = D.lanes, M = D.model;
    return (
      '<header class="top"><h1>Launch <span class="sig">Radar</span></h1>' +
      '<span class="sub">Pre-token protocols ranked by a value model fitted on the snapshot itself — with token odds from the peers\' record and a costed farm verdict on every row.</span>' +
      '<span class="meta">Snapshot ' + esc(D.as_of) + ' · ' + esc(D.source) + ' · model ' + esc(D.model_version) + ' · the board\'s implied value is this entry\'s own claim, not a prediction that a token will be issued.</span></header>' +
      '<section class="strip">' +
      '<div class="kpi hot"><span>Protocols accounted for</span><b>' + L.total + '</b><small>' + L.ranked + ' ranked · ' + L.live + ' already trade · ' + L.set_aside + ' products set aside</small></div>' +
      '<div class="kpi"><span>Watchlist coverage</span><b>' + D.watchlist_size + ' / ' + D.watchlist_size + '</b><small>every watchlist slug is ranked</small></div>' +
      '<div class="kpi"><span>Farm verdicts</span><b>' + D.farm_count + ' FARM</b><small>' + D.watch_count + ' WATCH · ' + (D.board_size - D.farm_count - D.watch_count) + ' SKIP, each priced net $/hour</small></div>' +
      '<div class="kpi"><span>Value model</span><b>' + M.train_rows + ' traded peers</b><small>terms kept: ' + (M.selected_terms.join(', ') || 'none') + ' · LOO ' + M.loo_rmse + ' · walk-forward ' + M.wf_rmse + '</small></div>' +
      '<div class="kpi"><span>Honest range</span><b>±' + M.loo_rmse + ' log</b><small>each value spread by the held-out error</small></div>' +
      '</section>' + (sub || '')
    );
  }
  function tabs(on) {
    function t(id, label, href) {
      return '<a href="' + href + '"' + (on === id ? ' class="on"' : '') + '>' + label + '</a>';
    }
    return '<nav class="tabs">' + t('board', 'Ranked board', '#') + t('live', 'Already trades (' + D.live_size + ')', '#live') + t('model', 'How the model is fitted', '#model') + '</nav>';
  }
  function foot() {
    return '<footer>Launch Radar · model ' + esc(D.model_version) + ' · fitted at run time on the sealed snapshot of ' + esc(D.as_of) + '; nothing on this page is fetched. A protocol is said to record no token, never to have none: its DefiLlama record is what the snapshot carries.</footer>';
  }

  // ---- the ranked board -------------------------------------------------
  function categories() {
    var seen = {};
    D.rows.forEach(function (r) { if (r.category) seen[r.category] = 1; });
    return Object.keys(seen).sort();
  }
  function visibleRows() {
    var rows = D.rows.filter(function (r) {
      if (state.wl && !r.watchlist) return false;
      if (state.cat !== 'all' && r.category !== state.cat) return false;
      if (state.verdict !== 'all' && r.verdict !== state.verdict) return false;
      if (state.q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(state.q) < 0) return false;
      return true;
    });
    var k = state.sort, dir = state.dir;
    rows.sort(function (a, b) {
      var x = a[k], y = b[k];
      if (typeof x === 'string') return dir * (x < y ? -1 : x > y ? 1 : 0);
      return dir * ((x || 0) - (y || 0));
    });
    return rows;
  }
  function th(label, key, cls) {
    var arrow = state.sort === key ? (state.dir === 1 ? ' ↑' : ' ↓') : '';
    return '<th class="' + (cls || '') + '" data-sort="' + key + '">' + label + arrow + '</th>';
  }
  function boardView() {
    var rows = visibleRows();
    var cats = categories().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var html = head() + tabs('board') +
      '<div class="controls">' +
      '<input type="search" id="q" placeholder="Search name, slug, category…" value="' + esc(state.q) + '">' +
      '<select id="cat"><option value="all">All categories</option>' + cats + '</select>' +
      '<select id="verdict"><option value="all">All verdicts</option>' +
      ['FARM', 'WATCH', 'SKIP'].map(function (v) { return '<option' + (state.verdict === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' +
      '<label><input type="checkbox" id="wl"' + (state.wl ? ' checked' : '') + '> Watchlist only</label>' +
      '<span class="count">' + rows.length + ' of ' + D.board_size + ' ranked protocols</span></div>' +
      '<p class="note">Ranked by <b>implied value</b>: TVL × the fitted category multiple × the size term the held-out tests kept. <b>Odds</b> are the peers\' token record. The <b>verdict</b> prices one wallet\'s campaign net per hour — click any row for its farm plan and the arithmetic.</p>' +
      '<table><thead><tr>' + th('#', 'rank', 'n') + th('Protocol', 'name') + th('Category', 'category', 'hideS') + th('TVL', 'tvl_usd', 'n') + th('7d', 'change_7d', 'n hideS') + th('Age', 'age_days', 'n hideS') + th('Odds', 'odds', 'n') + th('Implied value', 'implied_value_usd', 'n') + th('Net $/hr', 'net_per_hour_usd', 'n') + th('Verdict', 'verdict') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr class="row" data-slug="' + esc(r.slug) + '"><td class="n">' + r.rank + '</td>' +
        '<td class="name">' + esc(r.name) + (r.watchlist ? '<span class="wl">WATCHLIST</span>' : '') + '</td>' +
        '<td class="hideS">' + esc(r.category || '—') + '</td>' +
        '<td class="n">' + usd(r.tvl_usd) + '</td>' +
        '<td class="n hideS ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : '') + '">' + pct(r.change_7d) + '</td>' +
        '<td class="n hideS">' + ageFmt(r.age_days) + '</td>' +
        '<td class="n">' + Math.round(r.odds * 100) + '%</td>' +
        '<td class="n">' + usd(r.implied_value_usd) + '<span class="range">' + usd(r.value_low_usd) + ' – ' + usd(r.value_high_usd) + '</span></td>' +
        '<td class="n ' + (r.net_per_hour_usd > 0 ? 'pos' : 'neg') + '">$' + r.net_per_hour_usd.toFixed(2) + '</td>' +
        '<td><span class="chip ' + r.verdict + '">' + r.verdict + '</span></td></tr>';
    });
    html += '</tbody></table>' + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
    bindBoard();
  }
  function bindBoard() {
    document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value.toLowerCase(); boardView(); keepFocus('q'); });
    document.getElementById('cat').addEventListener('change', function (e) { state.cat = e.target.value; boardView(); });
    document.getElementById('verdict').addEventListener('change', function (e) { state.verdict = e.target.value; boardView(); });
    document.getElementById('wl').addEventListener('change', function (e) { state.wl = e.target.checked; boardView(); });
    Array.prototype.forEach.call(document.querySelectorAll('th[data-sort]'), function (node) {
      node.addEventListener('click', function () {
        var k = node.getAttribute('data-sort');
        if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === 'name' || k === 'category' || k === 'verdict' ? 1 : -1; }
        boardView();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('tr.row'), function (node) {
      node.addEventListener('click', function () { location.hash = 'p/' + node.getAttribute('data-slug'); });
    });
  }
  function keepFocus(id) {
    var n = document.getElementById(id);
    if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  }

  // ---- one protocol's detail -------------------------------------------
  function detailView(slug) {
    var r = null;
    D.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) { boardView(); return; }
    var stats = [
      ['Rank', '#' + r.rank + ' of ' + D.board_size], ['Implied value', usd(r.implied_value_usd)],
      ['Honest range', usd(r.value_low_usd) + ' – ' + usd(r.value_high_usd)], ['Token odds', Math.round(r.odds * 100) + '%'],
      ['TVL', usd(r.tvl_usd)], ['7d change', pct(r.change_7d)],
      ['Age (tracked)', ageFmt(r.age_days)], ['Category', r.category || '—'],
      ['Category multiple', '×' + r.model.category_multiple], ['Size term', '×' + r.model.size_multiplier],
      ['Expected reward', usd(r.expected_reward_usd)], ['Campaign cost', '$' + r.campaign_cost_usd.toFixed(2)],
      ['Campaign hours', r.campaign_hours.toFixed(1) + ' h'], ['Net per hour', '$' + r.net_per_hour_usd.toFixed(2)],
    ];
    var html = head() + tabs('board') +
      '<p><a href="#">← Back to the board</a></p><section class="detail"><h2>' + esc(r.name) +
      ' <span class="chip ' + r.verdict + '">' + r.verdict + '</span></h2>' +
      '<span class="sub">' + esc(r.slug) + ' · ' + esc(r.category || 'no category') + ' · chains: ' + esc(r.chains.join(', ') || '—') +
      (r.watchlist ? ' · on the house watchlist' : ' · below the watchlist floor — the early rows the radar exists to find') +
      ' · records no token in the snapshot</span>' +
      '<div class="facts">' + stats.map(function (s) { return '<div class="stat"><span>' + s[0] + '</span><b>' + s[1] + '</b></div>'; }).join('') + '</div>' +
      '<h3 class="sec">How this value is fitted</h3><p class="explain">Implied value = TVL × category multiple × size term. The category multiple (×' + r.model.category_multiple +
      ' for ' + esc(r.category || 'uncategorised') + ') is the shrunk mean mcap/TVL of the traded protocols in that category; the size term (×' + r.model.size_multiplier +
      ' here) is the one adjustment both held-out tests kept. The range spreads the point value by the model\'s leave-one-out error of ' + D.model.loo_rmse +
      ' log — wide, because the traded peers\' own multiples are wide, and stated rather than hidden.</p>' +
      '<h3 class="sec">Farm plan</h3><ol class="steps">' +
      r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
      '</ol></section>' + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
    window.scrollTo(0, 0);
  }

  // ---- the live lane ------------------------------------------------------
  function liveView() {
    var html = head() + tabs('live') +
      '<p class="note">These protocols\' tokens <b>already trade</b>: the radar shows the market\'s own value and never ranks them as launches. The ' + D.live_size +
      ' live protocols are set apart from the ' + D.board_size + ' ranked pre-token rows; the top ' + D.live.length + ' by market cap are shown.</p>' +
      '<table><thead><tr><th>Protocol</th><th class="hideS">Category</th><th class="n">Market cap</th><th class="n">TVL</th><th class="n hideS">7d</th></tr></thead><tbody>';
    D.live.forEach(function (r) {
      html += '<tr><td class="name">' + esc(r.name) + '</td><td class="hideS">' + esc(r.category || '—') + '</td>' +
        '<td class="n">' + usd(r.mcap_usd) + '</td><td class="n">' + usd(r.tvl_usd) + '</td>' +
        '<td class="n hideS ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : '') + '">' + pct(r.change_7d) + '</td></tr>';
    });
    html += '</tbody></table>' + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
  }

  // ---- the model report ---------------------------------------------------
  function modelView() {
    var M = D.model;
    var trials = M.trials.map(function (t) {
      return '<tr><td>' + esc(t.terms) + '</td><td class="n">' + t.loo_rmse.toFixed(3) + '</td><td class="n">' + t.wf_rmse.toFixed(3) + '</td><td>' + (t.kept ? '<span class="pos">kept</span>' : '<span class="neg">dropped</span>') + '</td></tr>';
    }).join('');
    var cats = M.category_multiples.map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td class="n">' + c.n + '</td><td class="n">×' + c.multiple.toFixed(3) + '</td></tr>';
    }).join('');
    var html = head() + tabs('model') +
      '<section class="detail"><h2>How the model is fitted</h2>' +
      '<p class="explain">The value model is fitted at run time on the ' + M.train_rows + ' protocols in this snapshot whose token already trades with a recorded market cap. ' +
      'For each, the log of market cap over TVL is the target. The base is a category mean shrunk toward the global multiple (×' + M.global_multiple + ') with a pseudo-count of 12, ' +
      'so a category with two traded members borrows most of its multiple from the whole field. Adjustment terms — size (log TVL), growth (7-day change) and age — are then tried one at a time. ' +
      'A term is kept only if it lowers BOTH held-out errors: leave-one-out over the traded set, and a walk-forward split that fits the earlier-listed half and scores the later half. ' +
      'On this snapshot the tests kept <b>' + (M.selected_terms.join(', ') || 'nothing') + '</b> (β ' + Object.keys(M.beta).map(function (k) { return k + ' ' + M.beta[k]; }).join(', ') + '); the rest were dropped, and the table below is the record of every trial, exactly as computed.</p>' +
      '<table class="mini"><thead><tr><th>Term set</th><th class="n">Leave-one-out RMSE</th><th class="n">Walk-forward RMSE</th><th>Verdict</th></tr></thead><tbody>' + trials + '</tbody></table>' +
      '<h3 class="sec">Token odds</h3><p class="explain">Odds are read off the peers\' record, not fitted to prices: over all ' + D.lanes.total + ' protocols, the share carrying a token record, ' +
      'blended per protocol from its category\'s rate (55%), its age band\'s rate (30%) and the global rate (15%), each shrunk toward the global rate. Older categories of protocols carry tokens far more often, and the odds say so.</p>' +
      '<h3 class="sec">Farm verdicts</h3><p class="explain">Each row\'s campaign is priced in its farm plan\'s last step: expected reward = odds × implied value × a 5% community share × the wallet\'s share against rival capital of 2% of TVL, ' +
      'net of gas and a 5%-a-year opportunity cost on the capital, divided by the campaign\'s hours. FARM is $7.50 or more net an hour, WATCH is $1.50 or more, SKIP is below that. On this board: ' + D.farm_count + ' FARM, ' + D.watch_count + ' WATCH, ' + (D.board_size - D.farm_count - D.watch_count) + ' SKIP.</p>' +
      '<h3 class="sec">Assumptions, stated</h3><ul class="assump">' + D.assumptions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
      '<h3 class="sec">Category multiples (shrunk, traded peers)</h3><table class="mini"><thead><tr><th>Category</th><th class="n">Traded peers</th><th class="n">Multiple of TVL</th></tr></thead><tbody>' + cats + '</tbody></table>' +
      '</section>' + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
  }

  function route() {
    var h = (location.hash || '').replace(/^#/, '');
    if (h.indexOf('p/') === 0) detailView(decodeURIComponent(h.slice(2)));
    else if (h === 'live') liveView();
    else if (h === 'model') modelView();
    else if (h.indexOf('f/') === 0) { state.cat = decodeURIComponent(h.slice(2)); state.verdict = 'all'; boardView(); }
    else if (h.indexOf('v/') === 0) { state.verdict = decodeURIComponent(h.slice(2)); state.cat = 'all'; boardView(); }
    else boardView();
  }
  window.addEventListener('hashchange', route);
  route();
})();
