/* ==========================================================
   소식 글 자동 만들기 (build_site.js)

   하는 일
   1. content/posts 안의 글(.md)을 읽습니다. draft: true 인 글은 건너뜁니다.
   2. 소식 목록(news.html)과 글마다의 페이지(news/글이름.html)를 만듭니다.
      메뉴·푸터·디자인은 index.html 에서 그대로 가져옵니다.
   3. 지금 있는 페이지·이미지·admin 폴더를 dist 폴더로 복사합니다. 원본은 건드리지 않습니다.
   4. dist 안의 페이지 메뉴에 '소식' 링크를 넣고, sitemap.xml 과 robots.txt 를 만듭니다.

   실행: 이 폴더에서  node build_site.js
   ========================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

/* ----------------------------------------------------------
   설정: 바꿀 일이 있으면 여기만 고칩니다.
   ---------------------------------------------------------- */
const CONFIG = {
  /* 웹페이지 공개 주소. 예) 'https://example.netlify.app'  (맨 끝에 / 는 붙이지 않습니다)
     비워 두면: Netlify 에 올렸을 때는 Netlify 가 알려 주는 주소를 자동으로 씁니다.
     내 컴퓨터에서 만들 때는 주소가 없으므로 '[배포 후 입력]' 으로 남습니다. */
  siteUrl: '',

  siteName: '통인익스프레스 경영지원·관리 안내 페이지',   // 공유할 때 보이는 사이트 이름 (index.html 과 같게)
  titleTail: '통인익스프레스 이사 상담 및 고객지원',      // 브라우저 제목 뒤에 붙는 말
  publisher: '통인익스프레스',                            // 글 구조 데이터의 발행자
  newsLabel: '소식',
  newsLead: '보관이사와 이사 준비에 도움이 되는 글을 모았습니다.',
  homeFile: 'index.html',                                  // 내 웹페이지(홈) 파일
  postsDir: 'content/posts',
  outDir: 'dist',
  cornerTitle: '이사 준비에 도움이 되는 글',              // 홈의 소식 코너 제목
  cornerCount: 3,                                          // 홈의 소식 코너에 보여 줄 최신 글 개수
  newsDir: 'news',                                       // 글 페이지가 들어가는 폴더 (dist/news)
  imageDir: 'images',                                      // 대표이미지에 파일 이름만 적었을 때 찾는 폴더
};

const ROOT = __dirname;
const OUT = path.join(ROOT, CONFIG.outDir);
const PLACEHOLDER = '[배포 후 입력]';
const SITE_URL = String(CONFIG.siteUrl || process.env.URL || '').trim().replace(/\/+$/, '');
const SKIP_COPY = new Set([CONFIG.outDir, 'content', 'node_modules', 'build_site.js', 'netlify.toml', 'package.json', 'package-lock.json']);
const warnings = [];

/* ----------------------------------------------------------
   작은 도구들
   ---------------------------------------------------------- */
function esc(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function urlPath(p) { return p.split('/').map(encodeURIComponent).join('/'); }
function absUrl(p) { return (SITE_URL || PLACEHOLDER) + '/' + urlPath(p); }

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else if (entry.isFile()) fs.copyFileSync(a, b);
  }
}

