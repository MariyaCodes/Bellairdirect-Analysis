/* Intact and belairdirect in Newfoundland and Labrador.
   Plain JavaScript, no dependencies, no build step. Every figure comes from data/data.js. */
(function () {
  "use strict";
  var D = window.APP_DATA;
  var app = document.getElementById("app");
  if (!D) { app.innerHTML = "<p>The data file (data/data.js) did not load.</p>"; return; }

  var TABS = [
    ["newfoundland", "Overview"],
    ["newfoundland-sales", "Sales pattern"],
    ["newfoundland-compare", "How NL compares"],
    ["newfoundland-projection", "2030 projection"],
    ["newfoundland-market", "NL market"],
    ["newfoundland-sources", "Sources"]
  ];

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function money(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function pct(v, d) { d = d == null ? 1 : d; return (v > 0 ? "+" : "") + v.toFixed(d) + "%"; }
  function idx(price, units, years) { return 100 * Math.pow((1 + price / 100) * (1 + units / 100), years); }
  function tx(x, y, txt, attrs) { return '<text x="' + x + '" y="' + y + '" ' + (attrs || "") + ">" + esc(txt) + "</text>"; }

  // Width available inside a chart card. Phones (under 640) get their own layouts so text stays readable.
  function chartWidth() { return Math.max(280, app.clientWidth - (window.innerWidth <= 560 ? 24 : 32) - 2); }

  // Chart headings live in HTML so they wrap on phones; the SVG starts 48 units down.
  function svg(w, h, inner, label) {
    return '<div class="scroll"><svg class="chart" viewBox="0 48 ' + w + " " + (h - 48) + '" role="img" aria-label="' + esc(label) + '" font-size="13">' + inner + "</svg></div>";
  }
  function panel(c, caption) {
    return '<div class="panel"><h3 class="ctitle">' + esc(c.title) + "</h3>" + (c.sub ? '<p class="csub">' + esc(c.sub) + "</p>" : "") + c.svg +
      (caption ? '<p class="cap">' + caption + "</p>" : "") + "</div>";
  }

  /* ---------- charts (each returns {title, sub, svg}) ---------- */

  // Premium growth split into policy counts and price/mix, by quarter and line
  function chartSplit() {
    var W = chartWidth(), N = W < 640, qs = D.intact.quarters, lines = [["auto", "Auto"], ["home", "Home"]], s = "";
    var title = "Price drove most premium growth; policy counts added only 1 to 3 points";
    var base = N ? 290 : 300, k = N ? 15 : 17, padX = N ? 8 : 20, gap = N ? 8 : 16;
    var gw = N ? (W - 2 * padX) / 3 : 230, bw = N ? Math.floor((gw - gap - 14) / 2) : 62;
    var gx = function (gi) { return N ? padX + gi * gw + (gw - (2 * bw + gap)) / 2 : 100 + gi * gw; };
    if (N) {
      s += '<rect x="' + padX + '" y="54" width="12" height="12" class="seg-price"/>' + tx(padX + 18, 64, "Price and mix", 'class="t2"');
      s += '<rect x="' + (padX + 118) + '" y="54" width="12" height="12" class="seg-units"/>' + tx(padX + 136, 64, "Policy (unit) growth", 'class="t2"');
    } else {
      s += '<rect x="20" y="58" width="12" height="12" class="seg-price"/>' + tx(38, 68, "Price and mix (premium growth minus unit growth)", 'class="t2"');
      s += '<rect x="400" y="58" width="12" height="12" class="seg-units"/>' + tx(418, 68, "Policy (unit) growth", 'class="t2"');
    }
    qs.forEach(function (q, gi) {
      lines.forEach(function (ln, li) {
        var d = q[ln[0]], x = gx(gi) + li * (bw + gap), price = d.growth - d.units;
        s += '<rect class="seg-price" x="' + x + '" y="' + (base - d.growth * k) + '" width="' + bw + '" height="' + price * k + '"><title>' +
          esc(q.label + " " + ln[1] + ": premiums +" + d.growth + "%, units +" + d.units + ", price and mix +" + price) + "</title></rect>";
        s += '<rect class="seg-units" x="' + x + '" y="' + (base - d.units * k) + '" width="' + bw + '" height="' + d.units * k + '"><title>' +
          esc(q.label + " " + ln[1] + ": units +" + d.units + "%") + "</title></rect>";
        s += tx(x + bw / 2, base - d.growth * k - 8, "+" + d.growth + "%", 'text-anchor="middle" font-weight="600"');
        s += tx(x + bw / 2, base - (d.units * k) / 2 + 4, "+" + d.units, 'text-anchor="middle"');
        s += tx(x + bw / 2, base + 18, ln[1], 'text-anchor="middle" class="t2"');
      });
      s += tx(gx(gi) + bw + gap / 2, base + (N ? 40 : 42), q.label, 'text-anchor="middle" font-weight="600"');
    });
    s += '<line class="axis" x1="' + (N ? padX : 80) + '" x2="' + (N ? W - padX : 740) + '" y1="' + base + '" y2="' + base + '"/>';
    return { title: title,
      sub: "Intact Canada personal lines, year-over-year premium growth in %" + (N ? ". Price and mix is premium growth minus unit growth." : ", split by source"),
      svg: svg(N ? W : 760, base + 52, s, title) };
  }

  // Combined ratio dot plot (Q2 vs Q3 2026)
  function chartCombined() {
    var W = chartWidth(), N = W < 640, q2 = D.intact.quarters[1], q3 = D.intact.quarters[2], s = "";
    var rows = [
      { name: "Personal property (home)", a: q2.home.cr, b: q3.home.cr, hot: true },
      { name: "Personal auto", a: q2.auto.cr, b: q3.auto.cr },
      { name: "Commercial", a: q2.commercial.cr, b: q3.commercial.cr }
    ];
    var pad = 16, x = N ? function (v) { return pad + (v - 80) / 30 * (W - 2 * pad); } : function (v) { return 290 + (v - 80) / 30 * 440; };
    var edge = x(100), title = "Home is the only Intact Canada line running above the 100% break-even";
    var lx = N ? pad : 20, zoneBottom = N ? 316 : 312;
    s += '<circle cx="' + (lx + 6) + '" cy="' + (N ? 58 : 64) + '" r="6" class="ring-muted"/>' + tx(lx + 18, N ? 62 : 68, "Q2 2026", 'class="t2"');
    s += '<circle cx="' + (lx + 106) + '" cy="' + (N ? 58 : 64) + '" r="6" class="f-muted"/>' + tx(lx + 118, N ? 62 : 68, "Q3 2026", 'class="t2"');
    s += '<rect class="zone" x="' + edge + '" y="92" width="' + (x(110) - edge) + '" height="' + (zoneBottom - 92) + '"/>';
    s += '<line class="refline" x1="' + edge + '" x2="' + edge + '" y1="88" y2="' + zoneBottom + '"/>';
    s += tx(edge, 84, "100% = break-even", 'text-anchor="middle" class="t2"');
    s += tx(edge + 8, zoneBottom - 8, N ? "Loss" : "Underwriting loss", 'class="t2"') + tx(edge - 8, zoneBottom - 8, N ? "Profit" : "Underwriting profit", 'text-anchor="end" class="t2"');
    rows.forEach(function (r, i) {
      var y = N ? 154 + i * 62 : 136 + i * 60, sc = r.hot ? "s-accent" : "s-muted", ring = r.hot ? "ring-accent" : "ring-muted", fl = r.hot ? "f-accent" : "f-muted";
      if (N) s += tx(pad, y - 32, r.name, r.hot ? 'font-weight="600"' : "");
      else s += tx(20, y + 4, r.name, r.hot ? 'font-weight="600"' : "");
      s += '<line class="' + sc + ' w3" x1="' + x(r.a) + '" x2="' + x(r.b) + '" y1="' + y + '" y2="' + y + '"/>';
      s += '<circle class="' + ring + '" cx="' + x(r.a) + '" cy="' + y + '" r="7"><title>' + esc(r.name + ", Q2 2026: " + r.a.toFixed(1) + "%") + "</title></circle>";
      s += '<circle class="' + fl + '" cx="' + x(r.b) + '" cy="' + y + '" r="7"><title>' + esc(r.name + ", Q3 2026: " + r.b.toFixed(1) + "%") + "</title></circle>";
      s += tx(x(r.a), y - 14, r.a.toFixed(1), 'text-anchor="middle"') + tx(x(r.b) + 14, y + 4, r.b.toFixed(1), 'font-weight="600"');
    });
    return { title: title, sub: "Combined ratio by line, %, lower is better. Below 100% is an underwriting profit.",
      svg: svg(N ? W : 780, zoneBottom + 10, s, title) };
  }

  // Horizontal bars with a value label; supports negatives and zero
  function hbars(o) {
    var W = chartWidth(), N = W < 640, rows = o.rows, s = "", out;
    var sub = o.sub + (o.key ? ". " + o.key : "");
    if (N) {
      // phones: each name sits above its bar
      var pad = 8, plotW = W - pad - 112 - 8, top = 74, pitch = 44;
      var xn = function (v) { return pad + (v - o.min) / (o.max - o.min) * plotW; };
      rows.forEach(function (r, i) {
        var y = top + i * pitch, cls = r.highlight ? "bar-hot" : r.reference ? "bar-ref" : "bar", strong = r.highlight || r.reference;
        var xa = Math.min(xn(0), xn(r.change)), w = Math.abs(xn(r.change) - xn(0));
        s += tx(pad, y, r.name, strong ? 'font-weight="600"' : "");
        s += '<line class="axis" x1="' + xn(0) + '" x2="' + xn(0) + '" y1="' + (y + 4) + '" y2="' + (y + 24) + '"/>';
        s += '<rect class="' + cls + '" x="' + xa + '" y="' + (y + 6) + '" width="' + w + '" height="16" rx="3"><title>' + esc(r.name + ": " + o.fmt(r)) + "</title></rect>";
        s += tx((r.change < 0 ? xn(0) : xn(r.change)) + 8, y + 19, o.fmt(r), r.highlight ? 'font-weight="600"' : "");
      });
      return { title: o.title, sub: sub, svg: svg(W, top + rows.length * pitch - 8, s, o.title) };
    }
    var rowH = o.rowH || 30, top2 = 76, labelW = 214, plotW2 = 380;
    var x = function (v) { return labelW + 14 + (v - o.min) / (o.max - o.min) * plotW2; };
    var axisEnd = top2 + rows.length * rowH - 12, H = axisEnd + 16;
    s += '<line class="axis" x1="' + x(0) + '" x2="' + x(0) + '" y1="' + (top2 - 18) + '" y2="' + axisEnd + '"/>';
    rows.forEach(function (r, i) {
      var y = top2 + i * rowH, cls = r.highlight ? "bar-hot" : r.reference ? "bar-ref" : "bar";
      var xa = Math.min(x(0), x(r.change)), w = Math.abs(x(r.change) - x(0)), strong = r.highlight || r.reference;
      s += tx(labelW, y + 4, r.name, 'text-anchor="end"' + (strong ? ' font-weight="600"' : ""));
      s += '<rect class="' + cls + '" x="' + xa + '" y="' + (y - 9) + '" width="' + w + '" height="18" rx="3"><title>' + esc(r.name + ": " + o.fmt(r)) + "</title></rect>";
      s += tx((r.change < 0 ? x(0) : x(r.change)) + 8, y + 4, o.fmt(r), r.highlight ? 'font-weight="600"' : "");
    });
    return { title: o.title, sub: sub, svg: svg(740, H, '<g transform="translate(10,0)">' + s + "</g>", o.title) };
  }

  // Index lines to 2030
  function chartLines(series, title, sub) {
    var W = chartWidth(), N = W < 640, yrs = D.projection.years, Wd = N ? W : 760, H = N ? 350 : 392;
    var left = N ? 38 : 50, right = N ? 112 : 240, top = 72, bottom = 72;
    var x0 = left, x1 = Wd - right, maxV = 0, s = "", labels = [];
    series.forEach(function (sr) { maxV = Math.max(maxV, sr.vals[sr.vals.length - 1]); });
    var ymin = 90, ymax = Math.max(150, Math.ceil((maxV + 2) / 25) * 25);
    var X = function (i) { return x0 + i / (yrs.length - 1) * (x1 - x0); };
    var Y = function (v) { return H - bottom - (v - ymin) / (ymax - ymin) * (H - bottom - top); };
    for (var g = 100; g <= ymax; g += 25) {
      s += '<line class="gridline" x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(g) + '" y2="' + Y(g) + '"/>' + tx(x0 - 8, Y(g) + 4, g, 'text-anchor="end" class="t2"');
    }
    s += '<line class="axis" x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(ymin) + '" y2="' + Y(ymin) + '"/>';
    yrs.forEach(function (yr, i) { s += tx(X(i), Y(ymin) + 20, yr, 'text-anchor="middle" class="t2"'); });
    s += '<line class="axis" x1="' + X(1) + '" x2="' + X(yrs.length - 1) + '" y1="' + (Y(ymin) + 34) + '" y2="' + (Y(ymin) + 34) + '"/>';
    s += tx((X(1) + X(yrs.length - 1)) / 2, Y(ymin) + 52, N ? "Projected" : "Projected, 2027 to 2030", 'text-anchor="middle" class="t2"');
    series.forEach(function (sr) {
      var d = sr.vals.map(function (v, i) { return (i ? "L" : "M") + X(i) + "," + Y(v); }).join(" ");
      var end = sr.vals[sr.vals.length - 1], lastX = X(yrs.length - 1);
      s += '<path d="' + d + '" fill="none" class="' + sr.cls + '" stroke-width="' + (sr.hot ? 3.5 : 2) + '"><title>' + esc(sr.name + ": index " + Math.round(end) + " in 2030") + "</title></path>";
      s += '<circle cx="' + lastX + '" cy="' + Y(end) + '" r="4" class="' + (sr.hot ? "f-accent" : sr.cls === "ln-ref" ? "f-ref" : "f-muted") + '"/>';
      labels.push({ y: Y(end) + 4, txt: (N ? sr.short : sr.name) + " " + Math.round(end), hot: sr.hot });
    });
    labels.sort(function (a, b) { return a.y - b.y; });
    for (var i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 17) labels[i].y = labels[i - 1].y + 17;
    labels.forEach(function (l) { s += tx(x1 + (N ? 10 : 14), l.y, l.txt, l.hot ? 'font-weight="600"' : ""); });
    return { title: title, sub: sub, svg: svg(Wd, H, s, title) };
  }

  // NL regulator average auto premium, 2014 to 2023
  function chartHistory() {
    var W = chartWidth(), N = W < 640, rows = D.nl.regulatorAutoSeries, n = rows.length, Wd = N ? W : 760, H = N ? 300 : 340;
    var left = N ? 52 : 64, right = N ? 18 : 130, top = 76, bottom = N ? 50 : 54, ymin = 1000, ymax = 1400, s = "";
    var X = function (i) { return left + i / (n - 1) * (Wd - left - right); };
    var Y = function (v) { return H - bottom - (v - ymin) / (ymax - ymin) * (H - bottom - top); };
    var first = rows[0], last = rows[n - 1], growth = (last.value / first.value - 1) * 100;
    var title = "NL auto premiums rose about " + Math.round(growth) + "% in nine years, close to 2.5% a year";
    for (var g = ymin; g <= ymax; g += 100) {
      s += '<line class="gridline" x1="' + left + '" x2="' + (Wd - right) + '" y1="' + Y(g) + '" y2="' + Y(g) + '"/>' + tx(left - 8, Y(g) + 4, money(g), 'text-anchor="end" class="t2"');
    }
    rows.forEach(function (r, i) { if (!N || i % 3 === 0) s += tx(X(i), Y(ymin) + 20, r.year, 'text-anchor="middle" class="t2"'); });
    s += '<path class="ln-hot" fill="none" stroke-width="3" d="' + rows.map(function (r, i) { return (i ? "L" : "M") + X(i) + "," + Y(r.value); }).join(" ") + '"/>';
    rows.forEach(function (r, i) {
      s += '<circle class="f-accent" cx="' + X(i) + '" cy="' + Y(r.value) + '" r="4"><title>' + esc(r.year + ": " + money(r.value)) + "</title></circle>";
    });
    s += tx(X(0) + 12, Y(first.value) + 22, money(first.value), 'font-weight="600"');
    if (N) {
      s += tx(X(n - 1), Y(last.value) - 12, money(last.value), 'text-anchor="end" font-weight="600"');
    } else {
      s += tx(X(n - 1) + 14, Y(last.value) + 4, money(last.value), 'font-weight="600"');
      s += tx(X(n - 1) + 14, Y(last.value) + 22, pct(growth, 0) + " since " + first.year, 'class="t2"');
    }
    return { title: title, sub: "Average private passenger premium written in NL, $ (axis starts at $1,000)", svg: svg(Wd, H, s, title) };
  }

  /* ---------- pages ---------- */

  var PROV = [
    ["yt", "YT", "Yukon"], ["nt", "NT", "Northwest Territories"], ["nu", "NU", "Nunavut"], ["nl", "NL", "Newfoundland and Labrador"],
    ["bc", "BC", "British Columbia"], ["ab", "AB", "Alberta"], ["sk", "SK", "Saskatchewan"], ["mb", "MB", "Manitoba"],
    ["on", "ON", "Ontario"], ["qc", "QC", "Quebec"], ["nb", "NB", "New Brunswick"], ["pe", "PE", "Prince Edward Island"], ["ns", "NS", "Nova Scotia"]
  ];

  function landing() {
    document.title = "Intact and belairdirect in Newfoundland and Labrador";
    var tiles = PROV.map(function (p) {
      if (p[0] === "nl") {
        return '<a class="tile on p-nl" href="#newfoundland" aria-label="Open Newfoundland and Labrador"><b>NL</b><span>Open</span></a>';
      }
      return '<div class="tile off p-' + p[0] + '" role="img" aria-label="' + esc(p[2]) + ', not covered yet"><b>' + p[1] + "</b><span>not covered</span></div>";
    }).join("");
    app.innerHTML =
      '<header class="site"><h1 tabindex="-1">Intact and belairdirect, province by province</h1>' +
      '<p class="lead">Pick a province to see how Intact Financial and its direct brand belairdirect are selling insurance there, how the province compares, and where premiums might be in 2030. Newfoundland and Labrador is the first one built.</p></header>' +
      '<div class="map" role="group" aria-label="Province picker">' + tiles + "</div>" +
      '<p><a class="go" href="#newfoundland">Open Newfoundland and Labrador</a></p>' +
      '<p class="hint">The other provinces are greyed out until their data is added to <code>data/data.js</code>.</p>' +
      '<div class="cards3">' +
      '<div class="card"><h3>Sales pattern</h3><p class="small muted">Premium growth split into price and policy counts, profitability by line, and ten years of NL auto premiums.</p></div>' +
      '<div class="card"><h3>Comparison</h3><p class="small muted">Home and auto premium changes against Nova Scotia, New Brunswick, PEI and Canada, plus the 15% premium tax.</p></div>' +
      '<div class="card"><h3>2030 projection</h3><p class="small muted">Adjust price and policy growth and see the index and average premiums move.</p></div></div>';
  }

  var proj = { price: 5, units: 1, base: "" };

  function dashboard(tab) {
    var body;
    if (tab === "newfoundland") body = pageOverview();
    else if (tab === "newfoundland-sales") body = pageSales();
    else if (tab === "newfoundland-compare") body = pageCompare();
    else if (tab === "newfoundland-projection") body = pageProjection();
    else if (tab === "newfoundland-market") body = pageMarket();
    else body = pageSources();
    document.title = "Newfoundland and Labrador | Intact and belairdirect";
    app.innerHTML =
      '<header class="site"><div class="crumb"><a href="#home">All provinces</a> / Newfoundland and Labrador</div>' +
      '<h1 tabindex="-1">Intact and belairdirect in Newfoundland and Labrador</h1>' +
      '<p class="lead">Premium patterns, provincial comparison and a 2030 projection. Data as of ' + esc(D.asOf) + ".</p></header>" +
      '<nav class="tabs" aria-label="Sections">' + TABS.map(function (tb) {
        return '<a href="#' + tb[0] + '"' + (tb[0] === tab ? ' aria-current="page"' : "") + ">" + tb[1] + "</a>";
      }).join("") + "</nav>" + body;
    var cur = app.querySelector("nav.tabs [aria-current]");
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ inline: "center", block: "nearest" });
    if (tab === "newfoundland-projection") wireProjection();
  }

  function kpi(v, l, p, cls) {
    return '<div class="kpi ' + (cls || "") + '"><div class="v">' + esc(v) + '</div><div class="l">' + esc(l) + '</div><div class="p">' + esc(p) + "</div></div>";
  }

  function pageOverview() {
    var nl = D.nl, q3 = D.intact.quarters[2], sc = D.projection.scenarios, f = D.intact.q3_2026;
    var lo = idx(sc[0].price, sc[0].units, 4), mid = idx(sc[1].price, sc[1].units, 4), hi = idx(sc[2].price, sc[2].units, 4);
    return '<div class="kpis">' +
      kpi(nl.population.value.toLocaleString("en-US"), "People in Newfoundland and Labrador", nl.population.asOf) +
      kpi(pct(nl.homeChange, 2), "NL home premium change", D.compare.homePeriod, "hot") +
      kpi(pct(nl.autoChange), "NL auto premium change", D.compare.autoPeriod, "hot") +
      kpi(money(nl.avgHomePremium), "NL average home premium", "2026") +
      kpi(money(nl.avgAutoPremium), "NL average auto premium (full coverage)", "2026") +
      kpi("+" + q3.auto.growth + "%", "Intact Canada personal auto premium growth", "Q3 2026 (" + q3.auto.units + " points from policy counts)") +
      kpi(q3.home.cr.toFixed(1) + "%", "Intact Canada home combined ratio", "Q3 2026; " + f.homeTrailing12mCR + "% over 12 months", "bad") +
      kpi(Math.round(mid), "2030 premium index, base case", "2026 = 100; range " + Math.round(lo) + " to " + Math.round(hi), "hot") +
      "</div>" +
      "<h2>What this shows</h2><ul class=\"clean\">" +
      "<li><b>Price, not volume, is driving sales.</b> Intact’s Canadian personal auto premiums grew " + q3.auto.growth + "% in Q3 2026, but only " + q3.auto.units + " points came from more policies.</li>" +
      "<li><b>Home insurance is the volatile line.</b> The Q3 home combined ratio hit " + q3.home.cr.toFixed(1) + "% after " + f.homeCatastrophePoints + " points of catastrophe losses, while the 12-month figure was " + f.homeTrailing12mCR + "%.</li>" +
      "<li><b>NL home premiums are catching up.</b> They rose " + nl.homeChange + "% in a year, more than double Canada’s 4.01%, from one of the lowest bases in the country.</li>" +
      "<li><b>Population caps unit growth.</b> About " + Math.round(nl.population.value / 1000) + ",000 people, with deaths outnumbering births. Growth to 2030 has to come mostly from price.</li>" +
      "<li><b>The 15% premium tax mostly misses personal lines.</b> NL’s 15% retail sales tax on insurance premiums is the highest in Canada, but the province exempts auto and personal property insurance. Commercial buyers and some travel insurance components still pay it.</li></ul>" +
      '<p class="small muted">See <a href="#newfoundland-sales">Sales pattern</a> for the Intact results behind these numbers, or open the <a href="#newfoundland-projection">2030 projection</a> to try your own assumptions.</p>';
  }

  function pageSales() {
    var q3 = D.intact.q3_2026, reg = D.nl.regulatorAutoSeries, r0 = reg[0], r1 = reg[reg.length - 1], rp = reg[reg.length - 2];
    var implied = (r1.value / rp.value - 1) * 100;
    return "<h2>Intact Canada premium growth and profitability</h2>" +
      panel(chartSplit(), "Numbers inside the grey segments are unit growth in points; quarters shown are those with published unit data. Source: Intact Financial Q3 2025, Q2 2026 and Q3 2026 results and earnings-call coverage.") +
      panel(chartCombined(), "Home ran " + q3.homeTrailing12mCR + "% over the 12 months to Q3 2026; the quarter carried " + q3.homeCatastrophePoints + " points of catastrophe losses. Source: Intact Financial Q2 and Q3 2026 results, Canada segments.") +
      "<p>Intact Canada premiums grew " + q3.canadaGrowth + "% to $" + (q3.canadaPremiumsMillions / 1000).toFixed(3) + "B in Q3 2026, with commercial lines up " + D.intact.quarters[2].commercial.growth + "%. " +
      esc(D.intact.notes[0]) + " Intact describes both auto and home as hard markets, meaning insurers have pricing leverage.</p>" +
      "<h2>What Newfoundland auto premiums did before this</h2>" +
      panel(chartHistory(), "Source: NL regulator, 2025 annual automobile insurance report, Figure 2. The report’s text says 2023 rose 0.5%, but its printed figures (" + money(rp.value) + " to " + money(r1.value) + ") imply " + pct(implied, 1) + ". " + esc(D.nl.regulatorTrendNote)) +
      "<h3>Reading the pattern</h3><ol class=\"clean\">" +
      "<li><b>Price-led growth.</b> Most premium growth is rate, not new customers. That is typical of a hard market.</li>" +
      "<li><b>Seasonality of results.</b> Home insurance results swing with summer and fall storms, flooding and wildfires, so quarterly profit is volatile even when premiums grow steadily.</li>" +
      "<li><b>NL auto was steady for a decade, then it was not.</b> The regulator’s average private passenger premium went from " + money(r0.value) + " in " + r0.year + " to " + money(r1.value) + " in " + r1.year + ". The latest consumer price data show NL auto insurance up " + D.nl.autoChange + "% in the year to June 2026.</li>" +
      "<li><b>Home is accelerating.</b> NL home insurance inflation was " + D.nl.homeChange + "% between January 2025 and January 2026.</li></ol>";
  }

  function pageCompare() {
    var C = D.compare;
    var home = hbars({
      rows: C.home.slice().sort(function (a, b) { return b.change - a.change; }), min: -2, max: 14,
      title: "NL home premiums rose 8.87% in a year, from one of Canada’s lowest bases",
      sub: "Home insurance, " + C.homePeriod + ": 12-month premium inflation",
      key: "Bar label: 12-month change, then average annual premium in 2026",
      fmt: function (r) { return pct(r.change, 2) + " · " + money(r.avg); }
    });
    var auto = hbars({
      rows: C.auto, min: 0, max: 8, rowH: 34,
      title: "NL auto premiums rose 5.8% in a year, close to the Canada-wide 6.0%",
      sub: "Auto insurance premium inflation, " + C.autoPeriod + ", %",
      fmt: function (r) { return pct(r.change, 1); }
    });
    var rst = hbars({
      rows: C.rst.rows.map(function (r) { return { name: r.name, change: r.rate, highlight: r.highlight }; }), min: 0, max: 18,
      title: "NL’s 15% premium tax is Canada’s highest, but personal auto and home are exempt",
      sub: "Provincial retail sales tax on insurance premiums, " + C.rst.period,
      fmt: function (r) { return r.change ? r.change + "%" : "none"; }
    });
    return '<h2>How Newfoundland and Labrador compares</h2>' +
      panel(home, "Source: MyChoice, Canada home insurance outlook 2026 (Shelter CPI data).") +
      panel(auto, esc(C.autoNote) + " Source: Ratehub, June 2026 Transportation CPI; premium levels from 2026 AIRB mid-year benchmarks via Onlia.") +
      panel(rst, "Source: CFIB comparison of retail sales tax on insurance premiums, July 2025. The comparison is framed around business policies; NL’s own FAQ exempts personal auto and home.") +
      "<h3>What the comparison says</h3><ul class=\"clean\">" +
      "<li>NL home premiums are among the lowest in Canada but are rising at more than double the national rate (8.87% against 4.01%), so there is catch-up pricing in play.</li>" +
      "<li>All four Atlantic provinces rose more than 8% in the year, so NL is part of a regional repricing, not an outlier.</li>" +
      "<li>NL auto premiums sit below Ontario and Alberta but have historically been the highest in Atlantic Canada, and the province has reviewed its auto system repeatedly. A 2019 reform package capped minor injury claims.</li>" +
      "<li>Tax: personal auto and home premiums carry no provincial retail sales tax in NL today, so customers do not face the 15% premium tax on these products. Commercial buyers in NL still do, at the highest rate in Canada. Insurers also pay their own 5% premium tax in NL; how that compares with the other Atlantic provinces was not verified.</li></ul>" +
      '<p class="small muted">Average premium figures differ by source and definition (the 2023 regulator figure of $1,329 covers all private passenger vehicles; $1,445 is a 2026 full-coverage benchmark), so compare within a source, not across them.</p>';
  }

  function pageProjection() {
    var pr = D.projection, pc = pr.scenarios.map(function (s) {
      return '<button type="button" class="chip" data-preset="' + s.id + '" aria-pressed="false" title="' + esc(s.blurb) + '">' + esc(s.name) + " (" + s.price + "% price, " + s.units + "% policies)</button>";
    }).join("");
    return "<h2>Where could premiums be in 2030?</h2>" +
      '<p class="lead">Move the sliders to set how fast prices and policy counts grow each year from 2026. The chart compares your scenario with the three presets and with Intact’s Canada-wide target pace.</p>' +
      '<div class="panel"><div class="controls">' +
      '<div class="ctl"><label for="price">Average price change per year</label><div class="val" id="priceVal"></div><input id="price" type="range" min="0" max="12" step="0.5" value="' + proj.price + '"></div>' +
      '<div class="ctl"><label for="units">Policy count growth per year</label><div class="val" id="unitsVal"></div><input id="units" type="range" min="-2" max="4" step="0.5" value="' + proj.units + '"></div>' +
      '<div class="ctl"><label for="base">Optional: your 2026 NL premium base, $ millions</label><input id="base" type="number" min="0" step="any" placeholder="e.g. 250" value="' + esc(proj.base) + '"></div>' +
      '</div><div class="chips" role="group" aria-label="Presets">' + pc + "</div></div>" +
      '<div id="projOut"></div>' +
      '<p class="small muted"><b>How it works.</b> Index = 100 × ((1 + price change) × (1 + policy growth)) ^ years since 2026. Average premiums per policy move with price only. ' +
      esc(pr.caveat) + " " + esc(pr.intactPace.note) + " " + esc(pr.intactPaceAlt) + "</p>";
  }

  function wireProjection() {
    var pr = D.projection;
    function preset(id) { return pr.scenarios.filter(function (x) { return x.id === id; })[0]; }
    function update() {
      var p = proj.price, u = proj.units, g = ((1 + p / 100) * (1 + u / 100) - 1) * 100;
      document.getElementById("priceVal").textContent = p.toFixed(1) + "% a year";
      document.getElementById("unitsVal").textContent = pct(u, 1) + " a year";
      var yrs = pr.years, mine = yrs.map(function (_, i) { return idx(p, u, i); });
      var series = pr.scenarios.map(function (s) {
        return { name: s.name, short: s.name.replace(" case", ""), vals: yrs.map(function (_, i) { return idx(s.price, s.units, i); }), cls: "ln-muted" };
      });
      series.push({ name: pr.intactPace.name, short: "Intact pace", vals: yrs.map(function (_, i) { return idx(pr.intactPace.growth, 0, i); }), cls: "ln-ref" });
      series.push({ name: "Your scenario", short: "Yours", vals: mine, cls: "ln-hot", hot: true });
      var end = mine[mine.length - 1], paceEnd = idx(pr.intactPace.growth, 0, 4), base = parseFloat(proj.base);
      var rel = Math.round(end) < Math.round(paceEnd) ? "below" : Math.round(end) > Math.round(paceEnd) ? "above" : "level with";
      var title = "Your scenario reaches index " + Math.round(end) + " by 2030, " + rel + " Intact’s Canada pace of " + Math.round(paceEnd);
      var f = Math.pow(1 + p / 100, 4);
      var out = '<div class="out">' +
        '<div class="kpi hot"><div class="big">' + end.toFixed(0) + '</div><div class="l">2030 premium index (2026 = 100)</div><div class="p">' + pct(end - 100, 0) + " versus 2026</div></div>" +
        '<div class="kpi"><div class="big">' + pct(g, 1) + '</div><div class="l">Total premium growth per year</div><div class="p">Intact pace: ' + pct(pr.intactPace.growth, 0) + "</div></div>" +
        '<div class="kpi"><div class="big">' + money(pr.avgPremiums2026.auto * f) + '</div><div class="l">Average auto premium in 2030</div><div class="p">from ' + money(pr.avgPremiums2026.auto) + " in 2026</div></div>" +
        '<div class="kpi"><div class="big">' + money(pr.avgPremiums2026.home * f) + '</div><div class="l">Average home premium in 2030</div><div class="p">from ' + money(pr.avgPremiums2026.home) + " in 2026</div></div></div>" +
        panel(chartLines(series, title, "belairdirect NL premium index, 2026 = 100. Grey lines are the presets.")) +
        '<div class="panel"><div class="scroll"><table><thead><tr><th>Year</th><th class="num">Your index</th>' + (base > 0 ? '<th class="num">Premiums, $ millions</th>' : "") + '<th class="num">Low case</th><th class="num">Base case</th><th class="num">High case</th></tr></thead><tbody>' +
        yrs.map(function (yr, i) {
          return "<tr><td>" + yr + '</td><td class="num"><b>' + mine[i].toFixed(1) + "</b></td>" + (base > 0 ? '<td class="num">' + (base * mine[i] / 100).toFixed(1) + "</td>" : "") +
            series.slice(0, 3).map(function (s) { return '<td class="num">' + s.vals[i].toFixed(1) + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody></table></div></div>";
      document.getElementById("projOut").innerHTML = out;
      Array.prototype.forEach.call(document.querySelectorAll("[data-preset]"), function (b) {
        var s = preset(b.getAttribute("data-preset"));
        b.setAttribute("aria-pressed", String(s.price === p && s.units === u));
      });
    }
    document.getElementById("price").addEventListener("input", function (e) { proj.price = parseFloat(e.target.value); update(); });
    document.getElementById("units").addEventListener("input", function (e) { proj.units = parseFloat(e.target.value); update(); });
    document.getElementById("base").addEventListener("input", function (e) { proj.base = e.target.value; update(); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-preset]"), function (b) {
      b.addEventListener("click", function () {
        var s = preset(b.getAttribute("data-preset"));
        proj.price = s.price; proj.units = s.units;
        document.getElementById("price").value = s.price; document.getElementById("units").value = s.units;
        update();
      });
    });
    update();
  }

  function pageMarket() {
    var nl = D.nl;
    return "<h2>The Newfoundland and Labrador market</h2>" +
      "<h3>Taxes</h3><div class=\"panel\"><div class=\"scroll\"><table><thead><tr><th>Tax</th><th>Rate</th><th>Note</th></tr></thead><tbody>" +
      nl.taxes.map(function (x) { return "<tr><td>" + esc(x.name) + "</td><td>" + esc(x.value) + "</td><td>" + esc(x.note) + "</td></tr>"; }).join("") + "</tbody></table></div></div>" +
      '<p class="small muted">' + esc(nl.taxHistory) + "</p>" +
      "<h3>The company here</h3><ul class=\"clean\">" + nl.company.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      "<h3>People</h3><ul class=\"clean\"><li>Population " + nl.population.value.toLocaleString("en-US") + " (" + esc(nl.population.asOf) + "), below the " + esc(nl.population.peakNote) + " peak of just over " + nl.population.peak.toLocaleString("en-US") + ".</li>" +
      nl.demographics.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      "<h3>Risks and opportunities</h3><div class=\"cards3\">" +
      '<div class="card"><h3>Risks</h3><ul class="clean small"><li>Catastrophe losses in home insurance</li><li>Rate regulation and premium shock</li><li>Tax policy reversals</li><li>Customers shopping around after big increases</li><li>A shrinking, aging customer base</li><li>Claims handling after storms</li></ul></div>' +
      '<div class="card"><h3>Opportunities</h3><ul class="clean small"><li>Cross-selling home and auto to existing local customers</li><li>Affinity and bank partnerships</li><li>Net in-migration from 2027</li><li>Digital self-service and claims tools</li></ul></div></div>';
  }

  function pageSources() {
    return "<h2>Sources</h2><p class=\"muted small\">Premium averages from Ratehub, Onlia and MyChoice are third-party estimates. Quarterly unit-growth figures are only available for the quarters shown.</p><ul class=\"clean\">" +
      D.sources.map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + "</a></li>"; }).join("") + "</ul>";
  }

  /* ---------- routing ---------- */
  function route(fromNav) {
    var h = location.hash.replace(/^#/, "");
    if (TABS.some(function (tb) { return tb[0] === h; })) dashboard(h); else landing();
    if (fromNav) { window.scrollTo(0, 0); var t = app.querySelector("h1"); if (t) t.focus({ preventScroll: true }); }
  }
  window.addEventListener("hashchange", function () { render(true); });
  var lastW = 0, resizeTimer;
  function render(fromNav) { lastW = chartWidth(); route(fromNav); }
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var w = chartWidth();
      if ((w < 640) !== (lastW < 640) || (w < 640 && Math.abs(w - lastW) > 24)) render(false);
    }, 200);
  });
  render(false);
})();
