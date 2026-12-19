(function () {
  var vw = 390;
  var out = [];
  var all = document.querySelectorAll('body *');
  for (var i = 0; i < all.length; i++) {
    var e = all[i];
    var r = e.getBoundingClientRect();
    if (r.width > vw + 1 || e.scrollWidth > vw + 1) {
      out.push({ tag: e.tagName, id: e.id, cls: String(e.className).slice(0, 40), w: Math.round(r.width), sw: e.scrollWidth, left: Math.round(r.left) });
    }
  }
  return JSON.stringify({ vw: innerWidth, cw: document.documentElement.clientWidth, bodySW: document.body.scrollWidth, htmlSW: document.documentElement.scrollWidth, list: out.slice(0, 40) });
})()