/* 글 맨 위 정보(front matter) 읽기: title, date, category, summary, image, draft */
function parsePost(raw, fileName) {
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  const data = {};
  let body = text;
  if (m) {
    body = text.slice(m[0].length);
    const lines = m[1].split('\n');
    for (let i = 0; i < lines.length; i++) {
      const kv = lines[i].match(/^([A-Za-z_][\w-]*):[ \t]*(.*)$/);
      if (!kv) continue;
      let value = kv[2].trim();
      if (/^[>|][+-]?$/.test(value)) {            // 여러 줄로 적힌 값
        const parts = [];
        while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || lines[i + 1] === '')) parts.push(lines[++i].trim());
        value = parts.join(value[0] === '|' ? '\n' : ' ').trim();
      } else if (/^"[\s\S]*"$/.test(value)) {
        value = value.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
      } else if (/^'[\s\S]*'$/.test(value)) {
        value = value.slice(1, -1).replace(/''/g, "'");
      } else {
        value = value.replace(/\s+#.*$/, '');      // 줄 끝 메모는 버림
      }
      data[kv[1]] = value;
    }
  } else {
    warnings.push(fileName + ': 맨 위 정보(--- 로 감싼 부분)가 없습니다. 파일 이름을 제목으로 썼습니다.');
  }
  const dateMatch = String(data.date || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  const date = dateMatch ? dateMatch[1] + '-' + dateMatch[2].padStart(2, '0') + '-' + dateMatch[3].padStart(2, '0') : '';
  if (!date) warnings.push(fileName + ': 작성일(date)이 없거나 YYYY-MM-DD 모양이 아닙니다. 목록의 맨 아래에 놓입니다.');
  return {
    title: data.title || fileName.replace(/\.md$/i, ''),
    date,
    category: data.category || '',
    summary: data.summary || '',
    image: data.image || '',
    draft: /^(true|yes|on)$/i.test(String(data.draft || '')),
    body,
  };
}

/* 대표이미지·본문 이미지 주소 정리: 파일 이름만 적으면 images 폴더에서 찾습니다. */
function resolveImage(value, fileName) {
  let v = String(value || '').trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return { external: true, src: v };
  v = v.replace(/^\.?\/+/, '');
  if (!v.includes('/')) v = CONFIG.imageDir + '/' + v;
  if (!fs.existsSync(path.join(ROOT, v))) {
    warnings.push(fileName + ': 이미지 파일을 찾지 못했습니다 → ' + v + ' (빈 자리 틀로 대신했습니다)');
    return null;
  }
  return { external: false, src: v };
}
function imgSrc(image, prefix) { return image.external ? image.src : prefix + urlPath(image.src); }

/* ----------------------------------------------------------
   마크다운 → HTML (제목, 문단, 목록, 표, 인용, 굵게, 링크, 이미지)
   ---------------------------------------------------------- */
function inline(text, ctx) {
  const codes = [];
  let s = esc(text).replace(/`([^`]+)`/g, (_, c) => { codes.push('<code>' + c + '</code>'); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^)]*&quot;)?\)/g, (_, alt, src) => {
    const image = resolveImage(src.replace(/&amp;/g, '&'), ctx.fileName);
    return image ? '<img src="' + esc(imgSrc(image, ctx.prefix)) + '" alt="' + alt + '" loading="lazy">' : '';
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    if (/^\s*(javascript|data|vbscript):/i.test(href)) return label;
    const outside = /^https?:\/\//i.test(href);
    return '<a href="' + href + '"' + (outside ? ' target="_blank" rel="noopener"' : '') + '>' + label + '</a>';
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => codes[Number(n)]);
}

function markdown(source, ctx) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let firstBlock = true;
  const isBlank = (l) => /^\s*$/.test(l);
  /* 글쓰기방이 남긴 자리 표시([이미지 1: ...], [여기에 입력: ...], [확인 필요])는 방문자에게 보이면 안 되므로 뺍니다. */
  const isMarker = (l) => /^\s*`?\[(이미지\s*\d*\s*:|여기에 입력|확인 필요|연락처 확인 필요)[^\]]*\]`?\s*$/.test(l);
  const isSpecial = (l) => /^(#{1,6}\s|>\s?|```|\s*([-*+]|\d+[.)])\s+|\|)/.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);
  const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }
    if (isMarker(line)) {
      warnings.push(ctx.fileName + ': 자리 표시를 화면에서 뺐습니다 → ' + line.trim().slice(0, 40));
      i++; continue;
    }
    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
      firstBlock = false; continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      i++;
      /* 본문 맨 앞의 '# 제목'은 위에 이미 큰 제목이 있으므로 뺍니다. 나머지 # 은 한 단계 낮춥니다. */
      if (h[1].length === 1 && firstBlock) { firstBlock = false; continue; }
      const level = Math.min(Math.max(h[1].length, 2), 4);
      out.push('<h' + level + '>' + inline(h[2], ctx) + '</h' + level + '>');
      firstBlock = false; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; firstBlock = false; continue; }
    if (/^\|/.test(line) && i + 1 < lines.length && /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1]) && /-/.test(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push('<div class="table-wrap"><table><thead><tr>' + head.map((c) => '<th scope="col">' + inline(c, ctx) + '</th>').join('') + '</tr></thead><tbody>'
        + rows.map((r) => '<tr>' + head.map((_, n) => '<td>' + inline(r[n] || '', ctx) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
      firstBlock = false; continue;
    }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push('<blockquote>' + markdown(buf.join('\n'), ctx) + '</blockquote>');
      firstBlock = false; continue;
    }
    const li = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      const ordered = /\d/.test(li[1]);
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
        if (m && /\d/.test(m[1]) === ordered) { items.push(m[2]); i++; }
        else if (!isBlank(lines[i]) && /^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1] += ' ' + lines[i].trim(); i++; }
        else if (isBlank(lines[i]) && i + 1 < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i + 1])) { i++; }
        else break;
      }
      out.push((ordered ? '<ol>' : '<ul>') + items.map((t) => '<li>' + inline(t.replace(/^\[[ xX]\]\s+/, ''), ctx) + '</li>').join('') + (ordered ? '</ol>' : '</ul>'));
      firstBlock = false; continue;
    }
    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !isMarker(lines[i]) && !(buf.length && isSpecial(lines[i]))) buf.push(lines[i++].trim());
    const html = inline(buf.join('\n'), ctx).replace(/\n/g, '<br>');
    if (html.trim()) out.push(/^<img [^>]*>$/.test(html) ? '<figure>' + html + '</figure>' : '<p>' + html + '</p>');
    firstBlock = false;
  }
  return out.join('\n');
}

