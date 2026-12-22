/* Turns a sentence like "my hamstring went at footy" into an area of the body.
   Plain word matching, on the visitor's own device. Areas with a listed special interest go to that physio;
   anything else (knee, hip, neck...) shows the body with no physio named. */
(function (root) {
  'use strict';
  var URGENT = [
    /\bchest (is |feels |feeling )?(pain|pains|tight|tightness|pressure|hurts?|hurting)|\b(pain|pains|pressure|tightness) (in|across|on) (my |the )?chest\b/, /\bheart attack\b|\bstroke\b/,
    /\b(can ?not|can'?t|cant|hard to|trouble|difficulty|struggling to) breath|\bshort(ness)? of breath\b|\bbreathless\b/,
    /\b(numb|numbness|no feeling|can'?t feel|cant feel|tingling)\b.{0,40}\b(groin|genitals?|saddle|private parts|bum|buttocks|between my legs)\b|\b(groin|genitals?|saddle|between my legs)\b.{0,25}\b(numb|numbness)\b/,
    /\b(lost|losing|loss of|no|can'?t|cant|cannot)\b.{0,20}\b(bladder|bowels?|pee|urinate|wee)\b|\bincontinen|\b(wet|soiled) myself\b/,
    /\b(can'?t|cant|cannot) (move|feel) (my |both )?(legs?|arms?|face|side)\b|\bparaly[sz]ed\b|\bface (is )?droop|\bslurr(ed|ing)\b/,
    /\b(passed|blacked) out\b|\bunconscious\b|\bseizure\b|\bworst headache\b|\bsudden(ly)? (severe |bad |massive )?headache\b|\b(hit|knocked|banged) my head\b|\bconcuss/,
    /\bbone (is )?(sticking|poking|showing)\b|\b(broken|broke|fractured) (my |a |an )?(bone|leg|arm|neck|back|hip|wrist|ankle|collarbone)\b|\b(leg|arm|wrist|ankle|hip|neck) (is|looks|might be|could be) (broken|deformed)\b/,
    /\b(car|motorbike|bike) (accident|crash)\b.{0,30}\b(today|just|now)\b|\bjust (had|been in) a (car|motorbike|bike) (accident|crash)\b/
  ];
  var MIND = /\bsuicid|\bkill(ing)? myself\b|\bend(ing)? my life\b|\bwant to die\b|\b(hurt|harm)(ing)? myself on purpose\b|\bself[ -]?harm/;

  // id = area on the 3D body. as = a plain name used when no physio lists it as a special interest.
  var AREAS = [
    { id: 'postop', name: 'Post-surgical rehab', first: 1, w: 'surgery|surgical|post op|postop|operation|operated|reconstruction|knee replacement|hip replacement|arthroscopy|keyhole' },
    { id: 'head', name: 'Headache and migraine', w: 'headache|migraine|head pain|sore head|head hurts|head is pounding|head is killing|aura|tension head|head ache|behind my eye|temple' },
    { id: 'head', as: 'Neck', view: 'neck', name: 'Neck', w: 'neck|whiplash|jaw|tmj' },
    { id: 'shoulder', name: 'Shoulder', w: 'shoulder|rotator|rotator cuff|cuff|collarbone|frozen shoulder|deltoid|labrum|ac joint' },
    { id: 'arm', name: 'Wrist and upper limb', w: 'wrist|hand|carpal|carpal tunnel|finger|thumb|elbow|tennis elbow|golfers elbow|forearm|arm|bicep|tricep|grip|knuckle|rsi' },
    { id: 'back', as: 'Upper back', view: 'upperback', name: 'Upper back', w: 'upper back|mid back|middle back|between my shoulder blade|shoulder blade|rib|thoracic|trap' },
    { id: 'back', name: 'Lower back', w: 'back|lower back|low back|lumbar|spine|sciatica|sciatic|slipped disc|bulging disc|herniated disc|disc|disk|tailbone|sacrum|si joint|sacroiliac|waist' },
    { id: 'thigh', name: 'Hamstring and thigh', w: 'hamstring|hammy|hammies|thigh|back of my leg|corked|corky' },
    { id: 'thigh', view: 'quad', name: 'Thigh', w: 'quad|quadricep|front of my thigh' },
    { id: 'thigh', as: 'Hip and groin', view: 'hip', name: 'Hip and groin', w: 'hip|groin|glute|gluteal|butt|bum|buttock|piriformis|adductor|hip flexor|itb|it band' },
    // overload on its own shows several common spots; a named spot shows that spot
    { id: 'leg', general: 1, name: 'Overload injuries', w: 'stress fracture|stress reaction|tendonitis|tendinitis|tendinopathy|overload|overuse' },
    { id: 'leg', view: 'lower', name: 'Overload injuries', w: 'shin splint|achilles' },
    { id: 'leg', view: 'knee', name: 'Overload injuries', w: 'runners knee|runner knee|jumpers knee|jumper knee' },
    { id: 'leg', view: 'foot', name: 'Overload injuries', w: 'plantar fasciitis|plantar' },
    { id: 'leg', as: 'Knee', view: 'knee', name: 'Knee', w: 'knee|kneecap|acl|mcl|pcl|meniscus|patella' },
    { id: 'leg', as: 'Ankle and foot', view: 'foot', name: 'Ankle and foot', w: 'ankle|foot|feet|heel|toe|arch|sole' },
    { id: 'leg', as: 'Lower leg', view: 'lower', name: 'Lower leg', w: 'calf|calves|shin|lower leg|leg' }
  ];
  // Only used when no part of the body is mentioned.
  var CONTEXT = [
    { id: 'persistent', name: 'Chronic pain', w: 'chronic|persistent|fibromyalgia|for years|pain everywhere|all over|whole body|everywhere' },
    { id: 'leg', name: 'Overload injuries', w: 'running|runner|marathon|half marathon|triathlon|cycling|jogging|run|when i run' }
  ];
  // Phrases that mention a body part without meaning it hurts.
  var NOISE = /\b(get|getting|got|go|going|come|coming|be|been|bounce|came|went) back\b|\bback (to|at|in|into|from|on) (the |my )?(sport|sports|gym|footy|football|work|training|running|netball|soccer|tennis|normal|it|playing|field|track|exercise|lifting|january|february|march|april|may|june|july|august|september|october|november|december)\b|\b(weeks?|months?|years?|days?|while) back\b|\bback (then|when|again)\b|\bon the other hand\b|\bfirst hand\b|\bright hand side\b|\bleft hand side\b|\bon foot\b|\bhand(s)? on\b/g;

  var words = {}; AREAS.concat(CONTEXT).forEach(function (a) { a.list = a.w.split('|'); a.list.forEach(function (p) { p.split(' ').forEach(function (x) { words[x] = 1; }); }); });
  var KEEP = 'waste|taste|wait|heart|should|other|think|thing|night|light|sight|right|hurts|spin|spice|write|wrist|while|chest|there|where|these|those|three|shift|shirt|short|heavy|house|horse|great|elder|ankles|tight|chin|training|ruining|turning|cunning|cycling'.split('|');
  var dist = function (a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9; var p = [], q, i, j, pp;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { q = [i]; for (j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], pp[j - 2] + 1); } pp = p; p = q; }
    return p[b.length];
  };
  var vocab = Object.keys(words).filter(function (x) { return x.length >= 5; });
  var tidy = function (w) {
    if (words[w]) return w;
    if (/s$/.test(w) && words[w.slice(0, -1)]) return w.slice(0, -1);
    if (/es$/.test(w) && words[w.slice(0, -2)]) return w.slice(0, -2);
    if (w.length < 5 || KEEP.indexOf(w) > -1) return w;
    var base = w.replace(/s$/, ''), best = w, d = base.length >= 8 ? 3 : 2;
    vocab.forEach(function (v) { var k = dist(base, v); if (k < d && v.length > 4) { d = k; best = v; } });
    return best;
  };

  root.readProblem = function (text) {
    var t = ' ' + String(text).toLowerCase().replace(/[\u2018\u2019`]/g, "'") + ' ';
    if (MIND.test(t)) return { urgent: 'mind', hits: [] };
    for (var i = 0; i < URGENT.length; i++) if (URGENT[i].test(t)) return { urgent: 'body', hits: [] };
    t = t.replace(/'s\b/g, '').replace(/'/g, '').replace(NOISE, function (m) { var at = arguments[arguments.length - 2], full = arguments[arguments.length - 1]; return /\b(my|sore|lower|low|upper|bad|stiff|the|tight)\s+$/.test(full.slice(0, at)) && /^back/.test(m) ? m : ' '; });
    var s = ' ' + t.split(/[^a-z]+/).filter(Boolean).map(tidy).join(' ') + ' ';
    var find = function (set) {
      var got = [];
      set.forEach(function (a) { a.list.forEach(function (p) { var from = 0, at; while ((at = s.indexOf(' ' + p + ' ', from)) > -1) { got.push({ a: a, at: at, end: at + p.length + 1 }); from = at + 1; } }); });
      // the longer phrase wins where two overlap: "tennis elbow", "back of my leg"
      got.sort(function (x, y) { return (y.end - y.at) - (x.end - x.at); });
      var kept = []; got.forEach(function (g) { if (!kept.some(function (k) { return g.at < k.end - 1 && k.at < g.end - 1; })) kept.push(g); });
      kept.sort(function (x, y) { return x.at - y.at; });
      var out = []; kept.forEach(function (k) { if (out.indexOf(k.a) < 0) out.push(k.a); });
      return out;
    };
    var hits = find(AREAS), first = hits.filter(function (a) { return a.first; });
    if (first.length) hits = first;
    // "tendonitis in my knee": keep the overload card, but show the knee; "shoulder tendonitis" is just the shoulder
    if (hits.length > 1 && hits.some(function (a) { return a.general; })) {
      hits = hits.filter(function (a) { return !a.general; });
      if (hits.length === 1 && hits[0].id === 'leg') hits = [{ id: 'leg', view: hits[0].view, name: 'Overload injuries', w: '' }];
    }
    // "leg" on its own adds nothing once a more exact part is named
    if (hits.length > 1) hits = hits.filter(function (a) { return !(a.as === 'Lower leg' && !/ (calf|calves|shin) /.test(s)); });
    if (!hits.length) hits = find(CONTEXT).slice(0, 1);
    return { hits: hits.map(function (a) { return { id: a.id, as: a.as || '', view: a.view || a.id, name: a.name }; }) };
  };
})(typeof window === 'undefined' ? globalThis : window);
