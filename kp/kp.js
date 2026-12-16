/* 知识点索引：客户端渲染 /kp/、/kp/<subject>、/kp/<topicId>。数据来自仓库 data/。 */
'use strict';

var SUBJECTS = [
  ['math', '数学'], ['chinese', '语文'], ['science', '科学'], ['morality', '道德与法治'],
  ['history', '历史'], ['geography', '地理'], ['biology', '生物'], ['chemistry', '化学'],
  ['english', '英语'], ['physics', '物理'], ['politics', '思想政治'],
  ['ai_literacy', '人工智能素养'], ['coding', '编程']
];
var SUBJECT_NAME = {};
SUBJECTS.forEach(function (p) { SUBJECT_NAME[p[0]] = p[1]; });
var NUM_ZH = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
var SEM_ORDER = { '上': 0, '下': 1, '全': 2 };

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function gradeLabel(t) {
  var g = Number(t.grade);
  if (g >= 1 && g <= 9) {
    var sem = t.semester === '上' || t.semester === '下' ? t.semester + '学期' : '';
    return NUM_ZH[g] + '年级' + sem;
  }
  if (t.subject === 'chinese' && g >= 10 && g <= 14) {
    return { 10: '必修上', 11: '必修下', 12: '选必上', 13: '选必中', 14: '选必下' }[g];
  }
  var first = String(t.chapter || '').split(/\s+/)[0] || '';
  if (g >= 10 && /^(必修|选必)/.test(first)) return first;
  if (g >= 10 && g <= 12) return '高' + NUM_ZH[g - 9];
  if (g >= 13) return first;
  return '';
}

function crumb(items) {
  return '<nav class="kp-crumb" aria-label="面包屑">' + items.map(function (it, i) {
    var link = it.href && i < items.length - 1
      ? '<a href="' + esc(it.href) + '">' + esc(it.text) + '</a>'
      : '<span aria-current="page">' + esc(it.text) + '</span>';
    return link;
  }).join('<span class="sep" aria-hidden="true">/</span>') + '</nav>';
}

function renderIndex(topics) {
  var counts = {};
  SUBJECTS.forEach(function (p) { counts[p[0]] = 0; });
  topics.forEach(function (t) {
    var s = SUBJECT_NAME[t.subject] ? t.subject : 'math';
    counts[s] = (counts[s] || 0) + 1;
  });
  var total = topics.length;
  document.title = '知识点索引｜中小学·高中知识图谱';
  return crumb([{ text: '首页', href: '/' }, { text: '知识点索引' }]) +
    '<h1>知识点索引</h1>' +
    '<p class="kp-info">' + SUBJECTS.length + ' 个学科，共 ' + total + ' 个知识点。选一个学科，查看按年级和章节排列的全部知识点。</p>' +
    '<ul class="kp-cards">' + SUBJECTS.filter(function (p) { return counts[p[0]]; }).map(function (p) {
      return '<li><a class="kp-card" href="/kp/' + p[0] + '"><strong>' + esc(p[1]) + '</strong><span>' + counts[p[0]] + ' 个知识点</span></a></li>';
    }).join('') + '</ul>';
}

function renderSubject(subject, topics) {
  var name = SUBJECT_NAME[subject] || subject;
  var list = topics.filter(function (t) {
    return (SUBJECT_NAME[t.subject] ? t.subject : 'math') === subject;
  });
  var groups = new Map();
  list.forEach(function (t) {
    var g = Number(t.grade);
    var key = g + '|' + (t.semester || '');
    if (!groups.has(key)) groups.set(key, { g: g, sem: t.semester || '', label: gradeLabel(t) || '其他', chapters: new Map() });
    var grp = groups.get(key);
    var ch = t.chapter || '其他';
    if (!grp.chapters.has(ch)) grp.chapters.set(ch, []);
    grp.chapters.get(ch).push(t);
  });
  var ordered = Array.from(groups.values()).sort(function (a, b) {
    return a.g - b.g || (SEM_ORDER[a.sem] == null ? 9 : SEM_ORDER[a.sem]) - (SEM_ORDER[b.sem] == null ? 9 : SEM_ORDER[b.sem]);
  });
  document.title = name + '知识点索引（共 ' + list.length + ' 个）- 中小学知识图谱';
  return crumb([{ text: '首页', href: '/' }, { text: '知识点索引', href: '/kp/' }, { text: name }]) +
    '<h1>' + esc(name) + '知识点索引</h1>' +
    '<p class="kp-info">共 ' + list.length + ' 个知识点，按年级与教材章节排列</p>' +
    ordered.map(function (grp) {
      var chapters = Array.from(grp.chapters.entries()).map(function (entry) {
        return '<h3>' + esc(entry[0]) + '</h3><ul class="kp-grid">' + entry[1].map(function (t) {
          return '<li><a href="/kp/' + esc(t.id) + '">' + esc(t.name) + '</a></li>';
        }).join('') + '</ul>';
      }).join('\n');
      return '<section class="kp-sec"><h2>' + esc(grp.label) + '</h2>\n' + chapters + '</section>';
    }).join('\n');
}

function truncate(text, max) {
  var chars = Array.from(String(text || '').replace(/\s+/g, ' ').trim());
  return chars.length <= max ? chars.join('') : chars.slice(0, max).join('') + '…';
}

