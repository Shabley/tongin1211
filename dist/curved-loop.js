/* 휘어진 선을 따라 흐르는 큰 글자 띠
   React용 CurvedLoop 컴포넌트를 이 페이지에 맞게 일반 JavaScript로 옮긴 것입니다.
   글자와 속도는 index.html 의 <div class="curved-loop" ...> 에 적힌 값에서 바꿉니다.
   - data-text      : 흐르는 문구. 여러 개면 | 로 나눕니다.
   - data-separator : 문구 사이에 넣는 기호
   - data-speed     : 속도 (클수록 빠름)
   - data-curve     : 휘는 정도 (0이면 직선) */
(function () {
  'use strict';

  var SVG = 'http://www.w3.org/2000/svg';
  var VIEW_WIDTH = 1440;
  var VIEW_HEIGHT = 120;
  var MAX_FLING = 4000;
  var NBSP = ' ';
  var count = 0;

  function el(name, attrs) {
    var node = document.createElementNS(SVG, name);
    for (var key in attrs) node.setAttribute(key, attrs[key]);
    return node;
  }
  function wrapOffset(value, length) {
    return length > 0 ? (((value % length) + length) % length) - length : value;
  }

  function init(jacket) {
    var phrases = (jacket.getAttribute('data-text') || '').split('|').map(function (t) { return t.trim(); }).filter(Boolean);
    if (!phrases.length) return;
    var mark = (jacket.getAttribute('data-separator') || '').trim();
    var speed = parseFloat(jacket.getAttribute('data-speed')) || 2;
    var curve = parseFloat(jacket.getAttribute('data-curve'));
    if (isNaN(curve)) curve = 400;
    var direction = jacket.getAttribute('data-direction') === 'right' ? 'right' : 'left';
    var pathId = 'curve-' + (++count);

    /* 한 묶음: 문구 + 기호 + 문구 + 기호 ... */
    var unit = phrases.map(function (p) { return p + NBSP + (mark ? mark + NBSP : ''); }).join('');
    function fill(target, copies) {
      while (target.firstChild) target.removeChild(target.firstChild);
      for (var c = 0; c < copies; c++) {
        phrases.forEach(function (p) {
          target.appendChild(document.createTextNode(p + NBSP));
          if (mark) {
            var dot = el('tspan', { 'class': 'curved-loop-mark' });
            dot.textContent = mark;
            target.appendChild(dot);
            target.appendChild(document.createTextNode(NBSP));
          }
        });
      }
    }

    var svg = el('svg', { 'class': 'curved-loop-svg', viewBox: '0 0 ' + VIEW_WIDTH + ' ' + VIEW_HEIGHT, role: 'img', 'aria-label': phrases.join(', ') });
    var measure = el('text', { 'xml:space': 'preserve', style: 'visibility:hidden;opacity:0;pointer-events:none' });
    measure.textContent = unit;
    var defs = el('defs', {});
    var path = el('path', { id: pathId, d: 'M-100,40 Q500,' + (40 + curve) + ' 1540,40', fill: 'none', stroke: 'transparent' });
    var text = el('text', { 'xml:space': 'preserve' });
    var textPath = el('textPath', { href: '#' + pathId, 'xml:space': 'preserve' });
    defs.appendChild(path);
    text.appendChild(textPath);
    svg.appendChild(measure);
    svg.appendChild(defs);
    svg.appendChild(text);
    jacket.appendChild(svg);

    var spacing = 0;
    var offset = 0;
    var velocity = 0;
    var hover = false;
    var drag = { active: false, x: 0, time: 0, scale: 1, velocity: 0 };

    function apply() { textPath.setAttribute('startOffset', offset + 'px'); }
    function layout() {
      var width = measure.getComputedTextLength();
      if (!width || Math.abs(width - spacing) < 0.5) return;
      spacing = width;
      var length = path.getTotalLength() || 1800;
      fill(textPath, Math.ceil(length / spacing) + 2);
      offset = wrapOffset(offset, spacing);
      apply();
      jacket.style.visibility = 'visible';
    }
    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', layout);
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(svg);

    /* 흐르는 움직임 */
    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    var frame = 0;
    var last = 0;
    var visible = true;
    function tick(now) {
      frame = 0;
      if (!visible) return;
      var dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      if (!drag.active && spacing > 0) {
        var sign = direction === 'right' ? 1 : -1;
        var target = reduce ? 0 : sign * speed * 60;
        velocity += (target - velocity) * (1 - Math.exp(-dt * 3));
        var step = velocity * dt;
        if (Math.abs(step) > 0.0001) { offset = wrapOffset(offset + step, spacing); apply(); }
      }
      frame = requestAnimationFrame(tick);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible && !frame) { last = 0; frame = requestAnimationFrame(tick); }
      }).observe(jacket);
    }
    frame = requestAnimationFrame(tick);

    /* 손이나 마우스로 잡아 끌기 */
    function endDrag() {
      if (!drag.active) return;
      drag.active = false;
      jacket.classList.remove('is-dragging');
      var fling = performance.now() - drag.time > 100 ? 0 : Math.max(-MAX_FLING, Math.min(MAX_FLING, drag.velocity));
      velocity = fling;
      if (Math.abs(fling) > 60) direction = fling > 0 ? 'right' : 'left';
    }
    jacket.addEventListener('pointerdown', function (e) {
      if (!spacing) return;
      var rect = svg.getBoundingClientRect();
      drag = { active: true, x: e.clientX, time: performance.now(), scale: VIEW_WIDTH / (rect.width || VIEW_WIDTH), velocity: 0 };
      velocity = 0;
      jacket.classList.add('is-dragging');
      if (jacket.setPointerCapture) jacket.setPointerCapture(e.pointerId);
    });
    jacket.addEventListener('pointermove', function (e) {
      if (!drag.active) return;
      var now = performance.now();
      var delta = (e.clientX - drag.x) * drag.scale;
      var dt = Math.max(now - drag.time, 1) / 1000;
      drag.x = e.clientX;
      drag.time = now;
      drag.velocity = drag.velocity * 0.5 + (delta / dt) * 0.5;
      offset = wrapOffset(offset + delta, spacing);
      apply();
    });
    jacket.addEventListener('pointerup', endDrag);
    jacket.addEventListener('pointercancel', endDrag);
    jacket.addEventListener('lostpointercapture', endDrag);
    jacket.addEventListener('pointerenter', function () { hover = true; });
    jacket.addEventListener('pointerleave', function () { hover = false; endDrag(); });
  }

  function start() { document.querySelectorAll('.curved-loop').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
