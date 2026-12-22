/* B树 练习：引擎 + 渲染 + 题库（题目页和解析页共用） */
(function (root) {
  var uid = 0;
  function N(keys, ch) { return { id: ++uid, keys: keys.slice(), ch: ch || [] }; }
  function T(keys) { return N(keys, [].slice.call(arguments, 1)); }
  function clone(n) { return { id: n.id, keys: n.keys.slice(), ch: n.ch.map(clone) }; }
  function isLeaf(n) { return n.ch.length === 0; }
  function show(n) { return '[' + n.keys.join(', ') + ']'; }

  /* ---------- 模拟引擎：返回每一步的快照 ---------- */
  function simulate(m, init, ops) {
    var maxK = m - 1, minK = Math.ceil(m / 2) - 1, half = Math.ceil(m / 2);
    var rootN = init ? clone(init) : N([]);
    var steps = [], curOp = '初始状态';
    function snap(text, o) {
      o = o || {};
      steps.push({ tree: clone(rootN), text: text, hl: o.hl || [], mark: o.mark, op: curOp, kind: o.kind || '' });
    }
    snap('这是初始的 ' + m + ' 阶 B 树：每个结点最多 ' + maxK + ' 个关键字，非根结点至少 ' + minK + ' 个关键字。' +
      (init ? '' : '（空树）'));

    function insert(k) {
      curOp = '插入 ' + k;
      var path = [], node = rootN, i;
      while (!isLeaf(node)) {
        i = 0; while (i < node.keys.length && node.keys[i] < k) i++;
        path.push({ n: node, i: i }); node = node.ch[i];
      }
      snap('从根出发查找 ' + k + ' 的位置（沿途比较大小），最终落在叶子 ' + show(node) + '，新关键字只能插入叶子。',
        { hl: path.map(function (p) { return p.n.id; }).concat(node.id) });
      var before = show(node), pos = 0;
      while (pos < node.keys.length && node.keys[pos] < k) pos++;
      node.keys.splice(pos, 0, k);
      var over = node.keys.length > maxK;
      snap('把 ' + k + ' 插入叶子 ' + before + '，得到 ' + show(node) + '，关键字个数 ' + node.keys.length +
        (over ? ' > ' + maxK + '，发生【上溢】，需要分裂。' : ' ≤ ' + maxK + '，没有上溢，插入结束。'),
        { hl: [node.id], mark: k, kind: over ? 'warn' : 'ok' });
      while (node.keys.length > maxK) {
        var mid = half - 1, up = node.keys[mid], desc = show(node);
        var right = N(node.keys.slice(mid + 1), node.ch.slice(mid + 1));
        node.keys = node.keys.slice(0, mid); node.ch = node.ch.slice(0, mid + 1);
        var parent, tail;
        if (path.length === 0) {
          parent = N([up], [node, right]); rootN = parent;
          tail = '没有父结点，新建根结点 [' + up + ']，树高 +1，插入结束。';
        } else {
          var p = path.pop(); p.n.keys.splice(p.i, 0, up); p.n.ch.splice(p.i + 1, 0, right); parent = p.n;
          tail = parent.keys.length > maxK
            ? '父结点变为 ' + show(parent) + '，个数 ' + parent.keys.length + ' > ' + maxK + '，继续上溢，向上分裂。'
            : '父结点变为 ' + show(parent) + '，个数合法，插入结束。';
        }
        snap('分裂 ' + desc + '：取第 ⌈' + m + '/2⌉=' + half + ' 个关键字 ' + up + ' 上移到父结点，左半 ' + show(node) +
          '、右半 ' + show(right) + ' 成为它的两个孩子。' + tail,
          { hl: [node.id, right.id, parent.id], mark: up, kind: parent.keys.length > maxK ? 'warn' : 'ok' });
        node = parent;
      }
    }

    function remove(k) {
      curOp = '删除 ' + k;
      var path = [], node = rootN, i;
      for (;;) {
        i = 0; while (i < node.keys.length && node.keys[i] < k) i++;
        if (i < node.keys.length && node.keys[i] === k) break;
        if (isLeaf(node)) { snap('树中不存在 ' + k + '。'); return; }
        path.push({ n: node, i: i }); node = node.ch[i];
      }
      snap('从根出发查找 ' + k + '，在结点 ' + show(node) + ' 中找到它。',
        { hl: path.map(function (p) { return p.n.id; }).concat(node.id), mark: k });
      function chk(n) {
        return n.keys.length < minK && n !== rootN
          ? '关键字个数 ' + n.keys.length + ' < ' + minK + '，发生【下溢】，需要调整。'
          : '关键字个数 ' + n.keys.length + ' ≥ ' + minK + '，没有下溢，删除结束。';
      }
      if (!isLeaf(node)) {
        path.push({ n: node, i: i + 1 });
        var leaf = node.ch[i + 1];
        while (!isLeaf(leaf)) { path.push({ n: leaf, i: 0 }); leaf = leaf.ch[0]; }
        var s = leaf.keys[0];
        snap(k + ' 在非叶结点中，找它的直接后继（右子树中最小的关键字）：' + s + '，位于叶子 ' + show(leaf) +
          '。用 ' + s + ' 代替 ' + k + '，问题转化为删除叶子中的 ' + s + '。', { hl: [node.id, leaf.id], mark: s });
        var lb = show(leaf);
        node.keys[i] = s; leaf.keys.shift();
        snap('用 ' + s + ' 覆盖 ' + k + '，并从叶子 ' + lb + ' 中删去 ' + s + '，叶子变为 ' + show(leaf) + '。' + chk(leaf),
          { hl: [node.id, leaf.id], mark: s, kind: leaf.keys.length < minK ? 'warn' : 'ok' });
        node = leaf;
      } else {
        var b = show(node);
        node.keys.splice(i, 1);
        snap('从叶子 ' + b + ' 中直接删去 ' + k + '，得到 ' + show(node) + '。' + chk(node),
          { hl: [node.id], kind: node.keys.length < minK && node !== rootN ? 'warn' : 'ok' });
      }
      while (node !== rootN && node.keys.length < minK) {
        var pp = path.pop(), par = pp.n, pi = pp.i;
        var L = pi > 0 ? par.ch[pi - 1] : null, R = pi < par.ch.length - 1 ? par.ch[pi + 1] : null;
        var nd = show(node), down, upk;
        if (L && L.keys.length > minK) {
          down = par.keys[pi - 1]; var ld = show(L);
          upk = L.keys.pop(); node.keys.unshift(down); par.keys[pi - 1] = upk;
          if (L.ch.length) node.ch.unshift(L.ch.pop());
          snap('下溢结点 ' + nd + ' 的左兄弟 ' + ld + ' 有 ' + (L.keys.length + 1) + ' 个关键字（> ' + minK + '），可以【向左兄弟借】：父结点的 ' +
            down + ' 下移到下溢结点，左兄弟最大的 ' + upk + ' 上移到父结点' + (node.ch.length ? '，左兄弟最右的子树也随之过继过来' : '') +
            '。调整完毕，删除结束。', { hl: [node.id, L.id, par.id], mark: upk, kind: 'ok' });
          break;
        } else if (R && R.keys.length > minK) {
          down = par.keys[pi]; var rd = show(R);
          upk = R.keys.shift(); node.keys.push(down); par.keys[pi] = upk;
          if (R.ch.length) node.ch.push(R.ch.shift());
          snap('下溢结点 ' + nd + (L ? '的左兄弟只有 ' + minK + ' 个关键字借不了；' : '没有左兄弟；') + '右兄弟 ' + rd + ' 有 ' + (R.keys.length + 1) +
            ' 个关键字（> ' + minK + '），可以【向右兄弟借】：父结点的 ' + down + ' 下移到下溢结点，右兄弟最小的 ' + upk + ' 上移到父结点' +
            (node.ch.length ? '，右兄弟最左的子树也随之过继过来' : '') + '。调整完毕，删除结束。',
            { hl: [node.id, R.id, par.id], mark: upk, kind: 'ok' });
          break;
        } else if (L) {
          down = par.keys[pi - 1]; var ld2 = show(L);
          L.keys.push(down); L.keys = L.keys.concat(node.keys); L.ch = L.ch.concat(node.ch);
          par.keys.splice(pi - 1, 1); par.ch.splice(pi, 1);
          var t1 = '下溢结点 ' + nd + '：左兄弟 ' + ld2 + (R ? '、右兄弟' : '') + '都只有 ' + minK + ' 个关键字，借不了，只能【合并】：父结点的 ' + down +
            ' 下移，与左兄弟、本结点合并为 ' + show(L) + '。';
          node = par;
          snap(t1 + (node === rootN ? (node.keys.length === 0 ? '根结点已经没有关键字了。' : '父结点是根，不再检查下限，结束。') : '父结点现在为 ' + show(node) + '，' + chk(node)),
            { hl: [L.id, par.id], mark: down, kind: (node !== rootN && node.keys.length < minK) ? 'warn' : 'ok' });
        } else {
          down = par.keys[pi]; var rd2 = show(R);
          node.keys.push(down); node.keys = node.keys.concat(R.keys); node.ch = node.ch.concat(R.ch);
          par.keys.splice(pi, 1); par.ch.splice(pi + 1, 1);
          var t2 = '下溢结点 ' + nd + '：没有左兄弟，右兄弟 ' + rd2 + ' 也只有 ' + minK + ' 个关键字，借不了，只能【合并】：父结点的 ' + down +
            ' 下移，与右兄弟、本结点合并为 ' + show(node) + '。';
          var merged = node; node = par;
          snap(t2 + (node === rootN ? (node.keys.length === 0 ? '根结点已经没有关键字了。' : '父结点是根，不再检查下限，结束。') : '父结点现在为 ' + show(node) + '，' + chk(node)),
            { hl: [merged.id, par.id], mark: down, kind: (node !== rootN && node.keys.length < minK) ? 'warn' : 'ok' });
        }
      }
      if (rootN.keys.length === 0 && rootN.ch.length === 1) {
        rootN = rootN.ch[0];
        snap('根结点没有关键字了，它唯一的孩子成为新的根，树高降低 1。删除结束。', { hl: [rootN.id], kind: 'ok' });
      }
    }

    ops.forEach(function (o) { if (o.t === 'ins') insert(o.k); else remove(o.k); });
    return steps;
  }

  /* ---------- 布局 ---------- */
  var CW = 38, NH = 36, GAP = 18, LV = 88, PAD = 22;
  function nw(n) { return Math.max(1, n.keys.length) * CW + 2; }
  function layout(rt) {
    var nodes = [], edges = [], maxD = 0;
    function span(n) {
      if (!n.ch.length) return nw(n);
      var s = 0; n.ch.forEach(function (c, i) { s += span(c) + (i ? GAP : 0); });
      return Math.max(nw(n), s);
    }
    function place(n, left, d) {
      maxD = Math.max(maxD, d);
      var sp = span(n), cx;
      if (!n.ch.length) cx = left + sp / 2;
      else {
        var tot = 0; n.ch.forEach(function (c, i) { tot += span(c) + (i ? GAP : 0); });
        var x = left + (sp - tot) / 2, cs = [];
        n.ch.forEach(function (c) { cs.push(place(c, x, d + 1)); x += span(c) + GAP; });
        cx = (cs[0] + cs[cs.length - 1]) / 2;
        var l0 = cx - nw(n) / 2, regular = n.ch.length === n.keys.length + 1 && n.keys.length > 0;
        cs.forEach(function (c, i) {
          edges.push({ x1: regular ? l0 + 1 + i * CW : cx, y1: d * LV + NH, x2: c, y2: (d + 1) * LV });
        });
      }
      nodes.push({ n: n, cx: cx, y: d * LV, w: nw(n) });
      return cx;
    }
    place(rt, 0, 0);
    return { nodes: nodes, edges: edges, width: span(rt), height: maxD * LV + NH };
  }

  /* ---------- 舞台（动画渲染） ---------- */
  function Stage(el, steps, m) {
    var self = this;
    this.el = el; this.steps = steps; this.m = m; this.els = {};
    this.maxK = m - 1; this.minK = Math.ceil(m / 2) - 1;
    this.layouts = steps.map(function (s) { return layout(s.tree); });
    this.W = 0; this.H = 0;
    this.layouts.forEach(function (l) { self.W = Math.max(self.W, l.width); self.H = Math.max(self.H, l.height); });
    el.classList.add('stage');
    el.style.width = (this.W + PAD * 2) + 'px';
    el.style.height = (this.H + PAD * 2) + 'px';
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('width', this.W + PAD * 2); this.svg.setAttribute('height', this.H + PAD * 2);
    this.svg.setAttribute('class', 'edges');
    el.appendChild(this.svg);
    this.timer = null;
  }
  Stage.prototype.render = function (i) {
    var self = this, s = this.steps[i], L = this.layouts[i], ox = PAD + (this.W - L.width) / 2, seen = {};
    L.nodes.forEach(function (d) {
      var id = d.n.id, el = self.els[id], fresh = false;
      if (!el) {
        el = document.createElement('div'); el.className = 'node'; el.style.opacity = 0;
        self.el.appendChild(el); self.els[id] = el; fresh = true;
        el.style.left = (ox + d.cx - d.w / 2) + 'px'; el.style.top = (PAD + d.y) + 'px';
        void el.offsetWidth;
      }
      seen[id] = 1;
      var h = '';
      if (!d.n.keys.length) h = '<span class="key empty">&nbsp;</span>';
      d.n.keys.forEach(function (k) { h += '<span class="key' + (s.mark === k ? ' mark' : '') + '">' + k + '</span>'; });
      el.innerHTML = h;
      var over = d.n.keys.length > self.maxK, under = d.n !== s.tree && d.n.keys.length < self.minK;
      el.className = 'node' + (s.hl.indexOf(id) >= 0 ? ' hl' : '') + (over || under ? ' bad' : '');
      el.style.width = d.w + 'px';
      el.style.left = (ox + d.cx - d.w / 2) + 'px'; el.style.top = (PAD + d.y) + 'px';
      el.style.opacity = 1;
    });
    Object.keys(this.els).forEach(function (id) {
      if (!seen[id]) { var e = self.els[id]; delete self.els[id]; e.style.opacity = 0; setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 600); }
    });
    var sv = '';
    L.edges.forEach(function (e) {
      sv += '<line x1="' + (ox + e.x1) + '" y1="' + (PAD + e.y1) + '" x2="' + (ox + e.x2) + '" y2="' + (PAD + e.y2) + '"/>';
    });
    this.svg.style.transition = 'none'; this.svg.style.opacity = 0; this.svg.innerHTML = sv;
    clearTimeout(this.timer);
    this.timer = setTimeout(function () { self.svg.style.transition = 'opacity .35s'; self.svg.style.opacity = 1; }, i === 0 || !this.shown ? 0 : 480);
    this.shown = true;
  };

  root.BT = { T: T, simulate: simulate, Stage: Stage, layout: layout, clone: clone };

  /* ---------- 题库 ---------- */
  var treeA = T([50], T([25], T([10]), T([30])), T([70, 90], T([60]), T([80]), T([95, 99])));
  var treeD = T([40, 80], T([20], T([10]), T([30])), T([60], T([50]), T([70])), T([95], T([90]), T([100])));
  var I = function (k) { return { t: 'ins', k: k }; }, D = function (k) { return { t: 'del', k: k }; };
  root.QUESTIONS = [
    { id: 1, type: 'ins', m: 3, title: '3 阶 B 树插入（连锁分裂）', tree: treeA, ops: [I(97)],
      desc: '设有如下 3 阶 B 树，画出向其中插入关键字 <b>97</b> 的过程。' },
    { id: 2, type: 'ins', m: 3, title: '3 阶 B 树逐个建树', tree: null, ops: [8, 12, 5, 20, 15, 30, 25, 18].map(I),
      desc: '依次将关键字 <b>8, 12, 5, 20, 15, 30, 25, 18</b> 插入一棵初始为空的 3 阶 B 树，画出每次插入后的树（重点关注根的分裂）。' },
    { id: 3, type: 'ins', m: 4, title: '4 阶 B 树插入（偶数阶的分裂位置）', tree: T([30, 60], T([10, 20]), T([40, 45, 50]), T([70, 80, 90])), ops: [I(55), I(85)],
      desc: '设有如下 4 阶 B 树，依次插入关键字 <b>55, 85</b>，画出每次插入后的树。<br><span class="hint">提示：4 阶树结点最多 3 个关键字；上溢时取第 ⌈m/2⌉ = 2 个关键字上移。</span>' },
    { id: 4, type: 'ins', m: 5, title: '5 阶 B 树插入', tree: T([50], T([10, 20, 30, 40]), T([60, 70, 80, 90])), ops: [I(35), I(85), I(75)],
      desc: '设有如下 5 阶 B 树，依次插入关键字 <b>35, 85, 75</b>，画出每次插入后的树。' },
    { id: 5, type: 'del', m: 3, title: '3 阶 B 树删除（合并 + 借位）', tree: treeD, ops: [D(10), D(100)],
      desc: '设有如下 3 阶 B 树，依次删除关键字 <b>10, 100</b>，画出每次删除后的树。' },
    { id: 6, type: 'del', m: 3, title: '3 阶 B 树删除非叶结点关键字', tree: treeD, ops: [D(40), D(80)],
      desc: '对与上题相同的 3 阶 B 树，依次删除关键字 <b>40, 80</b>（均为非叶结点中的关键字），画出每次删除后的树。' },
    { id: 7, type: 'del', m: 4, title: '4 阶 B 树删除', tree: T([50], T([20, 35], T([10]), T([25, 28]), T([40, 45])), T([70, 90], T([60, 65]), T([80]), T([95, 99]))), ops: [D(80), D(10), D(50), D(28)],
      desc: '设有如下 4 阶 B 树（非根结点至少 1 个关键字），依次删除关键字 <b>80, 10, 50, 28</b>，画出每次删除后的树。' },
    { id: 8, type: 'del', m: 5, title: '5 阶 B 树删除（树高降低）', tree: T([50], T([20, 30], T([10, 15]), T([22, 25]), T([35, 40])), T([70, 85], T([60, 65]), T([75, 80]), T([90, 95]))), ops: [D(15), D(60)],
      desc: '设有如下 5 阶 B 树（非根结点至少 2 个关键字），依次删除关键字 <b>15, 60</b>，画出每次删除后的树。<br><span class="hint">注意第一次删除会让树的高度降低。</span>' }
  ];
  if (typeof module !== 'undefined') module.exports = root.BT && { BT: root.BT, Q: root.QUESTIONS };
})(typeof window !== 'undefined' ? window : globalThis);
