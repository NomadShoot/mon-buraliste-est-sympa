// Produits montrés sur l'accueil et sur boutique.html. Taille, couleur, panier et
// paiement se font sur la boutique Spreadshop, ouverte au clic.
(function () {
  var B = 'https://monburalisteestsympa.myspreadshop.fr/';
  var DOS = 'mon+buraliste+est+sympa+coeur+et+dos-A32a8340e647932d6?sellable=rqdkod9264ly-';
  var MONJAUX = 'monjaux+brienon+logo+rond-A32a8324d474bd250?sellable=rqdjzr435iz4-';
  var ROND = 'mon+buraliste+est+sympa+logo+rond-A32a8324d44075fb5?sellable=rqdjzr36ilkl-';
  var ECUSSON = 'mon+buraliste+est+sympa+ecusson+monjaux-A32a8324d4497834c?sellable=rqdjzr3c52do-';
  // nom, dessin, n° d'article, couleur, vue, image Spreadshirt
  var P = [
    ['T-shirt cœur et dos', DOS, 6, 648, 2, 'DPT6A648DPV1D31918102152718X957Y-70W912H999DPV2D31918229555803X0Y538W3478H3318'],
    ['Sweat à capuche cœur et dos', DOS, 1047, 399, 2, 'DPT1047A399DPV1D31918102152718X958Y196W912H999DPV2D31918229555803X0Y736W3478H3318'],
    ['T-shirt femme', MONJAUX, 631, 5, 1, 'DPT631A5DPV1D31918276572736X736Y-33W895H850'],
    ['Polo homme', ECUSSON, 1266, 648, 1, 'DPT1266A648DPV1D31918102152718X757Y263W894H980'],
    ['Sweat', ROND, 5, 5, 1, 'DPT5A5DPV1D31918229555803X874Y6W994H948'],
    ['T-shirt homme', MONJAUX, 6, 5, 1, 'DPT6A5DPV1D31918276572736X957Y-72W995H945'],
    ['Casquette', MONJAUX, 15, 13, 1, 'DPT15A13DPV1R2D31918276572736X12Y10W526H500'],
    ['Bonnet', MONJAUX, 1089, 648, 1, 'DPT1089A648DPV1D31918276572736X10Y3W1040H988'],
    ['Mug', ROND, 31, 1, 2, 'DPT31A1DTV2D31918229555803X0Y0W598H571'],
    ['Sac en tissu', ROND, 56, 404, 1, 'DPT56A404DPV1D31918229555803X0Y11W2479H2365'],
    ['Tablier de cuisine', ROND, 141, 5, 1, 'DPT141A5DPV1D31918229555803X16Y-272W2475H2360'],
    ['Lot de 5 badges', ROND, 125, 1, 1, 'DPT125A1BTV1D31918229555803X0Y-1W417H398']
  ];
  document.getElementById('produits').innerHTML = P.map(function (p) {
    return '<li><a href="' + B + p[1] + p[2] + '&amp;appearance=' + p[3] + '" target="_blank" rel="noopener">' +
      '<img src="https://image.spreadshirtmedia.net/image-server/v1/products/' + p[5] + '/views/' + p[4] +
      '?width=600&amp;height=600&amp;appearanceId=' + p[3] + '&amp;mediaType=webp" alt="" width="600" height="600" loading="lazy" decoding="async">' +
      p[0] + '</a></li>';
  }).join('');
})();