function renderTopic(t, ctx) {
  var subject = SUBJECT_NAME[t.subject] ? t.subject : 'math';
  var name = SUBJECT_NAME[subject];
  var grade = gradeLabel(t);
  document.title = t.name + '｜' + name + grade + '知识点讲解与自测 - 中小学知识图谱';
  var info = [name, grade, t.domain ? '领域 ' + t.domain : '', t.chapter].filter(Boolean);
  var sections = [];
  sections.push('<section class="kp-sec"><h2>学什么</h2><p>' + esc(t.description) + '</p></section>');
  var criteria = Array.isArray(t.mastery_criteria) ? t.mastery_criteria.filter(Boolean) : [];
  if (criteria.length) {
    sections.push('<section class="kp-sec"><h2>掌握标准</h2><ul>' + criteria.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></section>');
  }
  var dq = t.diagnostic_question;
  if (dq && dq.question) {
    var answer = dq.answer != null && String(dq.answer) !== ''
      ? '<details><summary>查看答案</summary><p>' + esc(dq.answer) + '</p></details>' : '';
    sections.push('<section class="kp-sec"><h2>自测一题</h2><p class="kp-q">' + esc(dq.question) + '</p>' + answer + '</section>');
  }
  if (t.root_reason) {
    sections.push('<section class="kp-sec"><h2>常见卡点</h2><p>' + esc(t.root_reason) + '</p></section>');
  }
  var pre = (ctx.pre.get(t.id) || []).map(function (e) {
    var p = ctx.byId.get(e.prerequisiteId);
    if (!p) return '';
    var reason = e.reason || '学习「' + t.name + '」需要先掌握「' + p.name + '」。';
    return '<li><a href="/kp/' + esc(p.id) + '">' + esc(p.name) + '</a><span class="kp-reason">' + esc(reason) + '</span></li>';
  }).filter(Boolean);
  if (pre.length) sections.push('<section class="kp-sec"><h2>先修知识点</h2><ul class="kp-links">' + pre.join('') + '</ul></section>');
  var post = (ctx.post.get(t.id) || []).map(function (id) {
    var n = ctx.byId.get(id);
    return n ? '<li><a href="/kp/' + esc(n.id) + '">' + esc(n.name) + '</a></li>' : '';
  }).filter(Boolean);
  if (post.length) sections.push('<section class="kp-sec"><h2>学完这个之后</h2><ul class="kp-links kp-plain">' + post.join('') + '</ul></section>');
  var diag = subject === 'math' ? '/diagnose/?target=' + encodeURIComponent(t.id)
    : '/diagnose/?subject=' + encodeURIComponent(subject) + '&target=' + encodeURIComponent(t.id);
  var qn = ctx.qcount.get(t.id) || 0;
  var practice = qn > 0
    ? '本站共有 ' + qn + ' 道「' + esc(t.name) + '」的配套题。'
    : '「' + esc(t.name) + '」暂无题库配套题，可直接进入诊断，系统会沿先修关系为你出题。';
  sections.push('<section class="kp-sec"><h2>配套练习</h2><p>' + practice + '</p><p><a class="btn btn-lg" href="' + esc(diag) + '">开始诊断自测</a></p></section>');
  return crumb([
    { text: '首页', href: '/' }, { text: '知识点索引', href: '/kp/' },
    { text: name, href: '/kp/' + subject }, { text: t.name }
  ]) + '<h1>' + esc(t.name) + '</h1>' +
    '<p class="kp-info">' + info.map(esc).join(' · ') + '</p>' + sections.join('\n');
}

function notFound() {
  document.title = '未找到知识点｜中小学知识图谱';
  return crumb([{ text: '首页', href: '/' }, { text: '知识点索引', href: '/kp/' }]) +
    '<h1>未找到</h1><p class="kp-info">这个知识点不存在，可能是链接已失效。</p>';
}

async function main() {
  var app = document.getElementById('kp-app');
  try {
    var res = await Promise.all([
      fetch('/data/topics.json'),
      fetch('/data/dependencies.json')
    ]);
    if (!res[0].ok) throw new Error('topics.json HTTP ' + res[0].status);
    var topics = await res[0].json();
    var deps = res[1].ok ? await res[1].json() : [];
    var byId = new Map(topics.map(function (t) { return [t.id, t]; }));
    var pre = new Map();
    var post = new Map();
    deps.forEach(function (e) {
      if (!byId.has(e.topicId) || !byId.has(e.prerequisiteId)) return;
      if (!pre.has(e.topicId)) pre.set(e.topicId, []);
      pre.get(e.topicId).push(e);
      if (!post.has(e.prerequisiteId)) post.set(e.prerequisiteId, []);
      post.get(e.prerequisiteId).push(e.topicId);
    });
    var ctx = { byId: byId, pre: pre, post: post, qcount: new Map() };
    var path = decodeURIComponent(location.pathname).replace(/\/+$/, '');
    var parts = path.split('/').filter(Boolean);
    var html;
    if (parts.length <= 1) {
      html = renderIndex(topics);
    } else {
      var key = parts[1];
      if (SUBJECT_NAME[key]) {
        html = renderSubject(key, topics);
      } else if (byId.has(key)) {
        html = renderTopic(byId.get(key), ctx);
      } else {
        html = notFound();
      }
    }
    app.innerHTML = html;
    window.scrollTo(0, 0);
  } catch (err) {
    app.innerHTML = '<h1>加载失败</h1><p class="kp-info">' + esc(err.message) + '</p>';
  }
}

main();
