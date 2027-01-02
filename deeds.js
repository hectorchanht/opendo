// OpenDo deeds: the template canon, today's deed, the record (on this device, and on the account once signed in),
// and the language switch.
// Add a template: one entry in DEEDS, and its id in functions/api/[[path]].js. {who} is the personal part; `any` stands in while it is empty.
// `msg` is a ready message to copy, for deeds that go to a person. `[…]` is the part only the visitor can write.
(function () {
  'use strict';

  var DEEDS = {
    teach: {
      en: { title: 'Teach what you learned', deed: 'Teach {who} one thing you learned today. Teaching is the highest deed.', any: 'one person', ask: 'Who will you teach?',
        msg: 'Hi{name}! I learned something today and want to pass it on: […]' },
      zh: { title: '教人一件事', deed: '把今天學到的一件事，教給{who}。教學相長，教人是最高的行動。', any: '一個人', ask: '你會教誰？',
        msg: '{name}你好！我今天學到一件事，想與你分享：［…］' }
    },
    thank: {
      en: { title: 'Say a real thank-you', deed: 'Send {who} a thank-you that names one thing they did for you.', any: 'someone', ask: 'Who will you thank?',
        msg: 'Hi{name}! I was thinking about the time you […]. It helped me. Thank you.' },
      zh: { title: '認真說一聲多謝', deed: '向{who}道謝，並說出對方為你做過的一件事。', any: '一個人', ask: '你想多謝誰？',
        msg: '{name}你好！想起你那次［…］，幫了我很多，多謝你。' }
    },
    listen: {
      en: { title: 'Ask, then listen', deed: 'Ask {who} how they are, then listen without trying to fix anything.', any: 'someone', ask: 'Who will you ask?',
        msg: 'Hi{name}! How have you been, really? I have time to listen.' },
      zh: { title: '問候，然後聆聽', deed: '問候{who}的近況，然後聆聽，不急於提出解決方法。', any: '一個人', ask: '你會問候誰？',
        msg: '{name}你好！最近過得怎樣？我有時間，想聽你說說。' }
    },
    share: {
      en: { title: 'Pass on something useful', deed: 'Send {who} one thing that helped you, with one line on why.', any: 'someone', ask: 'Who could use it?',
        msg: 'Hi{name}! This helped me, and I think it could help you too: […]. Why: […]' },
      zh: { title: '分享有用的東西', deed: '把一件對你有幫助的東西傳給{who}，並用一句話說明原因。', any: '一個人', ask: '誰會用得着？',
        msg: '{name}你好！這個幫到我，相信對你也有用：［…］。原因是：［…］' }
    },
    make: {
      en: { title: 'Make a first version', deed: 'Spend 15 minutes making a rough first version of {who}.', any: 'one small thing', ask: 'What will you make?' },
      zh: { title: '做出第一版', deed: '用 15 分鐘，做出{who}的粗略第一版。', any: '一件小東西', ask: '你會做甚麼？' }
    },
    fix: {
      en: { title: 'Fix a shared thing', deed: 'Fix {who} that other people use too.', any: 'one small thing', ask: 'What will you fix?' },
      zh: { title: '修好共用的東西', deed: '修好{who}，讓其他使用的人也受惠。', any: '一件小東西', ask: '你會修好甚麼？' }
    }
  };

  var UI = {
    en: { toggle: '繁中', record: 'I did it: record my deed', recorded: 'Recorded today', lit: 'Recorded. Its point is lit in your record below.', copied: 'Copied. Fill in the […] parts, then send it yourself.',
      copyFailed: 'Your browser did not copy it. Select the message above and copy it by hand.',
      saveFailed: 'We could not save this deed. Allow site storage in your browser, then record it again.',
      count: function (n) { return n + (n === 1 ? ' deed' : ' deeds') + ' recorded on this device.'; },
      times: function (n) { return n ? n === 1 ? 'Once' : n + ' times' : 'Not yet'; },
      countAccount: function (n, earlier) { return n + (n === 1 ? ' deed' : ' deeds') + ' on your account.' + (earlier ? ' ' + earlier + ' earlier, counted on this device only.' : ''); },
      sentTo: function (email) { return 'We sent a code to ' + email + '. Type it here, or open the link in that email on this device.'; },
      signedInAs: function (email) { return 'Signed in as ' + email + '. Your deeds are on your account. The names you type stay on this device.'; },
      signedIn: 'Signed in. The deeds from this device are on your account.', signedOut: 'Signed out. This device keeps the deeds you recorded on it.',
      errors: { 'invalid-email': 'This email address does not look right. Check it and try again.', 'rate-limited': 'Too many tries. Wait 10 minutes, then try again.',
        'invalid': 'Type the 6 digits from the email.', 'invalid-code': 'That code did not work. Check it, or ask for a new one.', 'too-many-attempts': 'That code no longer works. Ask for a new one.',
        'invalid-token': 'This sign-in link has expired or was used already. Ask for a new one below.', other: 'We could not reach your account. Your deeds are safe on this device. Try again soon.' } },
    zh: { toggle: 'EN', record: '我做到了：記錄這件事', recorded: '今天已記錄', lit: '已記錄。下方「你的記錄」已亮起這一點。', copied: '已複製。填好［…］後，親自傳送。',
      copyFailed: '瀏覽器未能複製。請選取上面的訊息，自行複製。',
      saveFailed: '未能儲存。請在瀏覽器允許網站儲存資料，然後再記錄一次。',
      count: function (n) { return '此裝置已記錄 ' + n + ' 件好事。'; },
      times: function (n) { return n ? n + ' 次' : '未做'; },
      countAccount: function (n, earlier) { return '帳戶已記錄 ' + n + ' 件好事。' + (earlier ? '另有較早的 ' + earlier + ' 件，只計於此裝置。' : ''); },
      sentTo: function (email) { return '驗證碼已寄往 ' + email + '。請在此輸入，或在此裝置開啟電郵內的連結。'; },
      signedInAs: function (email) { return '已登入：' + email + '。你的行動記錄存於帳戶，你輸入的名字只留在此裝置。'; },
      signedIn: '已登入。此裝置的記錄已加入你的帳戶。', signedOut: '已登出。此裝置仍保留在此記錄的行動。',
      errors: { 'invalid-email': '電郵地址似乎有誤，請檢查後再試。', 'rate-limited': '嘗試次數過多，請於 10 分鐘後再試。',
        'invalid': '請輸入電郵內的 6 位數字。', 'invalid-code': '驗證碼不正確。請再檢查，或索取新的驗證碼。', 'too-many-attempts': '此驗證碼已失效，請索取新的驗證碼。',
        'invalid-token': '此登入連結已過期或已使用，請在下方索取新的連結。', other: '暫時未能連接你的帳戶。你的記錄仍安全存於此裝置，請稍後再試。' } }
  };

  var $ = function (id) { return document.getElementById(id); };
  var has = function (id) { return Object.prototype.hasOwnProperty.call(DEEDS, id); };

  // Storage can be blocked or damaged: reads fall back, writes report whether they worked.
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } }
  function readJson(key) { try { return JSON.parse(read(key)); } catch (e) { return null; } }

  function dayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function readLog() {
    var log = readJson('opendo-log');
    return Array.isArray(log) ? log.filter(function (d) { return d && has(d.id) && typeof d.day === 'string'; }) : [];
  }
  // `opendo-deeds` is the plain count kept before templates existed. It is read, never written again.
  function earlierCount() { var n = Number(read('opendo-deeds')); return Number.isSafeInteger(n) && n > 0 ? n : 0; }

  var lang = 'en', day, id, who, note = '';
  // The account owns the signed-in record. It is held in memory only, so nothing of it is left behind on a shared device.
  // `ready` is false while sign-in is not switched on, or cannot be reached: the page then works from the device alone.
  var ready = false, account = null, mailedTo = '', accountNote = '';
  var token = ''; // from an opened sign-in link, until the visitor decides

  function key(d) { return d.day + ' ' + d.id; }
  // The deeds to show. Signed in: the account's, with the name from this device, and those not sent yet.
  function record() {
    var log = readLog();
    if (!account) return log;
    var shown = new Map(account.deeds.filter(function (d) { return has(d.id); }).map(function (d) { return [key(d), d]; }));
    log.forEach(function (d) { if (!d.acct || (d.acct === account.id && shown.has(key(d)))) shown.set(key(d), d); });
    return Array.from(shown.values()).sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : 0; });
  }
  var english = new Map();

  function load() {
    var params = new URLSearchParams(location.search);
    var saved = readJson('opendo-today');
    var linked = params.get('deed') || (history.state && history.state.deed);
    day = dayKey();
    var today = saved && saved.day === day && has(saved.id) ? saved : { id: 'teach', who: '' };
    id = linked && has(linked) ? linked : today.id;
    who = id === today.id && typeof today.who === 'string' ? today.who : '';
    lang = /^zh/.test(params.get('lang') || read('dawn-lang') || '') ? 'zh' : 'en';
    if (params.get('lang') === 'en') lang = 'en';
    note = '';
  }
  function saveToday() { write('opendo-today', JSON.stringify({ day: day, id: id, who: who })); }
  function setUrl(key, value, push) {
    var url = new URL(location.href);
    url.searchParams.set(key, value);
    history[push ? 'pushState' : 'replaceState']({ deed: id }, '', url);
  }
  function track(event) { if (window.DA) window.DA.track(event, { deed_id: id }); } // the id only, never the name

  function sentence(deedId, name) {
    var t = DEEDS[deedId][lang];
    return t.deed.replace('{who}', function () { return name.trim() || t.any; });
  }
  function message() {
    var name = who.trim();
    return DEEDS[id][lang].msg.replace('{name}', function () { return name && lang === 'en' ? ' ' + name : name; });
  }

  function render() {
    var ui = UI[lang], t = DEEDS[id][lang], log = record(), earlier = earlierCount(), total = earlier + log.length;
    var done = log.some(function (d) { return d.day === day && d.id === id; });

    document.documentElement.lang = lang === 'zh' ? 'zh-Hant-HK' : 'en';
    document.querySelectorAll('[data-zh]').forEach(function (el) {
      if (!english.has(el)) english.set(el, el.textContent);
      el.textContent = lang === 'zh' ? el.getAttribute('data-zh') : english.get(el);
    });
    $('langBtn').textContent = ui.toggle;

    $('deed').textContent = sentence(id, who);
    $('deedAsk').textContent = t.ask;
    $('deedWho').placeholder = t.any;
    if ($('deedWho').value !== who) $('deedWho').value = who;
    $('deedMsgBox').hidden = !t.msg;
    if (t.msg) $('deedMsg').textContent = message();
    $('deedBtn').textContent = done ? ui.recorded : ui.record;
    $('deedBtn').disabled = done;
    $('deedNote').textContent = note ? ui[note] : '';
    $('deedCount').textContent = !total ? '' : account ? ui.countAccount(log.length, earlier) : ui.count(total);

    document.querySelectorAll('[data-deed]').forEach(function (b) {
      b.querySelector('span').textContent = DEEDS[b.dataset.deed][lang].title;
      b.setAttribute('aria-pressed', String(b.dataset.deed === id));
    });
    // Show-back: a point is lit by the record alone. Before templates existed, every deed was `teach`.
    $('deedMap').querySelectorAll('[data-point]').forEach(function (li) {
      var point = li.dataset.point;
      var n = log.filter(function (d) { return d.id === point; }).length + (point === 'teach' ? earlier : 0);
      li.dataset.lit = String(n > 0);
      li.querySelector('b').textContent = DEEDS[point][lang].title;
      li.querySelector('small').textContent = ui.times(n);
    });
    var date = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-HK' : 'en', { month: 'short', day: 'numeric' });
    $('deedLog').replaceChildren.apply($('deedLog'), log.slice(-5).reverse().map(function (d) {
      var li = document.createElement('li');
      li.textContent = date.format(new Date(d.day + 'T12:00:00')) + (lang === 'zh' ? '：' : ': ') + sentence(d.id, String(d.who || ''));
      return li;
    }));

    document.querySelectorAll('[data-account]').forEach(function (el) { el.hidden = (el.dataset.account === 'on') !== ready; });
    $('deviceOnly').hidden = !!account;
    $('linkOpened').hidden = !!account || !token;
    $('linkForm').hidden = !!account || !!mailedTo || !!token;
    $('codeForm').hidden = !!account || !mailedTo || !!token;
    $('signedIn').hidden = !account;
    $('sentTo').textContent = mailedTo ? ui.sentTo(mailedTo) : '';
    $('signedInAs').textContent = account ? ui.signedInAs(account.email) : '';
    $('accountNote').textContent = accountNote && (ui[accountNote] || ui.errors[accountNote] || ui.errors.other);
  }

  function api(path, body) {
    var options = body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
    return fetch('/api/' + path, options).then(function (res) {
      return res.json().then(function (data) { if (!res.ok) throw data.err; return data; });
    });
  }
  function adopt(data) {
    ready = data.ready;
    account = data.user && { id: data.user.id, email: data.user.email, deeds: data.deeds };
    render();
  }
  // Send the deeds this device has not handed to an account yet. Each is marked with the account that took it, so the
  // next person to sign in here does not get it too. A failed send stays unmarked and goes next time.
  function send() {
    var part = readLog().filter(function (d) { return !d.acct; }).slice(0, 500).map(function (d) { return { day: d.day, id: d.id }; });
    if (!account || !part.length) return;
    return api('record', { deeds: part }).then(function (data) {
      var kept = new Set(data.deeds.map(key)), log = readLog(), marked = 0;
      log.forEach(function (d) { if (!d.acct && kept.has(key(d))) { d.acct = data.user.id; marked++; } });
      var saved = marked && write('opendo-log', JSON.stringify(log));
      adopt(data);
      if (saved) return send();
    });
  }
  function pull() { return api('record').then(adopt).then(send); }

  // One account call at a time, so a sign-out never overtakes a merge.
  var queue = Promise.resolve();
  function enqueue(step) { var done = queue.then(step); queue = done.catch(function () {}); return done; }
  function quietly(step) { enqueue(step).catch(function () {}); }
  function tell(step, ok) {
    return enqueue(step).then(function () { accountNote = ok || ''; }, function (err) { accountNote = typeof err === 'string' ? err : 'other'; });
  }
  // A button that waits is off, with a spinner in it, until the answer is back.
  function submit(button, step, ok) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    accountNote = '';
    render();
    tell(step, ok).then(function () {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      render();
      if (!$('codeForm').hidden) $('code').focus();
    });
  }
  function enter() { mailedTo = ''; $('code').value = ''; return pull(); }

  // A page left open past midnight moves to the new day before it does anything else.
  function rollover() { if (dayKey() === day) return false; load(); render(); return true; }

  var row = $('deedList').firstElementChild;
  Object.keys(DEEDS).forEach(function (deedId, i) {
    var item = i ? $('deedList').appendChild(row.cloneNode(true)) : row;
    item.firstElementChild.dataset.deed = deedId;
    var point = document.createElement('li');
    point.dataset.point = deedId;
    point.innerHTML = '<i aria-hidden="true"></i><span><b></b> <small></small></span>';
    $('deedMap').appendChild(point);
  });

  $('deedList').addEventListener('click', function (event) {
    var button = event.target.closest('[data-deed]');
    if (!button) return;
    rollover();
    if (button.dataset.deed !== id) { id = button.dataset.deed; who = ''; }
    note = '';
    saveToday();
    setUrl('deed', id, true);
    track('deed_adopt');
    render();
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('deed').focus({ preventScroll: true });
    $('today').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  });
  $('deedWho').addEventListener('input', function () { who = this.value; saveToday(); render(); });
  $('deedBtn').addEventListener('click', function () {
    if (rollover()) return;
    var log = readLog();
    if (record().some(function (d) { return d.day === day && d.id === id; })) return render(); // recorded in another tab
    log.push({ day: day, id: id, who: who.trim() });
    var saved = write('opendo-log', JSON.stringify(log));
    note = saved ? 'lit' : 'saveFailed';
    if (saved) { saveToday(); track('deed_record'); }
    render();
    if (saved && account) quietly(send);
  });
  $('deedCopy').addEventListener('click', function () {
    var show = function (key) { return function () { note = key; render(); }; };
    new Promise(function (ok) { ok(navigator.clipboard.writeText(message())); }).then(show('copied'), show('copyFailed'));
  });
  $('langBtn').addEventListener('click', function () {
    lang = lang === 'en' ? 'zh' : 'en';
    write('dawn-lang', lang);
    setUrl('lang', lang);
    render();
  });
  window.addEventListener('popstate', function () { load(); saveToday(); render(); });
  window.addEventListener('storage', render);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    rollover();
    if (ready) quietly(pull); // deeds from another device
  });

  $('linkForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var email = $('email').value.trim();
    submit($('linkBtn'), function () { return api('auth/link', { email: email, lang: document.documentElement.lang }).then(function () { mailedTo = email; }); });
  });
  $('codeForm').addEventListener('submit', function (event) {
    event.preventDefault();
    submit($('codeBtn'), function () { return api('auth/code', { email: mailedTo, code: $('code').value.trim() }).then(enter); }, 'signedIn');
  });
  $('linkOpened').addEventListener('submit', function (event) {
    event.preventDefault();
    // A link the account refused is spent. Without an answer it is kept for another try.
    submit($('openedBtn'), function () {
      return api('auth/verify', { token: token }).then(function () { token = ''; }, function (err) { if (typeof err === 'string') token = ''; throw err; }).then(enter);
    }, 'signedIn');
  });
  $('openedNo').addEventListener('click', function () { token = accountNote = ''; render(); $('email').focus(); });
  $('otherEmail').addEventListener('click', function () { mailedTo = accountNote = ''; render(); $('email').focus(); });
  $('signOut').addEventListener('click', function () {
    token = '';
    submit(this, function () { return api('auth/logout', {}).then(function () { account = null; }); }, 'signedOut');
  });

  // The emailed link opens this page with a one-time token: out of the address bar first. It is used only after a press,
  // because anyone can send their own link to someone else, and signing in moves this device's record to that account.
  var here = new URL(location.href);
  token = here.searchParams.get('token') || '';
  here.searchParams.delete('token');
  load();
  history.replaceState({ deed: id }, '', here); // Back to a plain URL returns to the deed it showed
  render();
  quietly(function () {
    return pull().catch(function () {}).then(function () { // no answer: the page works from the device
      if (!token || !ready) return;
      $('account').scrollIntoView();
      if (!account) $('openedBtn').focus({ preventScroll: true });
    });
  });
})();
