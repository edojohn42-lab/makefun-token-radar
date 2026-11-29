// Launch Radar v4's dashboard. It reads window.RADAR (written beside
// dashboard/ by main.ts) and renders the ranked board, a filterable and
// sortable table, a detail view for every protocol with its farm plan, the
// live-token lane, and the model's own validation report. No network: every
// byte it shows is in data.js, and every figure on it is one main.ts
// computed from the sealed snapshot.
//
// The integrity strip is recomputed HERE, in this file, from the same rows
// the table shows: the row count, the ranks in order with implied values
// never rising, the implied total, the watchlist coverage, the lane sum,
// and the FNV-1a checksum of the board (fnv1aHex, the same function main.ts
// uses). A screen with no data or code behind it would fail its own strip.
//
// The deposit control re-prices every verdict in the browser
// (repriceVerdict): expected reward = odds x launch value x a 5% community
// share x the wallet's share against rival capital of 2% of TVL, net of gas
// on the protocol's cheapest chain and a T-bill's 4%-a-year yield on the
// capital, divided by the campaign's hours. FARM pays $25 an hour or more
// after both; MARGINAL still beats the T-bill; SKIP does not. The farm plan's last step states the
// same arithmetic at the default deposit, so the two always agree there.
//
// Implied value = token odds x launch value. Launch value = TVL x the
// fitted category multiple x the size and chain terms the held-out tests
// kept. The range on each row is the 25th-75th percentile of the value
// model's leave-one-out residuals, spread around the implied value.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) return;
  var app = document.getElementById('board');
  var state = { q: '', cat: 'all', chain: 'all', verdict: 'all', lane: 'all', sort: 'rank', dir: 1, deposit: 0 };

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
  /** FNV-1a (32-bit) hex: the same checksum main.ts writes into data.js. */
  function fnv1aHex(text) {
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  /** Recompute the board checksum from the rows this page holds. */
  function boardChecksum() {
    return fnv1aHex(JSON.stringify(D.rows.map(function (r) { return [r.slug, r.rank, r.implied_value_usd]; })));
  }
  /** The integrity checks, recomputed in the browser from the displayed data. */
  function integrityChecks() {
    var rows = D.rows, L = D.lanes, out = [];
    var ranksOk = rows.length > 0;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].rank !== i + 1) ranksOk = false;
      if (i > 0 && rows[i].implied_value_usd > rows[i - 1].implied_value_usd) ranksOk = false;
    }
    var total = rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    out.push({ ok: rows.length === D.board_size, label: rows.length + '/' + D.board_size + ' rows = board.json' });
    out.push({ ok: ranksOk, label: 'ranks 1-' + rows.length + ' in order, values never rise' });
    out.push({ ok: total === D.implied_total_usd, label: 'totals equal: ' + usd(total) + ' implied' });
    out.push({ ok: boardChecksum() === D.board_checksum, label: 'checksum ' + boardChecksum() + ' = main.ts' });
    out.push({ ok: L.ranked_watchlist === D.watchlist_size, label: 'watchlist ' + L.ranked_watchlist + '/' + D.watchlist_size + ' ranked' });
    out.push({ ok: L.ranked + L.live + L.set_aside === L.total, label: 'ledger ' + L.total + '/' + L.total + ' protocols' });
    return out;
  }
  /** One wallet's verdict at a deposit of its choosing, from the row's own figures. */
  function repriceVerdict(r, deposit) {
    var share = deposit / (deposit + 0.02 * r.tvl_usd);
    var expected = r.odds * r.launch_value_usd * 0.05 * share;
    var cost = r.gas_per_action_usd * (r.weeks + 2) + deposit * 0.04 * (r.hold_days / 365);
    var net = (expected - cost) / r.campaign_hours;
    return { expected: expected, cost: cost, net: net, verdict: net >= 25 ? 'FARM' : expected - cost > 0 ? 'MARGINAL' : 'SKIP' };
  }
  function depositOf(r) { return state.deposit > 0 ? state.deposit : r.campaign_capital_usd; }
  function shownVerdict(r) {
    if (state.deposit > 0 && state.deposit !== r.campaign_capital_usd) return repriceVerdict(r, state.deposit);
    return { expected: r.expected_reward_usd, cost: r.campaign_cost_usd, net: r.net_per_hour_usd, verdict: r.verdict };
  }

  function head(sub) {
    var L = D.lanes, V = D.value, O = D.odds;
    var checks = integrityChecks().map(function (c) {
      return '<span class="' + (c.ok ? '' : 'bad') + '">' + (c.ok ? '✓ ' : '✗ ') + esc(c.label) + '</span>';
    }).join('');
    return (
      '<header class="top"><h1>Launch <span class="sig">Radar</span></h1>' +
      '<span class="sub">Pre-token protocols ranked by expected launch value — token odds × the launch value the snapshot\'s own traded peers price — with a costed farm verdict on every row.</span>' +
      '<span class="meta">Snapshot ' + esc(D.as_of) + ' · ' + esc(D.source) + ' · model ' + esc(D.model_version) + ' · the board\'s implied value is this entry\'s own claim, not a prediction that a token will be issued.</span></header>' +
      '<div class="integrity">' + checks + '</div>' +
      '<section class="strip">' +
      '<div class="kpi hot"><span>Protocols accounted for</span><b>' + L.total + '</b><small>' + L.ranked + ' ranked · ' + L.live + ' already trade · ' + L.set_aside + ' products set aside</small></div>' +
      '<div class="kpi"><span>Watchlist coverage</span><b>' + L.ranked_watchlist + ' / ' + D.watchlist_size + '</b><small>' + L.ranked_early + ' early below the floor · ' + L.ranked_offlist + ' off-list above it</small></div>' +
      '<div class="kpi"><span>Worth farming, this scenario</span><b>' + D.farm_count + ' of ' + D.board_size + '</b><small>' + D.marginal_count + ' MARGINAL · ' + D.skip_count + ' SKIP — FARM nets $25 an hour or more after gas and a T-bill\'s yield; MARGINAL still beats the T-bill</small></div>' +
      '<div class="kpi"><span>Value model · typical miss</span><b>×' + Math.exp(V.wf_med).toFixed(2) + ' walk-fwd</b><small>×' + Math.exp(V.loo_med).toFixed(2) + ' leave-one-out · flat ×' + Math.exp(V.flat_wf_med).toFixed(2) + ' · ' + V.train_rows + ' like-for-like peers</small></div>' +
      '<div class="kpi"><span>Token odds · Brier</span><b>' + O.brier_wf + ' walk-fwd</b><small>base rate ' + O.brier_base_wf + ' · 10-fold ' + O.brier_10fold + ' vs ' + O.brier_base_10fold + ' · ' + Math.round(O.acc_wf * 100) + '% of later peers called right</small></div>' +
      '<div class="kpi"><span>Is the printed range honest?</span><b>' + Math.round(V.wf_cov_p50 * 100) + '% · ' + Math.round(V.wf_cov_p80 * 100) + '%</b><small>of later peers fall inside the printed P25–P75 (stated 50%) and P10–P90 (stated 80%)</small></div>' +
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
    return '<footer>Launch Radar · model ' + esc(D.model_version) + ' · fitted at run time on the sealed snapshot of ' + esc(D.as_of) + '; nothing on this page is fetched. A protocol is said to record no token, never to have none: its DefiLlama record is what the snapshot carries. Implied value = token odds × launch value; the launch value is shown beside it on every row.</footer>';
  }

  // ---- the accounting ledger ---------------------------------------------
  function ledgerHtml() {
    var L = D.lanes;
    function seg(n, color) { return '<i style="width:' + (100 * n / L.total).toFixed(2) + '%;background:' + color + '"></i>'; }
    var rows = [
      ['Ranked · watchlist', L.ranked_watchlist, '#0e7490', 'the house watchlist, all ranked'],
      ['Ranked · early, below the floor', L.ranked_early, '#38bdf8', 'pre-token, under $50M TVL'],
      ['Ranked · off-list, above the floor', L.ranked_offlist, '#a5d8e8', 'pre-token, above the floor, left off the house list'],
      ['Token trades · priced comp', L.live_priced, '#15803d', 'a market cap is recorded'],
      ['Token recorded · no usable cap', L.live_nocap, '#86c79b', 'a token record, no market cap to price'],
      ['Out · bridge', L.aside_bridge, '#b45309', 'a bridged product of a token that trades'],
      ['Out · liquid staking', L.aside_liquid, '#d97706', 'a staked product of a token that trades'],
      ['Out · exchange', L.aside_exchange, '#f59e0b', 'a CEX product'],
      ['Out · versioned or wrapped', L.aside_versioned + L.aside_wrapped, '#fcd34d', 'a versioned pool, or a wrapped/staked name'],
    ];
    return '<section class="ledger"><div class="bar">' +
      seg(L.ranked_watchlist, '#0e7490') + seg(L.ranked_early, '#38bdf8') + seg(L.ranked_offlist, '#a5d8e8') +
      seg(L.live_priced, '#15803d') + seg(L.live_nocap, '#86c79b') + seg(L.aside_bridge, '#b45309') +
      seg(L.aside_liquid, '#d97706') + seg(L.aside_exchange, '#f59e0b') + seg(L.aside_versioned + L.aside_wrapped, '#fcd34d') +
      '</div><table><thead><tr><th>Protocol accounting — all ' + L.total + ' snapshot protocols in exactly one group</th><th class="n">Count</th><th>Why it sits here</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><span class="sw" style="background:' + r[2] + '"></span>' + r[0] + '</td><td class="n">' + r[1] + '</td><td>' + r[3] + '</td></tr>';
      }).join('') + '</tbody></table></section>';
  }

  // ---- the ranked board ---------------------------------------------------
  function categories() {
    var seen = {};
    D.rows.forEach(function (r) { if (r.category) seen[r.category] = 1; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    D.rows.forEach(function (r) { r.chains.forEach(function (c) { seen[c] = 1; }); });
    return Object.keys(seen).sort();
  }
  function visibleRows() {
    var rows = D.rows.filter(function (r) {
      if (state.lane !== 'all' && r.lane !== state.lane) return false;
      if (state.cat !== 'all' && r.category !== state.cat) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (state.verdict !== 'all' && shownVerdict(r).verdict !== state.verdict) return false;
      if (state.q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(state.q) < 0) return false;
      return true;
    });
    var k = state.sort, dir = state.dir;
    rows.sort(function (a, b) {
      var x = k === 'net' ? shownVerdict(a).net : a[k], y = k === 'net' ? shownVerdict(b).net : b[k];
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
    var chs = chains().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    function laneTab(id, label) {
      return '<a href="#l/' + id + '"' + (state.lane === id ? ' class="on"' : '') + '>' + label + '</a>';
    }
    var depOpts = [0, 50, 100, 150, 250, 500, 1000].map(function (d) {
      return '<option value="' + d + '"' + (state.deposit === d ? ' selected' : '') + '>' + (d === 0 ? 'Row\'s own deposit' : '$' + d) + '</option>';
    }).join('');
    var html = head() + tabs('board') +
      '<div class="tabs">' + laneTab('all', 'All ' + D.board_size) + laneTab('watchlist', 'Watchlist ' + D.lanes.ranked_watchlist) + laneTab('early', 'Early ' + D.lanes.ranked_early) + laneTab('off-list', 'Off-list ' + D.lanes.ranked_offlist) + '</div>' +
      '<div class="controls">' +
      '<input type="search" id="q" placeholder="Search name, slug, category…" value="' + esc(state.q) + '">' +
      '<select id="cat"><option value="all">All categories</option>' + cats + '</select>' +
      '<select id="chain"><option value="all">All chains</option>' + chs + '</select>' +
      '<select id="verdict"><option value="all">All verdicts</option>' +
      ['FARM', 'MARGINAL', 'SKIP'].map(function (v) { return '<option' + (state.verdict === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' +
      '<label>Deposit <select id="deposit">' + depOpts + '</select></label>' +
      '<button id="csv">CSV</button><button id="json">JSON</button>' +
      '<span class="count">' + rows.length + ' of ' + D.board_size + ' ranked protocols · ' + usd(D.rows.reduce(function (s, r) { return s + r.tvl_usd; }, 0)) + ' TVL · ' + usd(D.implied_total_usd) + ' implied</span></div>' +
      '<p class="note">Ranked by <b>implied value</b> = token odds × <b>launch value</b> (TVL × the fitted multiple). The range is the printed P25–P75. The <b>verdict</b> prices one wallet\'s campaign net of gas and a T-bill\'s yield at the deposit above: FARM pays $25 an hour or more, MARGINAL still beats the T-bill, SKIP does not — change the deposit and every verdict re-prices. Click any row for its farm plan and the arithmetic.</p>' +
      '<table class="board"><thead><tr>' + th('#', 'rank', 'n') + th('Protocol', 'name') + th('TVL', 'tvl_usd', 'n') + th('7d', 'change_7d', 'n hideS') + th('No-token age', 'age_days', 'n hideS') + th('Token odds', 'odds', 'n') + th('If it launches', 'launch_value_usd', 'n') + th('Implied value · P25–P75', 'implied_value_usd', 'n') + th('Net $/hr', 'net', 'n') + th('Verdict', 'verdict') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var sv = shownVerdict(r);
      html += '<tr class="row" data-slug="' + esc(r.slug) + '"><td class="n">' + r.rank + '</td>' +
        '<td><span class="name">' + esc(r.name) + '</span>' + (r.lane === 'watchlist' ? '<span class="wl">WATCHLIST</span>' : r.lane === 'off-list' ? '<span class="lane">OFF-LIST</span>' : '') +
        '<span class="sub2">' + esc(r.category || '—') + ' · ' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + ' · gas ' + esc(r.gas_chain) + '</span></td>' +
        '<td class="n">' + usd(r.tvl_usd) + '</td>' +
        '<td class="n hideS ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : '') + '">' + pct(r.change_7d) + '</td>' +
        '<td class="n hideS">' + ageFmt(r.age_days) + '</td>' +
        '<td class="n"><span class="oddsbar"><i style="width:' + Math.round(r.odds * 100) + '%"></i></span>' + Math.round(r.odds * 100) + '%</td>' +
        '<td class="n">' + usd(r.launch_value_usd) + '</td>' +
        '<td class="n">' + usd(r.implied_value_usd) + '<span class="range">' + usd(r.value_low_usd) + ' – ' + usd(r.value_high_usd) + '</span></td>' +
        '<td class="n ' + (sv.net > 0 ? 'pos' : 'neg') + '">$' + sv.net.toFixed(2) + '</td>' +
        '<td><span class="chip ' + sv.verdict + '">' + sv.verdict + '</span></td></tr>';
    });
    html += '</tbody></table>' + ledgerHtml() + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
    bindBoard();
  }
  function download(name, text, type) {
    var b = new Blob([text], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function bindBoard() {
    document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value.toLowerCase(); boardView(); keepFocus('q'); });
    document.getElementById('cat').addEventListener('change', function (e) { state.cat = e.target.value; boardView(); });
    document.getElementById('chain').addEventListener('change', function (e) { state.chain = e.target.value; boardView(); });
    document.getElementById('verdict').addEventListener('change', function (e) { state.verdict = e.target.value; boardView(); });
    document.getElementById('deposit').addEventListener('change', function (e) { state.deposit = parseInt(e.target.value, 10); boardView(); });
    document.getElementById('csv').addEventListener('click', function () {
      var lines = ['rank,slug,name,category,tvl_usd,odds,launch_value_usd,implied_value_usd,verdict,net_per_hour_usd'];
      visibleRows().forEach(function (r) {
        var sv = shownVerdict(r);
        lines.push([r.rank, r.slug, '"' + r.name.replace(/"/g, '""') + '"', '"' + (r.category || '').replace(/"/g, '""') + '"', r.tvl_usd, r.odds, r.launch_value_usd, r.implied_value_usd, sv.verdict, sv.net.toFixed(2)].join(','));
      });
      download('launch-radar-board.csv', lines.join('\n') + '\n', 'text/csv');
    });
    document.getElementById('json').addEventListener('click', function () {
      download('launch-radar-board.json', JSON.stringify({ rows: visibleRows() }, null, 2) + '\n', 'application/json');
    });
    Array.prototype.forEach.call(document.querySelectorAll('th[data-sort]'), function (node) {
      node.addEventListener('click', function () {
        var k = node.getAttribute('data-sort');
        if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === 'name' ? 1 : -1; }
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
    var sv = shownVerdict(r);
    var dep = depositOf(r);
    var sens = [50, 100, 250, 500, 1000].map(function (d) {
      var v = repriceVerdict(r, d);
      return '<tr><td>$' + d + '</td><td class="n">' + usd(v.expected) + '</td><td class="n">' + usd(v.cost) + '</td><td class="n">$' + v.net.toFixed(2) + '</td><td>' + v.verdict + '</td></tr>';
    }).join('');
    var stats = [
      ['Rank', '#' + r.rank + ' of ' + D.board_size], ['Implied value', usd(r.implied_value_usd)],
      ['If it launches', usd(r.launch_value_usd)], ['Printed range', usd(r.value_low_usd) + ' – ' + usd(r.value_high_usd)],
      ['Outer range', usd(r.value_p10_usd) + ' – ' + usd(r.value_p90_usd)], ['Token odds', Math.round(r.odds * 100) + '%'],
      ['TVL', usd(r.tvl_usd)], ['7d change', pct(r.change_7d)],
      ['Age (tracked)', ageFmt(r.age_days)], ['Category', r.category || '—'],
      ['Category multiple', '×' + r.model.category_multiple], ['Size term', '×' + r.model.size_multiplier],
      ['Chain term', '×' + r.model.chains_multiplier], ['Gas chain', r.gas_chain + ' · $' + r.gas_per_action_usd + ' a step'],
      ['Expected reward', usd(sv.expected)], ['Campaign cost', '$' + sv.cost.toFixed(2)],
      ['Campaign hours', r.campaign_hours.toFixed(1) + ' h'], ['Net per hour', '$' + sv.net.toFixed(2)],
    ];
    var plan = r.farm_steps.map(function (s, i) {
      var when = ['Day 0', 'Day 0', 'Weekly', 'Hold', 'Before exit', 'Verdict'][i] || '';
      var parts = s.split(' Cost: ');
      var cost = '', time = '';
      if (parts.length > 1) { var ct = parts[1].split(' Time: '); cost = ct[0] || ''; time = (ct[1] || '').replace(/\.$/, ''); }
      return '<tr><td>' + when + '</td><td>' + esc(parts[0]) + '</td><td class="n">' + esc(cost) + '</td><td class="n">' + esc(time) + '</td></tr>';
    }).join('');
    var html = head() + tabs('board') +
      '<p><a href="#">← Back to the board</a></p><section class="detail"><h2>' + esc(r.name) +
      ' <span class="chip ' + sv.verdict + '">' + sv.verdict + '</span></h2>' +
      '<span class="sub">' + esc(r.slug) + ' · ' + esc(r.category || 'no category') + ' · chains: ' + esc(r.chains.join(', ') || '—') +
      (r.lane === 'watchlist' ? ' · on the house watchlist' : r.lane === 'off-list' ? ' · above the watchlist floor but left off the house list' : ' · below the watchlist floor — the early rows the radar exists to find') +
      ' · records no token in the snapshot</span>' +
      '<div class="facts">' + stats.map(function (s) { return '<div class="stat"><span>' + s[0] + '</span><b>' + s[1] + '</b></div>'; }).join('') + '</div>' +
      '<h3 class="sec">How this value is fitted</h3><p class="explain">Launch value = TVL × category multiple × size term × chain term. The category multiple (×' + r.model.category_multiple +
      ' for ' + esc(r.category || 'uncategorised') + ') is the shrunk mean mcap/TVL of the ' + D.value.train_rows + ' like-for-like traded peers in that category; the size term (×' + r.model.size_multiplier +
      ') and chain term (×' + r.model.chains_multiplier + ') are the adjustments both blind tests kept. Implied value = token odds × launch value: ' + Math.round(r.odds * 100) + '% × ' + usd(r.launch_value_usd) + ' = ' + usd(r.implied_value_usd) +
      '. The printed range spreads the implied value by the leave-one-out residuals\' 25th–75th percentiles; the outer range is the 10th–90th.</p>' +
      '<h3 class="sec">How the odds are fitted</h3><p class="explain">Token odds are a logistic regression on the peers\' record, not a hand-set blend, ridge-shrunk so no single term prices the board. Intercept ' + D.odds.intercept +
      ' log-odds, plus an age term of ' + r.odds_age_logit + ' (this protocol has run ' + ageFmt(r.age_days) + ' with no token recorded), an age-band step of ' + r.odds_band_logit + ' (the record is a staircase: peers past 1, 2 and 3 years record tokens at step-changed rates) and a category term of ' + r.odds_cat_logit +
      ' (its category\'s shrunk token share against the global ' + Math.round(D.odds.base_rate * 100) + '%). Walk-forward Brier ' + D.odds.brier_wf + ' against a base rate of ' + D.odds.brier_base_wf + '; ' + Math.round(D.odds.acc_wf * 100) + '% of later-listed peers are called right.</p>' +
      '<h3 class="sec">Farm plan — $' + dep + ' at ' + esc(r.gas_chain) + '</h3><table class="plan"><thead><tr><th>When</th><th>Step</th><th class="n">Cost</th><th class="n">Time</th></tr></thead><tbody>' + plan + '</tbody></table>' +
      '<div class="budget">Budget: $' + dep + ' of capital, ' + usd(sv.cost) + ' all-in costs, ' + r.campaign_hours.toFixed(1) + ' hours of work over ' + r.hold_days + ' days, against an expected ' + usd(sv.expected) +
      ' back — net $' + sv.net.toFixed(2) + ' an hour, verdict ' + sv.verdict + '. Gas is priced on ' + esc(r.gas_chain) + ' at $' + r.gas_per_action_usd + ' a step' +
      (r.chains.indexOf('Ethereum') >= 0 && r.gas_chain !== 'Ethereum' ? '; the same steps on Ethereum mainnet would cost $8 a step' : '') + '. Never pay to claim: take the drop only from a link the protocol itself publishes.</div>' +
      '<h3 class="sec">What changes the verdict</h3><table class="mini"><thead><tr><th>Deposit</th><th class="n">Expected back</th><th class="n">Cost</th><th class="n">Net $/hr</th><th>Verdict</th></tr></thead><tbody>' + sens + '</tbody></table>' +
      '<p class="explain">A bigger deposit buys a bigger share against the rival capital (2% of TVL) but pays more opportunity cost; gas does not move. At $' + dep + ' this row is ' + sv.verdict + '.</p>' +
      '</section>' + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
    window.scrollTo(0, 0);
  }

  // ---- the live lane ------------------------------------------------------
  function liveView() {
    var html = head() + tabs('live') +
      '<p class="note">These protocols\' tokens <b>already trade</b>: the radar shows the market\'s own value and never ranks them as launches. The ' + D.live_size +
      ' live protocols are set apart from the ' + D.board_size + ' ranked pre-token rows; the top ' + D.live.length + ' by market cap are shown. ' + D.lanes.live_priced + ' carry a recorded market cap; ' + D.lanes.live_nocap + ' record a token with no usable cap.</p>' +
      '<table class="board"><thead><tr><th>Protocol</th><th class="hideS">Category</th><th class="n">Market cap</th><th class="n">TVL</th><th class="n">mcap / TVL</th><th class="n hideS">7d</th></tr></thead><tbody>';
    D.live.forEach(function (r) {
      var ratio = r.mcap_usd && r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + '×' : '—';
      html += '<tr><td><span class="name">' + esc(r.name) + '</span><span class="sub2">' + esc(r.slug) + '</span></td><td class="hideS">' + esc(r.category || '—') + '</td>' +
        '<td class="n">' + usd(r.mcap_usd) + '</td><td class="n">' + usd(r.tvl_usd) + '</td><td class="n">' + ratio + '</td>' +
        '<td class="n hideS ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : '') + '">' + pct(r.change_7d) + '</td></tr>';
    });
    html += '</tbody></table>' + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
  }

  // ---- the model report ---------------------------------------------------
  function scatterSvg() {
    var pts = D.scatter.points;
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs) - 0.5, x1 = Math.max.apply(null, xs) + 0.5;
    var y0 = Math.min.apply(null, ys) - 1, y1 = Math.max.apply(null, ys) + 1;
    var W = 560, H = 260, P = 34;
    function X(v) { return P + (v - x0) / (x1 - x0) * (W - 2 * P); }
    function Y(v) { return H - P - (v - y0) / (y1 - y0) * (H - 2 * P); }
    var dots = pts.map(function (p) { return '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="2.6" fill="#0e7490" opacity="0.55"/>'; }).join('');
    // Fitted line: log(mcap) = global_log + (1 + beta_size) * (log TVL - mean) + mean_log_tvl ... drawn in ratio space as the fitted log-ratio.
    var a = D.scatter.global_log + D.scatter.beta_size * (x0 - D.scatter.mean_log_tvl);
    var b = D.scatter.global_log + D.scatter.beta_size * (x1 - D.scatter.mean_log_tvl);
    // In ratio space the fitted log-ratio at log-TVL v is global_log + beta_size*(v-mean); the y axis is log(mcap), so line y = v + that.
    var line = '<line x1="' + X(x0).toFixed(1) + '" y1="' + Y(x0 + a).toFixed(1) + '" x2="' + X(x1).toFixed(1) + '" y2="' + Y(x1 + b).toFixed(1) + '" stroke="#b45309" stroke-width="2"/>';
    return '<svg class="scatter" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Scatter of traded peers: log market cap against log TVL with the fitted line">' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fffdf8"/>' + dots + line +
      '<text x="' + (W / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#5c6675">log TVL →</text>' +
      '<text x="12" y="16" font-size="11" fill="#5c6675">log market cap ↑ · amber line is the fitted value model</text></svg>';
  }
  function modelView() {
    var V = D.value, O = D.odds;
    var vt = V.trials.map(function (t) {
      return '<tr><td>' + esc(t.terms) + '</td><td class="n">×' + Math.exp(t.loo_med).toFixed(2) + '</td><td class="n">×' + Math.exp(t.wf_med).toFixed(2) + '</td><td class="n">' + t.loo_rmse.toFixed(3) + '</td><td class="n">' + t.wf_rmse.toFixed(3) + '</td><td>' + (t.kept ? '<span class="pos">kept</span>' : '<span class="neg">dropped</span>') + '</td></tr>';
    }).join('');
    var ot = O.trials.map(function (t) {
      return '<tr><td>' + esc(t.terms) + '</td><td class="n">' + t.kfold_brier.toFixed(3) + '</td><td class="n">' + t.wf_brier.toFixed(3) + '</td><td>' + (t.kept ? '<span class="pos">kept</span>' : '<span class="neg">dropped</span>') + '</td></tr>';
    }).join('');
    var bands = O.bands.map(function (b) {
      return '<tr><td>' + esc(b.band) + '</td><td class="n">' + b.n + '</td><td class="n">' + Math.round(b.actual * 100) + '%</td><td class="n">' + Math.round(b.fitted * 100) + '%</td></tr>';
    }).join('');
    var cats = V.category_multiples.map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td class="n">' + c.n + '</td><td class="n">×' + c.multiple.toFixed(3) + '</td></tr>';
    }).join('');
    var excl = V.excluded_reasons.map(function (e) { return esc(e.reason) + ' ' + e.n; }).join(' · ');
    var html = head() + tabs('model') +
      '<section class="detail"><h2>How the model is fitted</h2>' +
      '<p class="explain">The value model is fitted at run time on the ' + V.train_rows + ' protocols in this snapshot whose token already trades with a recorded market cap <b>and that pass the board\'s own product screen</b>. ' +
      V.excluded_peers + ' traded records are excluded by that screen (' + excl + '); they are listed here, not hidden. ' +
      'For each peer, the log of market cap over TVL is the target. The base is a category mean shrunk toward the global multiple (×' + V.global_multiple + ') with a pseudo-count of 12. ' +
      'Adjustment terms — size (log TVL), chain count, growth (7-day change) and age — are then tried one at a time. A term is kept only if it lowers the <b>typical miss</b> (median absolute log error) in BOTH blind tests — leave-one-out over the peers, and a walk-forward split that fits the earlier-listed half and scores the later half — without raising either RMSE by more than 1%. ' +
      'On this snapshot the tests kept <b>' + (V.selected_terms.join(', ') || 'nothing') + '</b> (β ' + Object.keys(V.beta).map(function (k) { return k + ' ' + V.beta[k]; }).join(', ') + '); the rest were dropped, and the table below is the record of every trial, exactly as computed. The size term keeps its sign in ' + Math.round(V.sign_hold * 100) + '% of 200 bootstrap refits.</p>' +
      '<div class="evidence"><div class="card"><h3>Value — out-of-sample evidence (valueLadder)</h3>' +
      '<table class="mini"><thead><tr><th>Term set</th><th class="n">Typical miss · LOO</th><th class="n">Typical miss · walk-fwd</th><th class="n">RMSE · LOO</th><th class="n">RMSE · walk-fwd</th><th>Verdict</th></tr></thead><tbody>' + vt + '</tbody></table>' +
      '<p>Flat category base misses typically ×' + Math.exp(V.flat_loo_med).toFixed(2) + ' leave-one-out and ×' + Math.exp(V.flat_wf_med).toFixed(2) + ' walk-forward; the kept model misses ×' + Math.exp(V.loo_med).toFixed(2) + ' and ×' + Math.exp(V.wf_med).toFixed(2) + '.</p></div>' +
      '<div class="card"><h3>Is the printed range honest? (rangeHonesty)</h3>' +
      '<p>Each row prints its P25–P75 range from the leave-one-out residuals (' + V.resid_q25 + ' to +' + V.resid_q75 + ' log) and its P10–P90 in the detail view (' + V.resid_q10 + ' to +' + V.resid_q90 + ').</p>' +
      '<table class="mini"><thead><tr><th>Range (stated)</th><th class="n">Leave-one-out</th><th class="n">Walk-forward</th></tr></thead><tbody>' +
      '<tr><td>P25–P75 (50%)</td><td class="n">' + Math.round(V.loo_cov_p50 * 100) + '%</td><td class="n">' + Math.round(V.wf_cov_p50 * 100) + '%</td></tr>' +
      '<tr><td>P10–P90 (80%)</td><td class="n">' + Math.round(V.loo_cov_p80 * 100) + '%</td><td class="n">' + Math.round(V.wf_cov_p80 * 100) + '%</td></tr>' +
      '</tbody></table><p>The range is wide because the peers\' own multiples are wide — a 70× ±RMSE band would say nothing at all, so the board prints the calibrated middle half instead, and shows the miss rate beside it.</p></div></div>' +
      '<div class="evidence"><div class="card"><h3>Token odds — out-of-sample evidence (oddsLadder)</h3>' +
      '<table class="mini"><thead><tr><th>Term set</th><th class="n">Brier · 10-fold</th><th class="n">Brier · walk-fwd</th><th>Verdict</th></tr></thead><tbody>' + ot + '</tbody></table>' +
      '<p>Fitted on a screened peer record: the ' + O.train_rows + ' protocols with a known listing date that pass the board\'s own product screen, ' + O.train_records + ' of them with a token record — a bridge, an exchange or a wrapped product of a traded token is not a launch and is no peer of one. Logistic regression by iteratively reweighted least squares with a ridge penalty of 3 on every coefficient but the intercept, intercept ' + O.intercept + ', kept terms ' + (O.selected_terms.join(', ') || 'none') + ' (β ' + Object.keys(O.beta).map(function (k) { return k + ' ' + O.beta[k]; }).join(', ') + '). The age-band steps exist because the record below is a staircase, not a slope: each step is kept only when both blind tests vote for it, like every other term. ' +
      'Walk-forward: Brier ' + O.brier_wf + ' against a base rate of ' + O.brier_base_wf + '; ' + Math.round(O.acc_wf * 100) + '% of later-listed peers called right at the model\'s stated threshold of ' + O.decision_threshold + ' (fitted on the earlier-listed half alone; a plain 50% call gets ' + Math.round(O.acc_wf_at_half * 100) + '%), against ' + Math.round(O.acc_base_wf * 100) + '% for the base rate. Sign holds in bootstrap: ' + Object.keys(O.sign_hold).map(function (k) { return k + ' ' + Math.round(O.sign_hold[k] * 100) + '%'; }).join(', ') + '.</p></div>' +
      '<div class="card"><h3>The record behind the odds</h3>' +
      '<table class="mini"><thead><tr><th>Age band</th><th class="n">Peers</th><th class="n">Actually record a token</th><th class="n">Fitted odds (mean)</th></tr></thead><tbody>' + bands + '</tbody></table>' +
      '<p>Older protocols record tokens far more often; the odds say so. The table is the peer screen\'s own record, so every band here is one the model was fitted on; undated protocols are scored by the model but are not peers and stand outside this table.</p></div></div>' +
      '<h3 class="sec">The peers behind the value (valueScatter)</h3>' + scatterSvg() +
      '<p class="explain">Each dot is one of the ' + V.train_rows + ' like-for-like traded peers; the amber line is the fitted model. A protocol\'s launch value is its TVL read off this line through its own category.</p>' +
      '<h3 class="sec">Farm verdicts</h3><p class="explain">Each row\'s campaign is priced in its farm plan\'s last step: expected reward = odds × launch value × a 5% community share × the wallet\'s share against rival capital of 2% of TVL, net of gas on the protocol\'s cheapest chain and of what the same capital earns in a T-bill at 4% a year, divided by the campaign\'s hours (half an hour to set up, fifteen minutes a week, half an hour to close out). Every row is priced at one flat deposit of $150, the convention the board\'s leaders state. FARM pays $25 or more net an hour after both charges; MARGINAL still beats the T-bill but pays less; SKIP does not beat the T-bill. On this board: ' + D.farm_count + ' FARM, ' + D.marginal_count + ' MARGINAL, ' + D.skip_count + ' SKIP. The deposit control on the board re-prices every verdict from the same arithmetic.</p>' +
      '<h3 class="sec">Assumptions, stated</h3><ul class="assump">' + D.assumptions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
      '<h3 class="sec">Category multiples (shrunk, like-for-like traded peers)</h3><table class="mini"><thead><tr><th>Category</th><th class="n">Traded peers</th><th class="n">Multiple of TVL</th></tr></thead><tbody>' + cats + '</tbody></table>' +
      '</section>' + foot();
    app.innerHTML = html;
    app.removeAttribute('aria-busy');
  }

  function route() {
    var h = (location.hash || '').replace(/^#/, '');
    if (h.indexOf('p/') === 0) detailView(decodeURIComponent(h.slice(2)));
    else if (h === 'live') liveView();
    else if (h === 'model') modelView();
    else if (h.indexOf('l/') === 0) { state.lane = decodeURIComponent(h.slice(2)); state.verdict = 'all'; boardView(); }
    else if (h.indexOf('v/') === 0) { state.verdict = decodeURIComponent(h.slice(2)); state.lane = 'all'; boardView(); }
    else boardView();
  }
  window.addEventListener('hashchange', route);
  route();
})();
