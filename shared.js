/* Shared nav and partner footer — injected on every page.
   For real logos: replace the .logo-ph divs with <img src="assets/partners/name.png"> */
(function () {
  var pages = [
    ["index.html", "About"],
    ["msv.html", "MSV Partnership"],
    ["game.html", "The Game"],
    ["experience.html", "FS-Xperience"],
    ["fs-lab.html", "FS-X Lab"],
    ["fs-event.html", "FS-X Event"],
    ["car.html", "The Car"],
    ["social.html", "Social"],
    ["team.html", "The Team"],
  ];
  var current = location.pathname.split("/").pop() || "index.html";

  var nav =
    '<nav class="nav"><div class="nav-inner">' +
    '<a class="nav-logo" href="index.html"><span class="fs">FS</span><span class="xp">-X</span></a>' +
    '<div class="nav-links">' +
    pages
      .map(function (p) {
        return '<a href="' + p[0] + '"' + (p[0] === current ? ' class="active"' : "") + ">" + p[1] + "</a>";
      })
      .join("") +
    "</div></div></nav>";

  function logoRow(names, extra) {
    return (
      '<div class="logo-row">' +
      names.map(function (n) { return '<div class="logo-ph' + (extra ? " " + extra : "") + '">' + n + "</div>"; }).join("") +
      "</div>"
    );
  }

  var footer =
    '<footer class="partners"><div class="partners-inner">' +
    "<h4>Partners</h4>" +
    logoRow(["Partner Logo 1", "Partner Logo 2", "Partner Logo 3", "Partner Logo 4"]) +
    "<h4>Technical partners</h4>" +
    logoRow(["Tech Partner 1", "Tech Partner 2", "Tech Partner 3"]) +
    "<h4>Circuits</h4>" +
    logoRow(["Monza", "Imola", "Misano", "Mugello", "Vallelunga", "Varano"], "logo-circuit") +
    '<div class="footer-base">' +
    "<span>© 2026 FS-X · Passion. Experience. Strategy. Results.</span>" +
    '<span><a href="msv.html">MSV Partnership</a> · <a href="cards.html">Demo pass</a> · <a href="trailer.html">Trailer</a></span>' +
    "</div></div></footer>";

  document.addEventListener("DOMContentLoaded", function () {
    document.body.insertAdjacentHTML("afterbegin", nav);
    document.body.insertAdjacentHTML("beforeend", footer);
  });
})();
