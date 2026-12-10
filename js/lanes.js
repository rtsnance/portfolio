/* Lane links. ?lane=commerce | data | zero reorders the case studies so the
   three that match that resume come first, renumbers them, and points the
   Résumé links at that lane's CV. Runs before js/quilt.js (both deferred, in
   document order), so the hero panel is built from the reordered list.
   No ?lane, or an unknown one: the page is left exactly as written. */
(function () {
  var LANES = {
    commerce: { cases: ["grailed.html", "the-black-tux.html", "atom-tickets.html"], cv: "Ryan_Nance_CV_Commerce.pdf" },
    data:     { cases: ["sigmasight.html", "edo.html", "green-days.html"],          cv: "Ryan_Nance_CV_Data_B2B.pdf" },
    zero:     { cases: ["green-days.html", "sigmasight.html", "edo.html"],          cv: "Ryan_Nance_CV_Zero_to_One.pdf" }
  };
  var m = /[?&]lane=([a-z]+)/.exec(location.search);
  var lane = m && LANES[m[1]];
  if (!lane) return;

  var arts = Array.prototype.slice.call(document.querySelectorAll("article.case"));
  if (arts.length) {
    var parent = arts[0].parentNode, anchor = arts[arts.length - 1].nextSibling;
    var key = function (a) { var l = a.querySelector(".ctitle a"); return l ? l.getAttribute("href") : ""; };
    var first = [], rest = [];
    lane.cases.forEach(function (h) { arts.forEach(function (a) { if (key(a) === h) first.push(a); }); });
    arts.forEach(function (a) { if (first.indexOf(a) < 0) rest.push(a); });
    first.concat(rest).forEach(function (a, i) {
      parent.insertBefore(a, anchor);
      a.classList.toggle("flip", i % 2 === 1);
      var n = a.querySelector(".cnum");
      if (n) n.textContent = n.textContent.replace(/^\d+/, (i < 9 ? "0" : "") + (i + 1));
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('a[href$="CV_Data_B2B.pdf"]'), function (a) { a.setAttribute("href", lane.cv); });
})();