/* ----------------------------------------------------------
   index.html 에서 메뉴·푸터·연락 버튼 가져오기
   ---------------------------------------------------------- */
function addNewsLinks(html) {
  /* 원본 페이지의 소식 링크(dist/news.html)는 dist 안에서는 news.html 이 맞으므로 앞의 dist/ 를 뗍니다. */
  html = html.replace(new RegExp('href="' + CONFIG.outDir + '/', 'g'), 'href="');
  if (html.includes('href="news.html"')) return html;
  let done = false;
  let result = html.replace(/(<nav class="nav"[\s\S]*?)(\s*<\/nav>)/, (_, a, b) => {
    done = true;
    return a + '\n      <a href="news.html">' + CONFIG.newsLabel + '</a>' + b;
  });
  result = result.replace(/(<nav class="foot-col foot-sitemap"[\s\S]*?)(\s*<\/ul>)/, (_, a, b) => {
    done = true;
    return a + '\n        <li><a href="news.html">' + CONFIG.newsLabel + '</a></li>' + b;
  });
  if (!done) warnings.push('메뉴나 푸터를 찾지 못해 소식 링크를 넣지 못했습니다.');
  return result;
}

/* 다른 폴더·다른 페이지에서도 링크와 이미지가 맞게 열리도록 주소 앞부분을 고칩니다. */
function rebase(html, prefix) {
  return html.replace(/\b(href|src)="([^"]*)"/g, (all, attr, value) => {
    if (value.startsWith('#')) return attr + '="' + prefix + CONFIG.homeFile + value + '"';
    if (value === '' || /^([a-z][a-z0-9+.-]*:|\/)/i.test(value)) return all;
    return attr + '="' + prefix + value + '"';
  });
}

