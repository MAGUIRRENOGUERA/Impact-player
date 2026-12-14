/* Impact Player · page runtime
   Renders each page's template (<template id="dc-tpl">) with its Component class
   (<script type="text/plain" id="dc-src">). Supports {{holes}} in text and attributes,
   on* event holes, <sc-if value> and <sc-for list as>. No dependencies. */
(function () {
  'use strict';
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var ONE = /^\{\{\s*([^}]+?)\s*\}\}$/;
  var BOOL = { required: 1, disabled: 1, checked: 1, hidden: 1, open: 1, selected: 1, autoplay: 1, muted: 1, loop: 1, playsinline: 1, readonly: 1, multiple: 1 };

  function get(vals, scope, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    var ps = path.split('.');
    var v = Object.prototype.hasOwnProperty.call(scope, ps[0]) ? scope[ps[0]] : vals[ps[0]];
    for (var i = 1; i < ps.length && v != null; i++) v = v[ps[i]];
    return v;
  }
  function value(str, vals, scope) {
    var m = str.match(ONE);
    if (m) return get(vals, scope, m[1]);
    return str.replace(HOLE, function (_, p) { var v = get(vals, scope, p); return v == null || typeof v === 'function' ? '' : String(v); });
  }
  function text(v) { return v == null || typeof v === 'function' || typeof v === 'boolean' ? '' : String(v); }

  function buildChildren(tpl, out, before) {
    var ups = [];
    for (var c = tpl.firstChild; c; c = c.nextSibling) {
      var u = buildNode(c, out, before);
      for (var i = 0; i < u.length; i++) ups.push(u[i]);
    }
    return ups;
  }

  function buildNode(t, out, before) {
    if (t.nodeType === 3) {
      var n = document.createTextNode(t.nodeValue);
      out.insertBefore(n, before);
      if (t.nodeValue.indexOf('{{') < 0) return [];
      var src = t.nodeValue;
      return [function (vals, scope) { var s = text(value(src, vals, scope)); if (n.nodeValue !== s) n.nodeValue = s; }];
    }
    if (t.nodeType !== 1) return [];
    var tag = t.localName;
    if (tag === 'sc-if' || tag === 'sc-for') {
      var start = document.createComment(tag), end = document.createComment('/' + tag);
      out.insertBefore(start, before);
      out.insertBefore(end, before);
      return [tag === 'sc-if' ? ifBlock(t, start, end) : forBlock(t, start, end)];
    }
    var el = document.importNode(t, false);
    var ups = [];
    // lighter video on small screens
    if (tag === 'video' && window.matchMedia) {
      if (el.getAttribute('data-src-portrait') && window.matchMedia('(orientation: portrait) and (max-width: 1100px)').matches) {
        el.setAttribute('src', el.getAttribute('data-src-portrait'));
        if (el.getAttribute('data-poster-portrait')) el.setAttribute('poster', el.getAttribute('data-poster-portrait'));
      } else if (el.getAttribute('data-src-small') && window.matchMedia('(max-width: 900px)').matches) {
        el.setAttribute('src', el.getAttribute('data-src-small'));
      }
    }
    var attrs = Array.prototype.slice.call(el.attributes);
    attrs.forEach(function (a) {
      var name = a.name, val = a.value;
      if (name.indexOf('hint-') === 0) { el.removeAttribute(name); return; }
      if (val.indexOf('{{') < 0) return;
      el.removeAttribute(name);
      if (name.slice(0, 2) === 'on') {
        var evt = name.slice(2).toLowerCase();
        el.__h = el.__h || {};
        el.addEventListener(evt, function (e) { var f = el.__h[evt]; if (typeof f === 'function') f(e); });
        ups.push(function (vals, scope) { el.__h[evt] = value(val, vals, scope); });
        return;
      }
      var last;
      ups.push(function (vals, scope) {
        var v = value(val, vals, scope);
        if (v === last) return;
        last = v;
        if (name.indexOf('aria-') === 0 && typeof v === 'boolean') { el.setAttribute(name, String(v)); return; }
        if (v === false || v == null) { el.removeAttribute(name); if (name in BOOL) el[name] = false; return; }
        if (v === true && BOOL[name]) { el.setAttribute(name, ''); return; }
        el.setAttribute(name, String(v));
        if (name === 'value' && 'value' in el) el.value = String(v);
      });
    });
    out.insertBefore(el, before);
    var kids = buildChildren(t, el, null);
    for (var i = 0; i < kids.length; i++) ups.push(kids[i]);
    return ups;
  }

  function clear(start, end) {
    var p = end.parentNode;
    while (start.nextSibling && start.nextSibling !== end) p.removeChild(start.nextSibling);
  }

  function ifBlock(t, start, end) {
    var expr = (t.getAttribute('value') || '').replace(/[{}]/g, '').trim();
    var on = false, ups = [];
    return function (vals, scope) {
      var v = !!get(vals, scope, expr);
      if (v && !on) {
        var frag = document.createDocumentFragment();
        ups = buildChildren(t, frag, null);
        end.parentNode.insertBefore(frag, end);
        on = true;
      } else if (!v && on) { clear(start, end); ups = []; on = false; }
      if (on) for (var i = 0; i < ups.length; i++) ups[i](vals, scope);
    };
  }

  function forBlock(t, start, end) {
    var expr = (t.getAttribute('list') || '').replace(/[{}]/g, '').trim();
    var as = t.getAttribute('as') || 'item';
    var items = [];
    return function (vals, scope) {
      var list = get(vals, scope, expr) || [];
      if (list.length !== items.length) {
        clear(start, end);
        items = list.map(function () {
          var frag = document.createDocumentFragment();
          var ups = buildChildren(t, frag, null);
          end.parentNode.insertBefore(frag, end);
          return ups;
        });
      }
      list.forEach(function (it, i) {
        var sc = Object.assign({}, scope);
        sc[as] = it; sc.$index = i;
        var ups = items[i];
        for (var k = 0; k < ups.length; k++) ups[k](vals, sc);
      });
    };
  }

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (o) {
    if (typeof o === 'function') o = o(this.state);
    Object.assign(this.state, o);
    if (this.__schedule) this.__schedule();
  };

  function start() {
    var tpl = document.getElementById('dc-tpl');
    var srcEl = document.getElementById('dc-src');
    var app = document.getElementById('app');
    if (!tpl || !srcEl || !app) return;
    var props = {};
    try {
      var defs = JSON.parse(srcEl.getAttribute('data-props') || '{}');
      Object.keys(defs).forEach(function (k) { if (k.charAt(0) !== '$' && defs[k] && 'default' in defs[k]) props[k] = defs[k].default; });
    } catch (e) {}
    var Component = new Function('DCLogic', srcEl.textContent + '\n;return Component;')(DCLogic);
    var comp = new Component(props);
    var ups = buildChildren(tpl.content, app, null);
    var queued = false;
    function render() {
      queued = false;
      var vals = comp.renderVals();
      for (var i = 0; i < ups.length; i++) ups[i](vals, {});
    }
    comp.__schedule = function () { if (!queued) { queued = true; Promise.resolve().then(render); } };
    render();
    if (typeof comp.componentDidMount === 'function') comp.componentDidMount();
    window.addEventListener('pagehide', function () { if (typeof comp.componentWillUnmount === 'function') comp.componentWillUnmount(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
