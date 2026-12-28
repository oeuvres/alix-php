"use strict";

(() => {
  const NS = "http://www.w3.org/2000/svg";

  const DEFAULT_BASE = "http://localhost:8888/alix/piaget/";
  const DEFAULT_ENDPOINT = window.ALIX_ENDPOINT || "map.json";
  const SHOW_ADDRESS = false;
  const DEFAULT_PARAMS = {
    terms: "50",
  };

  const R_MIN = 3;
  const R_MAX = 25;

  /** Radius of a pivot dot, independent of frequency: pivots are excluded from
      the frequency scale. A display choice. */
  const PIVOT_RADIUS = 7;
  const SIZE_KEY = "alix-map.plot-size";

  const CAPTURE_DEFAULT_WIDTH = 2000;
  const CAPTURE_MIN_WIDTH = 480;
  const CAPTURE_MAX_WIDTH = 3840;
  const CAPTURE_STEP = 40;
  const CAPTURE_WIDTH_KEY = "alix-map.capture-width";
  const CAPTURE_FORMAT_KEY = "alix-map.capture-format";
  const CAPTURE_ACTION_KEY = "alix-map.capture-action";

  const LANG_KEY = "alix-map.lang";

  /** Corpus name when the server sends no meta.corpus. */
  const DEFAULT_CORPUS = "Piaget";


  /** Interface and figure strings. The language is the one of <html lang>,
      French when absent or unknown, unless the user picked another one in the
      settings panel. Numbers are formatted by Intl for the same language. */
  const TEXTS = {
    fr: {
      action: "Action",
      capture: "Exporter l’image",
      captureTitle: (action, format, size) => `${action} l’image ${format}${size}`,
      close: "Fermer",
      copied: format => `Image ${format} copiée.`,
      copy: "Copier",
      download: "Télécharger",
      downloaded: format => `Image ${format} téléchargée.`,
      errCanvas: "Canvas 2D indisponible.",
      errClipboard: "La copie exige HTTPS ou localhost et l’API Clipboard.",
      errExport: "Export impossible.",
      errLoad: message => `Erreur de chargement : ${message}`,
      errNoMap: "Aucune carte à exporter.",
      errPng: "La conversion PNG a échoué.",
      errRaster: "Le navigateur n’a pas pu rasteriser le SVG.",
      errSvgClipboard: "Ce navigateur ne permet pas de copier un SVG comme image. Choisissez PNG ou Téléchargement.",
      flipX: "Miroir gauche-droite",
      flipY: "Miroir haut-bas",
      format: "Format",
      image: "Image",
      headTitle: (corpus, years, n, q, slop) =>
        `${corpus}${years ? ` (${`${years[0] ?? ""} – ${years[1] ?? ""}`.trim()})` : ""}, ${n} cooccurrents pertinents de ${q} à ±${slop} mots`,
      dispersion: "Dispersion (1 − DP)",
      cluster: "Groupe",
      affiliation: "Affiliation",
      clusterLegend: "Focus :",
      noCluster: "Aucun groupe spectral affiché",
      theme: "Termes thématiques",
      themeTitle: (corpus, n) => `${corpus}, ${n} termes thématiques`,
      themeAria: "carte des termes thématiques",
      themeInfo: `
<p><b>Mots</b> — Les {n} termes affichés sont sélectionnés d’après leur score thématique dans l’ensemble du corpus et disposent d’un vecteur dans le modèle lexical.</p>
<p data-if="sizes"><b>Taille des bulles</b> — Fréquence dans le corpus, de {minFreq} (<i>{minWord}</i>) à {maxFreq} (<i>{maxWord}</i>).</p>
<p data-if="clusterColours"><b>Couleur des bulles</b> — Groupes détectés dans le graphe complet des associations positives G² (pas seulement les liens visibles). Le paramètre clusters fixe le nombre de groupes (quatre par défaut) ; en mode auto, le plus grand saut spectral retenu le détermine. La légende nomme chaque groupe par son terme représentatif et les deux autres termes de plus fort poids interne (si disponibles). La couleur tend vers celle du fond lorsque le poids des liens vers le groupe attribué se rapproche du poids vers le groupe concurrent le plus fortement associé, ou lui est inférieur. Le gris indique un terme non attribué. Les couleurs ne dépendent pas des coordonnées du modèle lexical.</p>
<p data-if="noClusters">Aucun groupe spectral affiché ; les bulles restent grises.</p>
<p><b>Modèle lexical</b> — Deux mots employés dans des contextes similaires ont des vecteurs proches, même s’ils n’apparaissent jamais ensemble. Il n’y a pas de pivot dans cette carte.</p>
<p><b>Géométrie</b> — <span data-if="pca">Analyse en composantes principales (PCA) des termes sélectionnés.</span><span data-if="mds">Positionnement multidimensionnel (MDS) des termes sélectionnés.</span><span data-if="umap">Projection UMAP privilégiant les voisinages locaux.</span><span data-if="lpp">Projection LPP privilégiant la conservation des voisinages.</span> La proximité sur la carte n’est qu’une approximation de la proximité dans le modèle.</p>
<p data-if="pairs"><b>Liens</b> — Les liens représentent les paires d’occurrences de deux termes distantes d’au plus {coocDistance} positions dans un même document. Les associations positives les plus fortes sont sélectionnées selon le G² signé, calculé sur toutes les paires du corpus, pas seulement les termes affichés. La largeur indique le nombre de paires observées. Lorsque les couleurs de groupes sont activées, un lien interne à un groupe en reprend la teinte ; les liens entre groupes ou avec un terme non attribué restent gris.
<span data-if="strong">Ainsi, <i>{strongA}</i> et <i>{strongB}</i> forment {strongN} paires, contre {strongExpected} attendues sous l’hypothèse d’indépendance.</span></p>
`,
      info: `
<p><b>Mots</b> — Les {n} mots sont les cooccurrents les plus spécifiques de {query} (à moins de {slop} mots), par rapport à l’ensemble du corpus<span data-if="total">, sur un total de {total} cooccurrents relevés</span>. Les mots de la requête sont appelés ici « pivots ».</p>

<p data-if="sizes"><b>Taille des bulles</b> — La taille d’une bulle croît avec le nombre d’occurrences du mot dans les contextes sélectionnés, de {minFreq} (<i>{minWord}</i>) à {maxFreq} (<i>{maxWord}</i>).</p>

<p><b>Modèle lexical</b> — Cette visualisation exploite un modèle lexical calculé sur tout le corpus<span data-if="model"> ({model})</span>. Chaque mot y est représenté par un vecteur, calculé d’après ses cooccurrents spécifiques. Deux mots employés dans des contextes similaires ont des vecteurs proches, même s’ils n’apparaissent jamais ensemble : ce sont des « voisins distributionnels ».</p>

<div data-if="similar">
<div>Voisins distributionnels <span data-if="onePivot">du pivot</span><span data-if="manyPivots">des pivots</span>, dans tout le corpus :</div>
<ul style="margin: 0">{similar}</ul>
</div>

<p data-if="clusterColours"><b>Couleur des bulles</b> — Groupes détectés dans le graphe complet des associations positives G² entre les cooccurrents, calculées dans les contextes de {query} (pas seulement les liens visibles). La légende nomme chaque groupe par son terme représentatif et les deux autres termes de plus fort poids interne (si disponibles). La couleur tend vers celle du fond lorsque le poids des liens vers le groupe attribué se rapproche du poids vers le groupe concurrent le plus fortement associé, ou lui est inférieur. Les termes non attribués restent gris. Les liens internes reprennent la teinte du groupe ; les autres restent gris. Le pivot ne fait pas partie du graphe de groupes. La proximité vectorielle reste indiquée dans l’infobulle.</p>
<p data-if="noClusters">Aucun groupe spectral affiché ; les cooccurrents restent gris.</p>

<p data-if="focusColours"><b>Couleur des bulles</b> — Les couleurs indiquent les contributions positives des différents foyers de la requête, d’après leurs scores de spécificité : {focusLegend}. Les couleurs se mélangent pour les mots retenus dans plusieurs populations ou dans leurs intersections. Avec deux ou trois foyers, le vert représente un équilibre entre les deux premiers foyers. Un mot sans contribution positive est gris. La proximité vectorielle reste indiquée dans l’infobulle.</p>

<p data-if="colours"><b>Couleur des bulles</b> — La couleur indique la proximité du mot avec <span data-if="onePivot">le pivot</span><span data-if="manyPivots">le pivot le plus proche</span>, selon le modèle lexical.
<br/>{dotPivot} {pivots} : <span data-if="onePivot">mot pivot</span><span data-if="manyPivots">mots pivots</span> ;
<br/>{dotClose} <i>{closeWord}</i> : le mot le plus proche ;
<br/>{dotFar} <i>{farWord}</i> : le mot le plus éloigné ;
<br/>les autres bulles s’échelonnent entre ces deux teintes.
</p>

<p><b>Géométrie</b> — Le placement des mots est calculé avec le modèle lexical. Chacun des {n} mots y est représenté par un vecteur de grande dimension.
<span data-if="pca">La carte est le plan qui conserve le mieux la dispersion de ces {n} mots (analyse en composantes principales), avec un minimum de perte d’information.</span>
<span data-if="local">La carte est le plan qui conserve le mieux la dispersion des voisins distributionnels de {query} (analyse en composantes principales) ; les {n} mots y sont ensuite projetés.</span>
<span data-if="mds">La carte place ces {n} mots de façon à respecter au mieux leurs distances mutuelles dans le modèle (positionnement multidimensionnel).</span>
<span data-if="umap">La projection UMAP privilégie les voisinages locaux.</span>
<span data-if="lpp">La projection LPP privilégie la conservation des voisinages.</span>
Deux mots proches sur la carte sont donc souvent, mais pas toujours, proches dans le modèle.</p>

<p data-if="links"><b>Liens</b> — Les liens ne viennent pas du modèle lexical, mais des {contexts} contextes de {query}. Un contexte est un passage de ±{slop} mots autour <span data-if="onePivot">du pivot</span><span data-if="manyPivots">d’un pivot</span>. Les liens affichés relient les mots apparaissant souvent ensemble dans un même contexte, avec une fréquence supérieure à celle attendue par hasard, selon le score G².
<span data-if="strong"><br/>— (<i>{strongA}</i> – <i>{strongB}</i>) partagent {strongN} contextes, alors que le hasard en donnerait {strongExpected} : c’est l’association la plus forte.</span>
<span data-if="unlinked"><br/>— (<i>{unlinkedA}</i> – <i>{unlinkedB}</i>) partagent {unlinkedN} contextes sans être reliés : le hasard en donnerait déjà {unlinkedExpected}, la paire ne figure pas parmi les associations retenues.</span>
<span data-if="hub"><br/>— <i>{hubWord}</i> porte le plus de liens ({hubN}).</span>
<span data-if="widths"><br/>— La largeur d’un lien croît avec le nombre de contextes communs, de {thinN} (<i>{thinA}</i> – <i>{thinB}</i>) à {wideN} (<i>{wideA}</i> – <i>{wideB}</i>).</span>
<span data-if="far"><br/>— Le plan de la carte vient du modèle lexical, les liens viennent des contextes : un lien peut donc relier des mots éloignés sur la carte, comme (<i>{farLinkA}</i> – <i>{farLinkB}</i>).</span></p>
`,
      language: "Langue",
      linkTitle: (a, b, n) => `${a} — ${b}\u00a0: ${n} contextes communs`,
      pairTitle: (a, b, n) => `${a} — ${b}\u00a0: ${n} paires d’occurrences`,
      loading: "Chargement…",
      mapAria: "carte des cooccurrences",
      pivotDistance: "distance au pivot",
      pngCopied: (w, h) => `Image PNG ${w} × ${h} px copiée.`,
      pngWidth: "Largeur PNG",
      pngWidthAria: "Largeur de l’image PNG",
      quality: "qualité",
      quote: s => `« ${s} »`,
      rank: "rang",
      resetZoom: "Réinitialiser le zoom",
      rotateLeft: "Tourner de 90° à gauche",
      rotateRight: "Tourner de 90° à droite",
      settings: "Réglages",
      toolbar: "Orientation et copie de la carte",
      zoomIn: "Agrandir",
      zoomOut: "Réduire",
    },
    en: {
      action: "Action",
      capture: "Export the image",
      captureTitle: (action, format, size) => `${action} the ${format} image${size}`,
      close: "Close",
      copied: format => `${format} image copied.`,
      copy: "Copy",
      download: "Download",
      downloaded: format => `${format} image downloaded.`,
      errCanvas: "2D canvas unavailable.",
      errClipboard: "Copying requires HTTPS or localhost and the Clipboard API.",
      errExport: "Export failed.",
      errLoad: message => `Loading error: ${message}`,
      errNoMap: "No map to export.",
      errPng: "PNG conversion failed.",
      errRaster: "The browser could not rasterise the SVG.",
      errSvgClipboard: "This browser cannot copy an SVG as an image. Choose PNG or Download.",
      flipX: "Mirror left-right",
      flipY: "Mirror top-bottom",
      format: "Format",
      image: "Image",
      headTitle: (corpus, years, n, q, slop) =>
        `${corpus}${years ? ` (${years[0] ?? ""}–${years[1] ?? ""})` : ""}, ${n} relevant co-occurrents of ${q} within ±${slop} words`,
      dispersion: "Dispersion (1 − DP)",
      cluster: "Cluster",
      affiliation: "Affiliation",
      clusterLegend: "Focus:",
      noCluster: "No spectral clusters displayed",
      theme: "Theme terms",
      themeTitle: (corpus, n) => `${corpus}, ${n} theme terms`,
      themeAria: "theme term map",
      themeInfo: `
<p><b>Words</b>: the {n} displayed terms are selected by their thematic score in the whole corpus and have a vector in the lexical model.</p>
<p data-if="sizes"><b>Bubble size</b>: corpus frequency, from {minFreq} (<i>{minWord}</i>) to {maxFreq} (<i>{maxWord}</i>).</p>
<p data-if="clusterColours"><b>Bubble colour</b>: clusters detected from the full positive G² association graph, not just the visible edges. The clusters parameter sets their number (four by default); in auto mode the largest eligible spectral gap selects it. Each is named in the legend by its representative and the two other terms with the greatest internal association weight (when available). Colours fade into the background as the weight of links to the assigned cluster approaches or falls below that to its strongest competitor. Grey indicates an unassigned term. Colours are independent of the lexical model coordinates.</p>
<p data-if="noClusters">No spectral clusters are displayed; bubbles remain grey.</p>
<p><b>Lexical model</b>: words used in similar contexts have close vectors, even if they never occur together. There is no query pivot in this map.</p>
<p><b>Geometry</b>: <span data-if="pca">principal component analysis (PCA) of the selected terms.</span><span data-if="mds">multidimensional scaling (MDS) of the selected terms.</span><span data-if="umap">UMAP projection emphasizing local neighborhoods.</span><span data-if="lpp">locality preserving projection (LPP).</span> Proximity on the map only approximates proximity in the model.</p>
<p data-if="pairs"><b>Links</b>: edges represent occurrence pairs of two terms at most {coocDistance} positions apart in the same document. The strongest positive associations are selected by signed G², calculated against all eligible pairs in the corpus, not just displayed terms. Width indicates the observed pair count. When cluster colours are enabled, an edge within a cluster takes its hue; edges between clusters or incident to an unassigned term remain grey.
<span data-if="strong">For example, <i>{strongA}</i> and <i>{strongB}</i> form {strongN} pairs; {strongExpected} would be expected under independence.</span></p>
`,
      info: `
<p><b>Words</b>: the {n} words most specific to the contexts of {query} (within {slop} words), compared with the whole corpus<span data-if="total">, out of {total} co-occurrences recorded</span>.
<span data-if="sizes"><b>Bubble size</b>: occurrences of the word in these contexts, from {minFreq} (<i>{minWord}</i>) to {maxFreq} (<i>{maxWord}</i>).</span></p>

<p><b>Lexical model</b>: each word of the corpus is represented by a vector, computed from its specific co-occurrents; two words used in similar contexts have close vectors, even if they never occur together.
<span data-if="similar">Most similar words in this model:</span></p>
<ul data-if="similar">{similar}</ul>

<p data-if="clusterColours"><b>Bubble colour</b>: clusters detected from the full positive G² association graph between cooccurring terms, calculated within the contexts of {query} (not just the visible edges). Each cluster is named in the legend by its representative and the two other terms with the greatest internal association weight (when available). Colours fade into the background as the weight of links to the assigned cluster approaches or falls below that to its strongest competitor. Unassigned terms remain grey. Internal edges take the cluster hue; other edges remain grey. The pivot is excluded from clustering. Vector distance remains available in the tooltip.</p>
<p data-if="noClusters">No spectral clusters are displayed; cooccurring terms remain grey.</p>

<p data-if="focusColours"><b>Bubble colour</b>: colours show the positive contributions of the query focuses, using their keyness scores: {focusLegend}. Colours mix for words selected in several populations or in their intersections. With two or three focuses, green represents balance between the first two focuses. A word without a positive contribution is grey. Vector distance remains available in the tooltip.</p>

<p data-if="colours"><b>Bubble colour</b>: {dotPivot} {pivots},
<span data-if="onePivot">query word; similarity to this word</span>
<span data-if="manyPivots">query words; similarity to the most similar of them</span>
in this model, from {dotClose} <i>{closeWord}</i> (strongest) to {dotFar} <i>{farWord}</i> (weakest).</p>

<p><b>Map</b>:
<span data-if="pca">the plane in which these {n} words differ most (principal component analysis). It keeps only part of the similarities of the model.</span>
<span data-if="local">the plane in which the words most similar to {query} in the model differ most (principal component analysis). It keeps only part of the similarities of the model.</span>
<span data-if="mds">words are placed so as to respect their distances in the model as well as possible.</span>
<span data-if="umap">UMAP emphasizes local neighborhoods.</span>
<span data-if="lpp">LPP emphasizes preservation of neighborhoods.</span></p>

<p data-if="links"><b>Links</b>: they do not come from the lexical model, but from the {contexts} contexts of {query}: they link words found together there, each context counting once. The strongest positive associations are selected using the server’s G²-based score.
<span data-if="strong">Thus <i>{strongA}</i> and <i>{strongB}</i> share {strongN} contexts; {strongExpected} would be expected if their uses were independent.</span>
<span data-if="unlinked">Conversely, <i>{unlinkedA}</i> and <i>{unlinkedB}</i> share {unlinkedN} without being linked: chance alone would give {unlinkedExpected}, and the pair was not among the strongest associations.</span>
<span data-if="hub">A word involved in several strong associations carries several links, like <i>{hubWord}</i> ({hubN}).</span>
<span data-if="widths">The width of a link grows with the number of shared contexts, from {thinN} (<i>{thinA}</i> – <i>{thinB}</i>) to {wideN} (<i>{wideA}</i> – <i>{wideB}</i>).</span>
<span data-if="far">A long link, as between <i>{farLinkA}</i> and <i>{farLinkB}</i>, joins two words found together, but set apart by the map.</span></p>
`,
      language: "Language",
      linkTitle: (a, b, n) => `${a} — ${b}: ${n} shared contexts`,
      pairTitle: (a, b, n) => `${a} — ${b}: ${n} occurrence pairs`,
      loading: "Loading…",
      mapAria: "co-occurrence map",
      pivotDistance: "distance to the pivot",
      pngCopied: (w, h) => `${w} × ${h} px PNG image copied.`,
      pngWidth: "PNG width",
      pngWidthAria: "Width of the PNG image",
      quality: "quality",
      quote: s => `“${s}”`,
      rank: "rank",
      resetZoom: "Reset zoom",
      rotateLeft: "Rotate 90° left",
      rotateRight: "Rotate 90° right",
      settings: "Settings",
      toolbar: "Map orientation and copy",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
    },
  };

  /** Co-occurrence links: neutral or the shared cluster hue, translucent so
      that words stay readable under them. The width is proportional to the
      observed count (shared contexts or positional pairs), the widest link of a map
      at LINK_MAX_WIDTH, none thinner than LINK_MIN_WIDTH so that every link
      stays visible. The opacity follows the rank of the score (G²) among
      the links drawn, from LINK_WEAK_OPACITY for the lowest score to
      LINK_STRONG_OPACITY for the highest: width says how often two words
      meet, darkness how far that is from chance. Display choices, not
      corpus values. */
  const LINK_COLOUR = "var(--md-sys-color-on-surface-variant)";
  const LINK_MAX_WIDTH = 20;
  const LINK_MIN_WIDTH = 0.5;
  const LINK_STRONG_OPACITY = 0.6;
  const LINK_WEAK_OPACITY = 0.15;

  /** Half a pixel: under it, a link grazing a bubble is not seen as
      crossing it. Also the precision of link ends on a circumference. */
  const LINK_TOLERANCE = 0.5;

  /** Number of links drawn, per word of the map (pivots excluded): with 1,
      a map of 50 words shows its 50 strongest links. A display choice. */
  const LINKS_PER_WORD = 1.0;

  /** Cluster hues: blue, red, green, yellow, then purple. */
  const CLUSTER_COLOURS = [[33, 102, 172], [178, 24, 43], [35, 132, 67], [207, 128, 0], [118, 42, 131]];
  /** Node fill by rank of model distance to the nearest query pivot. */
  const NODE_CLOSE_COLOUR = [0x14, 0x73, 0xad];
  const NODE_FAR_COLOUR = "var(--md-sys-color-surface-container-low)";
  // Focus colours for two or three focuses; the first pair has a green midpoint.
  const FOCUS_COLOURS = [[255, 207, 51], [23, 82, 184], [184, 54, 120]];
  const FOCUS_MIDDLE = [39, 139, 78];
  // Retain the existing four-focus palette.
  const FOCUS_COLOURS_FOUR = [[23, 82, 184], [197, 38, 48], [28, 128, 105], [158, 119, 32]];
  
  const QUARTER_TURN = Math.PI / 2;

  const ZOOM_FACTOR = 1.25;
  const ZOOM_MAX = 24;
  const ZOOM_MIN = 0.25;

  // Compass coordinates already arrive in their canonical server orientation.
  const DEFAULT_VIEW = [1, 0, 0, 1];

  /** Complete presentation of the SVG illustration. This stylesheet is
      inserted inside every rendered SVG, so the live map, copied SVG,
      downloaded SVG and PNG rasterisation all use the same graphic rules. */
  const SVG_CSS = `
svg.alix-map-svg {
  font-family: var(--md-ref-typeface-plain);
}

svg.alix-map-svg .factor-axis {
  stroke: var(--md-sys-color-outline-variant);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

svg.alix-map-svg .link {
  fill: none;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}


svg.alix-map-svg .node {
  color: inherit;
  cursor: pointer;
  text-decoration: none;
}

svg.alix-map-svg .node-bubble circle {
  fill: var(--node-fill, var(--md-sys-color-outline));
  stroke-width: 0.5;
  stroke: var(--md-sys-color-outline);
  vector-effect: non-scaling-stroke;
}

svg.alix-map-svg .node-bubble.pivot circle {
  fill: var(--node-fill, var(--md-sys-color-tertiary));
  fill-opacity: 1;
  stroke: var(--md-sys-color-surface);
  stroke-width: 2;
}

/* The surface-coloured stroke painted under the glyphs is a translucent halo, so a
   label stays readable over links and bubbles. */
svg.alix-map-svg .label {
  fill: var(--md-sys-color-on-surface);
  font-size: 16px;
  font-weight: 400;
  paint-order: stroke;
  text-shadow: 0 0 2px color-mix(in srgb, var(--md-sys-color-surface) 80%, transparent), 0 0 2px color-mix(in srgb, var(--md-sys-color-surface) 80%, transparent), 0 0 4px color-mix(in srgb, var(--md-sys-color-surface) 80%, transparent);
}

svg.alix-map-svg .label.pivot {
  fill: light-dark(var(--node-fill, var(--md-sys-color-tertiary)), color-mix(in srgb, var(--node-fill, var(--md-sys-color-tertiary)) 35%, var(--md-sys-color-on-surface)));
  fill-opacity: 1;
  font-size: 20px;
  font-weight: 700;
}

svg.alix-map-svg .label.hidden {
  display: none;
}

svg.alix-map-svg .leader {
  stroke: var(--md-sys-color-outline);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

svg.alix-map-svg .node-bubble.hot circle {
  fill-opacity: 1;
  stroke: var(--md-sys-color-on-surface-variant);
}

svg.alix-map-svg .node-bubble.selected circle {
  fill-opacity: 1;
  fill: var(--md-sys-color-tertiary);
}

svg.alix-map-svg .node-label.hot .label,
svg.alix-map-svg .node-label.selected .label {
  fill: var(--md-sys-color-tertiary);
}

svg.alix-map-svg.dragging,
svg.alix-map-svg.dragging .node {
  cursor: grabbing;
}

/* Key band under the map, part of the figure on screen and in exports. */
svg.alix-map-svg .key-band {
  fill: var(--md-sys-color-surface);
}

svg.alix-map-svg .head-title {
  fill: var(--md-sys-color-on-surface);
  font-size: 18px;
  font-weight: 600;
}

svg.alix-map-svg .key-url {
  fill: var(--md-sys-color-on-surface-variant);
  font-size: 12px;
}

/* Every text can be selected and copied. */
svg.alix-map-svg .head text,
svg.alix-map-svg .key text {
  cursor: text;
  -webkit-user-select: text;
  user-select: text;
}

svg.alix-map-svg .node {
  -webkit-user-drag: none;
  -webkit-user-select: text;
  user-select: text;
}

`;

  const state = {
    data: null,
    meta: null,
    request: null,
    query: "",

    // Preserve the user's rotation/reflections while the server compass stays
    // the same. TopTerms parameters may change without changing this compass.
    compassKey: null,
    view: DEFAULT_VIEW.slice(),

    // Image export settings. SVG + copy are the defaults. PNG width is
    // restored independently because it is irrelevant to vector export.
    captureFormat: "svg",
    captureAction: "copy",
    captureWidth: CAPTURE_DEFAULT_WIDTH,

    // Layout zoom and displacement. Every change redraws points and labels so
    // typography and bubbles keep their screen size.
    zoom: 1,
    panX: 0,
    panY: 0,

    // Node fill by cluster, focus contribution, or model distance.
    colourEnabled: true,
    drag: null,
    dragRenderFrame: 0,
    suppressClick: false,

    // Node ids selected by a normal click. Selection survives redraws.
    selectedIds: new Set(),

    // Language of interface and figure, see TEXTS.
    lang: "fr",

    // The view stored in the URL fragment is applied once, at first load.
    hashApplied: false,
  };

  const els = {};

  /** Label placement weights, in one place so the policy is tunable without
      reading {@link placeLabels}. Costs are per unit of label area, except
      STRAY_COST which is per bubble radius of distance and ORDER_COST which is
      per candidate rank. The ordering of the magnitudes is the policy: text
      over text (LABEL_COST) is unreadable and outranks everything; a label
      drifting off its own bubble (STRAY_COST) is the next worst; covering a
      neighbouring bubble (BUBBLE_COST) is cheap. */
  const LABEL_COST = 100;
  const BUBBLE_COST = 80;
  const STRAY_COST = 24;
  const REACH_COST = 6;
  const OUTSIDE_COST = 400;
  const ORDER_COST = 0.5;

  /** A visible label may graze another bubble, but it must not read as naming
      that bubble. These limits are evaluated independently:
      - fraction of the label rectangle lying inside another bubble;
      - fraction of that other bubble covered by the label rectangle. */
  const MAX_LABEL_ON_OTHER_BUBBLE = 0.45;
  const MAX_OTHER_BUBBLE_COVERED = 0.50;

  /** Gap between a bubble circumference and a directly adjacent label. */
  const LABEL_GAP = 3;

  /** Beyond this distance from its bubble's edge, a label gets a leader line. */
  const LEAD_GAP = 5;

  /** A label still covered by this fraction of another label after the search
      is unreadable where it stands: hidden, and revealed on hover. */
  const CROWD_MAX = 0.15;

  /** Shared canvas context for text measurement; its font is synced to the
      computed style of a .label probe at each render, so all typographic
      choices live in CSS. */
  const measureContext = document.createElement("canvas").getContext("2d");

  /** Live SVG probe used during one render for exact browser text widths. */
  let measureProbe = null;


  function addDefaultParam(params, name, value) {
    const current = params.get(name);
    if (current == null || current.trim() === "") {
      params.set(name, value);
    }
  }

  function alixUrl() {
    const baseRaw = window.ALIX_BASE || DEFAULT_BASE;
    const base = new URL(baseRaw.trim().replace(/\/+$/, "") + "/", window.location.href);
    const url = new URL(DEFAULT_ENDPOINT, base);

    url.search = window.location.search;
    for (const [name, value] of Object.entries(DEFAULT_PARAMS)) {
      addDefaultParam(url.searchParams, name, value);
    }
    const q = url.searchParams.get("q");
    if (q == null || !q.trim()) {
      url.searchParams.delete("q");
      addDefaultParam(url.searchParams, "clusters", "4");
      // A local plane needs pivots; clearing the query selects the keyword plane.
      if (url.searchParams.get("plane") === "local") {
        url.searchParams.set("plane", "keywords");
      }
    }
    return url;
  }

  /** Address of the page showing this map, with the effective request
      parameters, defaults included, and the view in the fragment (see
      {@link viewHash}), so that the URL reproduces the picture. Returns the
      encoded href, for links, and a readable text. */
  function pageUrl() {
    const url = new URL(window.location.href);
    url.search = alixUrl().search;
    url.hash = viewHash();
    let text = url.href;
    try {
      text = decodeURI(url.href);
    } catch (error) {
      // malformed escape: keep the encoded form
    }
    return { href: url.href, text };
  }

  /** Applies once the view stored in the URL fragment by {@link viewHash}:
      orientation, zoom, pan, colour and selection. Unknown or
      malformed values are ignored. */
  function applyHash() {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const view = (params.get("view") || "").split(",").map(Number);
    if (view.length === 4 && view.every(Number.isFinite)) {
      state.view = view;
    }
    const zoom = Number(params.get("zoom"));
    if (Number.isFinite(zoom) && zoom > 0) {
      state.zoom = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
    }
    const pan = (params.get("pan") || "").split(",").map(Number);
    if (pan.length === 2 && pan.every(Number.isFinite)) {
      const box = (els.stage || els.plot).getBoundingClientRect();
      state.panX = pan[0] * Math.max(1, box.width);
      state.panY = pan[1] * Math.max(1, box.height);
    }
    if (params.get("colour") === "0") {
      state.colourEnabled = false;
    }
    const forms = new Set((params.get("sel") || "").split(",").filter(Boolean));
    for (const node of state.data.nodes) {
      if (forms.has(node.form)) {
        state.selectedIds.add(node.id);
      }
    }
  }

  /** Number formatted for the interface language.

      @param value number
      @param digits fraction digits
      @param percent true to format a ratio as a percentage */
  function formatNumber(value, digits, percent = false) {
    return new Intl.NumberFormat(state.lang, {
      style: percent ? "percent" : "decimal",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  }

  /** Interface language: the stored choice, else <html lang>, else French. */
  function resolveLang() {
    let stored = null;
    try {
      stored = localStorage.getItem(LANG_KEY);
    } catch (error) {
      console.warn("language not restored:", error);
    }
    const page = (document.documentElement.lang || "").slice(0, 2).toLowerCase();
    state.lang = TEXTS[stored] ? stored : TEXTS[page] ? page : "fr";
  }

  /** String of the interface language, French as fallback; a function entry
      receives the extra arguments. */
  function t(name, ...args) {
    const value = TEXTS[state.lang]?.[name] ?? TEXTS.fr[name] ?? name;
    return typeof value === "function" ? value(...args) : value;
  }

  /** View of the displayed map as a URL fragment, for the browser only (the
      server never sees it): orientation matrix, zoom, pan as a
      fraction of the map size, colour off, selected forms. Defaults are
      omitted, so an untouched map has an empty fragment. */
  function viewHash() {
    const params = new URLSearchParams();
    const view = state.view.map(value => Math.round(value));
    if (view.join(",") !== DEFAULT_VIEW.join(",")) {
      params.set("view", view.join(","));
    }
    if (state.zoom !== 1) {
      params.set("zoom", String(Number(state.zoom.toFixed(3))));
    }
    if (state.panX || state.panY) {
      const box = els.stage?.getBoundingClientRect();
      const width = Math.max(1, box?.width || 1);
      const height = Math.max(1, box?.height || 1);
      params.set("pan", `${(state.panX / width).toFixed(4)},${(state.panY / height).toFixed(4)}`);
    }
    if (!state.colourEnabled) {
      params.set("colour", "0");
    }
    if (state.selectedIds.size > 0 && state.data) {
      const forms = state.data.nodes
        .filter(node => state.selectedIds.has(node.id))
        .map(node => node.form);
      params.set("sel", forms.join(","));
    }
    const hash = params.toString();
    return hash ? `#${hash}` : "";
  }


  /** Estimates how ambiguous a label rectangle would be over another bubble.
      Two complementary fractions are sampled:
      - labelFraction: share of the label rectangle lying inside the bubble;
      - bubbleFraction: share of the bubble lying under the label rectangle.

      The previous implementation divided only by label area. A long word could
      therefore cover a small bubble completely while receiving a tiny penalty.
      Sampling both shapes makes that impossible while still permitting a small
      edge overlap. */
  function bubbleInterference(point, rect) {
    const radius = Math.max(1, point.r);
    const radius2 = radius * radius;

    let labelInside = 0;
    let labelSamples = 0;
    const labelCols = 9;
    const labelRows = 3;
    for (let row = 0; row < labelRows; row++) {
      const y = rect.y + (row + 0.5) * rect.h / labelRows;
      for (let col = 0; col < labelCols; col++) {
        const x = rect.x + (col + 0.5) * rect.w / labelCols;
        const dx = x - point.cx;
        const dy = y - point.cy;
        if (dx * dx + dy * dy <= radius2) {
          labelInside++;
        }
        labelSamples++;
      }
    }

    let bubbleInside = 0;
    let bubbleSamples = 0;
    const bubbleGrid = 7;
    for (let row = 0; row < bubbleGrid; row++) {
      const y = point.cy - radius + (row + 0.5) * 2 * radius / bubbleGrid;
      for (let col = 0; col < bubbleGrid; col++) {
        const x = point.cx - radius + (col + 0.5) * 2 * radius / bubbleGrid;
        const dx = x - point.cx;
        const dy = y - point.cy;
        if (dx * dx + dy * dy > radius2) {
          continue;
        }
        bubbleSamples++;
        if (
          x >= rect.x
          && x <= rect.x + rect.w
          && y >= rect.y
          && y <= rect.y + rect.h
        ) {
          bubbleInside++;
        }
      }
    }

    const labelFraction = labelSamples > 0 ? labelInside / labelSamples : 0;
    const bubbleFraction = bubbleSamples > 0 ? bubbleInside / bubbleSamples : 0;
    return {
      labelFraction,
      bubbleFraction,
      severity: Math.max(labelFraction, bubbleFraction),
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /** Shortest distance from a bubble's edge to a label rectangle, negative when
      the label bites into the bubble. Drives both the adjacency preference and
      the leader line, so a label is never silently adrift from its own bubble. */
  function labelGap(point, rect) {
    const nx = clamp(point.cx, rect.x, rect.x + rect.w);
    const ny = clamp(point.cy, rect.y, rect.y + rect.h);
    return Math.hypot(point.cx - nx, point.cy - ny) - point.r;
  }

  /** Extra visual reach of a label centre beyond a compact top/bottom placement.
      Nearest-edge distance alone rates a long word placed to the left as
      perfectly close because its right edge touches the bubble, even though
      most of the word is far away. This term makes long labels prefer centred
      positions above or below when those positions are readable. */
  function labelVisualReach(point, rect) {
    const centreX = rect.x + rect.w / 2;
    const centreY = rect.y + rect.h / 2;
    const centreDistance = Math.hypot(centreX - point.cx, centreY - point.cy);
    const compactDistance = point.r + LABEL_GAP + rect.h / 2;
    return Math.max(0, centreDistance - compactDistance);
  }

  /** Area shared by two rectangles, 0 when they are disjoint. */
  function overlapArea(a, b) {
    const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return dx > 0 && dy > 0 ? dx * dy : 0;
  }

  function collectElements() {
    els.queryInput = document.getElementById("alix-q");
    els.pivot = document.getElementById("pivot");
    els.plot = document.getElementById("plot");
    els.info = document.getElementById("map-info");
  }

  /** Applies an orthogonal visual transformation after the current one.
      The matrix is re-normalised after each operation so prolonged button
      holds cannot accumulate visible floating-point drift. */
  function composeView(transform) {
    const [a, b, c, d] = transform;
    const [p, q, r, s] = state.view;
    const next = [
      a * p + b * r,
      a * q + b * s,
      c * p + d * r,
      c * q + d * s,
    ];

    const length = Math.hypot(next[0], next[1]) || 1;
    const x0 = next[0] / length;
    const x1 = next[1] / length;
    const determinantSign = next[0] * next[3] - next[1] * next[2] < 0 ? -1 : 1;
    state.view = [
      x0,
      x1,
      -determinantSign * x1,
      determinantSign * x0,
    ];
    render();
  }

  /** Rotates the user view by exactly one quarter-turn. */
  function rotateView(direction) {
    const radians = (direction < 0 ? -1 : 1) * QUARTER_TURN;
    const cos = Math.round(Math.cos(radians));
    const sin = Math.round(Math.sin(radians));
    composeView([cos, sin, -sin, cos]);
  }

  /** Returns the aspect ratio of the exported image, the one of the map on
      screen, guarded for initial or hidden layouts. */
  function currentAspectRatio() {
    const svg = els.stage?.querySelector("svg");
    const viewBox = svg?.viewBox?.baseVal;
    if (viewBox && viewBox.width > 0 && viewBox.height > 0) {
      return viewBox.width / viewBox.height;
    }
    const width = els.plot?.clientWidth || 1;
    const height = els.plot?.clientHeight || 1;
    return Math.max(1, width) / Math.max(1, height);
  }

  function captureDimensions() {
    const width = clamp(
      Number(state.captureWidth) || CAPTURE_DEFAULT_WIDTH,
      CAPTURE_MIN_WIDTH,
      CAPTURE_MAX_WIDTH
    );
    const height = Math.max(1, Math.round(width / currentAspectRatio()));
    return { width, height };
  }

  function captureStatus(message, error = false) {
    if (!els.captureStatus) {
      return;
    }
    els.captureStatus.textContent = message;
    els.captureStatus.classList.toggle("error", error);
  }

  /** Restores the persistent PNG width. Invalid or obsolete values fall back
      to the explicit 2000 px default. */
  function restoreCaptureWidth() {
    try {
      const raw = localStorage.getItem(CAPTURE_WIDTH_KEY);
      if (raw == null) {
        return;
      }
      const stored = Number(raw);
      if (Number.isFinite(stored)) {
        state.captureWidth = clamp(
          Math.round(stored / CAPTURE_STEP) * CAPTURE_STEP,
          CAPTURE_MIN_WIDTH,
          CAPTURE_MAX_WIDTH
        );
      }
    } catch (error) {
      console.warn("capture width not restored:", error);
    }
  }

  function restoreCaptureChoices() {
    try {
      const format = localStorage.getItem(CAPTURE_FORMAT_KEY);
      if (format === "svg" || format === "png") {
        state.captureFormat = format;
      }
      const action = localStorage.getItem(CAPTURE_ACTION_KEY);
      if (action === "copy" || action === "download") {
        state.captureAction = action;
      }
    } catch (error) {
      console.warn("capture choices not restored:", error);
    }
  }

  function saveCaptureChoice(name, value) {
    state[name] = value;
    try {
      const key = name === "captureFormat" ? CAPTURE_FORMAT_KEY : CAPTURE_ACTION_KEY;
      localStorage.setItem(key, value);
    } catch (error) {
      console.warn("capture choice not saved:", error);
    }
    updateCaptureSize();
  }

  /** Updates and persists the width selected in the settings panel. */
  function saveCaptureWidth(value) {
    const width = clamp(
      Math.round((Number(value) || CAPTURE_DEFAULT_WIDTH) / CAPTURE_STEP) * CAPTURE_STEP,
      CAPTURE_MIN_WIDTH,
      CAPTURE_MAX_WIDTH
    );
    state.captureWidth = width;
    if (els.captureWidth) {
      els.captureWidth.value = String(width);
      window.alixRangeProgress(els.captureWidth);
    }
    try {
      localStorage.setItem(CAPTURE_WIDTH_KEY, String(width));
    } catch (error) {
      console.warn("capture width not saved:", error);
    }
    updateCaptureSize();
  }

  function captureOptionGroup(titleText, name, options, current, onChange) {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "map-capture-options";
    Object.assign(fieldset.style, {
      border: "0",
      margin: "10px 0 0",
      padding: "0",
      display: "flex",
      alignItems: "center",
      gap: "12px",
    });

    const legend = document.createElement("legend");
    legend.textContent = titleText;
    Object.assign(legend.style, {
      float: "left",
      marginRight: "12px",
      padding: "0",
      fontSize: "13px",
      color: "var(--md-sys-color-on-surface-variant)",
    });
    fieldset.append(legend);

    for (const [value, labelText] of options) {
      const label = document.createElement("label");
      label.style.display = "inline-flex";
      label.style.alignItems = "center";
      label.style.gap = "4px";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = name;
      radio.value = value;
      radio.checked = value === current;
      radio.addEventListener("change", () => {
        if (radio.checked) {
          onChange(value);
        }
      });
      label.append(radio, document.createTextNode(labelText));
      fieldset.append(label);
    }
    return fieldset;
  }

  function captureUi() {
    const panel = document.createElement("div");
    panel.className = "map-capture-panel";
    panel.hidden = true;

    const heading = document.createElement("div");
    heading.className = "map-capture-heading";
    heading.textContent = t("image");

    const close = document.createElement("button");
    close.type = "button";
    close.className = "map-capture-close";
    close.setAttribute("aria-label", t("close"));
    close.title = t("close");
    close.textContent = "×";
    close.addEventListener("click", () => {
      panel.hidden = true;
    });
    heading.append(close);

    const format = captureOptionGroup(
      t("format"),
      "alix-map-capture-format",
      [["svg", "SVG"], ["png", "PNG"]],
      state.captureFormat,
      value => saveCaptureChoice("captureFormat", value)
    );

    const action = captureOptionGroup(
      t("action"),
      "alix-map-capture-action",
      [["copy", t("copy")], ["download", t("download")]],
      state.captureAction,
      value => saveCaptureChoice("captureAction", value)
    );

    const language = captureOptionGroup(
      t("language"),
      "alix-map-lang",
      Object.keys(TEXTS).map(code => [code, code.toUpperCase()]),
      state.lang,
      value => saveLang(value)
    );

    const label = document.createElement("label");
    label.className = "map-capture-label";
    label.textContent = t("pngWidth");

    const output = document.createElement("output");
    output.className = "map-capture-size";
    label.append(output);

    const range = document.createElement("input");
    range.type = "range";
    range.min = String(CAPTURE_MIN_WIDTH);
    range.max = String(CAPTURE_MAX_WIDTH);
    range.step = String(CAPTURE_STEP);
    range.value = String(state.captureWidth);
    window.alixRangeProgress(range);
    range.setAttribute("aria-label", t("pngWidthAria"));
    range.addEventListener("input", () => saveCaptureWidth(range.value));

    const status = document.createElement("div");
    status.className = "map-capture-status";
    status.setAttribute("aria-live", "polite");

    panel.append(heading, format, action, label, range, language, status);
    els.capturePanel = panel;
    els.captureWidth = range;
    els.captureSize = output;
    els.captureStatus = status;
    return panel;
  }

  function mapTool(action, glyph, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-view-tool";
    button.dataset.action = action;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.textContent = glyph;
    return button;
  }

  /** Builds the overlay once. The map stage is replaced on each render; the
      controls remain stable and therefore retain focus and event listeners. */
  function setupPlotUi() {
    if (!els.plot) {
      return;
    }

    const stage = document.createElement("div");
    stage.className = "map-stage";

    const captureButton = mapTool(
      "capture",
      "📷",
      t("capture")
    );
    const toolbar = document.createElement("div");
    toolbar.className = "map-view-tools";
    toolbar.setAttribute("role", "toolbar");
    toolbar.setAttribute("aria-label", t("toolbar"));
    // One vertical bar in the bottom right corner. Its bottom padding, the
    // height of a button (see render), leaves the native resize grip of the
    // plot free; the bar itself lets the pointer through to the grip.
    Object.assign(toolbar.style, {
      position: "absolute",
      top: "auto",
      right: "0",
      bottom: "0",
      left: "auto",
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      gap: "4px",
      pointerEvents: "none",
    });
    toolbar.append(
      mapTool("rotate-left", "↶", t("rotateLeft")),
      mapTool("rotate-right", "↷", t("rotateRight")),
      mapTool("flip-x", "↔", t("flipX")),
      mapTool("flip-y", "↕", t("flipY")),
      mapTool("zoom-out", "−", t("zoomOut")),
      mapTool("zoom-reset", "1:1", t("resetZoom")),
      mapTool("zoom-in", "+", t("zoomIn")),
      mapTool("settings", "⚙", t("settings")),
      captureButton,
    );
    for (const tool of toolbar.children) {
      tool.style.pointerEvents = "auto";
    }

    toolbar.addEventListener("click", event => {
      const button = event.target.closest("button[data-action]");
      if (!button) {
        return;
      }

      switch (button.dataset.action) {
        case "capture":
          captureSnapshot();
          break;
        case "zoom-in":
          setZoom(state.zoom * ZOOM_FACTOR);
          break;
        case "zoom-out":
          setZoom(state.zoom / ZOOM_FACTOR);
          break;
        case "zoom-reset":
          state.zoom = 1;
          state.panX = 0;
          state.panY = 0;
          render();
          break;
        case "settings":
          els.capturePanel.hidden = !els.capturePanel.hidden;
          if (!els.capturePanel.hidden) {
            els.captureWidth.value = String(state.captureWidth);
            window.alixRangeProgress(els.captureWidth);
            updateCaptureSize();
            els.capturePanel.querySelector('input[type="radio"]')?.focus();
          }
          break;
        case "rotate-left":
          rotateView(-1);
          break;
        case "rotate-right":
          rotateView(1);
          break;
        case "flip-x":
          composeView([-1, 0, 0, 1]);
          break;
        case "flip-y":
          composeView([1, 0, 0, -1]);
          break;
        default:
          break;
      }
    });

    const panel = captureUi();
    els.plot.replaceChildren(stage, panel, toolbar);
    els.stage = stage;
    els.toolbar = toolbar;
    els.captureButton = captureButton;
    updateCaptureSize();
  }

  /** Stores the interface language and rebuilds the controls, whose texts
      are written once, then redraws the map, whose key is localised. */
  function saveLang(value) {
    state.lang = TEXTS[value] ? value : "fr";
    try {
      localStorage.setItem(LANG_KEY, state.lang);
    } catch (error) {
      console.warn("language not saved:", error);
    }
    setupPlotUi();
    updatePivotLabel();
    render();
    updateInfo();
    els.capturePanel.hidden = false;
  }

  function updateCaptureSize() {
    const { width, height } = captureDimensions();
    if (els.captureSize) {
      const text = `${width} × ${height} px`;
      els.captureSize.value = text;
      els.captureSize.textContent = text;
    }
    if (els.captureWidth) {
      els.captureWidth.disabled = state.captureFormat !== "png";
    }
    if (els.captureButton) {
      const action = state.captureAction === "copy" ? t("copy") : t("download");
      const format = state.captureFormat.toUpperCase();
      const size = state.captureFormat === "png" ? ` (${width} px)` : "";
      els.captureButton.title = t("captureTitle", action, format, size);
      els.captureButton.setAttribute("aria-label", els.captureButton.title);
    }
  }

  /** Read a numeric custom property (e.g. --map-padding: 48px) from a computed
      style, falling back when absent or unparsable. */
  function cssLength(style, name, fallback) {
    const value = parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  }

  function debounce(fn, delayMs) {
    let timer = 0;
    return () => {
      clearTimeout(timer);
      timer = setTimeout(fn, delayMs);
    };
  }

  /** Draws the zero lines of the compass without axis labels. */
  function drawCompassAxes(svg, origin, width, height) {
    const axes = elem("g", {
      class: "factor-axes",
      "aria-hidden": "true",
      "pointer-events": "none",
    });
    const attributes = { class: "factor-axis" };

    axes.append(
      elem("line", {
        ...attributes,
        x1: 0,
        y1: origin.y,
        x2: width,
        y2: origin.y,
      }),
      elem("line", {
        ...attributes,
        x1: origin.x,
        y1: 0,
        x2: origin.x,
        y2: height,
      }),
    );
    svg.append(axes);
  }

  /** Single cluster hue, fading into the plot surface at zero affiliation. */
  function clusterColour(group, strength) {
    return `color-mix(in srgb, rgb(${CLUSTER_COLOURS[group].join(",")}) ${100 * clamp(strength, 0, 1)}%, var(--md-sys-color-surface))`;
  }

  /** True when graph clusters can be displayed. */
  function hasClusterColours(data) {
    return state.colourEnabled && data.clusterMode && data.clusters.groups.length > 0;
  }

  /** Maps assigned graph clusters to fills; unassigned terms stay grey. */
  function clusterFills(points) {
    const fills = new Map();
    for (const point of points) {
      if (point.cluster) {
        fills.set(point.id, clusterColour(point.cluster.group, point.cluster.strength));
      }
    }
    return fills;
  }

  /** Fill colour of each non-pivot node with a pivot distance, by rank of
      that distance among the map's words (ties share their mean rank):
      NODE_CLOSE_COLOUR for the closest to a pivot in the model, NODE_FAR_COLOUR
      for the farthest. Size says how often a word comes with the query
      (first order); this fill says how much it is used like the query
      (second order). The colour is set through --node-fill, so the CSS rules
      for pivot, hot and selected bubbles still take precedence. */
  function pivotFills(points) {
    const scored = points.filter(point =>
      point.type !== "pivot" && Number.isFinite(point.pivotDistance));
    const fills = new Map();
    if (scored.length === 0) {
      return fills;
    }
    const sorted = scored.map(point => point.pivotDistance).sort((a, b) => a - b);
    const last = Math.max(1, sorted.length - 1);
    for (const point of scored) {
      let low = 0;
      while (low < sorted.length && sorted[low] < point.pivotDistance) {
        low++;
      }
      let high = low;
      while (high + 1 < sorted.length && sorted[high + 1] === point.pivotDistance) {
        high++;
      }
      const t = sorted.length > 1 ? clamp((low + high) / 2 / last, 0, 1) : 0;
      fills.set(point.id, `color-mix(in srgb, rgb(${NODE_CLOSE_COLOUR.join(",")}) ${100 * (1 - t)}%, ${NODE_FAR_COLOUR})`);
    }
    return fills;
  }

  /** Returns the palette for the number of focuses. */
  function focusPalette(count) {
    return count === 4 ? FOCUS_COLOURS_FOUR : FOCUS_COLOURS.slice(0, count);
  }

  /** Interpolates RGB channels, with an explicit green stop for the first pair. */
  function mixColour(a, b, t) {
    return a.map((value, i) => value + t * (b[i] - value));
  }

  /** Maps normalized focus contributions to a colour. The first two focuses
      use a three-stop gradient; a third focus blends towards magenta.
      Four focuses retain the original weighted RGB mixture. */
  function focusColour(weights) {
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (!(total > 0)) return null;
    const palette = focusPalette(weights.length);
    if (weights.length === 4) {
      return [0, 1, 2].map(channel => weights.reduce(
        (sum, weight, i) => sum + weight * palette[i][channel], 0) / total);
    }
    const pair = weights[0] + weights[1];
    if (!(pair > 0)) return palette[2];
    const t = weights[1] / pair;
    const colour = t <= 0.5
      ? mixColour(palette[0], FOCUS_MIDDLE, 2 * t)
      : mixColour(FOCUS_MIDDLE, palette[1], 2 * t - 1);
    return weights.length === 3 ? mixColour(colour, palette[2], weights[2] / total) : colour;
  }

  /** Splits a population's contribution equally among its member focuses. */
  function addFocusWeight(weights, mask, weight) {
    const members = weights.map((_, i) => i).filter(i => mask & (1 << i));
    if (!members.length) return;
    for (const i of members) weights[i] += weight / members.length;
  }

  function hasFocusColours(data) {
    return data.focuses.length >= 2 && data.focuses.length <= FOCUS_COLOURS_FOUR.length
      && data.populations.length > 1 && data.populations.every(pop => pop.mask > 0);
  }

  /** Colours each node according to positive keyness contributions by focus.
      A term can belong partly to several focuses; an intersection population
      contributes equally to each of its member focuses. Raw frequencies and
      RRF do not determine focus affiliation here. */
  function focusFills(points, data) {
    const fills = new Map();
    const count = data.focuses.length;
    for (const point of points) {
      const weights = new Array(count).fill(0);
      if (point.type === "pivot") {
        addFocusWeight(weights, point.mask, 1);
      }
      else {
        point.populations.forEach((stats, i) => {
          if (!data.populations[i] || !(stats.freq > 0) || !Number.isFinite(stats.score)) return;
          const weight = Math.max(0, stats.score);
          if (!(weight > 0)) return;
          addFocusWeight(weights, data.populations[i].mask, weight);
        });
      }
      const colour = focusColour(weights);
      if (colour) fills.set(point.id, `rgb(${colour.map(Math.round).join(",")})`);
      else if (point.type !== "pivot") fills.set(point.id, "var(--md-sys-color-outline)");
    }
    return fills;
  }

  /** Chooses the co-occurrence links to draw: the pairs of highest positive
      score, LINKS_PER_WORD per word of the map. A word whose pairs all score
      below the last one kept gets no link.

      @param coocs pairs {source, target, count, expected, score}
      @param nodes nodes of the map, pivots included
      @return the chosen pairs, highest score first */
  function strongestLinks(coocs, nodes) {
    const words = nodes.filter(node => node.type !== "pivot").length;
    const strongest = coocs
      .filter(cooc => cooc.score > 0)
      .sort((first, second) => second.score - first.score)
      .slice(0, Math.round(LINKS_PER_WORD * words));
    return strongest;
  }

  /** Returns the shared cluster hue for internal edges, neutral otherwise.
      Edge opacity remains exclusively determined by association rank. */
  function clusterLinkColour(a, b, clusterColours) {
    if (clusterColours && a.cluster && b.cluster && a.cluster.group === b.cluster.group) {
      return clusterColour(a.cluster.group, 1);
    }
    return LINK_COLOUR;
  }

  /** Draws the co-occurrence links chosen by {@link strongestLinks}, below
      bubbles and labels, from circumference to circumference (overlapping
      bubbles leave no gap and get no link). A link is straight unless it
      passes under a bubble which is not one of its ends: it is then bent
      around it, see {@link linkBend}. The width is proportional to the
      observed co-occurrence count, the opacity follows the rank of the
      score among the links drawn (LINK_* constants; both scales are
      relative to each map, ties share their mean rank). Wide links are
      appended first, so thin ones stay visible above them. Each link
      carries its count, unit and score in data attributes, and a title read
      on hover. */
  function drawLinks(svg, points, coocs, unit, clusterColours) {
    if (!Array.isArray(coocs) || coocs.length === 0) {
      return;
    }
    const byId = new Map(points.map(point => [point.id, point]));
    const drawn = strongestLinks(coocs, points)
      .filter(cooc => byId.has(cooc.source) && byId.has(cooc.target))
      .sort((first, second) => second.count - first.count);
    if (drawn.length === 0) {
      return;
    }
    const most = drawn[0].count;
    const scores = drawn.map(cooc => cooc.score).sort((first, second) => first - second);
    const opacity = score => {
      const rank = (scores.indexOf(score) + scores.lastIndexOf(score)) / 2;
      const share = scores.length > 1 ? rank / (scores.length - 1) : 1;
      return LINK_WEAK_OPACITY + share * (LINK_STRONG_OPACITY - LINK_WEAK_OPACITY);
    };
    const layer = elem("g", { class: "links", "aria-hidden": "true" });
    for (const cooc of drawn) {
      const a = byId.get(cooc.source);
      const b = byId.get(cooc.target);
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const length = Math.hypot(dx, dy);
      if (!(length > a.r + b.r)) {
        continue;
      }
      const link = {
        a,
        b,
        length,
        width: Math.max(LINK_MIN_WIDTH, LINK_MAX_WIDTH * cooc.count / most),
        ux: dx / length,
        uy: dy / length,
        nx: -dy / length,
        ny: dx / length,
      };
      const d = linkPath(link, linkBend(link, points));
      if (!d) {
        continue;
      }
      const path = elem("path", {
        class: "link",
        d,
        stroke: clusterLinkColour(a, b, clusterColours),
        "stroke-opacity": opacity(cooc.score).toFixed(3),
        "stroke-width": link.width.toFixed(2),
        "data-count": cooc.count,
        "data-unit": unit,
        ...(unit === "contexts" ? { "data-contexts": cooc.count } : {}),
        "data-score": cooc.score,
      });
      const title = elem("title");
      title.textContent = t(unit === "pairs" ? "pairTitle" : "linkTitle", a.form, b.form, formatNumber(cooc.count, 0));
      path.append(title);
      layer.append(path);
    }
    svg.append(layer);
  }

  /** Point of a link at parameter t, from 0 (centre of bubble a) to 1
      (centre of bubble b): a quadratic Bézier whose control point is the
      middle of the chord, shifted by bend along the normal. With a bend
      of 0, the straight segment.

      @param link {a, b, length, width, ux, uy, nx, ny}
      @param bend signed shift of the control point, px
      @param t parameter
      @return {x, y} */
  function linkAt(link, bend, t) {
    const shift = 2 * t * (1 - t) * bend;
    return {
      x: link.a.cx + link.ux * link.length * t + link.nx * shift,
      y: link.a.cy + link.uy * link.length * t + link.ny * shift,
    };
  }

  /** Smallest bend which takes a link around the bubbles it would pass
      under, 0 when the straight segment is free. No constant is involved:
      a bubble is cleared by its radius plus half the width of the link. The
      side is the one asking the smaller bend to clear every bubble under
      the straight segment; the bend then grows by the depth still measured
      by {@link linkHits}, at most once per bubble of the map. The link is
      left straight (0) when no single bend frees it: bubbles on both sides,
      a bubble against one end, or a bend longer than the chord.

      @param link {a, b, length, width, ux, uy, nx, ny}
      @param points bubbles of the map
      @return signed shift of the control point, px */
  function linkBend(link, points) {
    let hits = linkHits(link, 0, points);
    if (hits.length === 0) {
      return 0;
    }
    let plus = 0;
    let minus = 0;
    for (const hit of hits) {
      const lever = 2 * hit.t * (1 - hit.t);
      if (!(lever > 0)) {
        return 0;
      }
      const side = (hit.point.cx - link.a.cx) * link.nx + (hit.point.cy - link.a.cy) * link.ny;
      const reach = hit.point.r + link.width / 2;
      plus = Math.max(plus, (reach + side) / lever);
      minus = Math.max(minus, (reach - side) / lever);
    }
    let bend = plus <= minus ? plus : -minus;
    for (let i = 0; i < points.length; i++) {
      if (Math.abs(bend) > link.length) {
        return 0;
      }
      hits = linkHits(link, bend, points);
      if (hits.length === 0) {
        return bend;
      }
      let more = 0;
      for (const hit of hits) {
        const lever = 2 * hit.t * (1 - hit.t);
        if (!(lever > 0)) {
          return 0;
        }
        more = Math.max(more, hit.depth / lever);
      }
      bend += Math.sign(bend) * more;
    }
    return 0;
  }

  /** Bubbles a link passes under, its two ends excluded. The link is
      sampled at steps no longer than R_MIN, the smallest radius, so that no
      bubble is stepped over; the part of the link hidden under its own ends
      is ignored.

      @param link {a, b, length, width, ux, uy, nx, ny}
      @param bend signed shift of the control point, px
      @param points bubbles of the map
      @return [{point, t, depth}]: bubble, parameter of the nearest point of
              the link, and how far the stroke bites into the bubble, px */
  function linkHits(link, bend, points) {
    const steps = Math.ceil((link.length + 2 * Math.abs(bend)) / R_MIN);
    const middle = linkAt(link, 0, 0.5);
    const hits = [];
    for (const point of points) {
      if (point === link.a || point === link.b) {
        continue;
      }
      const reach = point.r + link.width / 2;
      // the curve stays inside the triangle of its ends and control point
      if (Math.hypot(point.cx - middle.x, point.cy - middle.y) > link.length / 2 + Math.abs(bend) + reach) {
        continue;
      }
      let nearest = Infinity;
      let at = 0;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const { x, y } = linkAt(link, bend, t);
        if (Math.hypot(x - link.a.cx, y - link.a.cy) < link.a.r
            || Math.hypot(x - link.b.cx, y - link.b.cy) < link.b.r) {
          continue;
        }
        const distance = Math.hypot(x - point.cx, y - point.cy);
        if (distance < nearest) {
          nearest = distance;
          at = t;
        }
      }
      if (reach - nearest > LINK_TOLERANCE) {
        hits.push({ point, t: at, depth: reach - nearest });
      }
    }
    return hits;
  }

  /** Path of a link between the circumferences of its two bubbles: the
      part of the curve of {@link linkAt} outside both, found by bisection,
      as an exact sub-curve (same curve, new control point).

      @param link {a, b, length, width, ux, uy, nx, ny}
      @param bend signed shift of the control point, px
      @return value of the d attribute, or null when nothing shows */
  function linkPath(link, bend) {
    const inside = (t, point) => {
      const at = linkAt(link, bend, t);
      return Math.hypot(at.x - point.cx, at.y - point.cy) < point.r;
    };
    let low = 0;
    let high = 1;
    while ((high - low) * link.length > LINK_TOLERANCE) {
      const half = (low + high) / 2;
      if (inside(half, link.a)) {
        low = half;
      } else {
        high = half;
      }
    }
    const start = high;
    low = 0;
    high = 1;
    while ((high - low) * link.length > LINK_TOLERANCE) {
      const half = (low + high) / 2;
      if (inside(half, link.b)) {
        high = half;
      } else {
        low = half;
      }
    }
    const end = low;
    if (!(end > start)) {
      return null;
    }
    const from = linkAt(link, bend, start);
    const to = linkAt(link, bend, end);
    if (bend === 0) {
      return `M${from.x.toFixed(2)} ${from.y.toFixed(2)}L${to.x.toFixed(2)} ${to.y.toFixed(2)}`;
    }
    const controlX = (link.a.cx + link.b.cx) / 2 + link.nx * bend;
    const controlY = (link.a.cy + link.b.cy) / 2 + link.ny * bend;
    const wa = (1 - start) * (1 - end);
    const wc = (1 - start) * end + start * (1 - end);
    const wb = start * end;
    const x = wa * link.a.cx + wc * controlX + wb * link.b.cx;
    const y = wa * link.a.cy + wc * controlY + wb * link.b.cy;
    return `M${from.x.toFixed(2)} ${from.y.toFixed(2)}`
      + `Q${x.toFixed(2)} ${y.toFixed(2)} ${to.x.toFixed(2)} ${to.y.toFixed(2)}`;
  }

  function elem(tag, attrs = {}) {
    const node = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      node.setAttribute(name, String(value));
    }
    return node;
  }

  /** Inserts the autonomous map stylesheet into the SVG itself. */
  function appendSvgStyle(svg) {
    const defs = elem("defs");
    const style = elem("style", { type: "text/css" });
    style.textContent = SVG_CSS;
    defs.append(style);
    svg.append(defs);
  }

  function eventPointInSvg(event, svg = els.stage?.querySelector("svg")) {
    if (!svg) {
      return null;
    }
    const bounds = svg.getBoundingClientRect();
    const viewBox = svg.viewBox?.baseVal;
    const width = viewBox?.width || bounds.width || 1;
    const height = viewBox?.height || bounds.height || 1;
    return {
      x: (event.clientX - bounds.left) * width / Math.max(1, bounds.width),
      y: (event.clientY - bounds.top) * height / Math.max(1, bounds.height),
      width,
      height,
    };
  }

  /** Clamps zoom and redraws the map. */
  function setZoom(value) {
    state.zoom = clamp(value, ZOOM_MIN, ZOOM_MAX);
    render();
  }

  /** Starts drag-to-pan on the map background. */
  function startPan(event) {
    if (event.button !== 0) {
      return;
    }
    const at = eventPointInSvg(event, event.currentTarget);
    const top = state.mapTop || 0;
    if (at && (at.y < top || at.y > top + (state.mapHeight || at.height))) {
      return;
    }
    const interactiveNode = event.target.closest?.("a.node");
    if (interactiveNode) {
      return;
    }
    event.preventDefault();
    state.drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPanX: state.panX,
      startPanY: state.panY,
      moved: false,
    };
    event.currentTarget.classList.add("dragging");
  }

  /** Updates displacement and schedules one complete redraw per frame. */
  function movePan(event) {
    const drag = state.drag;
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    drag.moved ||= Math.hypot(deltaX, deltaY) > 3;
    state.panX = drag.startPanX + deltaX;
    state.panY = drag.startPanY + deltaY;

    if (!state.dragRenderFrame) {
      state.dragRenderFrame = requestAnimationFrame(() => {
        state.dragRenderFrame = 0;
        render();
      });
    }
  }

  /** Finishes drag-to-pan and prevents a dragged node from being followed. */
  function stopPan(event) {
    const drag = state.drag;
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    state.suppressClick = drag.moved;
    state.drag = null;
    if (state.dragRenderFrame) {
      cancelAnimationFrame(state.dragRenderFrame);
      state.dragRenderFrame = 0;
    }
    render();
    if (state.suppressClick) {
      window.setTimeout(() => {
        state.suppressClick = false;
      }, 0);
    }
  }

  function hrefForNode(form) {
    const url = new URL(window.location.href);
    url.searchParams.set("q", form);
    url.hash = "";
    return url.toString();
  }

  function init() {
    collectElements();
    if (!els.plot) return;
    resolveLang();
    restorePlotSize();
    restoreCaptureWidth();
    restoreCaptureChoices();
    setupPlotUi();
    setupEvents();
    loadMap();

    // Label widths are measured on a canvas; a web font arriving after the
    // first paint would invalidate the measures, so re-render once fonts settle.
    if (document.fonts?.ready) {
      document.fonts.ready.then(render);
    }
  }

  function isInside(rect, width, height) {
    return rect.x >= 4 && rect.y >= 4 && rect.x + rect.w <= width - 4 && rect.y + rect.h <= height - 4;
  }

  /** Candidate positions for a node's label, as top-left corners of a w × h box.
      Every candidate hugs the bubble. Crowding is handled by sliding labels
      tangentially along the same side, not by moving them onto a distant ring.
      This keeps the word-to-node association visually unambiguous. */
  function labelCandidates(point, w, h) {
    const side = point.r + LABEL_GAP;
    const diag = point.r * Math.SQRT1_2 + LABEL_GAP;
    const shiftY = Math.min(point.r * 0.75, h * 1.15);
    const shiftX = Math.min(point.r + h, w * 0.3);
    const middleY = point.cy - h / 2;
    const middleX = point.cx - w / 2;

    return [
      // Direct side positions: preferred because the association is clearest.
      { x: point.cx + side, y: middleY },
      { x: point.cx - side - w, y: middleY },
      { x: middleX, y: point.cy - side - h },
      { x: middleX, y: point.cy + side },

      // Slide tangentially while keeping the nearest label edge beside the node.
      { x: point.cx + side, y: middleY - shiftY },
      { x: point.cx + side, y: middleY + shiftY },
      { x: point.cx - side - w, y: middleY - shiftY },
      { x: point.cx - side - w, y: middleY + shiftY },
      { x: middleX - shiftX, y: point.cy - side - h },
      { x: middleX + shiftX, y: point.cy - side - h },
      { x: middleX - shiftX, y: point.cy + side },
      { x: middleX + shiftX, y: point.cy + side },

      // Diagonals remain close to the circumference.
      { x: point.cx + diag, y: point.cy - diag - h },
      { x: point.cx + diag, y: point.cy + diag },
      { x: point.cx - diag - w, y: point.cy - diag - h },
      { x: point.cx - diag - w, y: point.cy + diag },
    ];
  }

  /** Segment from the bubble circumference to the nearest point of a label.
      The former centre-to-top-left line could visually point at the wrong word. */
  function labelLeader(point, rect) {
    const targetX = clamp(point.cx, rect.x, rect.x + rect.w);
    const targetY = clamp(point.cy, rect.y, rect.y + rect.h);
    const dx = targetX - point.cx;
    const dy = targetY - point.cy;
    const distance = Math.hypot(dx, dy);

    if (distance <= point.r || distance === 0) {
      return null;
    }

    const scale = point.r / distance;
    return {
      x1: point.cx + dx * scale,
      y1: point.cy + dy * scale,
      x2: targetX,
      y2: targetY,
    };
  }

  async function loadMap() {
    const url = alixUrl();
    state.request?.abort();
    const request = new AbortController();
    state.request = request;
    state.query = url.searchParams.get("q") || "";
    state.data = null;
    state.meta = null;
    if (els.queryInput) els.queryInput.value = state.query;
    updatePivotLabel();
    updateInfo();
    showMessage(t("loading"));

    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: request.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
      }

      const payload = await response.json();
      if (request !== state.request) return;
      const normalized = normalizePayload(payload);
      const nextCompassKey = compassKey(normalized.data, url);
      if (state.compassKey !== nextCompassKey) {
        state.view = DEFAULT_VIEW.slice();
        state.compassKey = nextCompassKey;
        state.selectedIds.clear();
      }
      state.meta = normalized.meta;
      state.data = normalized.data;
      if (window.AlixInspect) {
        const data = normalized.data;
        const pivots = data.nodes.filter(node => node.type === "pivot");
        const spans = window.AlixQuery.focusSpans(state.query);
        const entries = spans.map((span, i) => {
          const members = spans.length === 1 ? pivots : pivots.filter(node => node.mask & (1 << i));
          // neighbors.json accepts comma-separated model forms, not a span query.
          const value = members.length ? members.map(node => node.form).join(",") : span.value;
          const rgb = hasFocusColours(data) && state.colourEnabled && !data.clusterMode
            ? focusPalette(data.focuses.length)[i] : null;
          const colour = rgb ? `rgb(${rgb.join(",")})` : undefined;
          return {value, color: colour, label: span.value};
        });
        window.AlixInspect.setFocuses(entries);
      }
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      if (!state.hashApplied) {
        state.hashApplied = true;
        applyHash();
      }

      render();
      updateInfo();
    } catch (error) {
      if (request !== state.request || error.name === "AbortError") return;
      state.data = null;
      state.meta = null;
      updateInfo();
      console.error(error);
      showMessage(t("errLoad", error.message), true);
    }
  }

  function updatePivotLabel() {
    if (els.pivot) {
      els.pivot.textContent = state.query ? t("quote", state.query) : t("theme");
    }
  }

  function measure(text) {
    if (measureProbe && measureProbe.isConnected) {
      measureProbe.textContent = text;
      const width = measureProbe.getComputedTextLength();
      if (Number.isFinite(width) && width > 0) {
        return width;
      }
    }
    return measureContext.measureText(text).width;
  }

  /** One <a> per node per layer. Graphic values which depend on node data are
      written as ordinary SVG presentation attributes on the graphic element. */
  function nodeAnchor(point, tabindex, kind) {
    const typeClass = point.type ? ` ${point.type}` : "";
    const attrs = {
      class: `node node-${kind}${typeClass}`,
      href: hrefForNode(point.form),
    };
    if (tabindex != null) {
      attrs.tabindex = tabindex;
    }

    const link = elem("a", attrs);
    link.dataset.id = point.id;

    const lines = [point.freq > 0 ? `${point.form} (${point.freq})` : point.form];
    const colon = state.lang === "fr" ? "\u00a0: " : ": ";
    lines.push(`${t("quality")}${colon}${formatNumber(point.quality, 4)}`);
    if (Number.isFinite(point.score)) {
      lines.push(`score${colon}${formatNumber(point.score, 4)}`);
    }
    if (point.cluster) {
      const group = state.data.clusters.groups[point.cluster.group];
      lines.push(`${t("cluster")}${colon}${group.form}`);
      lines.push(`${t("affiliation")}${colon}${formatNumber(point.cluster.strength, 3)}`);
    }
    if (Number.isFinite(point.dispersion)) {
      lines.push(`${t("dispersion")}${colon}${formatNumber(point.dispersion, 4)}`);
    }
    if (Number.isFinite(point.pivotDistance)) {
      lines.push(`${t("pivotDistance")}${colon}${formatNumber(point.pivotDistance, 4)}`);
    }
    if (Number.isFinite(point.rrf)) {
      lines.push(`RRF${colon}${formatNumber(point.rrf, 4)}`);
    }
    // Population counts, scores and ranks for a comparative query.
    const populations = state.data?.populations || [];
    if (populations.length > 1 && Array.isArray(point.populations)) {
      point.populations.forEach((stats, i) => {
        const parts = [formatNumber(stats.freq, 0)];
        if (stats.score != null) {
          parts.push(`score ${formatNumber(stats.score, 4)}`);
        }
        if (stats.rank != null) {
          parts.push(`${t("rank")} ${stats.rank}`);
        }
        lines.push(`${populations[i]?.label ?? i}${colon}${parts.join(", ")}`);
      });
    }

    const title = elem("title");
    title.textContent = lines.join("\n");
    link.append(title);

    return link;
  }


  /** Applies a state class to both <a class="node"> representations and
      directly to the <text class="label"> element. The bubble anchor has
      .node-bubble; the label anchor has .node-label. */
  function setPairClass(pair, className, enabled) {
    if (!pair) {
      return;
    }
    pair.bubbleLink.classList.toggle(className, enabled);
    pair.labelLink.classList.toggle(className, enabled);
    pair.text.classList.toggle(className, enabled);

    // A hover or a persistent selection must reveal a label that label placement
    // had hidden because of crowding. Once neither state applies, restore it.
    const revealed = pair.bubbleLink.classList.contains("hot")
      || pair.bubbleLink.classList.contains("selected");
    pair.text.classList.toggle("hidden", pair.labelHidden && !revealed);
  }

  function toggleSelected(pair, id) {
    const selected = !state.selectedIds.has(id);
    if (selected) {
      state.selectedIds.add(id);
    } else {
      state.selectedIds.delete(id);
    }
    setPairClass(pair, "selected", selected);
  }

  function canvasBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(t("errPng")));
        }
      }, "image/png");
    });
  }

  function captureFilename(extension) {
    const query = state.query.replace(/[^\p{L}\p{N}._-]+/gu, "-");
    return `alix-map-${query || "themes"}.${extension}`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function captureSnapshot() {
    const svg = els.stage?.querySelector("svg");
    if (!svg) {
      captureStatus(t("errNoMap"), true);
      if (els.capturePanel) {
        els.capturePanel.hidden = false;
      }
      return;
    }

    const button = els.captureButton;
    const normalGlyph = button?.textContent || "📷";
    if (button) {
      button.disabled = true;
      button.textContent = "…";
    }
    captureStatus("");

    let resultGlyph = normalGlyph;
    try {
      const isSvg = state.captureFormat === "svg";
      const { width, height } = captureDimensions();
      const blob = isSvg
        ? snapshotSvgBlob(svg)
        : await snapshotPngBlob(svg, width, height);
      const extension = isSvg ? "svg" : "png";

      if (state.captureAction === "download") {
        downloadBlob(blob, captureFilename(extension));
        resultGlyph = "✓";
        captureStatus(t("downloaded", extension.toUpperCase()));
        return;
      }

      if (!window.isSecureContext
          || !navigator.clipboard?.write
          || typeof ClipboardItem === "undefined") {
        throw new Error(t("errClipboard"));
      }
      const type = isSvg ? "image/svg+xml" : "image/png";
      if (isSvg && typeof ClipboardItem.supports === "function"
          && !ClipboardItem.supports(type)) {
        throw new Error(t("errSvgClipboard"));
      }

      await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
      resultGlyph = "✓";
      if (isSvg) {
        captureStatus(t("copied", "SVG"));
      } else {
        captureStatus(t("pngCopied", width, height));
      }
    } catch (error) {
      console.error(error);
      resultGlyph = "!";
      captureStatus(error.message || t("errExport"), true);
      if (els.capturePanel) {
        els.capturePanel.hidden = false;
      }
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = resultGlyph;
        window.setTimeout(() => {
          button.textContent = normalGlyph;
        }, 900);
      }
    }
  }

  function loadSnapshotImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(t("errRaster")));
      image.src = url;
    });
  }

  /** The map as displayed, nothing added in view: the same viewBox, the plot
      background, and the title of the figure as <title>, for accessibility.

      @param svg the live map
      @param width optional pixel width
      @param height optional pixel height
      @return SVG blob */
  function snapshotSvgBlob(svg, width = null, height = null) {
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", NS);
    const box = svg.viewBox.baseVal;
    clone.setAttribute("width", String(width ?? box.width));
    clone.setAttribute("height", String(height ?? box.height));
    clone.setAttribute("lang", state.lang);

    // A standalone image does not inherit the page palette.
    const style = getComputedStyle(svg);
    const roles = new Set(clone.outerHTML.match(/--md-(?:sys-color|ref-typeface)-[\w-]+/g) || []);
    for (const name of roles) {
      clone.style.setProperty(name, style.getPropertyValue(name));
    }
    clone.style.colorScheme = style.colorScheme === "dark"
      || (style.colorScheme === "light dark" && matchMedia("(prefers-color-scheme: dark)").matches)
      ? "dark" : "light";

    const title = elem("title");
    title.textContent = figureTitle();
    clone.insertBefore(title, clone.firstChild);

    const background = elem("rect", {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      fill: getComputedStyle(els.plot).backgroundColor,
    });
    const defs = clone.querySelector("defs");
    clone.insertBefore(background, defs ? defs.nextSibling : clone.firstChild);

    const xml = new XMLSerializer().serializeToString(clone);
    return new Blob([xml], { type: "image/svg+xml" });
  }

  /** The map rasterised, with its title and address in PNG text chunks
      (iTXt, UTF-8, registered keywords Title, Source, Creation Time,
      Software). */
  async function snapshotPngBlob(svg, width, height) {
    const sourceBlob = snapshotSvgBlob(svg, width, height);
    const url = URL.createObjectURL(sourceBlob);

    try {
      const image = await loadSnapshotImage(url);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error(t("errCanvas"));
      }
      context.drawImage(image, 0, 0, width, height);
      const png = await canvasBlob(canvas);
      return await pngWithText(png, [
        ["Title", figureTitle()],
        ["Source", pageUrl().href],
        ["Creation Time", new Date().toUTCString()],
        ["Software", "Alix"],
      ]);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Inserts iTXt chunks after the IHDR chunk of a PNG (PNG 1.2, 4.2.3.3):
      keyword, null, compression flag 0, method 0, language tag, null, empty
      translated keyword, null, UTF-8 text.

      @param blob PNG blob
      @param entries [keyword, text] pairs
      @return new PNG blob */
  async function pngWithText(blob, entries) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const encoder = new TextEncoder();
    const chunks = entries.map(([keyword, text]) => {
      const data = [
        ...encoder.encode(keyword), 0, 0, 0,
        ...encoder.encode(state.lang), 0, 0,
        ...encoder.encode(text),
      ];
      const typed = [...encoder.encode("iTXt"), ...data];
      const chunk = new Uint8Array(12 + data.length);
      const view = new DataView(chunk.buffer);
      view.setUint32(0, data.length);
      chunk.set(typed, 4);
      view.setUint32(8 + data.length, crc32(typed));
      return chunk;
    });
    // Signature (8) + IHDR length, type, 13 data bytes, CRC.
    const ihdrEnd = 8 + 4 + 4 + 13 + 4;
    return new Blob([bytes.slice(0, ihdrEnd), ...chunks, bytes.slice(ihdrEnd)], { type: "image/png" });
  }

  /** CRC-32 of the PNG specification (ISO 3309), over bytes. */
  function crc32(bytes) {
    if (!crc32.table) {
      crc32.table = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
          c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        crc32.table[n] = c >>> 0;
      }
    }
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc = crc32.table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  /** Applies the current user rotation/reflection to one compass coordinate. */
  function orientPoint(x, y) {
    const [a, b, c, d] = state.view;
    return {
      x: a * x + b * y,
      y: c * x + d * y,
    };
  }

  /** Applies only the two-dimensional user orientation to map nodes. */
  function orientedNodes(nodes) {
    return nodes.map(node => {
      const oriented = orientPoint(node.x, node.y);
      return { ...node, x: oriented.x, y: oriented.y };
    });
  }

  /** Reads compass.json: aggregate context counts and optional population
      statistics, with global co-occurrence links and model coordinates. */
  function normalizePayload(payload) {
    const data = payload?.data;
    if (!data || !Array.isArray(data.terms)) {
      throw new Error("Invalid JSON: expected data.terms[].");
    }
    const finite = value => value != null && Number.isFinite(Number(value)) ? Number(value) : null;
    const focuses = Array.isArray(data.focuses) ? data.focuses.map(String) : [];
    const populations = (Array.isArray(data.populations) ? data.populations : []).map(pop => ({
      mask: finite(pop?.mask) ?? 0,
      label: String(pop?.label ?? ""),
      contexts: Number(pop?.contexts) || 0,
      tokens: Number(pop?.tokens) || 0,
      docs: finite(pop?.docs),
    }));
    const populationStats = entry => (Array.isArray(entry?.populations) ? entry.populations : []).map(stats => ({
      rank: finite(stats?.rank),
      freq: Number(stats?.freq) || 0,
      docs: finite(stats?.docs),
      contexts: Number(stats?.contexts) || 0,
      score: finite(stats?.score),
    }));

    const toNode = (entry, pivot) => {
      const form = String(entry?.form ?? "").trim();
      const stats = populationStats(entry);
      const quality = Number(entry?.quality);
      return {
        id: String(entry?.id ?? form),
        form,
        freq: finite(entry?.freq) ?? stats.reduce((sum, item) => sum + item.freq, 0),
        docs: finite(entry?.docs),
        contexts: finite(entry?.contexts) ?? stats.reduce((sum, item) => sum + item.contexts, 0),
        populations: stats,
        mask: finite(entry?.mask) ?? 0,
        quality: Number.isFinite(quality) ? clamp(quality, 0, 1) : 0,
        rank: finite(entry?.rank),
        score: finite(entry?.score),
        dispersion: finite(entry?.dispersion),
        rrf: finite(entry?.rrf),
        pivotDistance: finite(entry?.pivotDistance),
        type: pivot ? "pivot" : "",
        x: finite(entry?.x) ?? NaN,
        y: finite(entry?.y) ?? NaN,
      };
    };

    const rawPivots = Array.isArray(data.pivots) ? data.pivots : [];
    const nodes = [
      ...rawPivots.map(entry => toNode(entry, true)),
      ...data.terms.map(entry => toNode(entry, false)),
    ].filter(node => node.form && Number.isFinite(node.x) && Number.isFinite(node.y));

    if (nodes.length === 0) {
      throw new Error("Invalid JSON: no plottable node found.");
    }

    const rawAxes = data.axes || {};
    const reference = Number(rawAxes.reference);
    const axes = {
      unit: String(rawAxes.unit ?? ""),
      plane: String(rawAxes.plane ?? ""),
      layout: String(rawAxes.layout ?? (rawAxes.unit === "model-distance" ? "mds" : "pca")),
      components: Array.isArray(rawAxes.components) ? rawAxes.components : [],
      reference: Number.isFinite(reference) && reference > 0
        ? Math.trunc(reference)
        : 0,
    };

    // Links refer to node ids; a link to a node filtered out above is dropped.
    const ids = new Set(nodes.map(node => node.id));
    const nodeById = new Map(nodes.map(node => [node.id, node]));
    const rawClusters = data.clusters || data.communities || {};
    const groups = (Array.isArray(rawClusters.groups) ? rawClusters.groups : [])
      .slice(0, CLUSTER_COLOURS.length).map(id => ({
        id: String(id), form: nodeById.get(String(id))?.form ?? String(id),
      }));
    const clusters = { groups, requested: String(rawClusters.requested ?? ""),
      modularity: finite(rawClusters.modularity), eigenvalues: Array.isArray(rawClusters.eigenvalues)
      ? rawClusters.eigenvalues : [] };
    for (const member of Array.isArray(rawClusters.members) ? rawClusters.members : []) {
      const node = nodeById.get(String(member.id));
      const group = finite(member.group), strength = finite(member.strength);
      if (node && Number.isInteger(group) && group >= 0 && group < groups.length && strength != null) {
        node.cluster = { group, strength: clamp(strength, 0, 1) };
      }
    }
    // Both edge modes use a common count internally; accept legacy context responses.
    const coocUnit = data.coocUnit === "pairs" ? "pairs" : "contexts";
    const coocs = (Array.isArray(data.coocs) ? data.coocs : [])
      .map(cooc => ({
        source: String(cooc.source),
        target: String(cooc.target),
        count: finite(coocUnit === "pairs" ? cooc.count : cooc.contexts ?? cooc.count) ?? 0,
        expected: finite(cooc.expected),
        score: finite(cooc.score) ?? NaN,
      }))
      .filter(cooc => cooc.source !== cooc.target
        && ids.has(cooc.source)
        && ids.has(cooc.target)
        && cooc.count > 0);

    // Rank cluster labels by the sum of positive internal association weights.
    const internalWeights = new Map(nodes.map(node => [node.id, 0]));
    for (const cooc of coocs) {
      const a = nodeById.get(cooc.source);
      const b = nodeById.get(cooc.target);
      if (cooc.score > 0 && a.cluster && b.cluster && a.cluster.group === b.cluster.group) {
        internalWeights.set(a.id, internalWeights.get(a.id) + cooc.score);
        internalWeights.set(b.id, internalWeights.get(b.id) + cooc.score);
      }
    }
    groups.forEach((entry, group) => {
      const others = nodes.filter(node => node.cluster?.group === group && node.id !== entry.id)
        .sort((a, b) => internalWeights.get(b.id) - internalWeights.get(a.id));
      entry.label = [entry.form, ...others.slice(0, 2).map(node => node.form)].join(", ");
    });

    // Optional: nearest words in the model, per pivot.
    const neighbors = rawPivots
      .map(entry => ({
        form: String(entry?.form ?? "").trim(),
        terms: (Array.isArray(entry?.neighbors) ? entry.neighbors : [])
          .map(term => String(term?.form ?? "").trim())
          .filter(Boolean),
      }))
      .filter(entry => entry.form && entry.terms.length > 0);

    const pivotIds = rawPivots.map(entry => Number(entry?.id)).filter(Number.isFinite);

    return {
      meta: payload.meta || {},
      data: {
        axes, focuses, populations, nodes, coocs, neighbors, pivotIds, clusters,
        coocUnit, coocDistance: finite(data.coocDistance),
        theme: rawPivots.length === 0,
        clusterMode: rawPivots.length === 0 || data.clusters != null || data.communities != null,
        docs: finite(data.docs),
        contexts: finite(data.contexts) ?? populations.reduce((sum, pop) => sum + pop.contexts, 0),
        tokens: finite(data.tokens) ?? populations.reduce((sum, pop) => sum + pop.tokens, 0),
      },
    };
  }


  /** Identity of the server projection, independent of term-list display parameters. */
  function compassKey(data, url) {
    const { axes, pivotIds } = data;
    const pivots = [...pivotIds].sort((a, b) => a - b).join(",");
    return JSON.stringify([
      url.origin, url.pathname, url.searchParams.get("model"),
      axes.unit, axes.plane, axes.layout, axes.components, axes.reference,
      data.theme ? "theme" : pivots || state.query,
    ]);
  }

  /** Greedy point-feature label placement, with the pivot first and remaining
      points in frequency order, but scoring every candidate instead of taking the
      first that collides with nothing. First-fit dropped a label as soon as all
      candidates touched some bubble, which is why a well-separated word could
      end up hover-only while its neighbours kept their labels.

      The costs encode the legibility ranking: text over text is unreadable and
      dominates; a label straying from its own bubble is the next worst thing,
      since the reader then has to guess what it names; covering a neighbouring
      bubble is cheap, because labels carry a halo and are painted above. The
      candidate order breaks ties. Every point gets a position; only a label
      still buried under another label after the search is hidden and left to
      hover, and the leader line is derived from the distance actually reached,
      not declared by the candidate. */
  function placeLabels(points, width, height, fontSize) {
    const byPriority = [...points].sort((a, b) =>
      Number(b.type === "pivot") - Number(a.type === "pivot")
      || b.freq - a.freq
    );
    const taken = [];

    for (const point of byPriority) {
      const w = point.labelWidth ?? measure(point.form);
      const h = point.labelHeight ?? fontSize;
      const area = Math.max(1, w * h);

      let best = null;
      let bestCost = Infinity;
      let bestCrowd = 0;

      // Fallback is used only to locate the hover label when every visible
      // candidate would be ambiguous. It is never emitted as a visible label.
      let fallback = null;
      let fallbackCost = Infinity;
      const candidates = labelCandidates(point, w, h);

      for (let i = 0; i < candidates.length; i++) {
        const rect = { x: candidates[i].x, y: candidates[i].y, w, h };

        let crowd = 0;
        for (const other of taken) {
          crowd += overlapArea(other, rect) / area;
        }

        let bubbleCost = 0;
        let blockedByBubble = false;
        for (const other of points) {
          if (other === point) {
            continue;
          }
          const interference = bubbleInterference(other, rect);
          bubbleCost += interference.severity * interference.severity;
          if (
            interference.labelFraction > MAX_LABEL_ON_OTHER_BUBBLE
            || interference.bubbleFraction > MAX_OTHER_BUBBLE_COVERED
          ) {
            blockedByBubble = true;
          }
        }

        const gap = Math.max(0, labelGap(point, rect));
        const reach = labelVisualReach(point, rect);
        const cost = LABEL_COST * crowd
          + BUBBLE_COST * bubbleCost
          + STRAY_COST * gap / Math.max(1, point.r)
          + REACH_COST * reach / Math.max(1, fontSize)
          + OUTSIDE_COST * (isInside(rect, width, height) ? 0 : 1)
          + ORDER_COST * i;

        if (cost < fallbackCost) {
          fallback = rect;
          fallbackCost = cost;
        }

        // A label may touch another bubble, but a candidate which substantially
        // covers either the label or the bubble is rejected outright.
        if (blockedByBubble) {
          continue;
        }

        if (cost < bestCost) {
          best = rect;
          bestCost = cost;
          bestCrowd = crowd;
        }
      }

      const visible = best != null && bestCrowd <= CROWD_MAX;
      const rect = best || fallback;
      const gap = labelGap(point, rect);
      point.label = {
        x: rect.x,
        y: rect.y,
        w: rect.w,
        h: rect.h,
        hidden: !visible,
        leader: gap > LEAD_GAP ? labelLeader(point, rect) : null,
      };

      // A hover-only label must not reserve invisible space and force later
      // visible labels away from their own nodes.
      if (visible) {
        taken.push(rect);
      }
    }
  }

  /** Bubble radius by frequency, shared by the map and its key: linear in
      the square root of the frequency between R_MIN and R_MAX over the
      map's nodes (pivots included at zero for scaling only).

      @param nodes map nodes
      @return function from a frequency to a radius, px */
  function radiusScale(nodes) {
    const roots = nodes.filter(node => node.type !== "pivot")
      .map(node => Math.sqrt(Math.max(0, node.freq)));
    if (!roots.length) return () => R_MIN;
    const rootMin = Math.min(...roots);
    const rootSpan = Math.max(1e-9, Math.max(...roots) - rootMin);
    return freq => R_MIN + (R_MAX - R_MIN) * (Math.sqrt(Math.max(0, freq)) - rootMin) / rootSpan;
  }

  /** Maps data coordinates onto the largest centred viewport rectangle that
      preserves the map geometry. Fitting uses the actual occupied extent
      (plus the zero origin), rather than a symmetric [-max,+max] domain. This
      removes unused space when the cloud is off-centre while keeping equal
      X/Y scale in "contain" mode. */
  function project(
    nodes,
    width,
    height,
    padding,
    fit,
    zoom,
    panX,
    panY
  ) {
    // Keep the factorial origin visible, but fit the cloud itself rather than
    // forcing the origin to the geometric centre of the viewport.
    let minX = 0;
    let maxX = 0;
    let minY = 0;
    let maxY = 0;
    for (const node of nodes) {
      minX = Math.min(minX, node.x);
      maxX = Math.max(maxX, node.x);
      minY = Math.min(minY, node.y);
      maxY = Math.max(maxY, node.y);
    }

    const spanX = Math.max(1e-9, maxX - minX);
    const spanY = Math.max(1e-9, maxY - minY);
    const centreX = (minX + maxX) / 2;
    const centreY = (minY + maxY) / 2;

    const innerWidth = Math.max(1, width - 2 * padding);
    const innerHeight = Math.max(1, height - 2 * padding);
    let scaleX = innerWidth / spanX;
    let scaleY = innerHeight / spanY;
    if (fit === "contain") {
      scaleX = scaleY = Math.min(scaleX, scaleY);
    }
    scaleX *= zoom;
    scaleY *= zoom;

    // centreX/centreY, not the factorial origin, is centred on screen. Pan is
    // then a pure screen-space displacement and manual zoom remains centred.
    const origin = {
      x: width / 2 + panX - centreX * scaleX,
      y: height / 2 + panY + centreY * scaleY,
    };

    const radius = radiusScale(nodes);
    return {
      origin,
      points: nodes.map(node => ({
        id: node.id,
        form: node.form,
        freq: node.freq,
        quality: node.quality,
        score: node.score,
        dispersion: node.dispersion,
        cluster: node.cluster,
        pivotDistance: node.pivotDistance,
        populations: node.populations,
        mask: node.mask,
        rrf: node.rrf,
        type: node.type,
        cx: origin.x + node.x * scaleX,
        cy: origin.y - node.y * scaleY,
        r: node.type === "pivot" ? PIVOT_RADIUS : radius(node.freq),
      })),
    };
  }

  /** Builds the band under the map: the address of the page, which
      reproduces the map, and the date, wrapped before a parameter when the
      width requires.

      @param svg the map, attached, for text measurement
      @param width width of the map, px
      @return {group, height} */
  function buildAddress(svg, width) {
    const pad = 6;
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map(value => String(value).padStart(2, "0")).join("-");
    const block = wrapLines(
      svg, "key-url", `${pageUrl().text} (${date})`.split(/(?=&)/), "",
      Math.max(160, width - 2 * pad - toolbarReserve())
    );
    block.group.setAttribute("class", "key");
    block.group.setAttribute("transform", `translate(${pad} ${pad / 2})`);
    const group = elem("g");
    group.append(block.group);
    return { group, height: block.height + pad };
  }

  /** Builds the title band above the map, always shown: the title (see
      {@link figureTitle}), wrapped to the width.

      @param svg the map, attached, for text measurement
      @param width width of the map, px
      @return {group, height} */
  function buildHeader(svg, width) {
    const pad = 12;
    const room = Math.max(160, width - 2 * pad);
    const words = figureTitle().split(" ");
    let block = wrapLines(svg, "head-title", words, " ", room);
    // The toolbar is at the bottom: it only matters on a very short map.
    if (els.toolbar && els.stage
        && els.toolbar.getBoundingClientRect().top - els.stage.getBoundingClientRect().top < block.height + 2 * pad) {
      block = wrapLines(svg, "head-title", words, " ", Math.max(160, room - toolbarReserve()));
    }
    block.group.setAttribute("class", "head");
    block.group.setAttribute("transform", `translate(${pad} ${pad})`);
    const group = elem("g");
    group.append(block.group);
    let legendHeight = 0;
    if (hasClusterColours(state.data)) {
      const legend = elem("g", { class: "key", transform: `translate(${pad} ${pad + block.height + 4})` });
      const heading = elem("text", { class: "key-url", x: 0, y: 11 });
      heading.textContent = t("clusterLegend");
      svg.append(heading);
      let x = Math.ceil(heading.getComputedTextLength() || heading.textContent.length * 8) + 8;
      let y = 0;
      legend.append(heading);
      state.data.clusters.groups.forEach((entry, i) => {
        const item = elem("g");
        const text = elem("text", { class: "key-url", x: 52, y: 11 });
        text.textContent = entry.label;
        item.append(text);
        // Attach temporarily for the actual SVG font metrics.
        svg.append(item);
        const itemWidth = 60 + Math.ceil(text.getComputedTextLength() || entry.label.length * 8);
        item.remove();
        if (x > 0 && x + itemWidth > room) { x = 0; y += 19; }
        item.setAttribute("transform", `translate(${x} ${y})`);
        for (let j = 0; j < 10; j++) {
          item.append(elem("rect", { x: j * 5, y: 1, width: 5, height: 11,
            fill: clusterColour(i, j / 9) }));
        }
        item.append(elem("rect", { x: 0, y: 1, width: 50, height: 11,
          fill: "none", stroke: "var(--md-sys-color-outline)", "stroke-width": 0.5 }));
        legend.append(item);
        x += itemWidth + 10;
      });
      group.append(legend);
      legendHeight = y + 19;
    } else if (state.colourEnabled && state.data.clusterMode && state.data.clusters.groups.length === 0
        && !["0", "1"].includes(state.data.clusters.requested)) {
      const legend = wrapLines(svg, "key-url", t("noCluster").split(" "), " ", room);
      legend.group.setAttribute("transform", `translate(${pad} ${pad + block.height + 4})`);
      group.append(legend.group);
      legendHeight = legend.height + 8;
    }
    return { group, height: block.height + 2 * pad + legendHeight };
  }

  /** Title of the figure: corpus name (meta.corpus, else DEFAULT_CORPUS),
      years of the request (start and end of meta or meta.params; the
      integer limits mean no bound), number of words on the map,
      query and context width. */
  function figureTitle() {
    const params = state.meta?.params || {};
    const bound = name => {
      const raw = state.meta?.[name] ?? params[name];
      const year = Number(raw);
      return raw == null || !Number.isFinite(year) || year <= -2147483648 || year >= 2147483647
        ? null
        : year;
    };
    const years = bound("start") == null && bound("end") == null
      ? null
      : [bound("start"), bound("end")];
    const corpus = state.meta?.corpus || DEFAULT_CORPUS;
    const count = state.data.nodes.filter(node => node.type !== "pivot").length;
    if (state.data.theme) return t("themeTitle", corpus, count);
    return t(
      "headTitle",
      corpus,
      years,
      count,
      t("quote", state.query),
      params.slop
    );
  }

  /** Width taken by the toolbar on the right of the stage, plus a margin:
      texts wrap before it. 0 when the toolbar is elsewhere. */
  function toolbarReserve() {
    if (!els.toolbar || !els.stage) {
      return 0;
    }
    const tools = els.toolbar.getBoundingClientRect();
    const stage = els.stage.getBoundingClientRect();
    const reserve = stage.right - tools.left;
    return reserve > 0 && reserve < stage.width / 2 ? reserve + 12 : 0;
  }

  /** Writes the explanations of the map in the HTML block under it
      (#map-info of the page, optional).
      The text is the "info" entry of TEXTS, plain HTML with two
      conventions:
      - {name} is replaced by a value of this map;
      - an element with data-if="name" is removed when that value is
        missing or false, so a sentence never prints without its example.

      Values. Texts: n (words on the map), query, slop, total
      (co-occurrences counted in the contexts, the tokens of all selected contexts), minFreq,
      minWord, maxFreq, maxWord (smallest and largest bubble), closeWord,
      farWord (most and least similar word to the nearest pivot). Links,
      among those chosen by {@link strongestLinks}: contexts (contexts of the
      query, across all populations), strongA, strongB,
      strongN, strongExpected (observed and expected count for the highest-scoring link), unlinkedA, unlinkedB,
      unlinkedN, unlinkedExpected (pair without link sharing the most
      contexts), hubWord, hubN (word with the most links), thinA, thinB,
      thinN, wideA, wideB, wideN (links of fewest and most shared
      contexts), farLinkA, farLinkB (ends of the link longest on the
      plane). HTML: pivots (query words in
      italics), similar (one <li> per query word with its most similar
      words, data.neighbors), dotPivot, dotClose, dotFar (dots of the
      bubble colours). Flags, for data-if only: sizes, colours, onePivot,
      manyPivots, pca, local, mds, links, strong, unlinked, hub, widths,
      far. */
  function updateInfo() {
    if (!els.info) {
      return;
    }
    els.info.hidden = !state.data;
    if (els.info.hidden) {
      return;
    }
    const nodes = state.data.nodes;
    const byId = new Map(nodes.map(node => [node.id, node]));
    const words = nodes.filter(node => node.type !== "pivot");
    const pivots = nodes.filter(node => node.type === "pivot");
    const params = state.meta?.params || {};
    const axes = state.data.axes;
    const esc = text => String(text).replace(/[&<>"]/g,
      c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
    const dot = fill => `<span style="display:inline-block;width:0.7em;height:0.7em;`
      + `border-radius:50%;border:1px solid var(--md-sys-color-outline);background:${fill}"></span>`;
    const rgb = colour => `rgb(${colour.join(",")})`;
    const colon = state.lang === "fr" ? "&nbsp;: " : ": ";

    const byFreq = [...words].sort((a, b) => a.freq - b.freq);
    const byDistance = words.filter(node => Number.isFinite(node.pivotDistance))
      .sort((a, b) => a.pivotDistance - b.pivotDistance);
    const total = state.data.tokens;
    const form = id => esc(byId.get(id)?.form ?? "");
    const span = cooc => {
      const a = byId.get(cooc.source);
      const b = byId.get(cooc.target);
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const best = (list, value) => list.reduce(
      (found, cooc) => (found == null || value(cooc) > value(found) ? cooc : found), null);
    const drawn = strongestLinks(state.data.coocs, nodes);
    const chosen = new Set(drawn);
    const contexts = state.data.contexts;
    // Prefer server expectations: positional endpoint marginals are not node frequencies.
    // Fall back only for legacy shared-context responses.
    const expected = cooc => {
      if (cooc?.expected != null) return cooc.expected;
      if (!cooc || state.data.coocUnit !== "contexts" || !(contexts > 0)) {
        return NaN;
      }
      return byId.get(cooc.source).contexts * byId.get(cooc.target).contexts / contexts;
    };
    const strong = best(drawn, cooc => cooc.score);
    const unlinked = best(state.data.coocs.filter(cooc => !chosen.has(cooc)), cooc => cooc.count);
    const wide = best(drawn, cooc => cooc.count);
    const thin = best(drawn, cooc => -cooc.count);
    const far = best(drawn, span);
    const degrees = new Map();
    for (const cooc of drawn) {
      for (const id of [cooc.source, cooc.target]) {
        degrees.set(id, (degrees.get(id) || 0) + 1);
      }
    }
    const hub = best([...degrees], entry => entry[1]);
    const focusColours = !state.data.clusterMode && state.colourEnabled && hasFocusColours(state.data);
    const colours = !state.data.clusterMode && !focusColours && state.colourEnabled && pivots.length > 0 && byDistance.length > 1;
    const mode = axes.layout === "pca" && axes.plane === "local" ? "local"
      : axes.unit === "model-distance" ? "mds" : axes.layout;

    const values = {
      n: words.length,
      query: esc(t("quote", state.query)),
      slop: esc(params.slop ?? ""),
      total: total > 0 ? formatNumber(total, 0) : null,
      sizes: byFreq.length > 1,
      minFreq: byFreq.length ? formatNumber(byFreq[0].freq, 0) : "",
      minWord: byFreq.length ? esc(byFreq[0].form) : "",
      maxFreq: byFreq.length ? formatNumber(byFreq[byFreq.length - 1].freq, 0) : "",
      maxWord: byFreq.length ? esc(byFreq[byFreq.length - 1].form) : "",
      similar: (state.data.neighbors || [])
        .map(entry => `<li><i>${esc(entry.form)}</i>${colon}${esc(entry.terms.join(", ").replaceAll("_", " "))}</li>`)
        .join("\n") || null,
      colours,
      focusColours,
      clusterColours: hasClusterColours(state.data),
      noClusters: state.colourEnabled && state.data.clusterMode && !hasClusterColours(state.data)
        && !["0", "1"].includes(state.data.clusters.requested),
      focusLegend: focusColours ? state.data.focuses.map((focus, i) =>
        `${dot(rgb(focusPalette(state.data.focuses.length)[i]))} <i>${esc(focus)}</i>`).join(", ") : "",
      onePivot: pivots.length === 1,
      manyPivots: pivots.length > 1,
      pivots: pivots.map(node => `<i>${esc(node.form)}</i>`).join(", "),
      dotPivot: dot("var(--md-sys-color-tertiary)"),
      dotClose: dot(rgb(NODE_CLOSE_COLOUR)),
      dotFar: dot(NODE_FAR_COLOUR),
      closeWord: colours ? esc(byDistance[0].form) : "",
      farWord: colours ? esc(byDistance[byDistance.length - 1].form) : "",
      pca: mode === "pca",
      local: mode === "local",
      mds: mode === "mds",
      umap: mode === "umap",
      lpp: mode === "lpp",
      links: drawn.length > 0,
      pairs: state.data.coocUnit === "pairs",
      coocDistance: state.data.coocDistance ?? "",
      contexts: contexts > 0 ? formatNumber(contexts, 0) : "",
      strong: strong != null && Number.isFinite(expected(strong)),
      strongA: strong ? form(strong.source) : "",
      strongB: strong ? form(strong.target) : "",
      strongN: strong ? formatNumber(strong.count, 0) : "",
      strongExpected: strong ? formatNumber(expected(strong), 0) : "",
      unlinked: unlinked != null && Number.isFinite(expected(unlinked)),
      unlinkedA: unlinked ? form(unlinked.source) : "",
      unlinkedB: unlinked ? form(unlinked.target) : "",
      unlinkedN: unlinked ? formatNumber(unlinked.count, 0) : "",
      unlinkedExpected: unlinked ? formatNumber(expected(unlinked), 0) : "",
      hub: hub != null && hub[1] > 1,
      hubWord: hub ? form(hub[0]) : "",
      hubN: hub ? hub[1] : "",
      widths: wide != null && wide.count > thin.count,
      thinA: thin ? form(thin.source) : "",
      thinB: thin ? form(thin.target) : "",
      thinN: thin ? formatNumber(thin.count, 0) : "",
      wideA: wide ? form(wide.source) : "",
      wideB: wide ? form(wide.target) : "",
      wideN: wide ? formatNumber(wide.count, 0) : "",
      far: far != null,
      farLinkA: far ? form(far.source) : "",
      farLinkB: far ? form(far.target) : "",
    };
    els.info.lang = state.lang;
    els.info.innerHTML = t(state.data.theme ? "themeInfo" : "info").replace(/\{(\w+)\}/g, (match, name) => values[name] ?? "");
    for (const node of els.info.querySelectorAll("[data-if]")) {
      if (values[node.dataset.if]) {
        node.removeAttribute("data-if");
      } else {
        node.remove();
      }
    }
  }

  /** Lays out plain text on as many lines as a width requires.

      @param svg the map, attached, for text measurement
      @param cls class of the text
      @param pieces pieces a line may break between
      @param joiner text between two pieces of a line
      @param room width, px
      @return {group, height}, one <text> per line */
  function wrapLines(svg, cls, pieces, joiner, room) {
    const probe = elem("text", { class: cls, x: -10000, y: -10000, visibility: "hidden" });
    svg.append(probe);
    const size = parseFloat(getComputedStyle(probe).fontSize) || 14;
    const lines = [];
    let line = "";
    for (const piece of pieces) {
      const next = line ? line + joiner + piece : piece;
      probe.textContent = next;
      if (line && probe.getComputedTextLength() > room) {
        lines.push(line);
        line = piece;
      } else {
        line = next;
      }
    }
    if (line) {
      lines.push(line);
    }
    probe.remove();
    const group = elem("g");
    const lineHeight = size * 1.3;
    lines.forEach((text, i) => {
      const node = elem("text", { class: cls, x: 0, y: (i * lineHeight + size).toFixed(2) });
      node.textContent = text;
      group.append(node);
    });
    return { group, height: lines.length * lineHeight };
  }

  function render() {
    if (!state.data || !els.plot) {
      return;
    }

    const box = (els.stage || els.plot).getBoundingClientRect();
    const width = Math.max(320, Math.floor(box.width || els.plot.parentElement?.clientWidth || 960));
    const height = Math.max(240, Math.floor(box.height || 640));

    const svg = elem("svg", {
      class: `alix-map-svg${state.drag ? " dragging" : ""}`,
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": t(state.data.theme ? "themeAria" : "mapAria"),
    });
    appendSvgStyle(svg);
    els.stage.replaceChildren(svg);

    // Title above, address below: bands of the figure, on screen as in exports.
    const tool = els.toolbar?.querySelector("button");
    if (tool) {
      els.toolbar.style.paddingBottom = `${tool.offsetHeight}px`;
    }
    const header = buildHeader(svg, width);
    const key = SHOW_ADDRESS ? buildAddress(svg, width) : null;
    const top = header ? header.height : 0;
    const mapHeight = Math.max(120, height - top - (key ? key.height : 0));
    state.mapTop = top;
    state.mapHeight = mapHeight;

    // Attached first so CSS applies: a probe label gives the effective font,
    // both for the canvas measurer and for label box heights.
    const probe = elem("text", {
      class: "label",
      x: -10000,
      y: -10000,
      visibility: "hidden",
      "aria-hidden": "true",
    });
    probe.textContent = "M";
    svg.append(probe);
    const labelStyle = getComputedStyle(probe);
    const fontSize = parseFloat(labelStyle.fontSize) || 14;
    measureContext.font = labelStyle.font
      || `${labelStyle.fontWeight} ${labelStyle.fontSize} ${labelStyle.fontFamily}`;
    measureProbe = probe;

    // Pivot labels are larger and bold: measured with their own probe.
    const pivotProbe = elem("text", {
      class: "label pivot",
      x: -10000,
      y: -10000,
      visibility: "hidden",
      "aria-hidden": "true",
    });
    pivotProbe.textContent = "M";
    svg.append(pivotProbe);
    const pivotFontSize = parseFloat(getComputedStyle(pivotProbe).fontSize) || fontSize;

    const plotStyle = getComputedStyle(els.plot);
    const padding = cssLength(plotStyle, "--map-padding", 48);
    const fit = (plotStyle.getPropertyValue("--map-fit") || "contain").trim() || "contain";

    const nodes = orientedNodes(state.data.nodes);
    const display = project(
      nodes,
      width,
      mapHeight,
      padding,
      fit,
      state.zoom,
      state.panX,
      state.panY
    );
    const { origin, points } = display;
    for (const point of points) {
      if (point.type === "pivot") {
        point.r = PIVOT_RADIUS;
        pivotProbe.textContent = point.form;
        point.labelWidth = pivotProbe.getComputedTextLength() || measure(point.form);
        point.labelHeight = pivotFontSize;
      }
    }

    placeLabels(points, width, mapHeight, fontSize);
    measureProbe = null;
    probe.remove();
    pivotProbe.remove();

    // The map draws in its own coordinates, under the title band.
    const mapLayer = elem("g", { class: "map", transform: `translate(0 ${top})` });
    svg.append(mapLayer);
    drawCompassAxes(mapLayer, origin, width, mapHeight);
    drawLinks(mapLayer, points, state.data.coocs, state.data.coocUnit, hasClusterColours(state.data));

    // MDS quality is near-uniform, so as opacity it only paints every bubble
    // the same grey: MDS bubbles are left unfilled. CSS rules for pivot, hot
    // and selected bubbles still override this presentation attribute.
    const mds = state.data.axes.unit === "model-distance";
    const fills = !state.colourEnabled ? new Map()
      : state.data.clusterMode ? clusterFills(points)
      : hasFocusColours(state.data) ? focusFills(points, state.data) : pivotFills(points);


    // SVG stacks in document order: a bubble layer then a label layer
    // guarantee that no bubble ever paints over a label.
    const bubbleLayer = elem("g", { class: "bubbles" });
    const labelLayer = elem("g", { class: "labels" });
    mapLayer.append(bubbleLayer, labelLayer);

    const anchors = new Map();

    for (const point of points) {
      const bubbleLink = nodeAnchor(point, "0", "bubble");
      const labelLink = nodeAnchor(point, null, "label");

      const circle = elem("circle", {
        cx: point.cx,
        cy: point.cy,
        r: point.r,
        "fill-opacity": fills.has(point.id) ? "1" : state.data.clusterMode && point.type !== "pivot" ? "0.65" : mds ? "0" : point.quality.toFixed(3),
        ...(fills.has(point.id) ? { style: `--node-fill: ${fills.get(point.id)}` } : {}),
      });
      bubbleLink.append(circle);

      const label = point.label;
      if (label.leader) {
        labelLink.append(elem("line", {
          class: "leader",
          x1: label.leader.x1,
          y1: label.leader.y1,
          x2: label.leader.x2,
          y2: label.leader.y2,
        }));
      }

      const text = elem("text", {
        class: `label${point.type === "pivot" ? " pivot" : ""}${label.hidden ? " hidden" : ""}`,
        x: label.x,
        y: label.y + (point.labelHeight ?? fontSize) * 0.8,
        ...(point.type === "pivot" && fills.has(point.id)
          ? { style: `--node-fill: ${fills.get(point.id)}` } : {}),
      });
      text.textContent = point.form;
      labelLink.append(text);

      const pair = {
        bubbleLink,
        labelLink,
        circle,
        text,
        labelHidden: label.hidden,
      };
      anchors.set(point.id, pair);
      if (state.selectedIds.has(point.id)) {
        setPairClass(pair, "selected", true);
      }
      bubbleLayer.append(bubbleLink);
      labelLayer.append(labelLink);
    }

    // Painted last, over anything a zoom or a pan pushes under the map.
    if (header) {
      svg.append(elem("rect", { class: "key-band", x: 0, y: 0, width, height: top }), header.group);
    }
    if (key) {
      const bottom = top + mapHeight;
      svg.append(elem("rect", { class: "key-band", x: 0, y: bottom, width, height: height - bottom }));
      key.group.setAttribute("transform", `translate(0 ${bottom})`);
      svg.append(key.group);
    }


    // One hot node at a time, held in a single variable and applied by setHot,
    // rather than each anchor toggling its own class on pointerenter. The old
    // per-anchor listeners left nodes stuck lit: raising a label re-appends it
    // to its layer, and a re-appended element under the cursor loses its
    // pointer tracking, so the matching pointerleave never arrived. Delegated
    // pointerover/pointerout on the svg — which never moves — cannot lose it,
    // and setHot always clears the previous node whatever the DOM did.
    let hot = null;
    const setHot = id => {
      if (id === hot) {
        return;
      }
      const previous = anchors.get(hot);
      setPairClass(previous, "hot", false);
      hot = id;
      const current = anchors.get(id);
      if (!current) {
        return;
      }
      setPairClass(current, "hot", true);
      // Raise within the layer so the label wins against its siblings — never
      // during a text selection, since re-appending a node kills it.
      const selection = document.getSelection();
      if (!selection || selection.isCollapsed) {
        labelLayer.append(current.labelLink);
      }
    };
    const idAt = event => {
      const anchor = event.target.closest ? event.target.closest("a.node") : null;
      return anchor ? anchor.dataset.id : null;
    };
    svg.addEventListener("click", event => {
      const id = idAt(event);
      if (!id) {
        return;
      }

      // Modified clicks retain the ordinary link behaviour (open in a new tab,
      // etc.). A normal click is reserved for illustration selection.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      // The end of a text selection over a word is not a click on it.
      const selection = document.getSelection();
      if (selection && !selection.isCollapsed && selection.containsNode(event.target.closest("a.node"), true)) {
        return;
      }
      // toggleSelected(anchors.get(id), id);
      const node = points.find(point => point.id === id);
      if (node && window.AlixInspect) {
        const colour = state.colourEnabled && !state.data.clusterMode && hasFocusColours(state.data)
          ? fills.get(node.id) : undefined;
        window.AlixInspect.inspect(node.form, colour);
      }
    });
    svg.addEventListener("pointerover", event => setHot(idAt(event)));
    svg.addEventListener("pointerout", event => {
      if (!event.relatedTarget || !svg.contains(event.relatedTarget)) {
        setHot(null);
      }
    });
    svg.addEventListener("pointerleave", () => setHot(null));
    svg.addEventListener("focusin", event => setHot(idAt(event)));
    svg.addEventListener("focusout", () => setHot(null));
    svg.addEventListener("pointerdown", startPan);
    svg.addEventListener("dragstart", event => event.preventDefault());
    // A browser drags a link instead of selecting its text: while the button
    // is down on a label, its anchor is not a link. The address is back
    // before the click, so modified clicks still open it.
    svg.addEventListener("pointerdown", event => {
      const anchor = event.target.closest?.("a.node-label");
      if (!anchor || event.button !== 0 || !anchor.hasAttribute("href")) {
        return;
      }
      const href = anchor.getAttribute("href");
      anchor.removeAttribute("href");
      window.addEventListener("pointerup", () => anchor.setAttribute("href", href), { once: true });
    });

  }

  /** Reapply the plot size the user last set with the resize grip. Inline
      width/height override the fluid CSS sizing until the key is cleared. */
  function restorePlotSize() {
    if (!els.plot) {
      return;
    }

    try {
      const raw = localStorage.getItem(SIZE_KEY);
      if (!raw) {
        return;
      }
      const size = JSON.parse(raw);
      if (typeof size.width === "string" && size.width) {
        els.plot.style.width = size.width;
      }
      if (typeof size.height === "string" && size.height) {
        els.plot.style.height = size.height;
      }
    } catch (error) {
      console.warn("plot size not restored:", error);
    }
  }

  /** Persist the plot size, but only once the resize grip has been used:
      dragging is what sets the inline style. Before that, the plot keeps its
      fluid CSS sizing and nothing is stored. */
  function savePlotSize() {
    if (!els.plot || !els.plot.style.width) {
      return;
    }

    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify({
        width: els.plot.style.width,
        height: els.plot.style.height,
      }));
    } catch (error) {
      console.warn("plot size not saved:", error);
    }
  }

  function setupEvents() {
    // Form handling is generic (alix-controls.js): the form serializes itself
    // into the page URL and dispatches "urlchange"; this client only refetches.
    document.addEventListener("urlchange", loadMap);
    window.addEventListener("pointermove", movePan);
    window.addEventListener("pointerup", stopPan);
    window.addEventListener("pointercancel", stopPan);
    document.addEventListener("click", event => {
      if (!state.suppressClick || !event.target.closest?.("#plot")) {
        return;
      }
      state.suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    document.addEventListener("pointerdown", event => {
      if (!els.capturePanel || els.capturePanel.hidden) {
        return;
      }
      const inPanel = els.capturePanel.contains(event.target);
      const settingsButton = event.target.closest?.('button[data-action="settings"]');
      if (!inPanel && !settingsButton) {
        els.capturePanel.hidden = true;
      }
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && els.capturePanel && !els.capturePanel.hidden) {
        els.capturePanel.hidden = true;
      }
    });

    const onResize = debounce(() => {
      savePlotSize();
      updateCaptureSize();
      render();
    }, 120);

    if (window.ResizeObserver && els.plot) {
      new ResizeObserver(onResize).observe(els.plot);
    } else {
      window.addEventListener("resize", onResize);
    }
  }

  function showMessage(text, isError = false) {
    if (!els.plot) {
      return;
    }

    const message = document.createElement("div");
    message.className = isError ? "msg error" : "msg";
    message.textContent = text;
    (els.stage || els.plot).replaceChildren(message);
  }

  window.alixUrl = alixUrl;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
