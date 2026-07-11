/* Nav e footer partner condivisi — iniettati su ogni pagina.
   Per i loghi reali: sostituire i .logo-ph con <img src="assets/partners/nome.png"> */
(function () {
  var pages = [
    ["index.html", "Chi siamo"],
    ["game.html", "Il Videogioco"],
    ["experience.html", "FS Experience"],
    ["fs-lab.html", "FS Lab"],
    ["fs-event.html", "FS Event"],
    ["car.html", "La Macchina"],
    ["social.html", "Social"],
    ["team.html", "Il Team"],
  ];
  var current = location.pathname.split("/").pop() || "index.html";

  var nav =
    '<nav class="nav"><div class="nav-inner">' +
    '<a class="nav-logo" href="index.html"><span class="fs">FS</span> <span class="xp">EXPERIENCE</span></a>' +
    '<div class="nav-links">' +
    pages
      .map(function (p) {
        return '<a href="' + p[0] + '"' + (p[0] === current ? ' class="active"' : "") + ">" + p[1] + "</a>";
      })
      .join("") +
    "</div></div></nav>";

  function logoRow(names) {
    return (
      '<div class="logo-row">' +
      names.map(function (n) { return '<div class="logo-ph">' + n + "</div>"; }).join("") +
      "</div>"
    );
  }

  var footer =
    '<footer class="partners"><div class="partners-inner">' +
    "<h4>Partner</h4>" +
    logoRow(["Logo Partner 1", "Logo Partner 2", "Logo Partner 3", "Logo Partner 4"]) +
    "<h4>Partner tecnici</h4>" +
    logoRow(["Partner Tecnico 1", "Partner Tecnico 2", "Partner Tecnico 3"]) +
    "<h4>Circuiti</h4>" +
    logoRow(["Circuito 1", "Circuito 2", "Circuito 3"]) +
    '<div class="footer-base">' +
    "<span>© 2026 FS Experience · Nata dalla passione Formula Student</span>" +
    '<span><a href="social.html">Social</a> · <a href="team.html">Il Team</a> · <a href="fs-lab.html">Prenota FS Lab</a></span>' +
    "</div></div></footer>";

  document.addEventListener("DOMContentLoaded", function () {
    document.body.insertAdjacentHTML("afterbegin", nav);
    document.body.insertAdjacentHTML("beforeend", footer);
  });
})();
