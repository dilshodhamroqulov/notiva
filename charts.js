// Notiva Pixel Charts using the EXACT 6-color Notiva brand palette
// (#102A43 Dengiz, #C81E5B Malina, #56CCF2 Osmon, #B8EF43 Laym, #FFB088 Shaftoli, #E9F8F6 Muz)
(function () {
  function isDark() {
    return document.documentElement.dataset.theme === 'dark';
  }

  // 1. Daily Progress Pixel Line Chart
  function renderInsightaLineChart(container, analytics, t, activeDayOverride) {
    const daily = analytics.daily;
    if (!daily.length) {
      container.innerHTML = `<div class="chart-empty">${t.noDataYet}</div>`;
      return;
    }

    const dark = isDark();
    const activeDay = activeDayOverride ||
      (analytics.bestSingleDay ? analytics.bestSingleDay.day : (analytics.todayEntry ? analytics.todayEntry.day : 1));

    const width = 620;
    const height = 228;
    const padL = 40;
    const padR = 16;
    const padT = 36;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const points = daily.map((d, i) => {
      const x = padL + (daily.length === 1 ? plotW / 2 : (i / (daily.length - 1)) * plotW);
      const y = padT + plotH - (d.pct / 100) * plotH;
      return { x, y, ...d };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    const gridColor = dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(16, 42, 67, 0.09)';
    const axisTextColor = dark ? '#7E7E90' : '#536B82';
    const lineStroke = dark ? '#56CCF2' : '#102A43';
    const areaColor = '#56CCF2';
    const pillarFill = dark ? 'rgba(184, 239, 67, 0.16)' : 'rgba(86, 204, 242, 0.22)';
    const pillarStroke = dark ? '#B8EF43' : '#102A43';
    const pillBg = dark ? '#FFFFFF' : '#102A43';
    const pillFg = dark ? '#09090C' : '#FFFFFF';
    const pillShadow = dark ? '#24242E' : 'rgba(16, 42, 67, 0.18)';

    const gridLines = [0, 25, 50, 75, 100].map((val) => {
      const y = (padT + plotH - (val / 100) * plotH).toFixed(1);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${gridColor}" stroke-dasharray="4,4"/>
        <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" fill="${axisTextColor}" font-family="'Plus Jakarta Sans', sans-serif" font-size="10" font-weight="600">${val}%</text>
      `;
    }).join('');

    const activePt = points.find((p) => p.day === activeDay) || points[0];
    const pillarW = 20;
    const pillarX = Math.max(padL, Math.min(width - padR - pillarW, activePt.x - pillarW / 2));
    const pillarY = Math.max(padT + 4, activePt.y);
    const pillarH = Math.max(10, padT + plotH - pillarY);

    const pillW = 54;
    const pillH = 24;
    const pillX = Math.max(padL, Math.min(width - padR - pillW, activePt.x - pillW / 2));
    const pillY = Math.max(3, activePt.y - 34);

    const nodesHtml = points.map((p) => {
      const isAct = p.day === activePt.day;
      const sz = isAct ? 8 : 4.5;
      const fill = isAct ? '#B8EF43' : (dark ? '#56CCF2' : '#C81E5B');
      return `<rect x="${(p.x - sz / 2).toFixed(1)}" y="${(p.y - sz / 2).toFixed(1)}" width="${sz}" height="${sz}" rx="2" fill="${fill}" stroke="${dark ? '#09090C' : '#FFFFFF'}" stroke-width="1.5"/>`;
    }).join('');

    const xAxisHtml = points.map((p) => {
      const isAct = p.day === activePt.day;
      const showLabel = isAct || p.day === 1 || p.day === daily.length || (p.day % 2 === 1 && Math.abs(p.day - activePt.day) > 1);
      if (!showLabel) return '';
      if (isAct) {
        return `
          <g>
            <rect x="${(p.x - 11).toFixed(1)}" y="${height - 23}" width="22" height="19" rx="5" fill="${pillBg}"/>
            <text x="${p.x.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="${pillFg}" font-family="'Pixelify Sans', monospace" font-size="11.5" font-weight="700">${p.day}</text>
          </g>
        `;
      }
      return `<text x="${p.x.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="${axisTextColor}" font-family="'Plus Jakarta Sans', sans-serif" font-size="10.5" font-weight="600">${p.day}</text>`;
    }).join('');

    const hitAreas = points.map((p) => {
      const colW = plotW / Math.max(1, points.length);
      return `<rect x="${(p.x - colW / 2).toFixed(1)}" y="${padT - 10}" width="${colW.toFixed(1)}" height="${plotH + 34}" fill="transparent" class="line-hit-day" data-hover-day="${p.day}" style="cursor:pointer"><title>${p.day}-${t.months[analytics.month]}: ${p.pct}% (${p.done}/${p.total})</title></rect>`;
    }).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="svg-chart">
        <defs>
          <linearGradient id="notivaAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${areaColor}" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="${areaColor}" stop-opacity="0.03"/>
          </linearGradient>
        </defs>
        ${gridLines}
        <path d="${areaPath}" fill="url(#notivaAreaGrad)"/>
        <rect x="${pillarX.toFixed(1)}" y="${pillarY.toFixed(1)}" width="${pillarW}" height="${pillarH.toFixed(1)}" rx="6" fill="${pillarFill}" stroke="${pillarStroke}" stroke-width="1.5" stroke-dasharray="3,2"/>
        <path d="${linePath}" fill="none" stroke="${lineStroke}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
        ${nodesHtml}

        <rect x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW}" height="${pillH}" rx="7" fill="${pillBg}"/>
        <text x="${(pillX + pillW / 2).toFixed(1)}" y="${(pillY + 16).toFixed(1)}" text-anchor="middle" fill="${pillFg}" font-family="'Pixelify Sans', monospace" font-size="12.5" font-weight="700">${activePt.pct}%</text>

        ${xAxisHtml}
        ${hitAreas}
      </svg>
    `;
  }

  // 2. Dual Stacked LED Comparison (Laym vs Malina)
  function renderLedComparison(leftVal, leftLabel, rightVal, rightLabel, noteText) {
    const totalBars = 10;
    const leftFilled = Math.round((Math.max(0, Math.min(100, leftVal)) / 100) * totalBars);
    const rightFilled = Math.round((Math.max(0, Math.min(100, rightVal)) / 100) * totalBars);

    function makeStack(filled, colorClass) {
      let html = '<div class="led-stack">';
      for (let i = totalBars - 1; i >= 0; i--) {
        const on = i < filled;
        html += `<div class="led-bar ${on ? colorClass : 'led-off'}"></div>`;
      }
      html += '</div>';
      return html;
    }

    return `
      <div class="led-compare-grid">
        <div class="led-col">
          <div class="led-num">${leftVal}%</div>
          <div class="led-sub">${leftLabel}</div>
          ${makeStack(leftFilled, 'led-lime')}
        </div>
        <div class="led-col">
          <div class="led-num">${rightVal}%</div>
          <div class="led-sub">${rightLabel}</div>
          ${makeStack(rightFilled, 'led-coral')}
        </div>
      </div>
      <div class="ai-note-box">
        <span class="ai-note-ic">${window.PixelIcons.render('bolt', 14)}</span>
        <span>${noteText}</span>
      </div>
    `;
  }

  // 3. Hatched Heatmap in Notiva Colors
  function renderHatchedHeatmap(analytics, t) {
    const firstDayObj = new Date(analytics.year, analytics.month, 1);
    const firstJsDay = firstDayObj.getDay();
    const leadingBlanks = firstJsDay === 0 ? 6 : firstJsDay - 1;

    const cells = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    analytics.daily.forEach((d) => cells.push(d));
    while (cells.length % 7 !== 0) cells.push(null);

    const rowsCount = cells.length / 7;
    let gridRowsHtml = '';

    for (let r = 0; r < rowsCount; r++) {
      let rowCells = `<div class="hm-row-label">H${r + 1}</div>`;
      for (let c = 0; c < 7; c++) {
        const d = cells[r * 7 + c];
        if (!d) {
          rowCells += `<div class="ins-hm-cell hm-blank"></div>`;
        } else {
          let cls = 'hm-hatched';
          if (d.pct >= 75) cls = 'hm-bright';
          else if (d.pct >= 40) cls = 'hm-mid';
          else if (d.done > 0) cls = 'hm-low';
          const isPeak = analytics.bestSingleDay && analytics.bestSingleDay.day === d.day;
          rowCells += `
            <button class="ins-hm-cell ${cls} ${isPeak ? 'hm-peak' : ''} ${d.isToday ? 'hm-today' : ''}"
                    data-jump-schedule-date="${d.dateKey}"
                    title="${d.day}-${t.months[analytics.month]} (${t.weekdaysFull[d.weekday]}): ${d.pct}% (${d.done}/${d.total})">
              <span>${d.day}</span>
            </button>
          `;
        }
      }
      gridRowsHtml += `<div class="ins-hm-row">${rowCells}</div>`;
    }

    const wdHeaders = `<div class="ins-hm-wd-row"><div></div>${t.weekdaysMonFirstShort.map((w) => `<div>${w}</div>`).join('')}</div>`;

    const mStat = analytics.timeOfDayStats.find((x) => x.period === 'morning') || { pct: 0, done: 0 };
    const aStat = analytics.timeOfDayStats.find((x) => x.period === 'afternoon') || { pct: 0, done: 0 };
    const eStat = analytics.timeOfDayStats.find((x) => x.period === 'evening') || { pct: 0, done: 0 };
    const sumDone = Math.max(1, mStat.done + aStat.done + eStat.done);
    const mShare = Math.round((mStat.done / sumDone) * 100);
    const aShare = Math.round((aStat.done / sumDone) * 100);
    const eShare = Math.max(0, 100 - mShare - aShare);

    const bestWdName = analytics.bestWeekday ? t.weekdaysMonFirstFull[analytics.bestWeekday.monIdx] : '—';
    const bestWdPct = analytics.bestWeekday ? analytics.bestWeekday.avgPct : 0;

    return `
      <div class="ins-hm-legend">
        <span><i class="hm-swatch hm-hatched"></i> &lt;40%</span>
        <span><i class="hm-swatch hm-mid"></i> 40-74%</span>
        <span><i class="hm-swatch hm-bright"></i> 75%+</span>
      </div>
      <div class="ins-hm-matrix">
        ${gridRowsHtml}
        ${wdHeaders}
      </div>
      <div class="split-bar-track">
        <div class="split-seg seg-violet" style="width:${aShare || 33}%"></div>
        <div class="split-seg seg-lime" style="width:${mShare || 34}%"></div>
        <div class="split-seg seg-muted" style="width:${eShare || 33}%"></div>
      </div>
      <div class="split-stats-row">
        <div class="split-stat"><div class="split-val">${aShare}%</div><div class="split-lbl">${t.afternoon}</div></div>
        <div class="split-stat"><div class="split-val">${mShare}%</div><div class="split-lbl">${t.morning}</div></div>
        <div class="split-stat"><div class="split-val">${eShare}%</div><div class="split-lbl">${t.evening}</div></div>
      </div>
      <div class="ai-note-box">
        <span class="ai-note-ic">${window.PixelIcons.render('sparkle', 14)}</span>
        <span><b>${t.kpiBestWeekday}:</b> ${bestWdName} (${bestWdPct}%).</span>
      </div>
    `;
  }

  // 4. Segmented Donut in Notiva Palette
  function renderSegmentedDonut(container, segments, centerVal, centerLabel) {
    const dark = isDark();
    const size = 152;
    const cx = size / 2;
    const cy = size / 2;
    const r = 56;
    const stroke = 18;
    const circ = 2 * Math.PI * r;
    const total = segments.reduce((s, x) => s + x.value, 0);
    const gap = segments.length > 1 ? 8 : 0;
    const emptyColor = dark ? '#24242E' : '#E3ECEF';

    let offsetAcc = 0;
    const arcsHtml = total > 0
      ? segments.map((seg) => {
          const frac = seg.value / total;
          const segLen = Math.max(4, frac * circ - gap);
          const dashArray = `${segLen.toFixed(1)} ${(circ - segLen).toFixed(1)}`;
          const dashOffset = (-offsetAcc).toFixed(1);
          offsetAcc += frac * circ;
          return `
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none"
              stroke="${seg.color}" stroke-width="${stroke}" stroke-linecap="butt"
              stroke-dasharray="${dashArray}" stroke-dashoffset="${dashOffset}"
              transform="rotate(-90 ${cx} ${cy})"/>
          `;
        }).join('')
      : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${emptyColor}" stroke-width="${stroke}"/>`;

    container.innerHTML = `
      <div class="seg-donut-wrap">
        <svg viewBox="0 0 ${size} ${size}" class="seg-donut-svg">
          ${arcsHtml}
        </svg>
        <div class="seg-donut-center">
          <div class="seg-donut-val">${centerVal}</div>
          <div class="seg-donut-lbl">${centerLabel}</div>
        </div>
      </div>
    `;
  }

  // 5. 180° Semicircle Gauge in Osmon / Laym / Malina
  function renderSemiArcGauge(container, pct, label) {
    const dark = isDark();
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const totalPills = 15;
    const filledPills = Math.round((clamped / 100) * totalPills);

    const w = 260;
    const h = 158;
    const cx = w / 2;
    const cy = 136;
    const innerR = 74;
    const outerR = 114;

    const inactiveColor = dark ? '#24242E' : '#E3ECEF';
    let pillsSvg = '';
    for (let i = 0; i < totalPills; i++) {
      const angleDeg = 180 - (i / (totalPills - 1)) * 180;
      const rad = (angleDeg * Math.PI) / 180;
      const x1 = cx + innerR * Math.cos(rad);
      const y1 = cy - innerR * Math.sin(rad);
      const x2 = cx + outerR * Math.cos(rad);
      const y2 = cy - outerR * Math.sin(rad);
      const active = i < filledPills;
      const color = !active ? inactiveColor : (i < 5 ? '#D92B6B' : (i < 11 ? '#56CCF2' : '#B8EF43'));
      pillsSvg += `
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
              stroke="${color}" stroke-width="10" stroke-linecap="round"/>
      `;
    }

    container.innerHTML = `
      <div class="semi-gauge-wrap">
        <svg viewBox="0 0 ${w} ${h}" class="semi-gauge-svg">${pillsSvg}</svg>
        <div class="semi-gauge-center">
          <div class="semi-gauge-val">${clamped}%</div>
          <div class="semi-gauge-lbl">${label}</div>
        </div>
      </div>
    `;
  }

  // 6. Weekday Effectiveness Bar Chart
  function renderWeekdayEffectivenessChart(container, analytics, t) {
    const stats = analytics.weekdayStats;
    const bestJsDay = analytics.bestWeekday ? analytics.bestWeekday.jsDay : -1;
    const weakestJsDay = analytics.weakestWeekday && analytics.weakestWeekday.jsDay !== bestJsDay
      ? analytics.weakestWeekday.jsDay
      : -1;

    const bars = stats.map((w) => {
      const isBest = w.jsDay === bestJsDay;
      const isWeak = w.jsDay === weakestJsDay;
      const dayName = t.weekdaysMonFirstFull[w.monIdx];
      const dayShort = t.weekdaysMonFirstShort[w.monIdx];
      const fillClass = isBest ? 'is-best' : (isWeak ? 'is-weak' : '');
      const height = Math.max(w.avgPct > 0 ? 12 : 4, w.avgPct);

      return `
        <div class="weekday-col ${fillClass}">
          <div class="weekday-badge-slot">
            ${isBest ? '<span class="delta-badge badge-laym">#1</span>' : ''}
            ${isWeak ? '<span class="delta-badge badge-malina">LOW</span>' : ''}
          </div>
          <div class="weekday-pct">${w.avgPct}%</div>
          <div class="weekday-bar-track">
            <div class="weekday-bar-fill" style="height:${height}%"></div>
          </div>
          <div class="weekday-short">${dayShort}</div>
          <div class="weekday-full">${dayName}</div>
        </div>
      `;
    }).join('');

    container.innerHTML = `<div class="weekday-chart-grid">${bars}</div>`;
  }

  // 7. Segmented Progress Bar in Notiva Colors
  function renderSegmentedBar(pct) {
    const totalSegs = 10;
    const filledSegs = Math.round((Math.max(0, Math.min(100, pct)) / 100) * totalSegs);
    const tone = pct >= 75 ? '#B8EF43' : (pct >= 45 ? '#56CCF2' : '#C81E5B');
    let html = '<div class="seg-bar">';
    for (let i = 0; i < totalSegs; i++) {
      const active = i < filledSegs;
      html += `<span class="seg-cell ${active ? 'active' : ''}" style="${active ? `background:${tone}` : ''}"></span>`;
    }
    html += '</div>';
    return html;
  }

  window.Charts = {
    renderInsightaLineChart,
    renderLedComparison,
    renderHatchedHeatmap,
    renderSegmentedDonut,
    renderSemiArcGauge,
    renderWeekdayEffectivenessChart,
    renderSegmentedBar
  };
})();
