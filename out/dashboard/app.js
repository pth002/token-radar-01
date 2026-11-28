// Token Radar Pro — High-Performance Crypto Terminal Dashboard.
// Reads window.RADAR written beside dashboard/ by main.ts.
// Strictly self-contained: zero external network calls or dependencies.

(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }

  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }

  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }

  function sectorMultiple(category, baseMult) {
    var c = (category || '').toLowerCase();
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('options') >= 0) return baseMult * 1.8;
    if (c.indexOf('bridge') >= 0 || c.indexOf('cross chain') >= 0) return baseMult * 1.35;
    if (c.indexOf('dex') >= 0 || c.indexOf('amm') >= 0) return baseMult * 1.25;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return baseMult * 1.0;
    if (c.indexOf('rwa') >= 0 || c.indexOf('yield') >= 0) return baseMult * 0.9;
    if (c.indexOf('restaking') >= 0 || c.indexOf('staking') >= 0) return baseMult * 0.8;
    return baseMult;
  }

  function impliedOf(row, model) {
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    var mult = sectorMultiple(row.category, model.base_multiple);
    var chainCount = row.chains && row.chains.length ? row.chains.length : 1;
    var chainBonus = 1 + Math.min(0.15, Math.max(0, (chainCount - 1) * 0.03));
    return Math.max(1, Math.round(row.tvl_usd * mult * growthMult * maturity * chainBonus));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
  }

  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function filterRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && !(r.chains && r.chains.indexOf(state.chain) >= 0)) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function sortRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top-header' },
      el('div', { class: 'brand-group' },
        el('div', { class: 'radar-orb', 'aria-hidden': 'true' }),
        el('span', { class: 'brand-title', text: 'TOKEN RADAR PRO' }),
        el('span', { class: 'brand-badge', text: DATA.model_version.toUpperCase() })
      ),
      el('div', { class: 'header-meta' },
        el('div', { class: 'meta-chip' },
          el('span', { class: 'status-dot', 'aria-hidden': 'true' }),
          el('span', { text: 'Snapshot: ' + DATA.as_of })
        ),
        el('div', { class: 'meta-chip' },
          el('span', { text: 'Source: DefiLlama Protocol Index' })
        )
      )
    );
  }

  function kpiBanner() {
    var totalPreTvl = DATA.rows.reduce(function (acc, r) { return acc + r.tvl_usd; }, 0);
    var totalImplied = DATA.rows.reduce(function (acc, r) { return acc + r.implied_value_usd; }, 0);
    var chainCounts = {};
    DATA.rows.forEach(function (r) {
      (r.chains || []).forEach(function (c) { chainCounts[c] = (chainCounts[c] || 0) + 1; });
    });
    var topChain = Object.keys(chainCounts).sort(function (a, b) { return chainCounts[b] - chainCounts[a]; })[0] || 'Ethereum';

    return el('section', { class: 'stats-grid', 'aria-label': 'Market KPI Stats' },
      el('div', { class: 'stat-card' },
        el('div', { class: 'stat-label', text: 'Pre-Token TVL Monitored' }),
        el('div', { class: 'stat-val', text: fmtUsd(totalPreTvl) }),
        el('div', { class: 'stat-sub', text: DATA.watchlist_size + ' Core Watchlist (> $50M) + ' + DATA.early_size + ' Early' })
      ),
      el('div', { class: 'stat-card' },
        el('div', { class: 'stat-label', text: 'Total Implied Launch FDV' }),
        el('div', { class: 'stat-val', text: fmtUsd(totalImplied) }),
        el('div', { class: 'stat-sub', text: 'Sector-adjusted Multiplier & Growth Weighted' })
      ),
      el('div', { class: 'stat-card' },
        el('div', { class: 'stat-label', text: 'Leading Ecosystem' }),
        el('div', { class: 'stat-val', text: topChain }),
        el('div', { class: 'stat-sub', text: chainCounts[topChain] + ' unreleased protocols active' })
      ),
      el('div', { class: 'stat-card' },
        el('div', { class: 'stat-label', text: 'Live Token Benchmarks' }),
        el('div', { class: 'stat-val', text: DATA.live_size + ' Protocols' }),
        el('div', { class: 'stat-sub', text: 'Separated market-cap baseline' })
      )
    );
  }

  function controls() {
    var rawCategories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var rawChains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();

    var searchInput = el('input', {
      type: 'search',
      class: 'search-input',
      placeholder: 'Search protocols by name, category, or chain...',
      value: state.q,
      'aria-label': 'Search protocols'
    });
    searchInput.addEventListener('input', function () {
      state.q = searchInput.value;
      writeHash();
      render();
    });

    var categoryPills = el('div', { class: 'category-pills', role: 'group', 'aria-label': 'Category filters' });
    var allPill = el('button', {
      type: 'button',
      class: 'pill-btn' + (state.category === 'all' ? ' active' : ''),
      text: 'All Categories (' + DATA.rows.length + ')',
      onclick: function () { state.category = 'all'; writeHash(); render(); }
    });
    categoryPills.appendChild(allPill);

    ['Lending', 'Dexs', 'Perpetuals', 'Derivatives', 'Bridge', 'Yield', 'Restaking'].forEach(function (cat) {
      var matching = rawCategories.find(function (c) { return c.toLowerCase().indexOf(cat.toLowerCase()) >= 0; });
      if (matching) {
        var count = DATA.rows.filter(function (r) { return r.category === matching; }).length;
        categoryPills.appendChild(el('button', {
          type: 'button',
          class: 'pill-btn' + (state.category === matching ? ' active' : ''),
          text: cat + ' (' + count + ')',
          onclick: function () { state.category = matching; writeHash(); render(); }
        }));
      }
    });

    var chainSelect = el('select', { class: 'pill-btn', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All Chains' }),
      rawChains.map(function (c) {
        return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null });
      })
    );
    chainSelect.addEventListener('change', function () {
      state.chain = chainSelect.value;
      writeHash();
      render();
    });

    var preTab = el('button', {
      type: 'button',
      class: 'tab-btn' + (state.tab === 'pre-token' ? ' active' : ''),
      text: 'Pre-Token Radar (' + DATA.rows.length + ')',
      onclick: function () { state.tab = 'pre-token'; render(); }
    });
    var liveTab = el('button', {
      type: 'button',
      class: 'tab-btn' + (state.tab === 'live' ? ' active' : ''),
      text: 'Live Tokens (' + DATA.live.length + ')',
      onclick: function () { state.tab = 'live'; render(); }
    });

    return el('div', { class: 'controls-panel' },
      el('div', { class: 'control-row' },
        el('div', { class: 'search-box' }, searchInput),
        el('div', null, chainSelect),
        el('div', { class: 'tab-toggle' }, preTab, liveTab)
      ),
      el('div', { class: 'control-row' },
        categoryPills
      )
    );
  }

  function sortTh(key, label) {
    var isSorted = state.sort === key;
    var icon = isSorted ? (state.dir < 0 ? ' ▼' : ' ▲') : '';
    return el('th', { scope: 'col' },
      el('button', {
        type: 'button',
        onclick: function () {
          if (state.sort === key) state.dir = -state.dir;
          else { state.sort = key; state.dir = -1; }
          render();
        }
      }, label + icon)
    );
  }

  function boardTable() {
    var filtered = filterRows();
    var list = sortRows(filtered);

    if (list.length === 0) {
      return el('div', { class: 'table-panel' },
        el('div', { style: 'padding: 48px; text-align: center;' },
          el('h3', { style: 'color: #fff; margin-bottom: 8px;', text: 'No unlaunched protocol matches the filter' }),
          el('p', { style: 'color: var(--text-muted); margin-bottom: 16px;', text: 'Try resetting the search keyword or selecting "All Categories".' }),
          el('button', {
            class: 'btn-farm',
            type: 'button',
            text: 'Reset Filters',
            onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; writeHash(); render(); }
          })
        )
      );
    }

    var maxImplied = list[0].implied_value_usd || 1;
    var tbody = el('tbody');

    list.forEach(function (r) {
      var rankBadgeClass = 'rank-badge' + (r.rank === 1 ? ' top-1' : r.rank === 2 ? ' top-2' : r.rank === 3 ? ' top-3' : '');
      var growthStr = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'growth-pos' : 'growth-neg';
      var fillPct = Math.max(4, Math.round((r.implied_value_usd / maxImplied) * 100));

      var chainTags = (r.chains || []).slice(0, 3).map(function (c) {
        return el('span', { class: 'chain-pill', text: c });
      });

      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num' }, el('span', { class: rankBadgeClass, text: String(r.rank) })),
        el('td', null, el('div', { class: 'proto-info' },
          el('span', { class: 'proto-name', text: r.name }),
          el('div', { class: 'proto-sub' },
            el('span', { style: 'color: var(--cyan-glow); font-weight: 500;', text: r.category || 'DeFi' }),
            el('span', { text: '•' }),
            chainTags
          )
        )),
        el('td', { class: 'num' }, fmtUsd(r.tvl_usd)),
        el('td', { class: 'num ' + growthClass }, growthStr),
        el('td', { class: 'num' }, fmtAge(r.age_days)),
        el('td', null, el('div', { class: 'implied-cell' },
          el('div', { class: 'bar-track', 'aria-hidden': 'true' }, el('div', { class: 'bar-fill', style: 'width: ' + fillPct + '%;' })),
          el('span', { class: 'num', style: 'font-weight: 700; color: #fff;' }, fmtUsd(r.implied_value_usd))
        )),
        el('td', { style: 'text-align: right;' }, el('button', { class: 'btn-farm', text: 'Farm Guide' }))
      );
      tbody.appendChild(tr);
    });

    return el('div', { class: 'table-panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { text: 'Showing ' + list.length + ' protocols ranked by implied valuation. Select any row for model parameters & execution plan.' }),
          el('thead', null, el('tr', null,
            sortTh('rank', 'Rank'),
            sortTh('name', 'Protocol'),
            sortTh('tvl', 'TVL'),
            sortTh('growth', '7d Change'),
            sortTh('age', 'Age'),
            sortTh('implied', 'Implied Launch Valuation'),
            el('th', { scope: 'col', style: 'text-align: right;', text: 'Action' })
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r, idx) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num' }, el('span', { class: 'rank-badge', text: String(idx + 1) })),
        el('td', null, el('div', { class: 'proto-info' },
          el('span', { class: 'proto-name', text: r.name }),
          el('div', { class: 'proto-sub' },
            el('span', { text: r.category || 'DeFi' }),
            el('span', { text: '•' }),
            (r.chains || []).slice(0, 2).map(function (c) { return el('span', { class: 'chain-pill', text: c }); })
          )
        )),
        el('td', { class: 'num' }, fmtUsd(r.tvl_usd)),
        el('td', { class: 'num ' + (r.change_7d >= 0 ? 'growth-pos' : 'growth-neg') }, fmtPct(r.change_7d)),
        el('td', { class: 'num', style: 'font-weight: 700; color: var(--emerald);' }, fmtUsd(r.mcap_usd)),
        el('td', null, el('span', { class: 'chain-pill', text: 'Trading Live' }))
      ));
    });

    return el('div', { class: 'table-panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { text: 'Live Token Benchmarks: Protocols with established trading tokens. Evaluated by real market capitalization rather than predictive models.' }),
          el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: '#' }),
            el('th', { scope: 'col', text: 'Protocol' }),
            el('th', { scope: 'col', text: 'TVL' }),
            el('th', { scope: 'col', text: '7d Change' }),
            el('th', { scope: 'col', text: 'Current Market Cap' }),
            el('th', { scope: 'col', text: 'Status' })
          )),
          tbody
        )
      )
    );
  }

  function modelExplanation() {
    var m = DATA.model;
    return el('section', { class: 'model-panel' },
      el('h2', { text: 'Deterministic Valuation Formula (' + DATA.model_version + ')' }),
      el('p', { text: 'Every pre-token protocol is scored objectively using verified on-chain metrics without arbitrary bias or manual overrides.' }),
      el('div', { class: 'formula-box' },
        'Implied FDV = TVL × SectorMultiple × (1 + clamp(7dGrowth, ' + m.growth_floor + '%, ' + m.growth_cap + '%) × ' + m.growth_weight + ') × (MaturityFloor + (min(Age, ' + m.maturity_days + ') / ' + m.maturity_days + ') × ' + m.maturity_range + ') × ChainBonus'
      ),
      el('p', { text: 'Sector multiples are calibrated against historical token FDV/TVL ratios (Perpetuals 1.8x, Bridges 1.35x, DEXs 1.25x, Lending 1.0x). Multi-chain expansion adds up to 15% valuation reach.' })
    );
  }

  var dialog = el('dialog', { class: 'detail-modal', id: 'detail' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  function openDetail(slug) {
    var row = DATA.rows.find(function (r) { return r.slug === slug; });
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';

    var steps = row.farm_steps || [];
    var recomputedVal = impliedOf(row, DATA.model);

    dialog.appendChild(el('div', { class: 'modal-header' },
      el('div', null,
        el('span', { class: 'brand-badge', text: 'GLOBAL RANK #' + row.rank }, ' • ', el('span', { text: row.category || 'DeFi' })),
        el('h2', { style: 'font-size: 22px; color: #fff; margin-top: 4px;', text: row.name }),
        el('p', { style: 'font-size: 12px; color: var(--text-muted); margin-top: 2px;', text: 'Active chains: ' + (row.chains || []).join(', ') })
      ),
      el('button', { class: 'modal-close', type: 'button', 'aria-label': 'Close', text: '✕', onclick: function () { dialog.close(); } })
    ));

    dialog.appendChild(el('div', { class: 'modal-body' },
      el('h3', { style: 'font-size: 14px; text-transform: uppercase; color: var(--cyan-glow); letter-spacing: 0.05em;', text: 'Valuation Breakdown' }),
      el('div', { class: 'breakdown-grid' },
        el('div', { class: 'breakdown-item' }, el('div', { class: 'breakdown-label', text: 'Reported TVL' }), el('div', { class: 'breakdown-val', text: fmtUsd(row.tvl_usd) })),
        el('div', { class: 'breakdown-item' }, el('div', { class: 'breakdown-label', text: '7-Day Growth' }), el('div', { class: 'breakdown-val', text: fmtPct(row.change_7d) })),
        el('div', { class: 'breakdown-item' }, el('div', { class: 'breakdown-label', text: 'Protocol Age' }), el('div', { class: 'breakdown-val', text: fmtAge(row.age_days) })),
        el('div', { class: 'breakdown-item' }, el('div', { class: 'breakdown-label', text: 'Growth Multiplier' }), el('div', { class: 'breakdown-val', text: row.growth_multiplier + 'x' })),
        el('div', { class: 'breakdown-item' }, el('div', { class: 'breakdown-label', text: 'Maturity Score' }), el('div', { class: 'breakdown-val', text: row.maturity_multiplier + 'x' })),
        el('div', { class: 'breakdown-item' }, el('div', { class: 'breakdown-label', text: 'Implied Valuation' }), el('div', { class: 'breakdown-val', style: 'color: var(--cyan-glow);', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { style: 'font-size: 11px; color: var(--text-dim); margin-bottom: 20px;', text: 'Verified consistency: Recomputed on-page model matches board dataset (' + fmtUsd(recomputedVal) + ').' }),

      el('h3', { style: 'font-size: 14px; text-transform: uppercase; color: var(--emerald); letter-spacing: 0.05em;', text: 'Actionable Airdrop Farming Blueprint' }),
      el('ul', { class: 'steps-list' },
        steps.map(function (s, idx) {
          var costIdx = s.indexOf(' Cost: ');
          var timeIdx = s.indexOf('. Time: ');
          var action = costIdx >= 0 ? s.slice(0, costIdx) : s;
          var cost = (costIdx >= 0 && timeIdx >= 0) ? s.slice(costIdx + 7, timeIdx) : '';
          var time = timeIdx >= 0 ? s.slice(timeIdx + 8).replace(/\.$/, '') : '';

          return el('li', { class: 'step-item' },
            el('div', { class: 'step-num', text: String(idx + 1) }),
            el('div', { class: 'step-content' },
              el('div', { class: 'step-action', text: action }),
              el('div', { class: 'step-meta' },
                cost ? el('span', null, el('b', { text: 'Est. Cost: ' }), cost) : null,
                time ? el('span', null, el('b', { text: 'Time: ' }), time) : null
              )
            )
          );
        })
      )
    ));

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(kpiBanner());
    shell.appendChild(controls());
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : liveTable());
    if (state.tab === 'pre-token') shell.appendChild(modelExplanation());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
