/* IS1256 — SQL and Relational Algebra: page behaviour.
   Language toggle, sidebar, reading bar, and a real SQLite engine (sql.js)
   that runs every SQL panel in the browser. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var AR = {
    notrun: ['Not run yet. Press Run to execute this on the sandbox data.',
             'لم يُشغّل بعد. اضغط شغّل لتنفيذه على بيانات المتجر.'],
    running: ['Running…', 'جارٍ التشغيل…'],
    ran: ['Ran in your browser', 'تم التشغيل في متصفحك'],
    rows: ['rows', 'صفوف'],
    row: ['row', 'صف'],
    noRows: ['0 rows', '٠ صفوف'],
    err: ['SQLite error', 'خطأ من SQLite'],
    copied: ['Copied', 'تم النسخ'],
    loading: ['Starting the database…', 'جارٍ تشغيل قاعدة البيانات…'],
    ready: ['Database ready', 'قاعدة البيانات جاهزة'],
    changed: ['statement done', 'تم التنفيذ'],
    reset: ['Data reset', 'تمت إعادة البيانات'],
    live: ['run just now, in your browser', 'تشغيل الآن في متصفحك'],
    edit: ['Edit', 'عدّل'],
    editDone: ['Done', 'تم'],
    run: ['Run', 'شغّل'],
    copy: ['Copy', 'انسخ']
  };
  function t(k) { return doc.dataset.ar === 'off' ? AR[k][0] : AR[k][0]; }
  function bi(k) {
    return '<span class="en">' + AR[k][0] + '</span><span class="ar" lang="ar" dir="rtl">' + AR[k][1] + '</span>';
  }

  /* ---------------------------------------------------------------- language */
  var stored = null;
  try { stored = localStorage.getItem('sql-ra-lang'); } catch (e) { }
  if (stored === 'off') doc.dataset.ar = 'off';
  var langBtn = document.getElementById('langBtn');
  function paintLang() {
    var on = doc.dataset.ar !== 'off';
    if (langBtn) langBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if (langBtn) {
    paintLang();
    langBtn.addEventListener('click', function () {
      var on = doc.dataset.ar !== 'off';
      doc.dataset.ar = on ? 'off' : 'on';
      try { localStorage.setItem('sql-ra-lang', on ? 'off' : 'on'); } catch (e) { }
      paintLang();
    });
  }

  /* ---------------------------------------------------------------- sidebar */
  var menuBtn = document.getElementById('menuBtn');
  var scrim = document.getElementById('scrim');
  function closeNav() {
    document.body.classList.remove('nav-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    if (scrim) scrim.hidden = true;
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (scrim) scrim.hidden = !open;
    });
  }
  if (scrim) scrim.addEventListener('click', closeNav);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });

  /* ---------------------------------------------------------------- readbar */
  var readbar = document.getElementById('readbar');
  function onScroll() {
    if (!readbar) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    readbar.style.width = (h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0) + '%';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function openTarget(id) {
    var el = document.getElementById(id);
    while (el) {
      if (el.tagName === 'DETAILS') el.open = true;
      el = el.parentElement;
    }
  }
  window.addEventListener('hashchange', function () {
    if (location.hash.length > 1) openTarget(location.hash.slice(1));
  });
  if (location.hash.length > 1) setTimeout(function () { openTarget(location.hash.slice(1)); }, 60);

  /* ---------------------------------------------------------------- the engine */
  var SQL = null, db = null, seed = '', ready = null;

  function loadSeed() {
    if (seed) return Promise.resolve(seed);
    return Promise.all([
      fetch('company.sql').then(function (r) { return r.text(); }),
      fetch('hr.sql').then(function (r) { return r.text(); })
    ]).then(function (parts) { seed = parts.join('\n'); return seed; });
  }

  function newDb() {
    return loadSeed().then(function (sql) {
      if (!SQL) return window.initSqlJs({ locateFile: function () { return 'sql-wasm.wasm'; } })
        .then(function (lib) { SQL = lib; return newDb(); });
      db = new SQL.Database();
      db.run('PRAGMA foreign_keys=OFF;');
      db.run(sql);
      db.run('PRAGMA foreign_keys=ON;');
      return db;
    });
  }

  function readyDb() {
    if (!ready) ready = newDb();
    return ready;
  }

  function resetDb() {
    ready = newDb();
    return ready;
  }

  /* run a SQL string: returns {sets:[{columns,values}], changes:n} */
  function runSql(sql) {
    return readyDb().then(function (d) {
      var sets = d.exec(sql);
      var changes = d.getRowsModified();
      return { sets: sets, changes: changes };
    });
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function tableHtml(res) {
    if (!res.sets.length) return '';
    var out = '';
    res.sets.forEach(function (set) {
      if (!set.columns.length) return;
      out += '<div class="table-wrap"><table class="tbl"><thead><tr>';
      set.columns.forEach(function (c) { out += '<th>' + esc(c) + '</th>'; });
      out += '</tr></thead><tbody>';
      if (!set.values.length) {
        out += '<tr><td colspan="' + set.columns.length + '" class="nullv">(no rows)</td></tr>';
      }
      set.values.forEach(function (row) {
        out += '<tr>';
        row.forEach(function (v) {
          if (v === null || v === undefined) { out += '<td class="nullv">NULL</td>'; }
          else if (typeof v === 'number') { out += '<td class="num">' + v + '</td>'; }
          else { out += '<td>' + esc(v) + '</td>'; }
        });
        out += '</tr>';
      });
      out += '</tbody></table></div>';
    });
    return out;
  }

  function countRows(res) {
    var n = 0;
    res.sets.forEach(function (s) { n += s.values.length; });
    return n;
  }

  function plainText(res) {
    if (!res.sets.length) return '';
    return res.sets.map(function (s) {
      if (!s.columns.length) return '';
      var widths = s.columns.map(function (c, i) {
        var w = String(c).length;
        s.values.forEach(function (r) { w = Math.max(w, String(r[i] === null ? 'NULL' : r[i]).length); });
        return Math.min(w, 30);
      });
      var line = function (cells) {
        return cells.map(function (c, i) {
          var v = c === null || c === undefined ? 'NULL' : String(c);
          if (v.length > widths[i]) v = v.slice(0, widths[i] - 1) + '\u2026';
          return v + ' '.repeat(Math.max(0, widths[i] - v.length));
        }).join('  ').replace(/\s+$/, '');
      };
      return line(s.columns) + '\n' + widths.map(function (w) { return '-'.repeat(w); }).join('  ') + '\n' +
        s.values.map(function (r) { return line(r); }).join('\n');
    }).join('\n\n');
  }

  /* ---------------------------------------------------------------- panels */
  var panelQueue = Promise.resolve();
  function enqueue(fn) {
    var next = panelQueue.then(fn, fn);
    panelQueue = next.catch(function () { });
    return next;
  }

  function sourceOf(cb) {
    var ta = cb.querySelector('.cb-edit');
    if (ta) return ta.value;
    var code = cb.querySelector('.cb-code');
    return code ? code.textContent : '';
  }

  function panelRun(cb) {
    var status = cb.querySelector('.cb-status');
    var src = sourceOf(cb);
    var live = cb.querySelector('.out.live');
    if (live) live.remove();
    if (status) { status.classList.remove('is-err'); status.classList.add('is-busy'); status.innerHTML = '<span class="dot"></span>' + bi('running'); }
    return enqueue(function () {
      return runSql(src).then(function (res) {
        var n = countRows(res);
        var html = '<div class="out live"><div class="out-head"><span class="out-title">' + bi('ran') +
          '</span><span class="out-badge yours">' + n + ' ' + (n === 1 ? AR.row[0] : AR.rows[0]) + '</span></div>' +
          (res.sets.length ? tableHtml(res) : '<pre class="out-body run">' + (res.changes ? res.changes + ' ' + AR.changed[0] : 'OK') + '</pre>') +
          '</div>';
        cb.insertAdjacentHTML('beforeend', html);
        if (status) { status.classList.remove('is-busy'); status.innerHTML = '<span class="dot"></span><span class="en">' + AR.ran[0] + ' · ' + n + ' ' + (n === 1 ? 'row' : 'rows') + '</span><span class="ar" lang="ar" dir="rtl">' + AR.ran[1] + ' · ' + n + '</span>'; }
        return res;
      }).catch(function (err) {
        var msg = (err && err.message) || String(err);
        cb.insertAdjacentHTML('beforeend', '<div class="out live"><div class="out-head"><span class="out-title" style="color:var(--danger)">' + bi('err') + '</span></div><pre class="out-body run is-err">' + esc(msg) + '</pre></div>');
        if (status) { status.classList.remove('is-busy'); status.classList.add('is-err'); status.innerHTML = '<span class="dot"></span>' + esc(msg); }
        throw err;
      });
    });
  }

  document.querySelectorAll('.cb').forEach(function (cb) {
    var runBtn = cb.querySelector('[data-act="run"]');
    var copyBtn = cb.querySelector('[data-act="copy"]');
    var editBtn = cb.querySelector('[data-act="edit"]');
    if (runBtn) runBtn.addEventListener('click', function () { panelRun(cb).catch(function () { }); });
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var src = sourceOf(cb);
      var done = function () {
        var old = copyBtn.innerHTML;
        copyBtn.textContent = t('copied');
        setTimeout(function () { copyBtn.innerHTML = old; }, 1200);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(src).then(done, done);
      else done();
    });
    if (editBtn) editBtn.addEventListener('click', function () {
      var code = cb.querySelector('.cb-code');
      if (!code) {
        var ta0 = cb.querySelector('.cb-edit');
        if (ta0) {
          var pre = document.createElement('pre');
          pre.className = 'cb-code';
          pre.setAttribute('tabindex', '0');
          pre.textContent = ta0.value;
          ta0.replaceWith(pre);
          editBtn.textContent = t('edit');
        }
        return;
      }
      var ta = document.createElement('textarea');
      ta.className = 'cb-edit';
      ta.spellcheck = false;
      ta.value = code.textContent;
      code.replaceWith(ta);
      editBtn.textContent = t('editDone');
      ta.focus();
    });
  });

  /* relation figures: the SQL that produced the table can be run again */
  document.querySelectorAll('.rel-sql').forEach(function (det) {
    var code = det.querySelector('.cb-code');
    var fig = det.closest('.rel');
    if (!code || !fig) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cbtn run small';
    btn.style.margin = '0 13px 11px';
    btn.innerHTML = bi('run');
    det.appendChild(btn);
    btn.addEventListener('click', function () {
      var body = fig.querySelector('.rel-body');
      btn.disabled = true;
      runSql(code.textContent).then(function (res) {
        body.innerHTML = tableHtml(res) || '<pre class="out-body run">OK</pre>';
        var foot = fig.querySelector('.rel-foot');
        if (foot) {
          var n = countRows(res);
          foot.innerHTML = '<span class="rows">' + n + ' ' + (n === 1 ? AR.row[0] : AR.rows[0]) + '</span>' + bi('live');
        }
      }).catch(function (err) {
        body.innerHTML = '<pre class="out-body run is-err">' + esc((err && err.message) || String(err)) + '</pre>';
      }).then(function () { btn.disabled = false; });
    });
  });

  /* ---------------------------------------------------------------- sandbox */
  var sbSql = document.getElementById('sbSql');
  var sbRes = document.getElementById('sbRes');
  var sbHead = document.getElementById('sbHead');
  var sbRun = document.getElementById('sbRun');

  function sbSay(kind, html) {
    if (!sbHead) return;
    sbHead.className = 'sb-out-head' + (kind === 'err' ? ' is-err' : '') + (kind === 'busy' ? ' is-busy' : '');
    sbHead.innerHTML = '<span class="dot"></span>' + html;
  }

  function sbGo() {
    if (!sbSql || !sbRes) return Promise.resolve();
    var src = sbSql.value;
    sbSay('busy', bi('running'));
    return enqueue(function () {
      return runSql(src).then(function (res) {
        var n = countRows(res);
        sbRes.innerHTML = tableHtml(res) || '<pre>' + (res.changes ? res.changes + ' ' + AR.changed[0] : 'OK') + '</pre>';
        sbSay('ok', '<span class="en">' + AR.ran[0] + ' · ' + n + ' ' + (n === 1 ? 'row' : 'rows') + '</span><span class="ar" lang="ar" dir="rtl">' + AR.ran[1] + ' · ' + n + '</span>');
        return res;
      }).catch(function (err) {
        var msg = (err && err.message) || String(err);
        sbRes.innerHTML = '<pre style="color:var(--danger)">' + esc(msg) + '</pre>';
        sbSay('err', esc(msg));
        throw err;
      });
    });
  }

  if (sbRun) sbRun.addEventListener('click', function () { sbGo().catch(function () { }); });
  if (sbSql) sbSql.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sbGo().catch(function () { }); }
    if (e.key === 'Tab') {
      e.preventDefault();
      var s = this.selectionStart, en = this.selectionEnd;
      this.value = this.value.slice(0, s) + '  ' + this.value.slice(en);
      this.selectionStart = this.selectionEnd = s + 2;
    }
  });
  document.querySelectorAll('#sbChips button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!sbSql) return;
      sbSql.value = b.getAttribute('data-sql');
      sbGo().catch(function () { });
      sbSql.focus();
    });
  });
  var sbReset = document.getElementById('sbReset');
  if (sbReset) sbReset.addEventListener('click', function () {
    sbSay('busy', bi('loading'));
    resetDb().then(function () {
      sbSay('ok', bi('reset'));
      sbRes.innerHTML = '';
    });
  });

  /* topbar reset: puts the seed data back on any page */
  var resetBtn = document.getElementById('resetBtn');
  if (resetBtn) resetBtn.addEventListener('click', function () {
    resetDb().then(function () {
      document.querySelectorAll('.out.live').forEach(function (o) { o.remove(); });
      document.querySelectorAll('.cb-status').forEach(function (s) {
        s.classList.remove('is-err', 'is-busy');
        s.innerHTML = '<span class="dot"></span>' + bi('notrun');
      });
      resetBtn.classList.add('flash');
      setTimeout(function () { resetBtn.classList.remove('flash'); }, 900);
    });
  });

  /* ---------------------------------------------------------------- warm up */
  if (document.querySelector('.cb, .rel, #sbSql')) {
    readyDb().then(function () {
      document.querySelectorAll('.cb-status').forEach(function (s) {
        if (!s.dataset.touched) s.innerHTML = '<span class="dot"></span>' + bi('notrun');
      });
      document.body.dataset.db = 'ready';
    }).catch(function (err) {
      document.body.dataset.db = 'error';
      document.querySelectorAll('.cb-status').forEach(function (s) {
        s.classList.add('is-err');
        s.innerHTML = '<span class="dot"></span>' + esc((err && err.message) || 'engine failed');
      });
    });
  }

  /* ?run=all — used for the verification screenshots: press every Run button */
  if (/[?&]run=all/.test(location.search)) {
    readyDb().then(function () {
      var btns = Array.prototype.slice.call(document.querySelectorAll('.cbtn.run'));
      return btns.reduce(function (p, b) {
        return p.then(function () {
          return new Promise(function (res) {
            b.click();
            setTimeout(res, 450);
          });
        });
      }, Promise.resolve());
    }).then(function () {
      document.title = document.title + ' [ran]';
    });
  }
})();
