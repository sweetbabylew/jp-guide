// app.js — the leg calculator's page. The arithmetic is in leg-math.js.
//
// One "chair" is a named list of legs, one seat tilt and one pair of sizes
// for the flush cuts (how thick the tenon and the foot are). Each leg is a
// bird's-eye drawing of the seat with typing boxes on it, where one group of
// numbers is worked out from the others:
//   find  'angle' | 'foot' | 'mortise'   which group is worked out
//   known 'height' | 'length'            which of the two is typed in
//   pair  'sr' | 'rs'                    which pair of angles is typed in
// A chair can also have stretchers. Each one names two of the legs (`from`
// and `to`; `across` when the second is the one on the far side of the chair,
// so a leg and itself across is the pair: the two front legs, say) and a
// height off the floor, and the page works out how long it has to be to
// go right through both. The seat width, the seat depth and the stretcher's
// tenon thickness are one each for the whole chair.
// A chair's `shape` is 'square' (all of the above: legs measured from two
// straight edges that meet at a corner) or 'round': a round seat with its legs
// spaced evenly round it, where one set of numbers (`round`) does every leg
// and the stretchers (`roundStretchers`) each name how far round the second
// leg is. A chair keeps both sets, so switching shape loses nothing.
// Everything typed is kept as text, exactly as typed, and saved in this
// browser (localStorage). Nothing leaves the page.