function readShell() {
  const home = addNewsLinks(fs.readFileSync(path.join(ROOT, CONFIG.homeFile), 'utf8'));
  const pick = (re, name) => {
    const m = home.match(re);
    if (!m) warnings.push(CONFIG.homeFile + ' 에서 ' + name + ' 부분을 찾지 못했습니다.');
    return m ? m[0] : '';
  };
  const footer = pick(/<footer class="site-footer"[\s\S]*?<\/footer>/, '푸터');
  const formLink = (home.match(/href="(https:\/\/(?:forms\.gle|docs\.google\.com\/forms)[^"]+)"/) || [])[1] || '';
  const tel = (home.match(/href="tel:([0-9+-]+)"/) || [])[1] || '';
  const telLabel = (home.match(/href="tel:[0-9+-]+"[^>]*>\s*(?:<svg[\s\S]*?<\/svg>\s*)?(?:<span>)?\s*([0-9][0-9-]{6,})/) || [])[1] || tel;
  return {
    header: pick(/<header class="site-header"[\s\S]*?<\/header>/, '상단 메뉴'),
    footer,
    footerNoBand: footer.replace(/<div class="band[\s\S]*?(?=<div class="foot-grid">)/, ''),
    mobileBar: pick(/<div class="mobile-bar"[\s\S]*?<\/div>/, '아래 고정 연락 바'),
    fontLinks: (home.match(/<link rel="preconnect"[^>]*>\s*<link rel="stylesheet" href="https:[^>]*>/) || [''])[0],
    formLink, tel, telLabel,
  };
}

/* ----------------------------------------------------------
   페이지 틀
   ---------------------------------------------------------- */
function page(shell, o) {
  const prefix = o.prefix;
  const canonical = SITE_URL ? '<link rel="canonical" href="' + esc(absUrl(o.path)) + '">\n<meta property="og:url" content="' + esc(absUrl(o.path)) + '">'
    : '<!-- ' + PLACEHOLDER + ' 공개 주소가 정해지면 대표 주소(canonical)와 og:url 이 자동으로 들어갑니다. build_site.js 맨 위 siteUrl -->';
  const ogImage = o.image && (o.image.external || SITE_URL)
    ? '\n<meta property="og:image" content="' + esc(o.image.external ? o.image.src : absUrl(o.image.src)) + '">' : '';
  return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    + '<title>' + esc(o.title) + '</title>\n'
    + (o.description ? '<meta name="description" content="' + esc(o.description) + '">\n' : '')
    + canonical + '\n'
    + '<meta property="og:type" content="' + o.ogType + '">\n<meta property="og:locale" content="ko_KR">\n'
    + '<meta property="og:site_name" content="' + esc(CONFIG.siteName) + '">\n'
    + '<meta property="og:title" content="' + esc(o.title) + '">\n'
    + (o.description ? '<meta property="og:description" content="' + esc(o.description) + '">' : '') + ogImage + '\n'
    + "<script>document.documentElement.classList.add('js');</script>\n"
    + shell.fontLinks + '\n'
    + '<link rel="stylesheet" href="' + prefix + 'style.css">\n<link rel="stylesheet" href="' + prefix + 'news.css">\n'
    + (o.jsonLd ? '<script type="application/ld+json">\n' + JSON.stringify(o.jsonLd, null, 2).replace(/</g, '\\u003c') + '\n</script>\n' : '')
    + '</head>\n<body class="news-page">\n\n<a class="skip" href="#main">본문으로 건너뛰기</a>\n\n'
    + rebase(shell.header, prefix) + '\n\n<main id="main">\n' + o.main + '\n</main>\n\n'
    + rebase(o.band ? shell.footer : shell.footerNoBand, prefix).replace('class="site-footer"', 'class="site-footer' + (o.band ? '' : ' no-band') + '"') + '\n\n'
    + rebase(shell.mobileBar, prefix) + '\n\n<script src="' + prefix + 'script.js" defer></script>\n</body>\n</html>\n';
}

const EMPTY_THUMB = '<span class="post-thumb-empty" aria-hidden="true"><svg viewBox="0 0 200 150" fill="none"><circle cx="150" cy="120" r="96"/><circle cx="150" cy="120" r="66"/><circle cx="150" cy="120" r="36"/></svg></span>';
function dateText(date) { return date ? date.replace(/-/g, '.') : ''; }
function metaLine(post) {
  const parts = [];
  if (post.category) parts.push('<span class="post-cat">' + esc(post.category) + '</span>');
  if (post.date) parts.push('<time datetime="' + post.date + '">' + dateText(post.date) + '</time>');
  return parts.length ? '<p class="post-meta">' + parts.join('') + '</p>' : '';
}

function cardList(posts) {
  return posts.map((post) => {
    const thumb = post.imageInfo
      ? '<img src="' + esc(imgSrc(post.imageInfo, '')) + '" alt="" loading="lazy">'
      : EMPTY_THUMB;
    return '      <li><a class="post-card" href="' + urlPath(post.path) + '">\n'
      + '        <span class="post-thumb">' + thumb + '</span>\n'
      + '        <span class="post-card-body">' + metaLine(post).replace(/^<p /, '<span ').replace(/<\/p>$/, '</span>')
      + '<strong class="post-card-title">' + esc(post.title) + '</strong>'
      + (post.summary ? '<span class="post-card-summary">' + esc(post.summary) + '</span>' : '') + '</span>\n      </a></li>';
  }).join('\n');
}

/* 홈(index.html)에 들어가는 소식 코너: 최신 글 몇 개와 '전체 보기' 버튼 */
const CORNER_MARK = '<!-- NEWS-CORNER -->';
function newsCorner(posts, channels) {
  if (!posts.length) return '';
  return '<section class="section section-tint news-corner" id="news">\n  <div class="container">\n'
    + '    <div class="head reveal">\n      <p class="overline">' + CONFIG.newsLabel + '</p>\n      <h2>' + esc(CONFIG.cornerTitle) + '</h2>\n    </div>\n'
    + '    <div class="reveal">' + channelTabs(channels, null, channelCounts(posts)) + '</div>\n'
    + '    <ul class="post-list reveal">\n' + cardList(posts.slice(0, CONFIG.cornerCount)) + '\n    </ul>\n'
    + '    <div class="news-corner-more reveal"><a class="btn btn-outline" href="news.html">' + CONFIG.newsLabel + ' 전체 보기</a></div>\n'
    + '  </div>\n</section>';
}

/* 채널(분류): 글쓰기 화면 설정(admin/config.yml)의 분류 선택지를 그대로 씁니다.
   분류를 바꾸려면 admin/config.yml 의 options 한 줄만 고치면 됩니다. */
function readChannels(posts) {
  const list = [];
  const file = path.join(ROOT, 'admin', 'config.yml');
  if (fs.existsSync(file)) {
    const m = fs.readFileSync(file, 'utf8').match(/name:\s*category[\s\S]*?options:\s*\[([^\]]*)\]/);
    if (m) m[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean).forEach((c) => list.push(c));
    else warnings.push('admin/config.yml 에서 분류 선택지(options)를 찾지 못했습니다. 글에 적힌 분류만으로 채널을 만들었습니다.');
  }
  /* 선택지에 없는 분류가 글에 적혀 있으면 채널 맨 뒤에 붙여 줍니다. */
  posts.forEach((p) => { if (p.category && !list.includes(p.category)) list.push(p.category); });
  return list;
}
function channelPath(cat) {
  return cat ? 'news-' + cat.trim().replace(/[\s\\/:*?"<>|#%&·.,]+/g, '-') + '.html' : 'news.html';
}
function channelTabs(channels, current, counts) {
  const tab = (cat, label) => '<li><a class="channel' + (cat === current ? ' is-current' : '') + '" href="' + urlPath(channelPath(cat)) + '"'
    + (cat === current ? ' aria-current="page"' : '') + '>' + esc(label) + '<span class="channel-count">' + (counts[cat] || 0) + '</span></a></li>';
  return '<nav class="channels" aria-label="' + CONFIG.newsLabel + ' 채널"><ul>' + tab('', '전체') + channels.map((c) => tab(c, c)).join('') + '</ul></nav>';
}
function channelCounts(posts) {
  const counts = { '': posts.length };
  posts.forEach((p) => { if (p.category) counts[p.category] = (counts[p.category] || 0) + 1; });
  return counts;
}

/* 소식 목록 페이지. cat 이 비어 있으면 전체, 있으면 그 채널의 글만 보여 줍니다. */
function newsPage(shell, posts, channels, cat) {
  const shown = cat ? posts.filter((p) => p.category === cat) : posts;
  const crumbs = cat
    ? '<li><a href="news.html">' + CONFIG.newsLabel + '</a></li><li aria-current="page">' + esc(cat) + '</li>'
    : '<li aria-current="page">' + CONFIG.newsLabel + '</li>';
  const main = '<section class="news-top">\n  <div class="container">\n'
    + '    <nav class="crumbs" aria-label="경로 안내"><ol><li><a href="' + CONFIG.homeFile + '">홈</a></li>' + crumbs + '</ol></nav>\n'
    + '    <h1 class="news-title">' + CONFIG.newsLabel + (cat ? '<span class="news-title-cat">' + esc(cat) + '</span>' : '') + '</h1>\n    <p class="lead">' + esc(CONFIG.newsLead) + '</p>\n'
    + '    ' + channelTabs(channels, cat, channelCounts(posts)) + '\n'
    + (shown.length ? '    <ul class="post-list">\n' + cardList(shown) + '\n    </ul>\n' : '    <p class="post-none">이 채널에는 아직 올라온 글이 없습니다.</p>\n')
    + '  </div>\n</section>';
  return page(shell, {
    prefix: '', path: channelPath(cat), ogType: 'website', band: true,
    title: (cat ? cat + ' ' : '') + CONFIG.newsLabel + ' | ' + CONFIG.titleTail,
    description: CONFIG.newsLead,
    main,
  });
}

function postPage(shell, post) {
  const prefix = '../';
  const ctx = { prefix, fileName: post.fileName };
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Article', headline: post.title };
  if (post.date) jsonLd.datePublished = post.date;
  if (post.summary) jsonLd.description = post.summary;
  if (post.imageInfo && (post.imageInfo.external || SITE_URL)) jsonLd.image = post.imageInfo.external ? post.imageInfo.src : absUrl(post.imageInfo.src);
  jsonLd.publisher = { '@type': 'Organization', name: CONFIG.publisher };

  const buttons = [];
  if (shell.formLink) buttons.push('<a class="btn btn-primary" href="' + esc(shell.formLink) + '" target="_blank" rel="noopener">견적 문의하기</a>');
  if (shell.tel) buttons.push('<a class="btn btn-outline" href="tel:' + esc(shell.tel) + '">전화로 상담하기 ' + esc(shell.telLabel) + '</a>');

  const main = '<article class="post">\n  <div class="container post-wrap">\n'
    + '    <nav class="crumbs" aria-label="경로 안내"><ol><li><a href="' + prefix + CONFIG.homeFile + '">홈</a></li><li><a href="' + prefix + 'news.html">' + CONFIG.newsLabel + '</a></li><li aria-current="page">' + esc(post.title) + '</li></ol></nav>\n'
    + '    <header class="post-head">\n      ' + metaLine(post).replace(/<span class="post-cat">([\s\S]*?)<\/span>/, '<a class="post-cat" href="' + prefix + urlPath(channelPath(post.category)) + '">$1</a>') + '\n      <h1 class="post-title">' + esc(post.title) + '</h1>\n'
    + (post.summary ? '      <p class="post-summary">' + esc(post.summary) + '</p>\n' : '') + '    </header>\n'
    + (post.imageInfo ? '    <figure class="post-cover"><img src="' + esc(imgSrc(post.imageInfo, prefix)) + '" alt=""></figure>\n' : '')
    + '    <div class="post-body">\n' + markdown(post.body, ctx) + '\n    </div>\n'
    + '    <footer class="post-foot">\n'
    + (buttons.length ? '      <div class="post-actions">' + buttons.join('') + '</div>\n' : '')
    + '      <p class="post-back"><a href="' + prefix + 'news.html">' + CONFIG.newsLabel + ' 목록으로</a><a href="' + prefix + CONFIG.homeFile + '">보관이사 상담 안내 페이지로 돌아가기</a></p>\n'
    + '    </footer>\n  </div>\n</article>';
  return page(shell, {
    prefix, path: post.path, ogType: 'article', band: false,
    title: post.title + ' | ' + CONFIG.titleTail,
    description: post.summary,
    image: post.imageInfo, jsonLd, main,
  });
}

/* ----------------------------------------------------------
   실행
   ---------------------------------------------------------- */
function build() {
  if (path.basename(OUT) !== CONFIG.outDir || !OUT.startsWith(ROOT + path.sep)) throw new Error('dist 폴더 위치가 올바르지 않습니다.');
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  /* 1. 지금 있는 페이지·이미지·admin 을 dist 로 복사 (원본은 그대로) */
  for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIP_COPY.has(entry.name)) continue;
    const from = path.join(ROOT, entry.name);
    const to = path.join(OUT, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }

  /* 2. dist 안의 페이지에만 '소식' 링크와 공개 주소를 넣음 */
  const pages = fs.readdirSync(OUT).filter((f) => /\.html$/i.test(f));
  for (const file of pages) {
    let html = addNewsLinks(fs.readFileSync(path.join(OUT, file), 'utf8'));
    if (SITE_URL) {
      const self = SITE_URL + '/' + (file === CONFIG.homeFile ? '' : urlPath(file));
      html = html.replace('<link rel="canonical" href="' + PLACEHOLDER + '">', '<link rel="canonical" href="' + self + '">')
        .replace('<meta property="og:url" content="' + PLACEHOLDER + '">', '<meta property="og:url" content="' + self + '">');
    }
    fs.writeFileSync(path.join(OUT, file), html);
  }

  /* 3. 글 읽기 */
  const shell = readShell();
  const postsPath = path.join(ROOT, CONFIG.postsDir);
  const files = fs.existsSync(postsPath) ? fs.readdirSync(postsPath).filter((f) => /\.md$/i.test(f)) : [];
  const all = files.map((fileName) => {
    const post = parsePost(fs.readFileSync(path.join(postsPath, fileName), 'utf8'), fileName);
    post.fileName = fileName;
    post.slug = fileName.replace(/\.md$/i, '').trim().replace(/[\s\\/:*?"<>|#%&]+/g, '-');
    post.path = CONFIG.newsDir + '/' + post.slug + '.html';
    return post;
  });
  const posts = all.filter((p) => !p.draft).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.fileName.localeCompare(a.fileName));
  posts.forEach((post) => { post.imageInfo = resolveImage(post.image, post.fileName); });
  const channels = readChannels(posts);

  /* 3-2. dist 의 홈에 소식 코너 넣기 (원본 index.html 의 자리 표시를 최신 글 카드로 바꿈) */
  const homeOut = path.join(OUT, CONFIG.homeFile);
  let homeHtml = fs.readFileSync(homeOut, 'utf8');
  if (homeHtml.includes(CORNER_MARK)) {
    homeHtml = homeHtml.replace(CORNER_MARK, newsCorner(posts, channels));
    if (posts.length && !homeHtml.includes('href="news.css"')) homeHtml = homeHtml.replace('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="news.css">');
    fs.writeFileSync(homeOut, homeHtml);
  } else {
    warnings.push(CONFIG.homeFile + ' 에 소식 코너 자리(' + CORNER_MARK + ')가 없어 홈에 소식 코너를 넣지 못했습니다.');
  }

  /* 4. 소식 목록과 글 페이지 만들기 */
  fs.mkdirSync(path.join(OUT, CONFIG.newsDir), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'news.html'), newsPage(shell, posts, channels, ''));
  for (const cat of channels) fs.writeFileSync(path.join(OUT, channelPath(cat)), newsPage(shell, posts, channels, cat));
  for (const post of posts) fs.writeFileSync(path.join(OUT, post.path), postPage(shell, post));

  /* 5. sitemap.xml: 홈 + 다른 페이지 + 소식 목록 + 글(임시저장 제외) */
  const today = new Date().toISOString().slice(0, 10);
  const urls = [{ loc: (SITE_URL || PLACEHOLDER) + '/', lastmod: today }];
  for (const file of pages) if (file !== CONFIG.homeFile) urls.push({ loc: absUrl(file), lastmod: today });
  urls.push({ loc: absUrl('news.html'), lastmod: posts[0] && posts[0].date ? posts[0].date : today });
  for (const cat of channels) {                       // 글이 있는 채널만 검색에 알림
    const first = posts.find((p) => p.category === cat);
    if (first) urls.push({ loc: absUrl(channelPath(cat)), lastmod: first.date || today });
  }
  for (const post of posts) urls.push({ loc: absUrl(post.path), lastmod: post.date });
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n'
    + (SITE_URL ? '' : '<!-- ' + PLACEHOLDER + ' 공개 주소가 정해지면 자동으로 채워집니다. (build_site.js 맨 위 siteUrl) -->\n')
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map((u) => '  <url>\n    <loc>' + esc(u.loc) + '</loc>\n' + (u.lastmod ? '    <lastmod>' + u.lastmod + '</lastmod>\n' : '') + '  </url>').join('\n')
    + '\n</urlset>\n');

  /* 5-2. rss.xml: 소식 글 목록(최신 30개). 네이버 서치어드바이저 등에 제출하는 파일 */
  const rssDate = (d) => { const t = new Date((d || today) + 'T09:00:00+09:00'); return isNaN(t) ? new Date().toUTCString() : t.toUTCString(); };
  fs.writeFileSync(path.join(OUT, 'rss.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<rss version="2.0">\n<channel>\n'
    + '  <title>' + esc(CONFIG.newsLabel + ' | ' + CONFIG.titleTail) + '</title>\n'
    + '  <link>' + esc(absUrl('news.html')) + '</link>\n'
    + '  <description>' + esc(CONFIG.newsLead) + '</description>\n'
    + '  <language>ko</language>\n'
    + '  <lastBuildDate>' + rssDate(posts[0] && posts[0].date) + '</lastBuildDate>\n'
    + posts.slice(0, 30).map((p) => '  <item>\n    <title>' + esc(p.title) + '</title>\n    <link>' + esc(absUrl(p.path)) + '</link>\n    <guid>' + esc(absUrl(p.path)) + '</guid>\n'
      + (p.summary ? '    <description>' + esc(p.summary) + '</description>\n' : '')
      + (p.category ? '    <category>' + esc(p.category) + '</category>\n' : '')
      + '    <pubDate>' + rssDate(p.date) + '</pubDate>\n  </item>\n').join('')
    + '</channel>\n</rss>\n');

  /* 6. robots.txt: 공개 주소가 있으면 sitemap 위치를 적어 줌 */
  const robotsFile = path.join(OUT, 'robots.txt');
  let robots = fs.existsSync(robotsFile) ? fs.readFileSync(robotsFile, 'utf8') : 'User-agent: *\nAllow: /\n';
  if (!/^Disallow:\s*\/admin\//m.test(robots)) robots = robots.replace(/(Allow:\s*\/[^\n]*\n)/, '$1Disallow: /admin/\n');
  if (SITE_URL) robots = robots.split(/\r?\n/).filter((l) => !l.includes(PLACEHOLDER)).join('\n').trimEnd() + '\n\nSitemap: ' + SITE_URL + '/sitemap.xml\n';
  fs.writeFileSync(robotsFile, robots);

  /* 결과 알림 */
  console.log('만들기 완료 → ' + CONFIG.outDir + ' 폴더');
  console.log('- 글 ' + all.length + '개 중 ' + posts.length + '개를 올렸습니다. (임시저장 ' + (all.length - posts.length) + '개 제외)');
  posts.forEach((p) => console.log('  · ' + (p.date || '날짜 없음') + '  ' + p.title + '  →  ' + CONFIG.outDir + '/' + p.path));
  console.log('- 채널: 전체, ' + channels.join(', '));
  console.log('- 공개 주소: ' + (SITE_URL || '아직 없음 (' + PLACEHOLDER + ' 로 남겨 둠)'));
  if (warnings.length) { console.log('\n확인할 점 ' + warnings.length + '개'); warnings.forEach((w) => console.log('  ! ' + w)); }
}

build();
