(function () {
  var DEFAULT_SCHEDULES = {
    night: [
      { id: 'n1', label: 'Sleep',                 start: '2:30am',  end: '10:00am', cat: 'sleep' },
      { id: 'n2', label: 'Exercise',               start: '10:00am', end: '11:00am', cat: 'exercise' },
      { id: 'n3', label: 'Study',                  start: '11:00am', end: '12:00pm', cat: 'study' },
      { id: 'n4', label: 'Ideation',                start: '12:00pm', end: '1:00pm',  cat: 'ideation' },
      { id: 'n5', label: 'Bath and lunch',          start: '1:00pm',  end: '2:00pm',  cat: 'personal' },
      { id: 'n6', label: 'Your work',               start: '2:00pm',  end: '4:00pm',  cat: 'work' },
      { id: 'n8', label: 'Cycling and freshen up',  start: '4:00pm',  end: '5:30pm',  cat: 'exercise' },
      { id: 'n9', label: 'Office work',             start: '5:30pm',  end: '2:30am',  cat: 'work' }
    ],
    regular: [
      { id: 'r1', label: 'Sleep',                 start: '10:00pm', end: '5:30am',  cat: 'sleep' },
      { id: 'r2', label: 'Exercise',               start: '5:30am',  end: '7:00am',  cat: 'exercise' },
      { id: 'r3', label: 'Help mom',                start: '7:00am',  end: '8:00am',  cat: 'personal' },
      { id: 'r4', label: 'Bath and breakfast',      start: '8:00am',  end: '9:00am',  cat: 'personal' },
      { id: 'r5', label: 'Study',                  start: '9:00am',  end: '10:00am', cat: 'study' },
      { id: 'r6', label: 'Office work',             start: '10:00am', end: '7:00pm',  cat: 'work' },
      { id: 'r7', label: 'Exercise / cycling',      start: '7:00pm',  end: '8:00pm',  cat: 'exercise' },
      { id: 'r8', label: 'Ideation',                start: '8:00pm',  end: '9:00pm',  cat: 'ideation' },
      { id: 'r9', label: 'Your work',               start: '9:00pm',  end: '10:00pm', cat: 'work' }
    ]
  };

  function cloneBlocks(arr) {
    return arr.map(function (b) {
      return { id: b.id, label: b.label, start: b.start, end: b.end, cat: b.cat };
    });
  }

  var SCHEDULES = {
    night: cloneBlocks(DEFAULT_SCHEDULES.night),
    regular: cloneBlocks(DEFAULT_SCHEDULES.regular)
  };

  var DURATIONS = {};

  var state = { shift: 'night', checked: {}, dateISO: null, editMode: false };

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function isoDate(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseTime(str) {
    var m = str.trim().toLowerCase().match(/(\d+):(\d+)(am|pm)/);
    var h = parseInt(m[1], 10), min = parseInt(m[2], 10), ap = m[3];
    if (ap === 'am') { if (h === 12) h = 0; } else { if (h !== 12) h += 12; }
    return h * 60 + min;
  }

  function minutesTo12(mins) {
    mins = ((mins % 1440) + 1440) % 1440;
    var h24 = Math.floor(mins / 60), m = mins % 60;
    var ap = h24 >= 12 ? 'pm' : 'am';
    var h12 = h24 % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + pad(m) + ap;
  }

  function minutesToInputVal(mins) {
    mins = ((mins % 1440) + 1440) % 1440;
    return pad(Math.floor(mins / 60)) + ':' + pad(mins % 60);
  }

  function inputValToMinutes(val) {
    var parts = val.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  Object.keys(DEFAULT_SCHEDULES).forEach(function (shiftKey) {
    DEFAULT_SCHEDULES[shiftKey].forEach(function (b) {
      var s = parseTime(b.start), e = parseTime(b.end);
      DURATIONS[b.id] = ((e - s) + 1440) % 1440;
    });
  });

  function durationLabel(mins) {
    var h = Math.floor(mins / 60), m = mins % 60;
    if (h && m) return h + 'h ' + m + 'm';
    if (h) return h + 'h';
    return m + 'm';
  }

  function findBlock(id) {
    var blocks = SCHEDULES[state.shift];
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i].id === id) return blocks[i];
    }
    return null;
  }

  function polar(cx, cy, r, angleDeg) {
    var a = (angleDeg - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }

  function arcPath(cx, cy, rOuter, rInner, startAngle, endAngle) {
    if (endAngle - startAngle >= 359.9) endAngle = startAngle + 359.9;
    var large = (endAngle - startAngle) <= 180 ? 0 : 1;
    var so = polar(cx, cy, rOuter, endAngle);
    var eo = polar(cx, cy, rOuter, startAngle);
    var si = polar(cx, cy, rInner, startAngle);
    var ei = polar(cx, cy, rInner, endAngle);
    return 'M ' + so.x + ' ' + so.y +
      ' A ' + rOuter + ' ' + rOuter + ' 0 ' + large + ' 0 ' + eo.x + ' ' + eo.y +
      ' L ' + si.x + ' ' + si.y +
      ' A ' + rInner + ' ' + rInner + ' 0 ' + large + ' 1 ' + ei.x + ' ' + ei.y + ' Z';
  }

  function segmentsFor(block) {
    var s = parseTime(block.start), e = parseTime(block.end);
    if (e <= s) {
      return [
        { a1: s / 1440 * 360, a2: 360 },
        { a1: 0, a2: e / 1440 * 360 }
      ];
    }
    return [{ a1: s / 1440 * 360, a2: e / 1440 * 360 }];
  }

  function fmtTime12(str) { return str.replace('am', ' AM').replace('pm', ' PM'); }

  function renderGauge() {
    var svg = document.getElementById('gaugeSvg');
    var cx = 130, cy = 130, rOuter = 118, rInner = 82;
    var blocks = SCHEDULES[state.shift];
    var parts = [];

    parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + ((rOuter + rInner) / 2) +
      '" fill="none" stroke="var(--track-bg)" stroke-width="' + (rOuter - rInner) + '"></circle>');

    blocks.forEach(function (b) {
      var segs = segmentsFor(b);
      var isDone = !!state.checked[b.id];
      segs.forEach(function (seg) {
        var d = arcPath(cx, cy, rOuter, rInner, seg.a1, seg.a2);
        parts.push('<path class="seg ' + (isDone ? 'done' : 'pending') +
          '" data-id="' + b.id + '" d="' + d + '" fill="var(--c-' + b.cat + ')"></path>');
      });
    });

    [0, 6, 12, 18].forEach(function (h) {
      var angle = h / 24 * 360;
      var p = polar(cx, cy, rOuter + 14, angle);
      var label = h === 0 ? '12A' : h === 12 ? '12P' : h < 12 ? h + 'A' : (h - 12) + 'P';
      var anchor = 'middle';
      if (angle > 10 && angle < 170) anchor = 'start';
      if (angle > 190 && angle < 350) anchor = 'end';
      parts.push('<text class="hourlabel" x="' + p.x + '" y="' + (p.y + 3) + '" text-anchor="' + anchor + '">' + label + '</text>');
    });

    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var nowAngle = nowMin / 1440 * 360;
    var p1 = polar(cx, cy, rInner - 6, nowAngle);
    var p2 = polar(cx, cy, rOuter + 6, nowAngle);
    parts.push('<line x1="' + p1.x + '" y1="' + p1.y + '" x2="' + p2.x + '" y2="' + p2.y +
      '" stroke="var(--now-line)" stroke-width="2" stroke-linecap="round"></line>');
    parts.push('<circle cx="' + p2.x + '" cy="' + p2.y + '" r="3" fill="var(--now-line)"></circle>');

    svg.innerHTML = parts.join('');

    svg.querySelectorAll('.seg').forEach(function (el) {
      el.addEventListener('click', function () {
        toggle(el.getAttribute('data-id'));
      });
    });
  }

  function renderList() {
    var wrap = document.getElementById('activityList');
    var blocks = SCHEDULES[state.shift];
    wrap.innerHTML = '';

    if (state.editMode) {
      blocks.forEach(function (b) {
        var row = document.createElement('div');
        row.className = 'row edit-row';
        row.setAttribute('data-id', b.id);
        row.innerHTML =
          '<div class="dot" style="background:var(--c-' + b.cat + ')"></div>' +
          '<div class="row-text">' +
            '<input class="edit-label" type="text" value="' + b.label.replace(/"/g, '&quot;') + '" />' +
            '<div class="edit-time-line">' +
              '<input class="edit-start" type="time" value="' + minutesToInputVal(parseTime(b.start)) + '" />' +
              '<span class="dur-chip">for ' + durationLabel(DURATIONS[b.id]) + ' \u2192 ends ' + fmtTime12(b.end) + '</span>' +
            '</div>' +
          '</div>';
        var labelInput = row.querySelector('.edit-label');
        var startInput = row.querySelector('.edit-start');
        labelInput.addEventListener('click', function (e) { e.stopPropagation(); });
        startInput.addEventListener('click', function (e) { e.stopPropagation(); });
        labelInput.addEventListener('change', function () {
          var block = findBlock(b.id);
          block.label = labelInput.value.trim() || block.label;
          saveScheduleOverride();
          renderList();
        });
        startInput.addEventListener('change', function () {
          if (!startInput.value) return;
          var newStartMins = inputValToMinutes(startInput.value);
          var newEndMins = (newStartMins + DURATIONS[b.id]) % 1440;
          var block = findBlock(b.id);
          block.start = minutesTo12(newStartMins);
          block.end = minutesTo12(newEndMins);
          saveScheduleOverride();
          renderGauge();
          renderList();
        });
        wrap.appendChild(row);
      });
      return;
    }

    blocks.forEach(function (b) {
      var row = document.createElement('div');
      row.className = 'row' + (state.checked[b.id] ? ' done' : '');
      row.setAttribute('data-id', b.id);
      row.innerHTML =
        '<div class="dot" style="background:var(--c-' + b.cat + ')"></div>' +
        '<div class="row-text">' +
          '<div class="row-label">' + b.label + '</div>' +
          '<div class="row-time">' + fmtTime12(b.start) + ' \u2013 ' + fmtTime12(b.end) + '</div>' +
        '</div>' +
        '<div class="check"><svg viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.2 11.7L13 4.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
      row.addEventListener('click', function () { toggle(b.id); });
      wrap.appendChild(row);
    });
  }

  async function saveScheduleOverride() {
    try {
      await window.storage.set('customSchedule:' + state.shift, JSON.stringify(SCHEDULES[state.shift]), false);
    } catch (e) {}
  }

  async function loadScheduleOverride(shiftKey) {
    try {
      var res = await window.storage.get('customSchedule:' + shiftKey, false);
      if (res && res.value) {
        var saved = JSON.parse(res.value);
        var byId = {};
        saved.forEach(function (b) { byId[b.id] = b; });
        SCHEDULES[shiftKey] = DEFAULT_SCHEDULES[shiftKey].map(function (defB) {
          var override = byId[defB.id];
          return {
            id: defB.id,
            cat: defB.cat,
            label: override ? override.label : defB.label,
            start: override ? override.start : defB.start,
            end: override ? override.end : defB.end
          };
        });
      }
    } catch (e) {}
  }

  function updateProgress() {
    var blocks = SCHEDULES[state.shift];
    var done = blocks.filter(function (b) { return state.checked[b.id]; }).length;
    document.getElementById('progressNum').textContent = done + '/' + blocks.length;
  }

  function toggle(id) {
    state.checked[id] = !state.checked[id];
    save();
    renderGauge();
    renderList();
    updateProgress();
    renderWeek();
  }

  function setActiveButtons() {
    document.getElementById('btnNight').classList.toggle('active', state.shift === 'night');
    document.getElementById('btnRegular').classList.toggle('active', state.shift === 'regular');
    document.body.setAttribute('data-theme', state.shift);
  }

  function headerText() {
    var today = new Date();
    var opts = { weekday: 'long', month: 'long', day: 'numeric' };
    document.getElementById('dateDisplay').textContent = today.toLocaleDateString('en-US', opts);
    var label = state.shift === 'night' ? 'Shift 1 \u00b7 Night schedule' : 'Shift 2 \u00b7 Regular schedule';
    document.getElementById('statusLine').textContent = label;
  }

  async function save() {
    try {
      await window.storage.set('tracker:' + state.dateISO, JSON.stringify({
        shift: state.shift,
        checked: state.checked
      }), false);
    } catch (e) {}
  }

  async function loadToday() {
    state.dateISO = isoDate(new Date());
    try {
      var res = await window.storage.get('tracker:' + state.dateISO, false);
      if (res && res.value) {
        var data = JSON.parse(res.value);
        state.shift = data.shift || 'night';
        state.checked = data.checked || {};
      } else {
        var lastShift = 'night';
        try {
          var lr = await window.storage.get('tracker:lastShift', false);
          if (lr && lr.value) lastShift = lr.value;
        } catch (e) {}
        state.shift = lastShift;
        state.checked = {};
      }
    } catch (e) {
      state.shift = 'night';
      state.checked = {};
    }
  }

  async function switchShift(newShift) {
    if (newShift === state.shift) return;
    state.shift = newShift;
    state.checked = {};
    state.editMode = false;
    document.getElementById('editToggleBtn').textContent = 'Edit times';
    document.getElementById('resetScheduleBtn').style.display = 'none';
    try { await window.storage.set('tracker:lastShift', newShift, false); } catch (e) {}
    save();
    fullRender();
  }

  function fullRender() {
    setActiveButtons();
    headerText();
    renderGauge();
    renderList();
    updateProgress();
  }

  async function renderWeek() {
    var strip = document.getElementById('weekStrip');
    strip.innerHTML = '';
    var today = new Date();
    var letters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(today);
      d.setDate(today.getDate() - i);
      var iso = isoDate(d);
      var isToday = iso === state.dateISO;
      var pct = 0;
      if (isToday) {
        var blocks = SCHEDULES[state.shift];
        var done = blocks.filter(function (b) { return state.checked[b.id]; }).length;
        pct = blocks.length ? done / blocks.length : 0;
      } else {
        try {
          var res = await window.storage.get('tracker:' + iso, false);
          if (res && res.value) {
            var data = JSON.parse(res.value);
            var blocksD = SCHEDULES[data.shift] || SCHEDULES.night;
            var checkedD = data.checked || {};
            var doneD = blocksD.filter(function (b) { return checkedD[b.id]; }).length;
            pct = blocksD.length ? doneD / blocksD.length : 0;
          }
        } catch (e) {}
      }
      var cell = document.createElement('div');
      cell.className = 'day-cell';
      var accentColor = state.shift === 'night' ? '#8B9FFF' : '#E8823B';
      cell.innerHTML =
        '<div class="day-letter">' + letters[d.getDay()] + '</div>' +
        '<div class="day-square' + (isToday ? ' is-today' : '') + '" style="background:' +
          (pct > 0 ? accentColor : 'var(--track-bg)') + ';opacity:' + (pct > 0 ? (0.25 + pct * 0.75).toFixed(2) : '1') + '"></div>';
      strip.appendChild(cell);
    }
  }

  async function exportToExcel() {
    var btn = document.getElementById('exportBtn');
    var originalText = btn.textContent;
    btn.textContent = 'Exporting...';
    try {
      var rows = [];
      var seenDates = {};

      var currentBlocks = SCHEDULES[state.shift] || SCHEDULES.night;
      currentBlocks.forEach(function (b) {
        rows.push({
          Date: state.dateISO,
          Shift: state.shift === 'night' ? 'Shift 1 - Night' : 'Shift 2 - Regular',
          Activity: b.label,
          Start: fmtTime12(b.start),
          End: fmtTime12(b.end),
          Completed: state.checked[b.id] ? 'Yes' : 'No'
        });
      });
      seenDates[state.dateISO] = true;

      var storageWorks = typeof window.storage !== 'undefined' && window.storage;
      if (storageWorks) {
        try {
          var keys = [];
          var listRes = await window.storage.list('tracker:', false);
          keys = (listRes && listRes.keys) ? listRes.keys : [];
          keys = keys.filter(function (k) { return k !== 'tracker:lastShift'; });
          keys.sort();

          for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            var dateISO = key.replace('tracker:', '');
            if (seenDates[dateISO]) continue;
            try {
              var res = await window.storage.get(key, false);
              if (!res || !res.value) continue;
              var data = JSON.parse(res.value);
              var shiftKey = data.shift || 'night';
              var blocks = SCHEDULES[shiftKey] || SCHEDULES.night;
              var checkedMap = data.checked || {};
              blocks.forEach(function (b) {
                rows.push({
                  Date: dateISO,
                  Shift: shiftKey === 'night' ? 'Shift 1 - Night' : 'Shift 2 - Regular',
                  Activity: b.label,
                  Start: fmtTime12(b.start),
                  End: fmtTime12(b.end),
                  Completed: checkedMap[b.id] ? 'Yes' : 'No'
                });
              });
              seenDates[dateISO] = true;
            } catch (e) {}
          }
        } catch (e) {}
      }

      rows.sort(function (a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; });

      var ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 24 }, { wch: 10 }, { wch: 10 }, { wch: 10 }];
      var wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Tracker');
      XLSX.writeFile(wb, 'daily_shift_tracker_' + new Date().toISOString().split('T')[0] + '_' + new Date().toTimeString().slice(0, 8).replace(/:/g, '-') + '.xlsx');
      btn.textContent = 'Downloaded';
    } catch (e) {
      btn.textContent = 'Export failed';
    }
    setTimeout(function () { btn.textContent = originalText; }, 1800);
  }

  document.getElementById('editToggleBtn').addEventListener('click', function () {
    state.editMode = !state.editMode;
    this.textContent = state.editMode ? 'Done editing' : 'Edit times';
    document.getElementById('resetScheduleBtn').style.display = state.editMode ? '' : 'none';
    renderList();
  });

  document.getElementById('resetScheduleBtn').addEventListener('click', async function () {
    SCHEDULES[state.shift] = cloneBlocks(DEFAULT_SCHEDULES[state.shift]);
    try { await window.storage.delete('customSchedule:' + state.shift, false); } catch (e) {}
    renderGauge();
    renderList();
    updateProgress();
  });

  document.getElementById('exportBtn').addEventListener('click', exportToExcel);

  document.getElementById('btnNight').addEventListener('click', function () { switchShift('night'); renderWeek(); });
  document.getElementById('btnRegular').addEventListener('click', function () { switchShift('regular'); renderWeek(); });
  document.getElementById('resetBtn').addEventListener('click', function () {
    state.checked = {};
    save();
    renderGauge();
    renderList();
    updateProgress();
    renderWeek();
  });

  (async function init() {
    await loadScheduleOverride('night');
    await loadScheduleOverride('regular');
    await loadToday();
    fullRender();
    save();
    renderWeek();
  })();
})();