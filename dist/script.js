/* 통인익스프레스 경영지원·관리 · 보관이사 상담 안내 페이지 */
(function () {
  'use strict';

  /* 1. 상단 메뉴: 스크롤하면 흐린 유리 배경으로 바뀜 */
  var header = document.getElementById('site-header');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 1-2. 휴대폰 메뉴: 메뉴 버튼을 누르면 펼치고, 항목을 누르거나 바깥을 누르면 닫음 */
  var toggle = document.getElementById('menu-toggle');
  var nav = document.getElementById('site-nav');
  if (header && toggle && nav) {
    var setMenu = function (open) {
      header.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    };
    toggle.addEventListener('click', function () { setMenu(!header.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('click', function (e) {
      if (header.classList.contains('is-open') && !header.contains(e.target)) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1100 && header.classList.contains('is-open')) setMenu(false);
    });
  }

  /* 2. 스크롤 등장: 화면에 들어오면 아래에서 부드럽게 올라옴 */
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* 5. 버튼: 글자 면을 두 장으로 만들어, 마우스를 올리면 위로 밀려 올라가게 함 */
  var ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  document.querySelectorAll('.btn').forEach(function (btn) {
    var first = document.createElement('span');
    first.className = 'btn-face btn-face-1';
    while (btn.firstChild) first.appendChild(btn.firstChild);
    var second = first.cloneNode(true);
    second.className = 'btn-face btn-face-2';
    second.setAttribute('aria-hidden', 'true');
    second.insertAdjacentHTML('beforeend', ARROW);
    btn.appendChild(first);
    btn.appendChild(second);
    btn.classList.add('is-slide');
  });

  /* 4. 작업 사진 크게 보기: 누르면 화면 가득, 화살표·키보드·밀기로 넘김 */
  var box = document.getElementById('lightbox');
  var list = document.getElementById('gallery-list');
  if (box && list) {
    var big = document.getElementById('lb-img');
    var count = document.getElementById('lb-count');
    var current = 0;
    var opener = null;
    var shots = function () { return Array.prototype.slice.call(list.querySelectorAll('.shot img')); };

    var show = function (n) {
      var all = shots();
      if (!all.length) return;
      current = (n + all.length) % all.length;
      big.src = all[current].getAttribute('src');
      big.alt = all[current].getAttribute('alt') || '';
      count.textContent = (current + 1) + ' / ' + all.length;
    };
    var open = function (n, from) {
      opener = from || null;
      box.hidden = false;
      document.body.classList.add('lb-open');
      show(n);
      document.getElementById('lb-close').focus();
    };
    var close = function () {
      box.hidden = true;
      document.body.classList.remove('lb-open');
      big.removeAttribute('src');
      if (opener) opener.focus();
    };

    list.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.shot') : null;
      if (!btn) return;
      var img = btn.querySelector('img');
      open(shots().indexOf(img), btn);
    });
    document.getElementById('lb-close').addEventListener('click', close);
    document.getElementById('lb-prev').addEventListener('click', function () { show(current - 1); });
    document.getElementById('lb-next').addEventListener('click', function () { show(current + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(current - 1);
      else if (e.key === 'ArrowRight') show(current + 1);
    });

    /* 휴대폰: 손가락으로 좌우로 밀어 넘김 */
    var startX = null;
    box.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 48) show(dx < 0 ? current + 1 : current - 1);
    }, { passive: true });
  }

  /* 3. 체크리스트: 표시한 내용을 이 브라우저에만 저장 */
  var KEY = 'tongin-storage-checklist';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  document.querySelectorAll('#checklist-items input[type="checkbox"]').forEach(function (box) {
    var k = box.getAttribute('data-key');
    if (saved[k]) box.checked = true;
    box.addEventListener('change', function () {
      saved[k] = box.checked;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* 저장이 막힌 환경에서는 표시만 유지 */ }
    });
  });
})();
