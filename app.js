/* CommunityConnect — логика интерактивного прототипа
   Чистый JavaScript без библиотек и без серверной части.
   Состояние хранится в объекте state и сбрасывается при перезагрузке. */

(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var SCREEN_NAMES = {
    s00: 'S00 «Вход»',
    s01: 'S01 «Главная»',
    s02: 'S02 «Мои заявки»',
    s03: 'S03 «Категория»',
    s04: 'S04 «Описание»',
    s05: 'S05 «Проверка»',
    s06: 'S06 «Успех»',
    s07: 'S07 «Карточка заявки»',
    s08: 'S08 «Оценка»'
  };

  var STATUS = {
    new: { label: 'Новая', cls: 'chip-info', step: 0 },
    accepted: { label: 'Принята', cls: 'chip-warn', step: 1 },
    in_progress: { label: 'В работе', cls: 'chip-warn', step: 2 },
    done: { label: 'Выполнена', cls: 'chip-ok', step: 3 }
  };

  var TIMELINE = [
    { title: 'Новая', sub: 'Заявка создана и передана в УК' },
    { title: 'Принята', sub: 'Диспетчер УК принял заявку' },
    { title: 'В работе', sub: 'Мастер назначен, работы выполняются' },
    { title: 'Выполнена', sub: 'Работы завершены' }
  ];

  var COMMENTS = {
    new: 'Заявка зарегистрирована. Ожидает рассмотрения диспетчером управляющей компании.',
    accepted: 'Заявка принята диспетчером. Мастер будет назначен в течение 30 минут.',
    in_progress: 'Мастер Игорь Петрович, визит сегодня с 14:00 до 16:00.',
    done: 'Работы выполнены. Пожалуйста, оцените качество обслуживания.'
  };

  var DEFAULT_TIMES = ['сегодня, 09:41', 'сегодня, 09:48', 'сегодня, 10:05', 'сегодня, 14:20'];

  var RATING_LABELS = ['', 'Плохо', 'Так себе', 'Нормально', 'Хорошо', 'Отлично!'];

  function photoSvg(label, from, to) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + from + '"/><stop offset="1" stop-color="' + to + '"/>' +
      '</linearGradient></defs>' +
      '<rect width="200" height="200" fill="url(#g)"/>' +
      '<circle cx="152" cy="46" r="28" fill="rgba(255,255,255,.32)"/>' +
      '<path d="M0 158 Q50 128 100 152 T200 136 V200 H0Z" fill="rgba(255,255,255,.26)"/>' +
      '<text x="14" y="182" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="700" fill="rgba(255,255,255,.95)">' + label + '</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  var PHOTO_LEAK_1 = photoSvg('Фото 1', '#60A5FA', '#2563EB');
  var PHOTO_LEAK_2 = photoSvg('Фото 2', '#93C5FD', '#3B82F6');
  var PHOTO_LAMP_1 = photoSvg('Фото 1', '#FCD34D', '#D97706');

  function initialRequests() {
    return [
      {
        number: '2026-000123',
        category: 'Сантехника',
        title: 'Протечка крана на кухне',
        description: 'Протекает смеситель на кухне, вода капает под мойку. Нужна помощь сантехника.',
        address: 'подъезд 2, этаж 5, кв. 45',
        status: 'in_progress',
        times: ['сегодня, 08:20', 'сегодня, 08:47', 'сегодня, 09:15', null],
        updatedLabel: 'сегодня, 09:15',
        photos: [PHOTO_LEAK_1, PHOTO_LEAK_2],
        rating: 0
      },
      {
        number: '2026-000119',
        category: 'Электрика',
        title: 'Не горит лампа в подъезде',
        description: 'На пятом этаже не горит лампа над лестничной площадкой.',
        address: 'подъезд 2, этаж 5',
        status: 'new',
        times: ['вчера, 19:40', null, null, null],
        updatedLabel: 'вчера, 19:40',
        photos: [PHOTO_LAMP_1],
        rating: 0
      },
      {
        number: '2026-000096',
        category: 'Ремонт подъезда',
        title: 'Щель в оконной раме',
        description: 'В подъезде между 4 и 5 этажом рассохлась оконная рама, дует холодный воздух.',
        address: 'подъезд 2, этаж 4–5',
        status: 'done',
        times: ['08.04, 10:12', '08.04, 10:40', '09.04, 09:00', '12.04, 16:30'],
        updatedLabel: '12.04, 16:30',
        photos: [],
        rating: 5
      }
    ];
  }

  var state = {
    screen: null,
    backStack: [],
    tab: 'active',
    filter: 'all',
    category: null,
    description: '',
    photos: [],
    entrance: '',
    floor: '',
    apartment: '',
    notifyNeighbors: true,
    contact: '+375 (29) 123-45-67',
    currentId: '2026-000123',
    requests: initialRequests(),
    rating: 0,
    tags: {},
    reviewText: '',
    anonymous: false
  };

  var toastTimer = null;

  function currentRequest() {
    for (var i = 0; i < state.requests.length; i++) {
      if (state.requests[i].number === state.currentId) return state.requests[i];
    }
    return state.requests[0];
  }

  function toast(message) {
    var el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ---------------- Навигация ---------------- */

  function go(id, opts) {
    opts = opts || {};
    if (!SCREEN_NAMES[id]) return;
    if (state.screen && state.screen !== id && !opts.noPush) {
      state.backStack.push(state.screen);
    }
    state.screen = id;
    $$('.screen').forEach(function (s) {
      s.classList.toggle('active', s.dataset.screen === id);
    });
    $$('.bottom-nav .nav-item').forEach(function (b) {
      if (b.dataset.nav) b.classList.toggle('active', b.dataset.nav === id);
    });
    var panelScreen = $('#panelScreen');
    if (panelScreen) panelScreen.textContent = SCREEN_NAMES[id];

    if (id === 's02') renderRequests();
    if (id === 's03') renderCategory();
    if (id === 's04') syncFormInputs();
    if (id === 's05') renderSummary();
    if (id === 's06') $('#reqNumber').textContent = '№ ' + (state.lastCreated || '2026-000124');
    if (id === 's07') renderCard();
    if (id === 's08') enterRating();

    var content = $('.screen[data-screen="' + id + '"] .content');
    if (content) content.scrollTop = 0;
    updateDemoPanel();
  }

  function goBack() {
    var prev = state.backStack.pop();
    if (!prev) prev = state.screen === 's03' ? 's02' : (state.screen === 's07' ? 's02' : 's01');
    go(prev, { noPush: true });
  }

  /* ---------------- S02 Мои заявки ---------------- */

  function renderRequests() {
    var active = state.requests.filter(function (r) { return r.status !== 'done'; });
    var done = state.requests.filter(function (r) { return r.status === 'done'; });
    $('#cntActive').textContent = active.length;
    $('#cntDone').textContent = done.length;

    var list = state.tab === 'done' ? done : active;
    if (state.filter !== 'all') {
      list = list.filter(function (r) { return r.category === state.filter; });
    }
    $$('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.tab === state.tab); });
    $$('.filter').forEach(function (f) { f.classList.toggle('active', f.dataset.filter === state.filter); });

    var host = $('#reqList');
    if (!list.length) {
      host.innerHTML = '<div class="req-empty">' + (state.tab === 'done' ? 'Выполненных заявок пока нет' : 'Активных заявок нет') + '</div>';
      return;
    }
    host.innerHTML = list.map(function (r) {
      var st = STATUS[r.status];
      var note = r.rating ? 'Оценено на ' + r.rating + ' из 5' : 'Обновлено: ' + (r.updatedLabel || r.times[0] || '');
      return '<button class="req-card" type="button" data-open="' + r.number + '">' +
        '<div class="req-top"><span class="req-num">Заявка № ' + r.number + '</span><span class="chip ' + st.cls + '">' + st.label + '</span></div>' +
        '<div class="req-title">' + escapeHtml(r.title) + '</div>' +
        '<div class="req-meta">' + escapeHtml(r.category) + ' · ' + escapeHtml(r.address) + '</div>' +
        '<div class="req-foot"><span>' + note + '</span><svg class="ic"><use href="#i-chevron"/></svg></div>' +
        '</button>';
    }).join('');
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------------- S03 Категория ---------------- */

  function renderCategory() {
    $$('#catList .cat-row').forEach(function (row) {
      row.classList.toggle('selected', row.dataset.cat === state.category);
    });
    $('#btnCatNext').disabled = !state.category;
    applyCategoryFilter();
  }

  function applyCategoryFilter() {
    var q = ($('#catSearch').value || '').trim().toLowerCase();
    var visible = 0;
    $$('#catList .cat-row').forEach(function (row) {
      var hay = (row.dataset.cat + ' ' + row.dataset.keys).toLowerCase();
      var show = !q || hay.indexOf(q) !== -1;
      row.hidden = !show;
      if (show) visible++;
    });
    $('#catEmpty').hidden = visible !== 0;
  }

  /* ---------------- S04 Описание ---------------- */

  function syncFormInputs() {
    $('#descInput').value = state.description;
    $('#descCount').textContent = state.description.length;
    $('#inEntrance').value = state.entrance;
    $('#inFloor').value = state.floor;
    $('#inApt').value = state.apartment;
    $('#notifyNeighbors').checked = state.notifyNeighbors;
    renderPhotos();
  }

  function renderPhotos() {
    var grid = $('#photoGrid');
    var html = state.photos.map(function (p, i) {
      return '<div class="photo-item" style="background-image:url(&quot;' + p + '&quot;)">' +
        '<button class="photo-remove" type="button" data-remove-photo="' + i + '" aria-label="Удалить фото">' +
        '<svg class="ic"><use href="#i-close"/></svg></button></div>';
    }).join('');
    if (state.photos.length < 5) {
      html += '<button class="photo-add" type="button" id="btnAddPhoto">' +
        '<svg class="ic"><use href="#i-camera"/></svg><span>Добавить фото</span></button>';
    }
    grid.innerHTML = html;
  }

  function validateDescription() {
    var err = $('#descError');
    var desc = $('#descInput');
    var ent = $('#inEntrance'), flr = $('#inFloor'), apt = $('#inApt');
    [desc, ent, flr, apt].forEach(function (el) { el.classList.remove('error'); });
    var problems = [];
    if (desc.value.trim().length < 10) {
      problems.push('Опишите проблему подробнее: не менее 10 символов.');
      desc.classList.add('error');
    }
    if (!ent.value.trim() || !flr.value.trim() || !apt.value.trim()) {
      problems.push('Укажите подъезд, этаж и квартиру.');
      [ent, flr, apt].forEach(function (el) { if (!el.value.trim()) el.classList.add('error'); });
    }
    if (problems.length) {
      err.textContent = problems.join(' ');
      err.hidden = false;
      var firstError = $('.error');
      if (firstError) firstError.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return false;
    }
    err.hidden = true;
    return true;
  }

  /* ---------------- S05 Проверка ---------------- */

  function formatAddress() {
    return 'подъезд ' + (state.entrance || '—') + ', этаж ' + (state.floor || '—') + ', кв. ' + (state.apartment || '—');
  }

  function renderSummary() {
    $('#sumCat').textContent = state.category || '—';
    $('#sumDesc').textContent = state.description || '—';
    $('#sumAddr').textContent = formatAddress();
    var host = $('#sumPhotos');
    if (state.photos.length) {
      host.innerHTML = state.photos.map(function (p) {
        return '<div class="photo-item sm" style="background-image:url(&quot;' + p + '&quot;)"></div>';
      }).join('');
    } else {
      host.innerHTML = '<span class="sub" style="margin:0;font-size:12.5px">Фотографии не приложены</span>';
    }
  }

  function shortTitle(text) {
    var t = text.trim().replace(/\s+/g, ' ');
    var first = t.split(/[.!?]/)[0];
    if (first.length > 48) {
      first = first.slice(0, 46);
      var cut = first.lastIndexOf(' ');
      if (cut > 20) first = first.slice(0, cut);
      first += '…';
    }
    return first || 'Заявка в управляющую компанию';
  }

  function submitRequest() {
    if (!$('#confirmCheck').checked) {
      toast('Подтвердите достоверность указанных данных');
      return;
    }
    var number = '2026-000124';
    var req = {
      number: number,
      category: state.category || 'Другое',
      title: shortTitle(state.description),
      description: state.description,
      address: formatAddress(),
      status: 'new',
      times: ['сегодня, 09:41', null, null, null],
      updatedLabel: 'сегодня, 09:41',
      photos: state.photos.slice(),
      rating: 0
    };
    state.requests.unshift(req);
    state.currentId = number;
    state.lastCreated = number;
    state.tab = 'active';
    state.filter = 'all';
    toast('Заявка № ' + number + ' отправлена в УК');
    go('s06');
  }

  /* ---------------- S07 Карточка заявки ---------------- */

  function renderCard() {
    var req = currentRequest();
    var st = STATUS[req.status];
    var step = st.step;

    $('#cardTitle').textContent = 'Заявка № ' + req.number;
    var chip = $('#cardChip');
    chip.className = 'chip ' + st.cls;
    chip.textContent = st.label;
    $('#cardUpdated').textContent = 'Обновлено: ' + (req.updatedLabel || req.times[0] || '');
    $('#cardCat').textContent = req.category;
    $('#cardTitleText').textContent = req.title;

    var descBlock = $('#cardDesc');
    descBlock.textContent = req.description || '';
    descBlock.hidden = !req.description;

    var photos = $('#cardPhotos');
    if (req.photos && req.photos.length) {
      photos.hidden = false;
      photos.innerHTML = req.photos.map(function (p) {
        return '<div class="photo-item sm" style="background-image:url(&quot;' + p + '&quot;)"></div>';
      }).join('');
    } else {
      photos.hidden = true;
      photos.innerHTML = '';
    }

    $('#cardAddr').textContent = req.address;
    $('#cardVisit').textContent = step >= 2 ? 'сегодня, 14:00–16:00' : 'уточняется';

    var tl = TIMELINE.map(function (item, i) {
      var cls = 'todo';
      if (i < step || (step === 3 && i === 3)) cls = 'done';
      else if (i === step) cls = 'current';
      var time = req.times[i] ? req.times[i] : (cls === 'todo' ? '—' : '');
      return '<div class="tl-item ' + cls + '">' +
        '<div class="tl-dot"><svg class="ic"><use href="#i-check"/></svg></div>' +
        '<div class="tl-body"><div class="tl-title">' + item.title + '</div><div class="tl-sub">' + item.sub + '</div></div>' +
        '<div class="tl-time">' + time + '</div>' +
        '</div>';
    }).join('');
    $('#timeline').innerHTML = tl;
    $('#ukCommentText').textContent = COMMENTS[req.status];

    var btn = $('#btnRate');
    var hint = $('#rateHint');
    if (req.status !== 'done') {
      btn.disabled = true;
      btn.textContent = 'Оценить работу';
      hint.textContent = 'Оценка станет доступна после выполнения работ';
    } else if (req.rating) {
      btn.disabled = true;
      btn.textContent = 'Оценка: ' + req.rating + ' из 5';
      hint.textContent = 'Спасибо за отзыв! Оценка сохранена.';
    } else {
      btn.disabled = false;
      btn.textContent = 'Оценить работу';
      hint.textContent = 'Работы выполнены — оцените качество обслуживания';
    }
  }

  function updateDemoPanel() {
    var req = currentRequest();
    $$('#demoStatus button').forEach(function (b) {
      b.classList.toggle('active', req && b.dataset.status === req.status);
    });
  }

  function setStatus(status) {
    var req = currentRequest();
    if (!req) return;
    var step = STATUS[status].step;
    req.status = status;
    for (var i = 0; i <= step; i++) {
      if (!req.times[i]) req.times[i] = DEFAULT_TIMES[i];
    }
    for (var j = step + 1; j < 4; j++) req.times[j] = null;
    req.updatedLabel = req.times[step];
    renderCard();
    updateDemoPanel();
    toast('Статус заявки: «' + STATUS[status].label + '»');
  }

  /* ---------------- S08 Оценка ---------------- */

  function enterRating() {
    state.rating = 0;
    state.tags = {};
    state.reviewText = '';
    state.anonymous = false;
    $('#reviewText').value = '';
    $('#reviewCount').textContent = '0';
    $('#anonCheck').checked = false;
    $('#rateReqNum').textContent = '№ ' + currentRequest().number;
    updateStars();
    $$('#tags .tag').forEach(function (t) { t.classList.remove('on'); });
  }

  function setRating(n) {
    state.rating = n;
    updateStars();
  }

  function updateStars() {
    $$('#stars .star').forEach(function (s) {
      s.classList.toggle('on', Number(s.dataset.star) <= state.rating);
    });
    $('#starLabel').textContent = state.rating
      ? RATING_LABELS[state.rating] + ' · ' + state.rating + ' из 5'
      : 'Нажмите на звезду, чтобы оценить работу';
  }

  function sendReview() {
    if (!state.rating) {
      toast('Поставьте оценку от 1 до 5 звёзд');
      return;
    }
    var req = currentRequest();
    req.rating = state.rating;
    req.review = {
      rating: state.rating,
      tags: Object.keys(state.tags).filter(function (k) { return state.tags[k]; }),
      text: $('#reviewText').value.trim(),
      anonymous: $('#anonCheck').checked
    };
    toast('Спасибо! Оценка сохранена');
    state.tab = req.status === 'done' ? 'done' : 'active';
    state.filter = 'all';
    go('s02');
  }

  /* ---------------- Демо-данные для скриншотов ---------------- */

  function prefill() {
    state.category = 'Сантехника';
    state.description = 'Протекает смеситель на кухне, вода капает под мойку. Нужна помощь сантехника.';
    state.photos = [PHOTO_LEAK_1, PHOTO_LEAK_2];
    state.entrance = '2';
    state.floor = '5';
    state.apartment = '45';
  }

  /* ---------------- События ---------------- */

  function bindEvents() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-goto],[data-back],[data-toast],[data-nav],[data-cat],[data-star],[data-tag],[data-status],[data-tab],[data-filter],[data-open],[data-remove-photo],[data-tab]') : null;
      if (!t) return;

      if (t.hasAttribute('data-remove-photo')) {
        var idx = Number(t.getAttribute('data-remove-photo'));
        state.photos.splice(idx, 1);
        renderPhotos();
        return;
      }
      if (t.dataset.open) {
        state.currentId = t.dataset.open;
        go('s07');
        return;
      }
      if (t.dataset.tab) {
        state.tab = t.dataset.tab;
        renderRequests();
        return;
      }
      if (t.dataset.filter) {
        state.filter = t.dataset.filter;
        renderRequests();
        return;
      }
      if (t.dataset.cat) {
        state.category = t.dataset.cat;
        renderCategory();
        return;
      }
      if (t.dataset.star) {
        setRating(Number(t.dataset.star));
        return;
      }
      if (t.dataset.tag) {
        var tag = t.dataset.tag;
        state.tags[tag] = !state.tags[tag];
        t.classList.toggle('on', !!state.tags[tag]);
        return;
      }
      if (t.dataset.status) {
        setStatus(t.dataset.status);
        return;
      }
      if (t.dataset.nav) {
        go(t.dataset.nav);
        return;
      }
      if (t.hasAttribute('data-back')) {
        goBack();
        return;
      }
      if (t.dataset.goto) {
        go(t.dataset.goto);
        if (t.dataset.toast) toast(t.dataset.toast);
        return;
      }
      if (t.dataset.toast) {
        toast(t.dataset.toast);
      }
    });

    $('#loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      go('s01');
    });
    $('#btnSimpleLogin').addEventListener('click', function () { go('s01'); });
    $('#btnRegister').addEventListener('click', function () {
      toast('Регистрация будет реализована в следующих заданиях');
    });

    $('#catSearch').addEventListener('input', applyCategoryFilter);
    $('#btnCatNext').addEventListener('click', function () {
      if (!state.category) return;
      go('s04');
    });

    $('#descInput').addEventListener('input', function () {
      state.description = this.value;
      $('#descCount').textContent = this.value.length;
      this.classList.remove('error');
    });
    ['inEntrance', 'inFloor', 'inApt'].forEach(function (id) {
      $('#' + id).addEventListener('input', function () {
        state[id === 'inEntrance' ? 'entrance' : (id === 'inFloor' ? 'floor' : 'apartment')] = this.value;
        this.classList.remove('error');
      });
    });
    $('#notifyNeighbors').addEventListener('change', function () { state.notifyNeighbors = this.checked; });

    document.addEventListener('click', function (e) {
      var add = e.target.closest ? e.target.closest('#btnAddPhoto') : null;
      if (add) $('#photoInput').click();
    });

    $('#photoInput').addEventListener('change', function () {
      var files = Array.prototype.slice.call(this.files || []);
      var room = 5 - state.photos.length;
      if (files.length > room) {
        toast('Можно приложить не более 5 фотографий');
      }
      files.slice(0, Math.max(room, 0)).forEach(function (file) {
        state.photos.push(URL.createObjectURL(file));
      });
      this.value = '';
      renderPhotos();
    });

    $('#btnDescNext').addEventListener('click', function () {
      state.description = $('#descInput').value.trim();
      state.entrance = $('#inEntrance').value.trim();
      state.floor = $('#inFloor').value.trim();
      state.apartment = $('#inApt').value.trim();
      if (!validateDescription()) return;
      go('s05');
    });
    $('#btnDraft').addEventListener('click', function () {
      toast('Черновик сохранён на устройстве');
    });

    $('#btnSubmit').addEventListener('click', submitRequest);

    $('#btnGoReq').addEventListener('click', function () {
      state.currentId = state.lastCreated || '2026-000124';
      go('s07');
    });

    $('#btnRate').addEventListener('click', function () {
      if (this.disabled) return;
      go('s08');
    });

    $('#reviewText').addEventListener('input', function () {
      $('#reviewCount').textContent = this.value.length;
    });
    $('#anonCheck').addEventListener('change', function () { state.anonymous = this.checked; });
    $('#btnSendReview').addEventListener('click', sendReview);
    $('#btnSkipReview').addEventListener('click', function () {
      toast('Оценка пропущена');
      state.tab = 'active';
      go('s02');
    });

    $('#btnReset').addEventListener('click', function () {
      window.location.href = window.location.pathname;
    });
  }

  /* ---------------- Запуск ---------------- */

  function init() {
    bindEvents();

    var params = new URLSearchParams(window.location.search);
    if (params.get('embed') === '1') document.body.classList.add('embed');
    if (params.get('filled') === '1') prefill();

    var screen = params.get('screen') || 's00';
    if (!SCREEN_NAMES[screen]) screen = 's00';

    if (params.get('status')) {
      var st = params.get('status');
      if (STATUS[st]) {
        var req = currentRequest();
        var step = STATUS[st].step;
        req.status = st;
        for (var i = 0; i <= step; i++) if (!req.times[i]) req.times[i] = DEFAULT_TIMES[i];
        for (var j = step + 1; j < 4; j++) req.times[j] = null;
        req.updatedLabel = req.times[step];
      }
    }

    if (screen === 's08') {
      go('s08', { noPush: true });
      if (params.get('rating')) {
        var r = Number(params.get('rating'));
        if (r >= 1 && r <= 5) setRating(r);
      }
      if (params.get('tags')) {
        params.get('tags').split(',').forEach(function (tag) {
          tag = tag.trim();
          if (!tag) return;
          state.tags[tag] = true;
          $$('#tags .tag').forEach(function (b) { if (b.dataset.tag === tag) b.classList.add('on'); });
        });
      }
      if (params.get('comment')) {
        $('#reviewText').value = params.get('comment');
        $('#reviewCount').textContent = params.get('comment').length;
      }
      if (params.get('anon') === '1') {
        $('#anonCheck').checked = true;
        state.anonymous = true;
      }
      if (params.get('tab') === 'done') state.tab = 'done';
    } else {
      go(screen, { noPush: true });
    }

    if (params.get('tab') === 'done') state.tab = 'done';
    if (params.get('filter')) state.filter = params.get('filter');
    if (screen === 's02') renderRequests();
    updateDemoPanel();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