(function () {
  'use strict';

  var M = window.LegMath;
  var STORE_KEY = 'leg-calculator.v1';
  var LENGTH_KEYS = ['mSide', 'mEnd', 'fSide', 'fEnd', 'height', 'length', 'thick'];
  var ANGLE_KEYS = ['result', 'sight', 'rake', 'splay'];
  var CHAIR_KEYS = ['tilt', 'tenonDia', 'footDia'];
  var CHAIR_LENGTH_KEYS = ['tenonDia', 'footDia'];
  // What an empty flush-cut box stands for: a 1 in tenon and a 1 3/4 in foot
  // (Lewis, 2026-11-14), and the nearest round sizes in millimetres.
  var FLUSH_DEFAULT = { in: { tenonDia: 1, footDia: 1.75 }, mm: { tenonDia: 25, footDia: 45 } };
  // Stretchers: the lengths typed for each one, and the three the chair shares.
  var STRETCH_KEYS = ['height', 'legDia'];
  var STRETCH_CHAIR_KEYS = ['width', 'depth', 'stretcherDia'];
  // What an empty stretcher box stands for: a 5/8 in tenon through a leg
  // 1 1/2 in thick (Claude's pick, 2026-11-15; Lewis has not named sizes).
  var STRETCH_DEFAULT = { in: { stretcherDia: 0.625, legDia: 1.5 }, mm: { stretcherDia: 16, legDia: 38 } };
  // A round seat: the lengths typed for it, the numbers that can be worked out
  // instead of typed, and how many legs the page offers.
  var ROUND_LENGTH_KEYS = ['dia', 'mEdge', 'fEdge', 'height', 'length', 'thick'];
  var ROUND_SOLVED_KEYS = ['mEdge', 'fEdge', 'height', 'length', 'angle'];
  var ROUND_COUNTS = ['3', '4'];
  var SOLVED_KEYS = ['mSide', 'mEnd', 'fSide', 'fEnd', 'height', 'length', 'result', 'sight', 'rake', 'splay'];
  var COLORS = { ink: '#2a241e', muted: '#655b50', ground: '#eee5d6', rust: '#923f2b', blue: '#315f89', rule: '#d2c1a5' };

  // ---------------------------------------------------------------- state --

  function uid() { return Math.random().toString(36).slice(2, 10); }

  function newLeg(name, end) {
    return {
      id: uid(), name: name, end: end, find: 'angle', known: 'height', pair: 'sr',
      mSide: '', mEnd: '', fSide: '', fEnd: '', height: '', length: '', thick: '',
      result: '', sight: '', rake: '', splay: '',
    };
  }

  function newRound() {
    return { count: '3', find: 'angle', known: 'height', dia: '', mEdge: '', fEdge: '', height: '', length: '', thick: '', angle: '' };
  }

  function newChair() {
    return {
      id: uid(), name: '', shape: 'square', tilt: '', tenonDia: '', footDia: '', width: '', depth: '', stretcherDia: '',
      legs: [newLeg('Front legs', 'front'), newLeg('Back legs', 'back')], stretchers: [],
      round: newRound(), roundStretchers: [],
    };
  }

  function freshState() {
    var c = newChair();
    c.name = 'Example stool';
    c.shape = 'round';
    Object.assign(c.round, { dia: '13', mEdge: '2 1/4', fEdge: '-1/2', height: '18' });
    return { units: 'in', currentId: c.id, chairs: [c] };
  }

  function pick(v, allowed, fallback) { return allowed.indexOf(v) >= 0 ? v : fallback; }

  // Only save over the version we read. A damaged collection or a newer
  // edit in another tab must not be replaced by this tab's copy.
  var stored;
  var storageProblem = '';
  function load() {
    try {
      stored = window.localStorage.getItem(STORE_KEY);
      if (stored === null) return freshState();
      var raw = JSON.parse(stored);
      if (!raw || !Array.isArray(raw.chairs) || !raw.chairs.length) throw new Error('Invalid projects');
      var chairs = raw.chairs.filter(function (c) { return c && Array.isArray(c.legs); }).map(function (c) {
        var rd = newRound();
        if (c.round && typeof c.round === 'object') {
          rd.count = pick(String(c.round.count), ROUND_COUNTS, '3');
          rd.find = pick(c.round.find, ['angle', 'foot', 'mortise'], 'angle');
          rd.known = pick(c.round.known, ['height', 'length'], 'height');
          ROUND_LENGTH_KEYS.concat(['angle']).forEach(function (k) { rd[k] = c.round[k] == null ? '' : String(c.round[k]); });
        }
        return {
          id: String(c.id || uid()),
          name: String(c.name || ''),
          shape: pick(c.shape, ['square', 'round'], 'square'),
          round: rd,
          roundStretchers: (Array.isArray(c.roundStretchers) ? c.roundStretchers : []).filter(Boolean).map(function (s) {
            return {
              id: String(s.id || uid()), name: String(s.name || ''), step: String(s.step || '1'),
              height: s.height == null ? '' : String(s.height), legDia: s.legDia == null ? '' : String(s.legDia),
            };
          }),
          tilt: c.tilt == null ? '' : String(c.tilt),
          tenonDia: c.tenonDia == null ? '' : String(c.tenonDia),
          footDia: c.footDia == null ? '' : String(c.footDia),
          width: c.width == null ? '' : String(c.width),
          depth: c.depth == null ? '' : String(c.depth),
          stretcherDia: c.stretcherDia == null ? '' : String(c.stretcherDia),
          stretchers: (Array.isArray(c.stretchers) ? c.stretchers : []).filter(Boolean).map(function (s) {
            return {
              id: String(s.id || uid()), name: String(s.name || ''), from: String(s.from || ''), to: String(s.to || ''), across: !!s.across,
              height: s.height == null ? '' : String(s.height), legDia: s.legDia == null ? '' : String(s.legDia),
            };
          }),
          legs: c.legs.filter(Boolean).map(function (l) {
            var leg = newLeg(String(l.name || ''), pick(l.end, ['front', 'back'], 'front'));
            leg.id = String(l.id || leg.id);
            leg.find = pick(l.find, ['angle', 'foot', 'mortise'], 'angle');
            leg.known = pick(l.known, ['height', 'length'], 'height');
            leg.pair = pick(l.pair, ['sr', 'rs'], 'sr');
            LENGTH_KEYS.concat(ANGLE_KEYS).forEach(function (k) {
              leg[k] = l[k] == null ? '' : String(l[k]);
            });
            return leg;
          }),
        };
      });
      if (chairs.length !== raw.chairs.length) throw new Error('Invalid project');
      var current = chairs.some(function (c) { return c.id === raw.currentId; }) ? raw.currentId : chairs[0].id;
      return { units: pick(raw.units, ['in', 'mm'], 'in'), currentId: current, chairs: chairs };
    } catch (e) {
      storageProblem = 'Cannot read saved projects. Changes will not be saved. Copy or print your plan.';
      return freshState();
    }
  }

  var state = load();

  function showSaveStatus(message) {
    var note = document.getElementById('saved-note');
    note.classList.toggle('problem', !!message);
    var text = message || (stored === null ? 'Edits save in this browser' : 'Saved in this browser');
    if (note.textContent !== text) note.textContent = text;
  }

  function save() {
    document.getElementById('copy-text').hidden = true;
    document.getElementById('copy-note').textContent = '';
    if (storageProblem) return;
    try {
      if (window.localStorage.getItem(STORE_KEY) !== stored) {
        storageProblem = 'Projects changed in another tab. Copy your changes before reloading. Saving is paused.';
        return showSaveStatus(storageProblem);
      }
      var next = JSON.stringify(state);
      window.localStorage.setItem(STORE_KEY, next);
      stored = next;
      showSaveStatus();
    } catch (e) {
      showSaveStatus('Changes could not be saved. Copy or print your plan.');
    }
  }

  function chair() {
    for (var i = 0; i < state.chairs.length; i += 1) if (state.chairs[i].id === state.currentId) return state.chairs[i];
    return state.chairs[0];
  }

  function legById(id) {
    var legs = chair().legs;
    for (var i = 0; i < legs.length; i += 1) if (legs[i].id === id) return legs[i];
    return null;
  }

  function isRound() { return chair().shape === 'round'; }
  function round() { return chair().round; }
  function roundCount() { return parseInt(round().count, 10) || 3; }

  // ------------------------------------------------------------- answering --

  function isInput(leg, key) {
    switch (key) {
      case 'mSide': case 'mEnd': return leg.find !== 'mortise';
      case 'fSide': case 'fEnd': return leg.find !== 'foot';
      case 'height': return leg.known === 'height';
      case 'length': return leg.known === 'length';
      case 'result': case 'sight': return leg.find !== 'angle' && leg.pair === 'sr';
      case 'rake': case 'splay': return leg.find !== 'angle' && leg.pair === 'rs';
      default: return true;
    }
  }

  // The tenon or foot thickness for the flush cuts: what is typed, or the
  // usual size when the box is empty.
  function flushDefault(key) { return FLUSH_DEFAULT[state.units === 'mm' ? 'mm' : 'in'][key]; }
  function flushSize(key) {
    var v = M.parseLength(chair()[key], state.units);
    return v == null ? flushDefault(key) : v;
  }

  function solve(leg) {
    var q = { find: leg.find, known: leg.known, pair: leg.pair, end: leg.end, tilt: M.parseAngle(chair().tilt) };
    CHAIR_LENGTH_KEYS.forEach(function (k) { q[k] = flushSize(k); });
    LENGTH_KEYS.forEach(function (k) { q[k] = M.parseLength(leg[k], state.units); });
    ANGLE_KEYS.forEach(function (k) { q[k] = M.parseAngle(leg[k]); });
    return M.solveLeg(q);
  }

  // Change one of a leg's either-or choices. Any box that turns from a
  // worked-out number into a typing box starts with the number it showed, so
  // "the angle came out 22.6, what if I bore at 22?" is one click and one edit.
  function setChoice(leg, prop, value) {
    var before = solve(leg);
    var was = {};
    SOLVED_KEYS.forEach(function (k) { was[k] = isInput(leg, k); });
    leg[prop] = value;
    if (!before.ok) return;
    // Resultant and sightline carry no direction, so a leg that leans away
    // from an edge keeps its lean by going over as rake and splay.
    if (prop === 'find' && value !== 'angle' && (before.rake < -1e-9 || before.splay < -1e-9)) leg.pair = 'rs';
    SOLVED_KEYS.forEach(function (k) {
      if (was[k] || !isInput(leg, k)) return;
      leg[k] = LENGTH_KEYS.indexOf(k) >= 0 ? M.inputText(before[k], state.units) : M.angleInputText(before[k]);
    });
  }

  // The same three, for a round seat.
  function isRoundInput(key) {
    var rd = round();
    switch (key) {
      case 'mEdge': return rd.find !== 'mortise';
      case 'fEdge': return rd.find !== 'foot';
      case 'height': return rd.known === 'height';
      case 'length': return rd.known === 'length';
      case 'angle': return rd.find !== 'angle';
      default: return true;
    }
  }

  function solveRound() {
    var rd = round();
    var q = { find: rd.find, known: rd.known, count: roundCount(), angle: M.parseAngle(rd.angle) };
    CHAIR_LENGTH_KEYS.forEach(function (k) { q[k] = flushSize(k); });
    ROUND_LENGTH_KEYS.forEach(function (k) { q[k] = M.parseLength(rd[k], state.units); });
    return M.solveRound(q);
  }

  function setRoundChoice(prop, value) {
    var rd = round();
    var before = solveRound();
    var was = {};
    ROUND_SOLVED_KEYS.forEach(function (k) { was[k] = isRoundInput(k); });
    rd[prop] = value;
    if (!before.ok) return;
    ROUND_SOLVED_KEYS.forEach(function (k) {
      if (was[k] || !isRoundInput(k)) return;
      rd[k] = k === 'angle' ? M.angleInputText(before.angle) : M.inputText(before[k], state.units);
    });
  }

  function unitWord() { return state.units === 'mm' ? 'mm' : 'in'; }
  function len(v) { return M.formatLength(v, state.units) + ' ' + unitWord(); }
  function lenUp(v) { return M.formatLengthUp(v, state.units) + ' ' + unitWord(); }
  function endWord(leg) { return leg.end === 'back' ? 'back' : 'front'; }
  function tilted(r) { return Math.abs(r.tilt) > 1e-9; }

  function shown(key, r) {
    if (!r.ok) return '—';
    return LENGTH_KEYS.indexOf(key) >= 0 ? len(r[key]) : M.formatAngle(r[key]);
  }

  function listWords(items) {
    if (items.length < 2) return items.join('');
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  function fieldWords(leg, keys) {
    var e = endWord(leg);
    var names = {
      mSide: 'the mortise from the side edge', mEnd: 'the mortise from the ' + e + ' edge',
      fSide: 'the foot from the side edge', fEnd: 'the foot from the ' + e + ' edge',
      height: 'the height', length: 'the leg length', thick: 'the seat thickness', tilt: 'the seat tilt',
      result: 'the resultant', sight: 'the sightline', rake: 'the rake', splay: 'the splay',
      tenonDia: 'the tenon diameter', footDia: 'the foot diameter',
    };
    var has = function (k) { return keys.indexOf(k) >= 0; };
    var out = [];
    keys.forEach(function (k) {
      if (k === 'mSide' && has('mEnd')) out.push('where the mortise is');
      else if (k === 'mEnd' && has('mSide')) return;
      else if (k === 'fSide' && has('fEnd')) out.push('where the foot lands');
      else if (k === 'fEnd' && has('fSide')) return;
      else out.push(names[k]);
    });
    return listWords(out);
  }

  // Why there is no answer yet, in plain words.
  function explain(leg, r) {
    if (r.unreadable) {
      return {
        problem: true,
        text: 'Cannot read ' + fieldWords(leg, r.unreadable) + '. Lengths read like '
          + (state.units === 'mm' ? '432 or 431.8' : '17 1/2 or 17.5') + ', angles like 22.5.',
      };
    }
    if (r.missing) return { problem: false, text: 'Still needed: ' + fieldWords(leg, r.missing) + '.' };
    var msgs = {
      'numeric-range': 'These numbers are too large. Check the measurements and units.',
      'height-zero': 'The height has to be more than zero.',
      'length-zero': 'The leg length has to be more than zero.',
      'too-short': 'That leg is too short to reach. Seen from above the foot is ' + (r.run != null ? len(r.run) : 'some way')
        + ' from the mortise, so the leg has to be longer than that.',
      'rake-splay-range': 'Rake and splay each have to be less than 90°.',
      'resultant-range': 'The resultant has to be 0° or more and less than 90°.',
      'sightline-range': 'The sightline runs from 0° (leaning straight sideways) to 90° (leaning straight toward the front or back).',
      'thick-negative': 'The seat thickness cannot be a minus number.',
      'dia-negative': 'The tenon and foot diameters cannot be minus numbers.',
      'tilt-range': 'The seat tilt has to be less than 45°.',
      'mortise-on-floor': 'With that tilt the seat reaches the floor before it reaches the mortise. Check the height and the tilt.',
      'leg-level': 'With those angles the leg never comes down out of the seat.',
    };
    return { problem: true, text: msgs[r.error] || 'These numbers do not make a leg.' };
  }

  var ROUND_WORDS = {
    dia: 'the seat diameter', mEdge: 'the mortise from the edge', fEdge: 'the foot from the edge',
    height: 'the height', length: 'the leg length', thick: 'the seat thickness', angle: 'the angle',
    tenonDia: 'the tenon diameter', footDia: 'the foot diameter',
  };

  // Why a round seat's legs have no answer yet, in plain words.
  function explainRound(r) {
    var words = function (keys) { return listWords(keys.map(function (k) { return ROUND_WORDS[k]; })); };
    if (r.unreadable) {
      return {
        problem: true,
        text: 'Cannot read ' + words(r.unreadable) + '. Lengths read like '
          + (state.units === 'mm' ? '432 or 431.8' : '17 1/2 or 17.5') + ', angles like 12.5.',
      };
    }
    if (r.missing) return { problem: false, text: 'Still needed: ' + words(r.missing) + '.' };
    var half = r.limit != null ? 'Half the diameter is ' + len(r.limit) + ', so it has to be less than that from the edge.' : '';
    var msgs = {
      'numeric-range': 'These numbers are too large. Check the measurements and units.',
      'height-zero': 'The height has to be more than zero.',
      'length-zero': 'The leg length has to be more than zero.',
      'too-short': 'That leg is too short to reach. Seen from above the foot is ' + (r.run != null ? len(r.run) : 'some way')
        + ' from the mortise, so the leg has to be longer than that.',
      'angle-range': 'Use an angle greater than −90° and less than 90°.',
      'thick-negative': 'The seat thickness cannot be a minus number.',
      'dia-negative': 'The tenon and foot diameters cannot be minus numbers.',
      'seat-zero': 'The seat diameter has to be more than zero.',
      'mortise-off': 'That puts the mortise out past the edge of the seat. It is measured in from the edge, toward the centre.',
      'mortise-centre': 'That puts the mortise at the centre of the seat or past it. ' + half,
      'foot-centre': 'That puts the feet together in the middle, or past each other. ' + half,
    };
    return { problem: true, text: msgs[r.error] || 'These numbers do not make a leg.' };
  }

  // -------------------------------------------------------------- pictures --

  function f1(n) { return (Math.round(n * 10) / 10).toFixed(1); }
  function line(x1, y1, x2, y2, stroke, width, dash, extra) {
    return '<line x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2) + '" y2="' + f1(y2) + '" stroke="' + stroke
      + '" stroke-width="' + width + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' stroke-linecap="round"' + (extra || '') + '/>';
  }
  function text(x, y, s, anchor, cls, extra) {
    return '<text x="' + f1(x) + '" y="' + f1(y) + '" text-anchor="' + (anchor || 'start') + '"'
      + (cls ? ' class="' + cls + '"' : '') + (extra || '') + '>' + s + '</text>';
  }
  function anchorFor(vx) { return vx > 0.35 ? 'start' : vx < -0.35 ? 'end' : 'middle'; }

  // To scale, looking down on the seat: the corner, the mortise, the foot and
  // the sightline. On a tilted seat the sightline does not point at the foot,
  // so it is drawn as its own line.
  function planSvg(leg, r) {
    var W = 300, HH = 250, pad = 38;
    var mEnd = r.mEndPlan;
    var xmin = Math.min(0, r.mSide, r.fSide), xmax = Math.max(0, r.mSide, r.fSide);
    var ymin = Math.min(0, mEnd, r.fEnd), ymax = Math.max(0, mEnd, r.fEnd);
    var span = Math.max(xmax - xmin, ymax - ymin);
    if (!(span > 0)) span = 1;
    var sx = xmax + span * 0.4, sy = ymax + span * 0.4;
    var x0 = xmin - span * 0.1, y0 = ymin - span * 0.1;
    var s = Math.min((W - 2 * pad) / (sx - x0), (HH - 2 * pad) / (sy - y0));
    var back = leg.end === 'back';
    var X = function (x) { return pad + (x - x0) * s; };
    var Y = function (y) { return back ? pad + (y - y0) * s : HH - pad - (y - y0) * s; };
    var cx = X(0), cy = Y(0), ex = X(sx), ey = Y(sy);
    var mx = X(r.mSide), my = Y(mEnd), fx = X(r.fSide), fy = Y(r.fEnd);
    var p = [];
    p.push('<polygon points="' + [cx, cy, ex, cy, ex, ey, cx, ey].map(f1).join(' ') + '" fill="' + COLORS.ground + '"/>');
    p.push(line(cx, cy, ex, cy, COLORS.ink, 2));
    p.push(line(cx, cy, cx, ey, COLORS.ink, 2));
    p.push(text(cx - 8, (cy + ey) / 2, 'side edge', 'middle', 'lbl-muted',
      ' transform="rotate(-90 ' + f1(cx - 8) + ' ' + f1((cy + ey) / 2) + ')"'));
    p.push(text((cx + ex) / 2, cy + (back ? -8 : 16), endWord(leg) + ' edge', 'middle', 'lbl-muted'));

    var legLen = Math.hypot(fx - mx, fy - my);
    if (legLen > 0.5) p.push(line(mx, my, fx, fy, COLORS.rust, 3));
    if (!r.plumb) {
      // The way the sightline runs on the page: toward the side edge is left,
      // toward the end edge is down for a front leg and up for a back leg.
      var wx = -r.sightSide, wy = back ? -r.sightEnd : r.sightEnd;
      var wl = Math.hypot(wx, wy) || 1, ux = wx / wl, uy = wy / wl;
      var bdir = ux >= -1e-6 ? 1 : -1;
      var reach = Math.max(legLen, 40);
      p.push(line(mx - 44, my, mx + 44, my, COLORS.muted, 1, '4 4'));
      p.push(line(mx - ux * 13, my - uy * 13, mx + ux * (reach + 16), my + uy * (reach + 16), COLORS.rust, 1, '5 4'));
      if (r.sight >= 1) {
        var R = 24;
        var sweep = bdir * uy > 0 ? 1 : 0;
        p.push('<path d="M ' + f1(mx + bdir * R) + ' ' + f1(my) + ' A ' + R + ' ' + R + ' 0 0 ' + sweep + ' '
          + f1(mx + ux * R) + ' ' + f1(my + uy * R) + '" fill="none" stroke="' + COLORS.blue + '" stroke-width="1.5"/>');
        var bx = bdir + ux, by = uy, bl = Math.hypot(bx, by) || 1;
        p.push(text(mx + (bx / bl) * (R + 20), my + (by / bl) * (R + 20) + 4, M.formatAngle(r.sight), 'middle', 'num'));
      }
      p.push(text(mx - ux * 20, my - uy * 20 + (Math.abs(uy) < 0.35 ? -9 : 4), 'mortise', anchorFor(-ux)));
    } else {
      p.push(text(mx + 12, my - 10, 'mortise', 'start'));
    }
    if (legLen > 0.5) {
      var lx = (fx - mx) / legLen, ly = (fy - my) / legLen;
      p.push(text(fx + lx * 12, fy + ly * 12 + (Math.abs(ly) < 0.35 ? 13 : 4), 'foot', anchorFor(lx)));
      if (legLen >= 34) {
        // How far the foot is from the mortise, written beside the leg on the
        // side away from the sightline's angle so the two do not collide.
        var nx = -ly, ny = lx;
        if (nx * (lx >= -1e-6 ? 1 : -1) > 0 || (Math.abs(nx) < 1e-6 && ny > 0)) { nx = -nx; ny = -ny; }
        var a = anchorFor(nx);
        p.push(text((mx + fx) / 2 + nx * 9, (my + fy) / 2 + ny * 9 + (a === 'middle' ? (ny > 0 ? 12 : -2) : (ny > 0 ? 10 : 2)),
          len(r.run), a, 'num'));
      }
    }
    p.push('<circle cx="' + f1(mx) + '" cy="' + f1(my) + '" r="6.5" fill="#fff" stroke="' + COLORS.ink + '" stroke-width="1.5"/>');
    p.push(line(mx - 9, my, mx + 9, my, COLORS.ink, 1));
    p.push(line(mx, my - 9, mx, my + 9, COLORS.ink, 1));
    p.push('<circle cx="' + f1(fx) + '" cy="' + f1(fy) + '" r="4.5" fill="' + COLORS.rust + '"/>');
    return '<svg viewBox="0 0 ' + W + ' ' + HH + '" role="img" aria-label="The seat from above, to scale: the mortise, the foot and the sightline">'
      + p.join('') + '</svg>';
  }

  // To scale, looking square at the leg: plumb height, run along the floor,
  // leg length. The seat is drawn as far as its edge in that direction, so a
  // foot that lands outside the seat shows outside it. On a level seat the
  // angle is the resultant; on a tilted seat the seat is not drawn tilted, so
  // the angle shown is the lean off plumb.
  function sideSvg(leg, r) {
    var W = 300, HH = 250, padL = 78, padR = 84, padT = 30, padB = 40;
    var H = r.heightAtMortise;
    var s = Math.min((W - padL - padR) / Math.max(r.run, 1e-9), (HH - padT - padB) / H);
    var tx = padL, ty = padT, fx = padL + r.run * s, fy = padT + H * s;
    var tilt = tilted(r);
    var p = [];
    var seatL = tx - 44, seatFar = W - 14;
    var edgeX = r.edgeRun == null ? null : tx + r.edgeRun * s;
    var ends = edgeX != null && edgeX < seatFar - 4; // the seat's edge is in the picture
    var seatR = ends ? edgeX : seatFar;
    p.push('<rect x="' + f1(seatL) + '" y="' + f1(ty - 10) + '" width="' + f1(seatR - seatL) + '" height="10" fill="' + COLORS.ground + '"/>');
    p.push(line(seatL, ty - 10, seatR, ty - 10, COLORS.ink, 1));
    if (ends) p.push(line(seatR, ty - 10, seatR, ty, COLORS.ink, 1));
    p.push(line(seatL, ty, seatR, ty, COLORS.ink, 3));
    p.push(text(seatL, ty - 15, 'seat', 'start', 'lbl-muted'));
    if (ends) {
      p.push(text(seatR + 7, ty - 1, r.edgeName === 'rim' ? 'edge' : (r.edgeName === 'side' ? 'side' : endWord(leg)) + ' edge', 'start', 'lbl-muted'));
    }
    p.push(line(14, fy, W - 14, fy, COLORS.ink, 1.5));
    p.push(text(W - 14, fy + 16, 'floor', 'end', 'lbl-muted'));
    p.push(line(tx, ty, tx, fy, COLORS.muted, 1, '4 4'));
    p.push(line(tx, ty, fx, fy, COLORS.rust, 4));
    p.push(text(tx - 8, (ty + fy) / 2 + 4, len(H), 'end', 'num'));
    p.push(text(tx - 8, (ty + fy) / 2 + 19, tilt ? 'at mortise' : 'height', 'end', 'lbl-muted'));
    if (r.run * s > 0.5) {
      var d = Math.hypot(fx - tx, fy - ty) || 1, ux = (fx - tx) / d, uy = (fy - ty) / d;
      p.push(text((tx + fx) / 2 + 12, (ty + fy) / 2 - 13, len(r.length), 'start', 'num'));
      p.push(text((tx + fx) / 2 + 12, (ty + fy) / 2 + 1, 'leg', 'start', 'lbl-muted'));
      p.push(text((tx + fx) / 2, fy + 16, len(r.run), 'middle', 'num'));
      var ang = tilt ? r.plumbAngle : r.result;
      if (ang >= 1) {
        var R = Math.min(40, Math.max(22, d * 0.35));
        p.push('<path d="M ' + f1(tx) + ' ' + f1(ty + R) + ' A ' + f1(R) + ' ' + f1(R) + ' 0 0 0 '
          + f1(tx + ux * R) + ' ' + f1(ty + uy * R) + '" fill="none" stroke="' + COLORS.blue + '" stroke-width="1.5"/>');
        p.push(text(tx + ux * (R + 6) + 8, ty + uy * (R + 6) + 2, M.formatAngle(ang) + (tilt ? ' off plumb' : ''), 'start', 'num'));
      }
    } else {
      p.push(text(tx + 10, (ty + fy) / 2 + 4, 'leg ' + len(r.length), 'start', 'num'));
    }
    return '<svg viewBox="0 0 ' + W + ' ' + HH + '" role="img" aria-label="The leg from the side, to scale: height, leg length and its lean">'
      + p.join('') + '</svg>';
  }

  function turnText(deg) { return Math.abs(deg - Math.round(deg)) < 1e-9 ? Math.round(deg) + '°' : M.formatAngle(deg); }

  // To scale, looking down on a round seat: every mortise and foot, the circle
  // the mortises sit on, the sightline through the centre for one leg, and how
  // far it is from one mortise to the next.
  function roundPlanSvg(r) {
    var W = 300, HH = 250, pad = 34;
    var L = r.layout, n = r.count, R = r.dia / 2;
    var reach = Math.max(R, L.footRadius, L.mortiseRadius);
    var s = (Math.min(W, HH) / 2 - pad) / reach;
    var cx = W / 2, cy = HH / 2 - 4;
    // Leg 0 points down the page; the rest follow round.
    var at = function (k, rho) {
      var t = Math.PI / 2 + 2 * Math.PI * k / n;
      return [cx + rho * s * Math.cos(t), cy + rho * s * Math.sin(t)];
    };
    var p = [];
    p.push('<circle cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="' + f1(R * s) + '" fill="' + COLORS.ground + '" stroke="' + COLORS.ink + '" stroke-width="2"/>');
    p.push('<circle cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="' + f1(L.mortiseRadius * s) + '" fill="none" stroke="' + COLORS.muted
      + '" stroke-width="1" stroke-dasharray="2 4"/>');
    var feet = [];
    for (var i = 0; i < n; i += 1) feet.push(at(i, L.footRadius).map(f1).join(','));
    p.push('<polygon points="' + feet.join(' ') + '" fill="none" stroke="' + COLORS.rust + '" stroke-dasharray="5 5" opacity=".6"/>');
    var far = Math.max(L.mortiseRadius, L.footRadius) * s + 14;
    p.push(line(cx, cy, cx, cy + far, COLORS.rust, 1, '5 4'));
    // One mortise to the next, in a straight line.
    var m0 = at(0, L.mortiseRadius), m1 = at(1, L.mortiseRadius);
    p.push(line(m0[0], m0[1], m1[0], m1[1], COLORS.blue, 1, '4 4'));
    var midx = (m0[0] + m1[0]) / 2, midy = (m0[1] + m1[1]) / 2, ml = Math.hypot(midx - cx, midy - cy) || 1;
    var ox = (midx - cx) / ml, oy = (midy - cy) / ml;
    p.push(text(midx + ox * 9, midy + oy * 9 + 4, len(L.mortiseChord), anchorFor(ox), 'num'));
    // The turn from one leg to the next, between the last leg and leg 0.
    var Ra = 17, ta = Math.PI / 2 - 2 * Math.PI / n, tm = Math.PI / 2 - Math.PI / n;
    p.push('<path d="M ' + f1(cx + Ra * Math.cos(ta)) + ' ' + f1(cy + Ra * Math.sin(ta)) + ' A ' + Ra + ' ' + Ra + ' 0 0 1 '
      + f1(cx) + ' ' + f1(cy + Ra) + '" fill="none" stroke="' + COLORS.blue + '" stroke-width="1.5"/>');
    p.push(text(cx + (Ra + 7) * Math.cos(tm), cy + (Ra + 7) * Math.sin(tm) + 6, turnText(r.between), 'start', 'num'));
    var legPx = Math.abs(L.footRadius - L.mortiseRadius) * s;
    for (var k = 0; k < n; k += 1) {
      var m = at(k, L.mortiseRadius), f = at(k, L.footRadius);
      if (k > 0) p.push(line(cx, cy, m[0], m[1], COLORS.muted, 1, '2 4'));
      if (legPx > 0.5) p.push(line(m[0], m[1], f[0], f[1], COLORS.rust, 3));
    }
    for (k = 0; k < n; k += 1) {
      m = at(k, L.mortiseRadius);
      f = at(k, L.footRadius);
      p.push('<circle cx="' + f1(m[0]) + '" cy="' + f1(m[1]) + '" r="6" fill="#fff" stroke="' + COLORS.ink + '" stroke-width="1.5"/>');
      p.push(line(m[0] - 8, m[1], m[0] + 8, m[1], COLORS.ink, 1));
      p.push(line(m[0], m[1] - 8, m[0], m[1] + 8, COLORS.ink, 1));
      p.push('<circle cx="' + f1(f[0]) + '" cy="' + f1(f[1]) + '" r="4.5" fill="' + COLORS.rust + '"/>');
    }
    p.push(line(cx - 4, cy, cx + 4, cy, COLORS.ink, 1));
    p.push(line(cx, cy - 4, cx, cy + 4, COLORS.ink, 1));
    var f0 = at(0, L.footRadius);
    if (legPx >= 16) {
      p.push(text(m0[0] + 12, m0[1] + 4, 'mortise', 'start'));
      p.push(text(f0[0] + 10, f0[1] + 4, 'foot', 'start'));
    } else {
      p.push(text(m0[0] + 12, m0[1] + 4, r.plumb ? 'mortise, foot under it' : 'mortise and foot', 'start'));
    }
    if (legPx >= 26) {
      // How far the foot is from the mortise, beside the leg. Where the seat's
      // rim would run through the number there, it goes below the foot instead.
      var rimAt = function (dx) { return cy + Math.sqrt(Math.max(0, R * s * R * s - dx * dx)); };
      var clash = function (base) { return rimAt(9) > base - 11 && rimAt(58) < base + 3; };
      var beside = (m0[1] + f0[1]) / 2 + 4, below = f0[1] + 16;
      p.push(text(m0[0] - 9, clash(beside) && !clash(below) ? below : beside, len(r.run), 'end', 'num'));
    }
    return '<svg viewBox="0 0 ' + W + ' ' + HH + '" role="img" aria-label="The round seat from above, to scale: every mortise and foot, and the line from the centre that each leg leans along">'
      + p.join('') + '</svg>';
  }

  // ---------------------------------------------------------------- answer --

  function place(v, edge, onIt) {
    var t = M.formatLength(Math.abs(v), state.units);
    if (t === '0') return onIt + ' the ' + edge + ' edge';
    return '<b>' + t + ' ' + unitWord() + '</b> ' + (v < 0 ? 'out past' : 'from') + ' the ' + edge + ' edge';
  }

  function leanWords(deg, toward, away) {
    var t = M.formatAngle(Math.abs(deg));
    if (t === '0.0°') return null;
    return '<b>' + t + '</b> ' + (deg > 0 ? toward : away);
  }

  // What going through the seat takes, and what sawing the tenon flush with
  // the seat and the foot flush with the floor takes.
  function lengthLines(r) {
    var h = '';
    if (r.through != null) {
      h += '<li>Going through the ' + len(r.thick) + ' seat takes <b>' + len(r.through) + '</b> of leg.</li>';
    }
    if (r.rough != null) {
      var cuts = [];
      if (r.trimTenon > 1e-9) cuts.push('<b>' + lenUp(r.trimTenon) + '</b> off the ' + len(r.tenonDia) + ' tenon');
      if (r.trimFoot > 1e-9) cuts.push('<b>' + lenUp(r.trimFoot) + '</b> off the ' + len(r.footDia) + ' foot');
      if (cuts.length) {
        h += '<li>Cutting flush takes at least ' + cuts.join(' and ') + (r.roughThrough == null
          ? ', so start with a leg at least <b>' + lenUp(r.rough) + '</b> long.'
          : '. Start with a leg at least <b>' + lenUp(r.rough) + '</b> long with the mark on top of the seat, or <b>'
            + lenUp(r.roughThrough) + '</b> with it underneath.') + '</li>';
      }
    }
    return h;
  }

  function countWord(n) { return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n] || String(n); }

  // Where a mortise or a foot is against the rim of a round seat, in words.
  function rimWords(v, onIt, bold) {
    var t = M.formatLength(Math.abs(v), state.units);
    if (t === '0') return onIt + ' the edge of the seat';
    var n = t + ' ' + unitWord();
    return (bold ? '<b>' + n + '</b>' : n) + (v < 0 ? ' out past the edge of the seat' : ' from the edge of the seat');
  }

  function roundAnswerHtml(r) {
    if (!r.ok) {
      var why = explainRound(r);
      return '<p class="waiting' + (why.problem ? ' problem' : '') + '">' + why.text + '</p>';
    }
    var rd = round(), n = r.count, L = r.layout;
    var outward = r.angle > 0;
    function stat(value, label) {
      return '<div class="stat"><b>' + value + '</b><span>' + label + '</span></div>';
    }
    function reading(label, value) {
      return '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
    }
    var h = '<div class="stats">'
      + (rd.find === 'angle' ? stat(M.formatAngle(r.result), 'Off square')
        : rd.find === 'foot' ? stat(len(r.fEdge), 'Foot from rim') : stat(len(r.mEdge), 'Mortise from rim'))
      + (rd.known === 'height' ? stat(len(r.length), 'Mark to floor') : stat(len(r.height), 'Height to mark'))
      + stat(lenUp(r.rough), 'Min. blank · top')
      + '</div>';
    h += '<div class="round-detail">';
    if (r.roughThrough != null) {
      h += '<p class="reading">Marking underneath? Start with at least <b>' + lenUp(r.roughThrough)
        + '</b> per leg, including <b>' + len(r.through) + '</b> through the seat.</p>';
    } else {
      h += '<p class="hint">The minimum blank assumes a mark on top. For an underside mark, enter seat thickness.</p>';
    }
    if (rd.find === 'foot') h += '<p class="reading">Each foot lands ' + rimWords(r.fEdge, 'straight under', true) + '.</p>';
    if (rd.find === 'mortise') h += '<p class="reading">Mark each mortise ' + rimWords(r.mEdge, 'on', true) + ', toward the centre.</p>';
    if (rd.known === 'length') h += '<p class="reading">The seat sits <b>' + len(r.height) + '</b> off the floor at the mark.</p>';
    h += '<p class="reading">' + (r.plumb ? 'The legs are plumb. Bore square to the seat.'
      : 'Sight from the seat centre through each mortise. Each foot lands <b>' + len(r.run)
      + (outward ? ' outward' : ' inward') + '</b> from its mortise.') + '</p>';
    h += '<div class="pics">'
      + (L ? '<figure>' + roundPlanSvg(r) + '<figcaption>Plan · dashed lines join the feet</figcaption></figure>' : '')
      + '<figure>' + sideSvg(null, r) + '<figcaption>Side view · square to the sightline</figcaption></figure></div>';
    h += '<div class="eyebrow">Layout · ' + n + ' legs at ' + turnText(r.between) + '</div>';
    if (L) {
      h += '<dl class="readings">'
        + reading('Mortise circle radius', len(L.mortiseRadius))
        + reading('Mortise to mortise', len(L.mortiseChord))
        + reading('Foot circle radius', len(L.footRadius))
        + reading('Foot to foot', len(L.footChord)) + '</dl>';
      h += '<p class="reading">' + (n === 3
        ? 'Set dividers to the mortise circle radius. Step around the circle six times and mark every other point.'
        : 'Draw two lines square to each other through the centre. Mark the four points where they cross the mortise circle.') + '</p>';
      h += '<p class="reading">' + (M.formatLength(Math.abs(L.overhang), state.units) === '0'
        ? 'Midway between feet, the seat edge is nearly on the foot centre line.'
        : 'Midway between feet, the seat edge is <b>' + len(Math.abs(L.overhang)) + '</b>'
          + (L.overhang > 0 ? ' beyond' : ' inside') + ' the line joining the foot centres.') + '</p>';
    } else {
      h += '<p class="reading">Enter the seat diameter to see the plan and spacing.</p>';
    }
    h += '<div class="eyebrow">Flush cuts</div><p class="reading">Allow <b>' + lenUp(r.trimTenon)
      + '</b> at the tenon and <b>' + lenUp(r.trimFoot) + '</b> at the foot. '
      + 'The minimum blank includes both cuts before rounding. Leave extra for fitting.</p></div>';
    return h;
  }

  function answerHtml(leg, r) {
    if (!r.ok) {
      var why = explain(leg, r);
      return '<p class="waiting' + (why.problem ? ' problem' : '') + '">' + why.text + '</p>';
    }
    var e = endWord(leg);
    var tilt = tilted(r);
    var dec = state.units === 'in' ? ' <small>(' + r.length.toFixed(2) + ')</small>' : '';
    var h = '<div class="stats">'
      + '<div class="stat"><b>' + M.formatAngle(r.result) + '</b><span>resultant</span></div>'
      + '<div class="stat"><b>' + (r.plumb ? '—' : M.formatAngle(r.sight)) + '</b><span>sightline</span></div>'
      + '<div class="stat"><b>' + len(r.length) + dec + '</b><span>leg, mark to floor</span></div>'
      + '</div><ul class="says">';
    var toSide = 'out toward the side edge', fromSide = 'in, away from the side edge';
    var toEnd = 'toward the ' + e + ' edge', fromEnd = 'away from the ' + e + ' edge';
    if (r.plumb) {
      h += '<li>' + (tilt ? 'The leg is square to the seat. Bore straight in.' : 'The leg is plumb. Bore square to the seat.') + '</li>';
    } else {
      h += '<li>Bore at <b>' + M.formatAngle(r.result) + '</b> off square to the seat, along a sightline <b>'
        + M.formatAngle(r.sight) + '</b> from the side-to-side line.</li>';
      var sp = leanWords(r.splay, toSide, fromSide);
      var rk = leanWords(r.rake, toEnd, fromEnd);
      h += '<li>' + (tilt ? 'Against the seat, from the front it ' : 'From the front it ') + (sp ? 'splays ' + sp : 'has no splay')
        + '. From the side it ' + (rk ? 'rakes ' + rk : 'has no rake') + '.</li>';
    }
    if (tilt) {
      var spf = leanWords(r.splayFloor, toSide, fromSide);
      var rkf = leanWords(r.rakeFloor, toEnd, fromEnd);
      h += '<li>Standing on the floor, off plumb, it ' + (spf ? 'splays ' + spf : 'has no splay') + ' and '
        + (rkf ? 'rakes ' + rkf : 'has no rake') + '.</li>';
      h += '<li>The seat is <b>' + len(r.heightAtMortise) + '</b> off the floor at the mortise.</li>';
    }
    if (r.run > 0) {
      var across = M.formatLength(Math.abs(r.dSide), state.units) === '0' ? null
        : '<b>' + len(Math.abs(r.dSide)) + '</b> ' + (r.dSide > 0 ? 'toward' : 'away from') + ' the side edge';
      var along = M.formatLength(Math.abs(r.dEnd), state.units) === '0' ? null
        : '<b>' + len(Math.abs(r.dEnd)) + '</b> ' + (r.dEnd > 0 ? 'toward' : 'away from') + ' the ' + e + ' edge';
      h += '<li>Seen from above, the foot is <b>' + len(r.run) + '</b> from the mortise in a straight line'
        + (across && along ? ': ' + across + ' and ' + along : '') + '.</li>';
    }
    if (leg.find === 'foot') {
      var both = M.formatLength(Math.abs(r.fSide), state.units) === '0' && M.formatLength(Math.abs(r.fEnd), state.units) === '0';
      h += '<li>The foot lands ' + (both ? 'under the corner'
        : place(r.fSide, 'side', 'straight under') + ' and ' + place(r.fEnd, e, 'straight under')) + '.</li>';
    }
    if (leg.find === 'mortise') {
      h += '<li>Mark the mortise ' + place(r.mSide, 'side', 'on') + ' and ' + place(r.mEnd, e, 'on') + '.</li>';
    }
    if (leg.known === 'length') h += '<li>The seat sits <b>' + len(r.height) + '</b> off the floor at the ' + e + ' edge.</li>';
    h += lengthLines(r);
    h += '</ul><div class="pics">'
      + '<figure>' + planSvg(leg, r) + '<figcaption>From above, to scale</figcaption></figure>'
      + '<figure>' + sideSvg(leg, r) + '<figcaption>' + (tilt ? 'Square to the leg (the tilt is not drawn)' : 'Square to the sightline')
      + '</figcaption></figure></div>';
    return h;
  }

  // ------------------------------------------------------------------ page --

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'text') n.textContent = v;
      else if (k === 'value') n.value = v;
      else if (k === 'checked') n.checked = true;
      else n.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function seg(name, options, current, prop, attr) {
    var box = el('div', { class: 'seg', role: 'radiogroup' });
    options.forEach(function (o) {
      var id = name + '-' + o[0];
      var radio = { type: 'radio', name: name, id: id, value: o[0], checked: o[0] === current };
      radio[attr || 'data-set'] = prop;
      box.appendChild(el('input', radio));
      box.appendChild(el('label', { for: id, text: o[1] }));
    });
    return box;
  }

  function choice(label, control) {
    control.setAttribute('aria-label', label);
    return el('div', { class: 'choice' }, [el('span', { text: label }), control]);
  }

  // A typing box, or the same box worked out for you.
  function control(leg, key, label, placeholder) {
    var id = leg.id + '-' + key;
    if (!isInput(leg, key)) return el('output', { id: id, 'data-out': key, text: '—', 'aria-label': label, title: label });
    return el('input', {
      type: 'text', id: id, value: leg[key], 'data-key': key, autocomplete: 'off', spellcheck: 'false',
      placeholder: placeholder, 'aria-label': label, title: label,
    });
  }

  function field(leg, key, label) {
    var isLen = LENGTH_KEYS.indexOf(key) >= 0;
    var c = control(leg, key, label, isLen ? unitWord() : '°');
    c.removeAttribute('aria-label');
    c.removeAttribute('title');
    return el('div', { class: 'field' }, [el('label', { for: leg.id + '-' + key, text: label }), c]);
  }

  // A box for a number the whole chair shares; every leg's card shows it.
  function chairField(leg, key, label, placeholder) {
    var id = leg.id + '-' + key;
    return el('div', { class: 'field' }, [
      el('label', { for: id, text: label }),
      el('input', {
        type: 'text', id: id, value: chair()[key], 'data-chair-key': key, autocomplete: 'off', spellcheck: 'false', placeholder: placeholder,
      }),
    ]);
  }

  function group(title, note, kids) {
    var legend = el('legend', { text: title });
    if (note) legend.appendChild(el('span', { class: 'tag', text: note }));
    return el('fieldset', {}, [legend].concat(kids));
  }

  // The seat from above with the typing boxes on it. Not to scale: the boxes
  // stay put while you type. Laid out on a 400 x 276 sheet; across is a
  // percentage of the width, down is pixels, and a back leg is the same sheet
  // turned top to bottom so its edge is at the top.
  var SHEET = { w: 400, h: 276, x0: 26, x1: 392, y0: 12, y1: 248, mx: 252, my: 84, fx: 132, fy: 200 };

  function birdsEye(leg) {
    var S = SHEET;
    var back = leg.end === 'back';
    var e = endWord(leg);
    var yy = function (v) { return back ? S.h - v : v; };
    var pct = function (x) { return (x / S.w * 100).toFixed(2) + '%'; };
    var ns = ' vector-effect="non-scaling-stroke"';
    var p = [];
    p.push('<rect x="' + S.x0 + '" y="' + Math.min(yy(S.y0), yy(S.y1)) + '" width="' + (S.x1 - S.x0) + '" height="' + (S.y1 - S.y0)
      + '" fill="' + COLORS.ground + '" stroke="' + COLORS.rule + '" stroke-width="1"' + ns + '/>');
    p.push(line(S.x0, yy(S.my), S.mx, yy(S.my), COLORS.muted, 1, null, ns));
    p.push(line(S.mx, yy(S.my), S.mx, yy(S.y1), COLORS.muted, 1, null, ns));
    p.push(line(S.x0, yy(S.fy), S.fx, yy(S.fy), COLORS.muted, 1, null, ns));
    p.push(line(S.fx, yy(S.fy), S.fx, yy(S.y1), COLORS.muted, 1, null, ns));
    p.push(line(S.mx, yy(S.my), S.fx, yy(S.fy), COLORS.rust, 2, '6 5', ns));
    p.push(line(S.x0, yy(S.y0), S.x0, yy(S.y1), COLORS.ink, 2.5, null, ns));
    p.push(line(S.x0, yy(S.y1), S.x1, yy(S.y1), COLORS.ink, 2.5, null, ns));
    var box = el('div', { class: 'plan' + (back ? ' back' : '') });
    box.innerHTML = '<svg viewBox="0 0 ' + S.w + ' ' + S.h + '" preserveAspectRatio="none" aria-hidden="true">' + p.join('') + '</svg>';

    var put = function (node, left, top) {
      node.style.left = left;
      node.style.top = top + 'px';
      box.appendChild(node);
      return node;
    };
    put(el('span', { class: 'tag side', text: 'side edge' }), '11px', yy((S.y0 + S.y1) / 2));
    put(el('span', { class: 'tag mid', text: e + ' edge' }), pct((S.x0 + S.x1) / 2), yy(S.y1 + 14));
    put(el('span', { class: 'tag', text: 'mortise' }), 'calc(' + pct(S.mx) + ' + 13px)', yy(S.my) - 22);
    put(el('span', { class: 'tag end', text: 'foot' }), 'calc(' + pct(S.fx) + ' - 7px)', yy(S.fy + 36) - 8);
    put(el('span', { class: 'pt mortise' }), pct(S.mx), yy(S.my));
    put(el('span', { class: 'pt foot' }), pct(S.fx), yy(S.fy));

    var u = unitWord();
    put(el('div', { class: 'pbox' }, [control(leg, 'mSide', 'Mortise, in from the side edge', '↔ ' + u)]),
      pct((S.x0 + S.mx) / 2), yy(S.my));
    put(el('div', { class: 'pbox' }, [control(leg, 'mEnd', 'Mortise, in from the ' + e + ' edge', '↕ ' + u)]),
      pct(S.mx), yy((S.my + S.y1) / 2));
    put(el('div', { class: 'pbox' }, [control(leg, 'fSide', 'Foot, from the side edge', '↔ ' + u)]),
      pct((S.x0 + S.fx) / 2), yy(S.fy));
    put(el('div', { class: 'pbox left' }, [control(leg, 'fEnd', 'Foot, from the ' + e + ' edge', '↕ ' + u)]),
      'calc(' + pct(S.fx) + ' + 10px)', yy((S.fy + S.y1) / 2));
    return box;
  }

  function buildCard(leg) {
    var e = endWord(leg);
    var card = el('section', { class: 'card', 'data-id': leg.id });
    var endPick = el('select', { 'data-set': 'end', 'aria-label': 'Which edge this leg is measured from' }, [
      el('option', { value: 'front', text: 'measured from the front edge' }),
      el('option', { value: 'back', text: 'measured from the back edge' }),
    ]);
    endPick.value = e;
    card.appendChild(el('div', { class: 'card-head' }, [
      el('input', { type: 'text', class: 'leg-name', value: leg.name, placeholder: 'Name this leg', 'aria-label': 'Leg name', 'data-key': 'name' }),
      endPick,
      el('button', { class: 'btn', type: 'button', 'data-act': 'dup', text: 'Duplicate' }),
      el('button', { class: 'btn quiet', type: 'button', 'data-act': 'remove', text: 'Remove' }),
    ]));
    card.appendChild(choice('Find', seg(leg.id + '-find', [
      ['angle', 'Angles'], ['foot', 'Foot position'], ['mortise', 'Mortise'],
    ], leg.find, 'find')));

    var form = el('div', { class: 'form' });
    var planKids = [birdsEye(leg)];
    if (leg.find !== 'foot') {
      planKids.push(el('div', { class: 'inline' }, [
        el('button', { class: 'btn', type: 'button', 'data-act': 'corner', text: 'Put the foot under the corner' }),
      ]));
    }
    planKids.push(el('p', {
      class: 'hint',
      text: 'Each box is the distance along its line, from the edge to the point. For the foot, 0 is straight under the edge and a minus number is out past it.',
    }));
    var note = leg.find === 'foot' ? 'the foot is worked out for you' : leg.find === 'mortise' ? 'the mortise is worked out for you' : null;
    form.appendChild(group('The seat from above', note, planKids));

    form.appendChild(group('Height', null, [
      choice('I know the', seg(leg.id + '-known', [['height', 'height'], ['length', 'leg length']], leg.known, 'known')),
      el('div', { class: 'fields' }, [
        field(leg, 'height', 'Height, floor to the seat at the ' + e + ' edge'),
        field(leg, 'length', 'Leg length, mortise mark to floor'),
        chairField(leg, 'tilt', 'Seat tilt (optional, whole chair)', '°'),
        field(leg, 'thick', 'Seat thickness (optional)'),
      ]),
      el('p', { class: 'hint', text: 'Tilt is how many degrees the seat drops toward the back. Leave it empty for a level seat.' }),
    ]));

    var angleKids = [];
    if (leg.find !== 'angle') {
      angleKids.push(choice('I know the', seg(leg.id + '-pair', [['sr', 'resultant and sightline'], ['rs', 'rake and splay']], leg.pair, 'pair')));
    }
    angleKids.push(el('div', { class: 'fields' }, [
      field(leg, 'result', 'Resultant'), field(leg, 'sight', 'Sightline'),
      field(leg, 'rake', 'Rake (seen from the side)'), field(leg, 'splay', 'Splay (seen from the front)'),
    ]));
    if (leg.find !== 'angle') {
      angleKids.push(el('p', {
        class: 'hint',
        text: leg.pair === 'sr'
          ? 'This takes the foot to kick out toward both edges. For a leg that leans the other way, use rake and splay.'
          : 'A plus number leans the foot out toward the edge. A minus number leans it the other way.',
      }));
    }
    form.appendChild(group('Angles', leg.find === 'angle' ? 'worked out for you' : null, angleKids));

    form.appendChild(group('Cutting flush', null, [
      el('div', { class: 'fields' }, [
        chairField(leg, 'tenonDia', 'Tenon diameter (whole chair)', len(flushDefault('tenonDia'))),
        chairField(leg, 'footDia', 'Foot diameter (whole chair)', len(flushDefault('footDia'))),
      ]),
      el('p', {
        class: 'hint',
        text: 'How thick the tenon is where it comes out of the seat, and the leg where it meets the floor. A slanted end loses a little length when it is sawn flush. Empty boxes use '
          + len(flushDefault('tenonDia')) + ' and ' + len(flushDefault('footDia')) + '.',
      }),
    ]));

    card.appendChild(el('div', { class: 'card-body' }, [form, el('div', { class: 'answer', 'aria-live': 'polite' })]));
    refreshCard(card, leg);
    return card;
  }

  function refreshCard(card, leg) {
    var r = solve(leg);
    Array.prototype.forEach.call(card.querySelectorAll('output[data-out]'), function (o) {
      o.textContent = shown(o.getAttribute('data-out'), r);
    });
    var bad = r.unreadable || [];
    var mark = function (input, key) {
      var isBad = bad.indexOf(key) >= 0;
      input.classList.toggle('bad', isBad);
      if (isBad) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    };
    Array.prototype.forEach.call(card.querySelectorAll('input[data-key]'), function (i) { mark(i, i.getAttribute('data-key')); });
    Array.prototype.forEach.call(card.querySelectorAll('input[data-chair-key]'), function (i) { mark(i, i.getAttribute('data-chair-key')); });
    card.querySelector('.answer').innerHTML = answerHtml(leg, r);
  }

  // ------------------------------------------------------------ round seat --

  // A typing box for a round seat, or the same box worked out for you.
  function roundControl(key, label, placeholder) {
    var id = 'round-' + key;
    if (!isRoundInput(key)) return el('output', { id: id, 'data-out': key, text: '—', 'aria-label': label, title: label });
    return el('input', {
      type: 'text', id: id, value: round()[key], 'data-rkey': key, autocomplete: 'off', spellcheck: 'false',
      placeholder: placeholder, 'aria-label': label, title: label,
    });
  }

  function roundField(key, label) {
    var c = roundControl(key, label, key === 'angle' ? '°' : unitWord());
    c.removeAttribute('aria-label');
    c.removeAttribute('title');
    return el('div', { class: 'field' }, [el('label', { for: 'round-' + key, text: label }), c]);
  }

  // A round seat from above with the typing boxes on it. Not to scale: the
  // boxes stay put while you type. Laid out on a 400 x 360 sheet that keeps
  // its shape, so the circle stays round; across and down are percentages.
  // One leg points down the page and carries the boxes; the rest are drawn
  // to show they are the same leg again.
  var ROUND_SHEET = { w: 400, h: 360, cx: 200, cy: 204, r: 130, m: 78, f: 30, top: 28 };

  function roundBirdsEye() {
    var S = ROUND_SHEET, n = roundCount();
    var px = function (x) { return (x / S.w * 100).toFixed(2) + '%'; };
    var py = function (y) { return (y / S.h * 100).toFixed(2) + '%'; };
    var ns = ' vector-effect="non-scaling-stroke"';
    var rim = S.cy + S.r, my = rim - S.m, fy = rim - S.f;
    var p = [];
    p.push('<circle cx="' + S.cx + '" cy="' + S.cy + '" r="' + S.r + '" fill="' + COLORS.ground + '" stroke="' + COLORS.ink + '" stroke-width="2.5"' + ns + '/>');
    // The seat, right across, above the circle.
    p.push(line(S.cx - S.r, S.top, S.cx + S.r, S.top, COLORS.muted, 1, null, ns));
    p.push(line(S.cx - S.r, S.top - 8, S.cx - S.r, S.cy, COLORS.muted, 1, '2 4', ns));
    p.push(line(S.cx + S.r, S.top - 8, S.cx + S.r, S.cy, COLORS.muted, 1, '2 4', ns));
    // The other legs.
    for (var k = 1; k < n; k += 1) {
      var t = Math.PI / 2 + 2 * Math.PI * k / n, c = Math.cos(t), sn = Math.sin(t);
      p.push(line(S.cx, S.cy, S.cx + (S.r - S.m) * c, S.cy + (S.r - S.m) * sn, COLORS.muted, 1, '2 4', ns));
      p.push(line(S.cx + (S.r - S.m) * c, S.cy + (S.r - S.m) * sn, S.cx + (S.r - S.f) * c, S.cy + (S.r - S.f) * sn, COLORS.rust, 2, '6 5', ns));
      p.push('<circle cx="' + f1(S.cx + (S.r - S.m) * c) + '" cy="' + f1(S.cy + (S.r - S.m) * sn) + '" r="6" fill="#fff" stroke="' + COLORS.muted + '" stroke-width="1.5"' + ns + '/>');
      p.push('<circle cx="' + f1(S.cx + (S.r - S.f) * c) + '" cy="' + f1(S.cy + (S.r - S.f) * sn) + '" r="4.5" fill="' + COLORS.rust + '" fill-opacity="0.55"/>');
    }
    // The turn from the last leg round to this one.
    var Ra = 20, ta = Math.PI / 2 - 2 * Math.PI / n;
    p.push('<path d="M ' + f1(S.cx + Ra * Math.cos(ta)) + ' ' + f1(S.cy + Ra * Math.sin(ta)) + ' A ' + Ra + ' ' + Ra + ' 0 0 1 '
      + S.cx + ' ' + (S.cy + Ra) + '" fill="none" stroke="' + COLORS.blue + '" stroke-width="1.5"' + ns + '/>');
    // This leg: the line from the centre to the rim, and from the rim in to
    // the mortise (on the left) and to the foot (on the right).
    p.push(line(S.cx, S.cy, S.cx, rim, COLORS.muted, 1, null, ns));
    p.push(line(S.cx - 4, S.cy, S.cx + 4, S.cy, COLORS.ink, 1, null, ns));
    p.push(line(S.cx - 16, rim, S.cx + 16, rim, COLORS.muted, 1, null, ns));
    p.push(line(S.cx - 16, my, S.cx, my, COLORS.muted, 1, null, ns));
    p.push(line(S.cx - 8, my, S.cx - 8, rim, COLORS.muted, 1, null, ns));
    p.push(line(S.cx, fy, S.cx + 16, fy, COLORS.muted, 1, null, ns));
    p.push(line(S.cx + 8, fy, S.cx + 8, rim, COLORS.muted, 1, null, ns));
    p.push(line(S.cx, my, S.cx, fy, COLORS.rust, 2, '6 5', ns));
    var box = el('div', { class: 'plan round' });
    box.innerHTML = '<svg viewBox="0 0 ' + S.w + ' ' + S.h + '" aria-hidden="true">' + p.join('') + '</svg>';

    var put = function (node, x, y) {
      node.style.left = px(x);
      node.style.top = py(y);
      box.appendChild(node);
      return node;
    };
    put(el('span', { class: 'tag vmid', text: turnText(360 / n) + ' apart' }), S.cx + 26, S.cy + 32);
    put(el('span', { class: 'pt mortise' }), S.cx, my);
    put(el('span', { class: 'pt foot' }), S.cx, fy);
    var u = unitWord();
    var boxed = function (cls, cap, capCls, key, label, placeholder) {
      return el('div', { class: 'pbox ' + cls }, [el('span', { class: 'cap ' + capCls, text: cap }), roundControl(key, label, placeholder)]);
    };
    put(boxed('', 'Seat diameter', 'below', 'dia', 'Seat diameter, right across', '↔ ' + u), S.cx, S.top);
    put(boxed('right', 'Mortise', '', 'mEdge', 'Mortise, from the edge toward the centre', '↕ ' + u), S.cx - 16, (my + rim) / 2);
    put(boxed('left', 'Foot', '', 'fEdge', 'Foot, from the edge toward the centre', '↕ ' + u), S.cx + 16, (fy + rim) / 2);
    return box;
  }

  function buildRoundCard() {
    var rd = round();
    var all = { id: 'round' }; // stands in for a leg where a box only needs an id
    var card = el('section', { class: 'card', 'data-round': '1' });
    card.appendChild(el('div', { class: 'round-head' }, [
      el('h2', { class: 'leg-title', text: roundName() }),
      choice('Leg count', seg('round-count', [['3', '3 legs'], ['4', '4 legs']], rd.count, 'count', 'data-rset')),
      choice('Find', seg('round-find', [
        ['angle', 'Angle'], ['foot', 'Foot position'], ['mortise', 'Mortise'],
      ], rd.find, 'find', 'data-rset')),
    ]));

    var form = el('div', { class: 'form' });
    var planKids = [roundBirdsEye()];
    planKids.push(el('div', { class: 'under-line' }, [
      rd.find !== 'foot' ? el('button', { class: 'btn', type: 'button', 'data-act': 'under', text: 'Foot at edge' }) : null,
      el('span', { text: 'Measure in from the rim. Use 0 at the rim or a minus sign outside it.' }),
    ]));
    planKids.push(el('p', { class: 'hint', text: 'Diameter is optional for angles. Enter fractions like 2 1/4 or 2¼.' }));
    form.appendChild(group('Seat from above', 'sketch only', planKids));

    form.appendChild(group('Measurements', null, [
      choice('I know', seg('round-known', [['height', 'Height'], ['length', 'Leg length']], rd.known, 'known', 'data-rset')),
      el('div', { class: 'fields' }, [
        roundField('height', 'Height to mark'),
        roundField('length', 'Leg length to mark'),
        roundField('angle', 'Angle off square'),
        roundField('thick', 'Seat thickness (optional)'),
      ]),
      rd.find === 'angle' ? null : el('p', { class: 'hint', text: 'Positive angles lean out. Negative angles lean in.' }),
      el('p', { class: 'hint', text: 'Measure from the floor to the mortise mark. Height is vertical, length follows the leg.' }),
    ]));

    form.appendChild(el('details', { class: 'cut-settings' }, [
      el('summary', { text: 'Tenon and foot diameters' }),
      el('div', { class: 'fields' }, [
        chairField(all, 'tenonDia', 'Tenon diameter', len(flushDefault('tenonDia'))),
        chairField(all, 'footDia', 'Foot diameter', len(flushDefault('footDia'))),
      ]),
      el('p', { class: 'hint', text: 'Leave blank to use a ' + len(flushDefault('tenonDia')) + ' tenon and a '
        + len(flushDefault('footDia')) + ' foot. Both seat shapes share these sizes.' }),
    ]));
    form.appendChild(el('div', { id: 'round-feedback', class: 'sr-only', role: 'status' }));
    card.appendChild(el('div', { class: 'card-body' }, [form, el('div', { class: 'answer', id: 'round-results' })]));
    refreshRoundCard(card);
    return card;
  }

  function refreshRoundCard(card) {
    var r = solveRound();
    Array.prototype.forEach.call(card.querySelectorAll('output[data-out]'), function (o) {
      var key = o.getAttribute('data-out');
      o.textContent = !r.ok ? '—' : key === 'angle' ? M.formatAngle(r.angle) : len(r[key]);
    });
    var rd = round();
    var fields = {
      'height-zero': ['height'], 'length-zero': ['length'], 'seat-zero': ['dia'], 'too-short': ['length'],
      'thick-negative': ['thick'], 'angle-range': ['angle'], 'dia-negative': CHAIR_LENGTH_KEYS.filter(function (k) { return flushSize(k) < 0; }),
      'mortise-off': rd.find === 'mortise' ? ['angle', 'fEdge'] : ['mEdge'],
      'mortise-centre': rd.find === 'mortise' ? ['dia', 'angle'] : ['dia', 'mEdge'],
      'foot-centre': rd.find === 'foot' ? ['dia', 'angle'] : ['dia', 'fEdge'],
    };
    var bad = r.unreadable || fields[r.error] || [];
    Array.prototype.forEach.call(card.querySelectorAll('input[data-rkey], input[data-chair-key]'), function (i) {
      var isBad = bad.indexOf(i.getAttribute('data-rkey') || i.getAttribute('data-chair-key')) >= 0;
      i.classList.toggle('bad', isBad);
      if (isBad) {
        i.setAttribute('aria-invalid', 'true');
        i.setAttribute('aria-describedby', 'round-feedback');
        if (i.closest('details')) i.closest('details').open = true;
      } else {
        i.removeAttribute('aria-invalid');
        i.removeAttribute('aria-describedby');
      }
    });
    var feedback = card.querySelector('#round-feedback');
    feedback.textContent = r.ok ? M.formatAngle(r.result) + ' off square. Leg length ' + len(r.length) + '.'
      : explainRound(r).text;
    card.querySelector('.answer').innerHTML = roundAnswerHtml(r);
  }

  // ------------------------------------------------------------ stretchers --

  // Leg names are typed by the person, so they are made safe before they go
  // into a sentence that is set as HTML.
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function legLabel(leg) { return leg.name || 'Leg ' + (chair().legs.indexOf(leg) + 1); }

  // The stretchers of the shape in use: a round seat keeps its own list.
  function stretchers() { return isRound() ? chair().roundStretchers : chair().stretchers; }

  // On a round seat a stretcher names how many legs round its second leg is:
  // 1 is the next leg, and with an even number of legs half-way round is the
  // leg opposite.
  function roundSteps() {
    var out = [];
    for (var i = 1; i <= roundCount() / 2; i += 1) out.push(i);
    return out;
  }
  function stepOf(st) {
    var v = parseInt(st.step, 10);
    return roundSteps().indexOf(v) >= 0 ? v : 1;
  }
  function stepWords(step) {
    var n = roundCount();
    if (n % 2 === 0 && step === n / 2) return 'two legs opposite each other';
    return step === 1 ? 'two legs next to each other' : 'two legs ' + step + ' apart';
  }

  function stretcherById(id) {
    var list = stretchers();
    for (var i = 0; i < list.length; i += 1) if (list[i].id === id) return list[i];
    return null;
  }

  // A new stretcher starts on a pair of legs that has none yet: front to back
  // along a side first, then each pair of legs side to side.
  function newStretcher() {
    if (isRound()) {
      var taken = chair().roundStretchers.map(stepOf);
      var free = roundSteps().filter(function (v) { return taken.indexOf(v) < 0; });
      return { id: uid(), name: '', step: String(free.length ? free[0] : 1), height: '', legDia: '' };
    }
    var legs = chair().legs;
    var tag = function (a, b, across) { return [a, b].sort().join('|') + '|' + (across ? 1 : 0); };
    var used = {};
    chair().stretchers.forEach(function (s) { used[tag(s.from, s.to, s.across)] = true; });
    var tries = [];
    legs.forEach(function (a) {
      legs.forEach(function (b) { if (a.end === 'front' && b.end === 'back') tries.push([a, b, false]); });
    });
    legs.forEach(function (a) { tries.push([a, a, true]); });
    var found = null;
    tries.forEach(function (t) { if (!found && !used[tag(t[0].id, t[1].id, t[2])]) found = t; });
    if (!found) found = tries[0] || null;
    return {
      id: uid(), name: '', from: found ? found[0].id : '', to: found ? found[1].id : '', across: found ? found[2] : true,
      height: '', legDia: '',
    };
  }

  // The two legs a stretcher runs between, in the order the page lists them,
  // or null while one is not picked.
  function stretcherLegs(st) {
    var a = legById(st.from), b = legById(st.to);
    if (!a || !b) return null;
    var legs = chair().legs;
    if (legs.indexOf(a) > legs.indexOf(b)) { var t = a; a = b; b = t; }
    return { a: a, b: b, across: st.across || a === b };
  }

  function pairValue(a, b, across) { return a.id + '|' + b.id + '|' + (across ? 1 : 0); }

  // Every stretcher these legs can carry, in plain words: between the two of
  // a pair (the two front legs, the two back legs), or from one leg to
  // another along a side or corner to corner.
  function stretcherChoices() {
    var legs = chair().legs;
    var out = [];
    legs.forEach(function (l) { out.push({ value: pairValue(l, l, true), text: 'the two ' + legLabel(l) }); });
    legs.forEach(function (a, i) {
      legs.slice(i + 1).forEach(function (b) {
        out.push({ value: pairValue(a, b, false), text: legLabel(a) + ' and ' + legLabel(b) + ', same side' });
        out.push({ value: pairValue(a, b, true), text: legLabel(a) + ' and ' + legLabel(b) + ', corner to corner' });
      });
    });
    return out;
  }

  function autoName(st) {
    if (isRound()) return roundSteps().length > 1 ? 'Between ' + stepWords(stepOf(st)) : 'Between two legs';
    var pair = stretcherLegs(st);
    if (!pair) return 'Stretcher';
    if (pair.a === pair.b) return 'Between the ' + legLabel(pair.a);
    return legLabel(pair.a) + ' to ' + legLabel(pair.b) + (pair.across ? ', corner to corner' : '');
  }

  function stretchDefault(key) { return STRETCH_DEFAULT[state.units === 'mm' ? 'mm' : 'in'][key]; }
  function typedOrUsual(typed, key) {
    var v = M.parseLength(typed, state.units);
    return v == null ? stretchDefault(key) : v;
  }

  function solveStretcher(st) {
    if (isRound()) {
      var legs = solveRound();
      if (!legs.ok) return { ok: false, unsolved: [], round: true };
      return M.solveRoundStretcher({
        leg: legs, step: stepOf(st),
        height: M.parseLength(st.height, state.units),
        stretcherDia: typedOrUsual(chair().stretcherDia, 'stretcherDia'),
        legDia: typedOrUsual(st.legDia, 'legDia'),
      });
    }
    var pair = stretcherLegs(st);
    if (!pair) return { ok: false, pick: true };
    var ra = solve(pair.a);
    var rb = pair.b === pair.a ? ra : solve(pair.b);
    var unsolved = [];
    if (!ra.ok) unsolved.push(pair.a);
    if (!rb.ok && pair.b !== pair.a) unsolved.push(pair.b);
    if (unsolved.length) return { ok: false, unsolved: unsolved };
    ra.end = pair.a.end;
    rb.end = pair.b.end;
    return M.solveStretcher({
      a: ra, b: rb, across: pair.across,
      width: M.parseLength(chair().width, state.units),
      depth: M.parseLength(chair().depth, state.units),
      height: M.parseLength(st.height, state.units),
      stretcherDia: typedOrUsual(chair().stretcherDia, 'stretcherDia'),
      legDia: typedOrUsual(st.legDia, 'legDia'),
    });
  }

  var STRETCH_WORDS = {
    height: 'the height off the floor', width: 'the seat width', depth: 'the seat depth', dia: 'the seat diameter',
    stretcherDia: 'the stretcher tenon diameter', legDia: 'the leg thickness',
  };

  // Why a stretcher has no answer yet, in plain words.
  function explainStretcher(r) {
    var words = function (keys) { return listWords(keys.map(function (k) { return STRETCH_WORDS[k]; })); };
    if (r.pick) return { problem: false, text: 'Pick the two legs this stretcher runs between.' };
    if (r.unsolved && r.round) return { problem: false, text: 'Finish the legs above first. A stretcher needs them worked out.' };
    if (r.unsolved) {
      return {
        problem: false,
        text: 'Finish ' + listWords(r.unsolved.map(function (l) { return esc(legLabel(l)); }))
          + ' above first. A stretcher needs both of its legs worked out.',
      };
    }
    if (r.unreadable) {
      return { problem: true, text: 'Cannot read ' + words(r.unreadable) + '. Lengths read like ' + (state.units === 'mm' ? '432 or 431.8' : '17 1/2 or 17.5') + '.' };
    }
    if (r.missing) return { problem: false, text: 'Still needed: ' + words(r.missing) + '.' };
    var msgs = {
      'numeric-range': 'These numbers are too large. Check the measurements and units.',
      'stretcher-low': 'The height off the floor has to be more than zero.',
      'stretcher-high': 'That is as high as the seat. At these legs the mortise is ' + (r.limit != null ? len(r.limit) : 'so far')
        + ' off the floor, so the stretcher has to be lower than that.',
      'dia-zero': 'The tenon diameter and the leg thickness have to be more than zero.',
      'tenon-fat': 'The tenon is thicker than the leg it goes through.',
      'width-small': 'That seat is too narrow for these two mortises. Check the seat width: it runs from one side edge to the other.',
      'depth-small': 'That seat is too shallow for these two mortises. Check the seat depth: it runs from the front edge to the back edge.',
      'legs-touch': 'At that height the two legs touch or cross, so there is no room for a stretcher.',
    };
    return { problem: true, text: msgs[r.error] || 'These numbers do not make a stretcher.' };
  }

  // To scale, looking square at the stretcher: the two legs as they lean in
  // that view, the seat at the mortise marks, the floor, and the stretcher
  // going right through both legs.
  function stretcherSvg(r) {
    var W = 300, HH = 250, padX = 20, padT = 30, padB = 30;
    var a = r.a, b = r.b;
    var lo = Math.min(a.footAt, a.topAt, b.footAt, b.topAt, -r.throughA);
    var hi = Math.max(a.footAt, a.topAt, b.footAt, b.topAt, r.between + r.throughB);
    var top = Math.max(a.topHeight, b.topHeight);
    var s = Math.min((W - 2 * padX) / (hi - lo), (HH - padT - padB) / top);
    var x0 = (W - (hi - lo) * s) / 2;
    var X = function (v) { return x0 + (v - lo) * s; };
    var Y = function (z) { return HH - padB - z * s; };
    var ys = Y(r.height);
    var thick = Math.max(3, r.stretcherDia * s);
    var p = [];
    p.push(line(8, Y(0), W - 8, Y(0), COLORS.ink, 1.5));
    p.push(text(W - 8, Y(0) + 16, 'floor', 'end', 'lbl-muted'));
    var sx1 = X(a.topAt), sy1 = Y(a.topHeight), sx2 = X(b.topAt), sy2 = Y(b.topHeight);
    var sl = Math.hypot(sx2 - sx1, sy2 - sy1) || 1, ex = (sx2 - sx1) / sl * 18, ey = (sy2 - sy1) / sl * 18;
    p.push(line(sx1 - ex, sy1 - ey, sx2 + ex, sy2 + ey, COLORS.ink, 3));
    p.push(text(Math.min(sx1 - ex, sx2 + ex), Math.min(sy1 - ey, sy2 + ey) - 8, 'seat', 'start', 'lbl-muted'));
    [a, b].forEach(function (leg) {
      // A leaning stick sawn level is wider across the cut than it is thick.
      var lean = Math.atan2(leg.topAt - leg.footAt, leg.topHeight);
      var w = Math.max(3, r.legDia * s / Math.cos(lean)) / 2;
      p.push('<polygon points="' + [X(leg.footAt) - w, Y(0), X(leg.footAt) + w, Y(0), X(leg.topAt) + w, Y(leg.topHeight), X(leg.topAt) - w, Y(leg.topHeight)]
        .map(f1).join(' ') + '" fill="' + COLORS.rust + '" fill-opacity="0.28" stroke="' + COLORS.rust + '" stroke-width="1.2" stroke-linejoin="round"/>');
    });
    p.push('<rect x="' + f1(X(-r.throughA)) + '" y="' + f1(ys - thick / 2) + '" width="' + f1((r.between + r.throughA + r.throughB) * s)
      + '" height="' + f1(thick) + '" rx="1" fill="' + COLORS.blue + '"/>');
    // Two numbers only, so a tall narrow stool stays readable: the shortest
    // stretcher above it, and its height beside a plumb line to the floor.
    var mid = (X(0) + X(r.between)) / 2;
    p.push(text(mid, ys - thick / 2 - 7, 'at least ' + lenUp(r.length), 'middle', 'num'));
    var below = Y(0) - ys - thick / 2;
    if (below > 6) p.push(line(mid, ys + thick / 2 + 2, mid, Y(0), COLORS.muted, 1, '4 4'));
    p.push(text(mid + 6, below > 22 ? ys + thick / 2 + below / 2 + 4 : Y(0) + 16, len(r.height), 'start', 'num'));
    return '<svg viewBox="0 0 ' + W + ' ' + HH + '" role="img" aria-label="The stretcher from the side, to scale: the two legs, the stretcher through both, and its height off the floor">'
      + p.join('') + '</svg>';
  }

  function stretcherAnswerHtml(st, r) {
    if (!r.ok) {
      var why = explainStretcher(r);
      return '<p class="waiting' + (why.problem ? ' problem' : '') + '">' + why.text + '</p>';
    }
    var pair = isRound() ? null : stretcherLegs(st);
    var twin = !pair || pair.a === pair.b;
    var na = pair ? esc(legLabel(pair.a)) : '', nb = pair ? esc(legLabel(pair.b)) : '';
    var h = '<div class="stats lead">'
      + '<div class="stat"><b>' + lenUp(r.length) + '</b><span>stretcher, at least</span></div>'
      + '<div class="stat"><b>' + len(r.between) + '</b><span>between the leg centres</span></div>'
      + '<div class="stat"><b>' + len(r.gap) + '</b><span>between the legs, face to face</span></div>'
      + '</div><ul class="says">';
    h += '<li>The stretcher has to be at least <b>' + lenUp(r.length) + '</b> long to go right through both legs. That only just reaches the far side, so leave more.</li>';
    var ta = lenUp(r.throughA), tb = lenUp(r.throughB);
    h += '<li>Going through takes at least ' + (twin || ta === tb ? '<b>' + ta + '</b> past the centre of each leg'
      : '<b>' + ta + '</b> past the centre of ' + na + ' and <b>' + tb + '</b> past the centre of ' + nb) + '.</li>';
    var oa = M.formatAngle(r.offSquareA), ob = M.formatAngle(r.offSquareB);
    if (oa === '0.0°' && ob === '0.0°') h += '<li>It goes through the legs square.</li>';
    else if (twin || oa === ob) h += '<li>It goes through each leg <b>' + oa + '</b> off square.</li>';
    else h += '<li>It goes through ' + na + ' <b>' + oa + '</b> off square, and ' + nb + ' <b>' + ob + '</b> off square.</li>';
    h += '<li>Worked out for a ' + len(r.stretcherDia) + ' tenon through legs ' + len(r.legDia) + ' thick where the stretcher crosses.</li>';
    h += '</ul><div class="pics"><figure>' + stretcherSvg(r) + '<figcaption>Square to the stretcher, to scale</figcaption></figure></div>';
    return h;
  }

  // A typing box on a stretcher's card: its own number, or one the chair shares.
  function stretchBox(st, key, label, placeholder, whole) {
    var id = st.id + '-' + key;
    var attrs = { type: 'text', id: id, value: whole ? chair()[key] : st[key], autocomplete: 'off', spellcheck: 'false', placeholder: placeholder };
    attrs[whole ? 'data-chair-key' : 'data-skey'] = key;
    return el('div', { class: 'field' }, [el('label', { for: id, text: label }), el('input', attrs)]);
  }

  function buildStretcherCard(st) {
    var roundSeat = isRound();
    var pair = roundSeat ? null : stretcherLegs(st);
    var card = el('section', { class: 'card', 'data-id': st.id });
    card.appendChild(el('div', { class: 'card-head' }, [
      el('input', { type: 'text', class: 'leg-name', value: st.name, placeholder: autoName(st), 'aria-label': 'Stretcher name', 'data-skey': 'name' }),
      el('button', { class: 'btn quiet', type: 'button', 'data-act': 'remove', text: 'Remove' }),
    ]));

    var pick;
    if (!roundSeat) {
      pick = el('select', { 'data-sset': 'pair', 'aria-label': 'Which legs the stretcher runs between' },
        (pair ? [] : [el('option', { value: '', text: 'pick the legs' })]).concat(stretcherChoices().map(function (c) {
          return el('option', { value: c.value, text: c.text });
        })));
      pick.value = pair ? pairValue(pair.a, pair.b, pair.across) : '';
    } else if (roundSteps().length > 1) {
      pick = el('select', { 'data-sset': 'step', 'aria-label': 'Which legs the stretcher runs between' }, roundSteps().map(function (v) {
        return el('option', { value: String(v), text: stepWords(v) });
      }));
      pick.value = String(stepOf(st));
    } else {
      // Three legs: any two are the same pair.
      pick = el('b', { text: 'any two of the ' + countWord(roundCount()) + ' legs' });
    }

    var boxes = [
      stretchBox(st, 'height', 'Height off the floor, to the centre of the stretcher', unitWord()),
      stretchBox(st, 'legDia', 'Leg thickness where it goes through', len(stretchDefault('legDia'))),
    ];
    if (pair && pair.across) boxes.push(stretchBox(st, 'width', 'Seat width, side edge to side edge (whole chair)', unitWord(), true));
    if (pair && pair.a.end !== pair.b.end) boxes.push(stretchBox(st, 'depth', 'Seat depth, front edge to back edge (whole chair)', unitWord(), true));
    boxes.push(stretchBox(st, 'stretcherDia', 'Stretcher tenon diameter (whole chair)', len(stretchDefault('stretcherDia')), true));

    var form = el('div', { class: 'form' }, [group('Where it goes', null, [
      el('div', { class: 'choice between' }, [el('span', { text: 'Between' }), pick]),
      el('div', { class: 'fields' }, boxes),
      el('p', {
        class: 'hint',
        text: (roundSeat && !M.parseLength(round().dia, state.units) ? 'This needs the seat diameter, in the legs above. ' : '')
          + 'The stretcher runs level, with its centre at that height on both legs. Measure the leg where the stretcher crosses it. Empty boxes use a leg '
          + len(stretchDefault('legDia')) + ' thick and a ' + len(stretchDefault('stretcherDia')) + ' tenon.',
      }),
    ])]);
    card.appendChild(el('div', { class: 'card-body' }, [form, el('div', { class: 'answer', 'aria-live': 'polite' })]));
    refreshStretcherCard(card, st);
    return card;
  }

  function refreshStretcherCard(card, st) {
    var r = solveStretcher(st);
    var bad = r.unreadable || [];
    Array.prototype.forEach.call(card.querySelectorAll('input[data-skey], input[data-chair-key]'), function (i) {
      var isBad = bad.indexOf(i.getAttribute('data-skey') || i.getAttribute('data-chair-key')) >= 0;
      i.classList.toggle('bad', isBad);
      if (isBad) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid');
    });
    card.querySelector('.answer').innerHTML = stretcherAnswerHtml(st, r);
  }

  // Every stretcher's card, built again. The legs' names and numbers feed
  // them, so this runs whenever a leg changes.
  function renderStretchers() {
    var box = document.getElementById('stretchers');
    box.textContent = '';
    stretchers().forEach(function (st) { box.appendChild(buildStretcherCard(st)); });
  }

  var STRETCH_HEAD = ['Stretcher', 'Height off the floor', 'Between the leg centres', 'Between the legs, face to face',
    'Leg thickness there', 'Off square to the legs', 'Stretcher at least'];

  function stretcherRows() {
    return stretchers().map(function (st) {
      var r = solveStretcher(st);
      var name = st.name ? st.name + ' (' + autoName(st) + ')' : autoName(st);
      if (!r.ok) return { name: name, cells: null };
      var oa = M.formatAngle(r.offSquareA), ob = M.formatAngle(r.offSquareB);
      return { name: name, cells: [len(r.height), len(r.between), len(r.gap), len(r.legDia), oa === ob ? oa : oa + ' and ' + ob, lenUp(r.length)] };
    });
  }

  function stretcherLine() {
    var t = typedOrUsual(chair().stretcherDia, 'stretcherDia');
    return 'Each stretcher length is the least that goes right through both legs'
      + (isNaN(t) || !(t > 0) ? '.' : ', for a ' + len(t) + ' tenon.');
  }

  var SUMMARY_HEAD = ['Leg', 'Mortise from side', 'Mortise from front or back', 'Foot from side', 'Foot from front or back',
    'Height at that edge', 'Resultant', 'Sightline', 'Rake', 'Splay', 'Leg length', 'Leg plus flush cuts'];
  // The front-or-back columns say which, per leg.
  var END_COLUMNS = [1, 3];

  function summaryRows() {
    return chair().legs.map(function (leg) {
      var r = solve(leg);
      var name = legLabel(leg);
      if (!r.ok) return { name: name, end: endWord(leg), cells: null };
      return {
        name: name,
        end: endWord(leg),
        hasThickness: r.roughThrough != null,
        cells: [len(r.mSide), len(r.mEnd), len(r.fSide), len(r.fEnd), len(r.height),
          M.formatAngle(r.result), r.plumb ? '—' : M.formatAngle(r.sight), M.formatAngle(r.rake), M.formatAngle(r.splay), len(r.length), blankCell(r)],
      };
    });
  }

  var ROUND_SUMMARY_HEAD = ['Legs', 'Seat diameter', 'Mortise from the edge', 'Foot from the edge', 'Height', 'Resultant', 'Sightline',
    'Mortise circle radius', 'Mortise to mortise', 'Leg length', 'Leg plus flush cuts'];

  function roundName() { return 'All ' + countWord(roundCount()) + ' legs'; }

  function blankCell(r) {
    return r.roughThrough == null ? lenUp(r.rough)
      : lenUp(r.rough) + ' top / ' + lenUp(r.roughThrough) + ' underside';
  }

  function roundSummaryRows() {
    var r = solveRound();
    if (!r.ok) return [{ name: roundName(), cells: null }];
    var L = r.layout;
    return [{
      name: roundName(),
      cells: [L ? len(r.dia) : '—', len(r.mEdge), len(r.fEdge), len(r.height), M.formatAngle(r.result) + (r.plumb ? '' : r.angle < 0 ? ' inward' : ' outward'), r.plumb ? '—' : 'through the centre',
        L ? len(L.mortiseRadius) : '—', L ? len(L.mortiseChord) : '—', len(r.length), blankCell(r)],
    }];
  }

  function roundLine() {
    var n = roundCount();
    return 'Round seat, ' + countWord(n) + ' legs ' + turnText(360 / n) + ' apart. The seat is level and the angle is read against it.';
  }

  function tiltLine() {
    var t = M.parseAngle(chair().tilt);
    if (typeof t !== 'number' || isNaN(t) || Math.abs(t) < 1e-9) return 'Level seat. Angles are read against the seat.';
    return 'Seat tilt ' + M.formatAngle(t) + ', dropping toward the back. Angles are read against the seat.';
  }

  function flushLine() {
    var t = flushSize('tenonDia');
    var f = flushSize('footDia');
    if (isNaN(t) || isNaN(f) || t < 0 || f < 0) return '';
    return 'Flush cuts are worked out for a ' + len(t) + ' tenon and a ' + len(f) + ' foot.';
  }

  function refreshSummary() {
    var roundSeat = isRound();
    var head = roundSeat ? ROUND_SUMMARY_HEAD : SUMMARY_HEAD;
    var firstNum = head.indexOf('Resultant') - 1; // the worked-out columns are set in bold
    var table = document.getElementById('summary-table');
    table.classList.toggle('round-table', roundSeat);
    table.textContent = '';
    table.appendChild(el('tr', {}, head.map(function (hd) { return el('th', { text: hd, scope: 'col' }); })));
    (roundSeat ? roundSummaryRows() : summaryRows()).forEach(function (row) {
      var tr = el('tr', {}, [el('td', { text: row.name })]);
      if (row.cells) {
        row.cells.forEach(function (c, i) {
          var shownText = !roundSeat && END_COLUMNS.indexOf(i) >= 0 ? c + ' (' + row.end + ')' : c;
          tr.appendChild(el('td', { text: shownText, 'data-label': head[i + 1], class: i >= firstNum ? 'num' : null }));
        });
      } else {
        tr.appendChild(el('td', { text: 'not worked out yet', colspan: String(head.length - 1) }));
      }
      table.appendChild(tr);
    });
    document.getElementById('summary-note').textContent = ((roundSeat ? roundLine() : tiltLine()) + ' ' + flushLine()).trim();

    // The stretchers get a table of their own under the legs, when there are any.
    var rows = stretcherRows();
    document.getElementById('stretcher-summary').hidden = !rows.length;
    var sTable = document.getElementById('stretcher-table');
    sTable.textContent = '';
    if (!rows.length) return;
    sTable.appendChild(el('tr', {}, STRETCH_HEAD.map(function (hd) { return el('th', { text: hd, scope: 'col' }); })));
    rows.forEach(function (row) {
      var tr = el('tr', {}, [el('td', { text: row.name })]);
      if (row.cells) row.cells.forEach(function (c, i) { tr.appendChild(el('td', { text: c, class: i >= 4 ? 'num' : null })); });
      else tr.appendChild(el('td', { text: 'not worked out yet', colspan: String(STRETCH_HEAD.length - 1) }));
      sTable.appendChild(tr);
    });
    document.getElementById('stretcher-note').textContent = stretcherLine();
  }

  // After a leg changes: the stretchers that hang on it, then the tables.
  function refreshRest() {
    renderStretchers();
    refreshSummary();
  }

  function summaryText() {
    var roundSeat = isRound();
    var lines = [chair().name || 'The Legulator', roundSeat ? roundLine() : tiltLine()];
    if (flushLine()) lines.push(flushLine());
    if (roundSeat) {
      var r = solveRound();
      if (!r.ok) {
        lines.push(roundName() + ' — not worked out yet');
      } else {
        lines.push('Mark the mortises ' + rimWords(r.mEdge, 'on', false) + '. The feet land '
          + rimWords(r.fEdge, 'straight under', false) + '.');
        lines.push((r.plumb ? 'Bore square to the seat.'
          : 'Bore at ' + M.formatAngle(r.result) + ' off square, feet leaning ' + (r.angle < 0 ? 'inward' : 'outward')
            + ' along the line through the seat centre and mortise.')
          + ' Height to mark ' + len(r.height) + '. Leg length from mark to floor ' + len(r.length) + '.');
        lines.push('Minimum blank with flush cuts (top mark) ' + lenUp(r.rough)
          + (r.roughThrough == null ? '. Enter seat thickness for an underside mark.'
            : '. Underside mark on a ' + len(r.thick) + ' seat requires at least ' + lenUp(r.roughThrough) + '.')
          + ' Allow ' + lenUp(r.trimTenon) + ' at the tenon and ' + lenUp(r.trimFoot) + ' at the foot. Leave extra for fitting.');
        if (r.layout) {
          lines.push('Seat diameter ' + len(r.dia) + '. Mortise circle radius ' + len(r.layout.mortiseRadius)
            + '. Mortise to mortise ' + len(r.layout.mortiseChord) + '. Foot circle radius ' + len(r.layout.footRadius)
            + '. Foot to foot ' + len(r.layout.footChord) + '.');
        }
      }
    }
    (roundSeat ? [] : summaryRows()).forEach(function (row) {
      if (!row.cells) { lines.push(row.name + ' — not worked out yet'); return; }
      var c = row.cells;
      lines.push(row.name + ' — mortise ' + c[0] + ' from the side, ' + c[1] + ' from the ' + row.end + '. Foot ' + c[2]
        + ' from the side, ' + c[3] + ' from the ' + row.end + '. Height ' + c[4] + ' at the ' + row.end + ' edge. Resultant ' + c[5]
        + ', sightline ' + c[6] + ', rake ' + c[7] + ', splay ' + c[8] + '. Leg ' + c[9] + ' mark to floor. Minimum blank with flush cuts ' + c[10] + (row.hasThickness ? '.' : ' (top mark).'));
    });
    stretcherRows().forEach(function (row, i) {
      if (i === 0) lines.push(stretcherLine());
      if (!row.cells) { lines.push(row.name + ' — not worked out yet'); return; }
      var s = row.cells;
      lines.push(row.name + ' — ' + s[0] + ' off the floor. ' + s[1] + ' between the leg centres, ' + s[2] + ' between the legs face to face. Through legs '
        + s[3] + ' thick, ' + s[4] + ' off square. At least ' + s[5] + ' end to end.');
    });
    return lines.join('\n');
  }

  function refreshChairBar() {
    document.getElementById('chair-name').value = chair().name;
    var sel = document.getElementById('chair-pick');
    sel.textContent = '';
    state.chairs.forEach(function (c, i) {
      sel.appendChild(el('option', { value: c.id, text: c.name || 'Untitled ' + (i + 1) }));
    });
    sel.value = chair().id;
    document.getElementById('units-' + state.units).checked = true;
    document.getElementById('shape-' + (isRound() ? 'round' : 'square')).checked = true;
  }

  var STRETCH_HINT = {
    square: 'A stretcher here is a level stick that goes right through two of the legs above: between the two front legs, between the two back legs, or from a front leg to a back leg. Pick which, and how high off the floor it sits, and read the shortest stretcher that will do.',
    round: 'A stretcher here is a level stick that goes right through two of the legs above. Type how high off the floor it sits and read the shortest stretcher that will do.',
  };

  function renderAll() {
    refreshChairBar();
    var legs = document.getElementById('legs');
    legs.textContent = '';
    if (isRound()) legs.appendChild(buildRoundCard());
    else chair().legs.forEach(function (leg) { legs.appendChild(buildCard(leg)); });
    document.getElementById('add-leg').hidden = isRound();
    document.getElementById('stretchers-hint').textContent = STRETCH_HINT[isRound() ? 'round' : 'square'];
    refreshRest();
  }

  // The round seat's one card, built again in place.
  function rebuildRoundCard(card, focusSelector) {
    var fresh = buildRoundCard();
    if (card.querySelector('details').open) fresh.querySelector('details').open = true;
    card.parentNode.replaceChild(fresh, card);
    if (focusSelector) {
      var again = fresh.querySelector(focusSelector);
      if (again) again.focus();
    }
    return fresh;
  }

  function rebuildCard(card, leg, focusSelector) {
    var fresh = buildCard(leg);
    card.parentNode.replaceChild(fresh, card);
    if (focusSelector) {
      var again = fresh.querySelector(focusSelector);
      if (again) again.focus();
    }
    return fresh;
  }

  // ---------------------------------------------------------------- events --

  var legsBox = document.getElementById('legs');

  function cardOf(target) {
    var n = target;
    while (n && n !== legsBox && !(n.classList && n.classList.contains('card'))) n = n.parentNode;
    return n && n !== legsBox ? n : null;
  }

  legsBox.addEventListener('input', function (ev) {
    if (!ev.target.getAttribute) return;
    var card = cardOf(ev.target);
    if (!card) return;
    var chairKey = ev.target.getAttribute('data-chair-key');
    if (CHAIR_KEYS.indexOf(chairKey) >= 0) {
      // One number for the whole chair: every leg's box shows it and every leg is worked again.
      chair()[chairKey] = ev.target.value;
      save();
      Array.prototype.forEach.call(legsBox.querySelectorAll('.card'), function (c) {
        var l = legById(c.getAttribute('data-id'));
        var box = c.querySelector('input[data-chair-key="' + chairKey + '"]');
        if (box && box !== ev.target) box.value = chair()[chairKey];
        if (c.hasAttribute('data-round')) refreshRoundCard(c);
        else if (l) refreshCard(c, l);
      });
      refreshRest();
      return;
    }
    if (card.hasAttribute('data-round')) {
      var rkey = ev.target.getAttribute('data-rkey');
      if (!rkey) return;
      round()[rkey] = ev.target.value;
      save();
      refreshRoundCard(card);
      refreshRest();
      return;
    }
    var key = ev.target.getAttribute('data-key');
    var leg = legById(card.getAttribute('data-id'));
    if (!key || !leg) return;
    leg[key] = ev.target.value;
    save();
    if (key !== 'name') refreshCard(card, leg);
    refreshRest();
  });

  legsBox.addEventListener('change', function (ev) {
    var prop = ev.target.getAttribute && ev.target.getAttribute('data-set');
    var card = cardOf(ev.target);
    var rprop = ev.target.getAttribute && ev.target.getAttribute('data-rset');
    if (rprop && card && card.hasAttribute('data-round')) {
      // How many legs changes nothing that is typed; the other two swap a typing box for a worked-out one.
      if (rprop === 'count') round().count = pick(ev.target.value, ROUND_COUNTS, '3');
      else setRoundChoice(rprop, ev.target.value);
      save();
      rebuildRoundCard(card, 'input[data-rset="' + rprop + '"]:checked');
      refreshRest();
      return;
    }
    if (!prop || !card) return;
    var leg = legById(card.getAttribute('data-id'));
    if (!leg) return;
    if (prop === 'end') leg.end = ev.target.value === 'back' ? 'back' : 'front';
    else setChoice(leg, prop, ev.target.value);
    save();
    var selector = ev.target.tagName === 'SELECT' ? 'select[data-set="end"]' : 'input[data-set="' + prop + '"]:checked';
    rebuildCard(card, leg, selector);
    refreshRest();
  });

  legsBox.addEventListener('click', function (ev) {
    var act = ev.target.getAttribute && ev.target.getAttribute('data-act');
    var card = cardOf(ev.target);
    if (!act || !card) return;
    if (card.hasAttribute('data-round')) {
      if (act !== 'under') return;
      round().fEdge = '0';
      save();
      rebuildRoundCard(card, 'button[data-act="under"]');
      refreshRest();
      return;
    }
    var legs = chair().legs;
    var leg = legById(card.getAttribute('data-id'));
    if (!leg) return;
    if (act === 'corner') {
      leg.fSide = '0';
      leg.fEnd = '0';
      rebuildCard(card, leg, 'button[data-act="corner"]');
    } else if (act === 'dup') {
      var copy = JSON.parse(JSON.stringify(leg));
      copy.id = uid();
      copy.name = (leg.name || 'Leg') + ' copy';
      legs.splice(legs.indexOf(leg) + 1, 0, copy);
      card.parentNode.insertBefore(buildCard(copy), card.nextSibling);
    } else if (act === 'remove') {
      var typed = LENGTH_KEYS.concat(ANGLE_KEYS).some(function (k) { return String(leg[k]).trim() !== ''; });
      if (typed && !window.confirm('Remove "' + (leg.name || 'this leg') + '" and its numbers?')) return;
      legs.splice(legs.indexOf(leg), 1);
      card.parentNode.removeChild(card);
    }
    save();
    refreshRest();
  });

  document.getElementById('add-leg').addEventListener('click', function () {
    var leg = newLeg('Leg ' + (chair().legs.length + 1), 'front');
    chair().legs.push(leg);
    var card = buildCard(leg);
    legsBox.appendChild(card);
    save();
    refreshRest();
    card.querySelector('.leg-name').focus();
  });

  // The stretchers' own boxes. Typing in one works that stretcher again;
  // a number the whole chair shares works them all again.
  var stretchersBox = document.getElementById('stretchers');

  function stretcherCardOf(target) {
    var n = target;
    while (n && n !== stretchersBox && !(n.classList && n.classList.contains('card'))) n = n.parentNode;
    return n && n !== stretchersBox ? n : null;
  }

  stretchersBox.addEventListener('input', function (ev) {
    if (!ev.target.getAttribute) return;
    var card = stretcherCardOf(ev.target);
    if (!card) return;
    var chairKey = ev.target.getAttribute('data-chair-key');
    if (STRETCH_CHAIR_KEYS.indexOf(chairKey) >= 0) {
      chair()[chairKey] = ev.target.value;
      save();
      Array.prototype.forEach.call(stretchersBox.querySelectorAll('.card'), function (c) {
        var s = stretcherById(c.getAttribute('data-id'));
        var box = c.querySelector('input[data-chair-key="' + chairKey + '"]');
        if (box && box !== ev.target) box.value = chair()[chairKey];
        if (s) refreshStretcherCard(c, s);
      });
      refreshSummary();
      return;
    }
    var key = ev.target.getAttribute('data-skey');
    var st = stretcherById(card.getAttribute('data-id'));
    if (!key || !st) return;
    st[key] = ev.target.value;
    save();
    if (key !== 'name') refreshStretcherCard(card, st);
    refreshSummary();
  });

  stretchersBox.addEventListener('change', function (ev) {
    var prop = ev.target.getAttribute && ev.target.getAttribute('data-sset');
    var card = stretcherCardOf(ev.target);
    if ((prop !== 'pair' && prop !== 'step') || !card) return;
    var st = stretcherById(card.getAttribute('data-id'));
    if (!st) return;
    if (prop === 'step') {
      st.step = ev.target.value;
    } else {
      var parts = ev.target.value.split('|');
      st.from = parts[0] || '';
      st.to = parts[1] || '';
      st.across = parts[2] === '1' || st.from === st.to; // a leg and itself is the pair
    }
    save();
    var fresh = buildStretcherCard(st);
    card.parentNode.replaceChild(fresh, card);
    var again = fresh.querySelector('select[data-sset]');
    if (again) again.focus();
    refreshSummary();
  });

  stretchersBox.addEventListener('click', function (ev) {
    var act = ev.target.getAttribute && ev.target.getAttribute('data-act');
    var card = stretcherCardOf(ev.target);
    if (act !== 'remove' || !card) return;
    var list = stretchers();
    var st = stretcherById(card.getAttribute('data-id'));
    if (!st) return;
    var typed = [st.name, st.height, st.legDia].some(function (v) { return String(v).trim() !== ''; });
    if (typed && !window.confirm('Remove "' + (st.name || autoName(st)) + '" and its numbers?')) return;
    list.splice(list.indexOf(st), 1);
    card.parentNode.removeChild(card);
    save();
    refreshSummary();
  });

  document.getElementById('add-stretcher').addEventListener('click', function () {
    var st = newStretcher();
    stretchers().push(st);
    var card = buildStretcherCard(st);
    stretchersBox.appendChild(card);
    save();
    refreshSummary();
    card.querySelector('input[data-skey="height"]').focus();
  });

  document.getElementById('chair-name').addEventListener('input', function (ev) {
    chair().name = ev.target.value;
    save();
    var opt = document.getElementById('chair-pick').selectedOptions[0];
    if (opt) opt.textContent = chair().name || 'Untitled ' + (state.chairs.indexOf(chair()) + 1);
  });

  Array.prototype.forEach.call(document.querySelectorAll('input[name="shape"]'), function (radio) {
    radio.addEventListener('change', function () {
      chair().shape = radio.value === 'round' ? 'round' : 'square';
      save();
      renderAll();
    });
  });

  document.getElementById('chair-pick').addEventListener('change', function (ev) {
    state.currentId = ev.target.value;
    editProject(false);
    save();
    renderAll();
  });

  var editButton = document.getElementById('edit-button');
  var editor = document.getElementById('project-edit');
  function editProject(open) {
    editor.hidden = !open;
    editButton.setAttribute('aria-expanded', String(open));
    editButton.textContent = open ? 'Done' : 'Edit';
    if (open) document.getElementById('chair-name').focus();
  }
  editButton.addEventListener('click', function () { editProject(editor.hidden); });
  document.getElementById('chair-name').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' || ev.key === 'Escape') { editProject(false); editButton.focus(); }
  });

  document.getElementById('chair-new').addEventListener('click', function () {
    var c = newChair();
    c.shape = chair().shape;
    state.chairs.push(c);
    state.currentId = c.id;
    save();
    renderAll();
    editProject(true);
  });

  document.getElementById('chair-delete').addEventListener('click', function () {
    var c = chair();
    if (!window.confirm('Delete "' + (c.name || 'this one') + '" and all its legs? This cannot be undone.')) return;
    state.chairs.splice(state.chairs.indexOf(c), 1);
    if (!state.chairs.length) state.chairs.push(newChair());
    state.currentId = state.chairs[0].id;
    editProject(false);
    save();
    renderAll();
  });

  Array.prototype.forEach.call(document.querySelectorAll('input[name="units"]'), function (radio) {
    radio.addEventListener('change', function () {
      var to = radio.value === 'mm' ? 'mm' : 'in';
      var from = state.units;
      if (to === from) return;
      var k = to === 'mm' ? M.MM_PER_IN : 1 / M.MM_PER_IN;
      // Keep enough precision for 1/64-inch stock and metric decimals
      // to survive a round trip, including in projects that aren't open.
      function convert(record, keys) {
        keys.forEach(function (key) {
          var v = M.parseLength(record[key], from);
          if (v == null || !Number.isFinite(v * k)) return;
          var next = v * k;
          var simple = M.inputText(next, to);
          record[key] = Math.abs(M.parseLength(simple, to) - next) < 2e-7
            ? simple : String(Number(next.toFixed(8)));
        });
      }
      state.chairs.forEach(function (c) {
        convert(c, CHAIR_LENGTH_KEYS.concat(STRETCH_CHAIR_KEYS));
        c.stretchers.concat(c.roundStretchers).forEach(function (st) { convert(st, STRETCH_KEYS); });
        convert(c.round, ROUND_LENGTH_KEYS);
        c.legs.forEach(function (leg) { convert(leg, LENGTH_KEYS); });
      });
      state.units = to;
      save();
      renderAll();
    });
  });

  function copyPlan(event) {
    var note = document.getElementById('copy-note');
    var box = document.getElementById('copy-text');
    var button = event.currentTarget;
    var body = summaryText();
    function done() {
      button.textContent = 'Copied';
      setTimeout(function () { button.textContent = 'Copy plan'; }, 1800);
    }
    function failed() {
      note.textContent = 'Automatic copying is unavailable. Copy the selected text below.';
      box.value = body;
      box.hidden = false;
      box.focus();
      box.select();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(body).then(done, failed);
    else failed();
  }

  document.querySelectorAll('[data-copy]').forEach(function (button) { button.addEventListener('click', copyPlan); });
  document.querySelectorAll('[data-print]').forEach(function (button) {
    button.addEventListener('click', function () { window.print(); });
  });

  // Keep the same complete cut list in both outputs. Tables can be wider
  // than the paper, especially with the columns for the underside mark.
  window.addEventListener('beforeprint', function () {
    var sheet = document.getElementById('print-plan');
    sheet.textContent = '';
    summaryText().split('\n').forEach(function (line, i) {
      sheet.appendChild(el(i ? 'p' : 'h1', { text: line }));
    });
    function printDrawing(card, label) {
      var pics = card.querySelector('.pics');
      if (pics) sheet.appendChild(el('div', { class: 'drawing' }, [
        el('h2', { text: label }), pics.cloneNode(true),
      ]));
    }
    legsBox.querySelectorAll('.card').forEach(function (card, i) {
      printDrawing(card, isRound() ? roundName() : legLabel(chair().legs[i]));
    });
    stretchersBox.querySelectorAll('.card').forEach(function (card, i) {
      var st = stretchers()[i];
      printDrawing(card, st.name || autoName(st));
    });
  });

  renderAll();
  showSaveStatus(storageProblem);
})();
