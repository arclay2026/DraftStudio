/* =====================================================================
   CANVAS — Drafty Labs's free design studio (canvas.html)
   A desktop-style workspace: a menu bar, a control bar for the selection,
   a tool column, docked Layers/Assets and Properties panels, a status bar
   with zoom, artboard and cursor position, a ⌘K command palette and a
   minimap. Vector paths with editable anchors, shape combining
   (paper.js, loaded on demand), clipping masks, recolouring, repeat
   grids, QR codes, blend modes, history and full-screen preview.
   Built on Fabric.js 5 (js/vendor/fabric.min.js, MIT licence).
   Everything stays in the browser: designs autosave to this device
   (IndexedDB) and export as PNG, JPG, SVG or a project file.
   site.js calls window.DSCanvas(kit) on the Canvas page.
   ===================================================================== */
window.DSCanvas = function (kit) {
  const { $, $$, esc, icon, libIcon, DS } = kit;
  const root = $("[data-canvas]");
  if (!root || !window.fabric) return;
  const F = window.fabric;
  // Fabric 5 brings back a text's path for Text but not IText, so text on a path would not reopen
  if (!F.IText.__withPath) {
    const base = F.IText.fromObject;
    F.IText.fromObject = (obj, cb) => {
      const path = obj.path;
      if (!path) return base(obj, cb);
      return base(Object.assign({}, obj, { path: null }), t => F.Path.fromObject(path, p => { t.set("path", p); cb(t); }));
    };
    F.IText.__withPath = true;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round = (v, d = 0) => { const k = Math.pow(10, d); return Math.round(v * k) / k; };
  // Text that isn't in the page (dialogs, default words on the canvas) in the visitor's language
  const tr = s => (window.DS_I18N && window.DS_I18N.strings && window.DS_I18N.strings[s]) || s;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const keyLabel = k => (k || "").replace("mod+", mac ? "⌘" : "Ctrl+").replace("shift+", mac ? "⇧" : "Shift+").replace("alt+", mac ? "⌥" : "Alt+");
  const isTyping = t => t && t.closest && t.closest("input, textarea, select, [contenteditable]");
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });

  /* =====================================================================
     Icons
     ===================================================================== */
  // Custom glyphs Phosphor has no match for; everything else comes from js/ui-icons.js
  const UI = {
    width: '<path d="M3 17c3-1 4-9 9-9s6 8 9 9"/><path d="M3 17c3 1 5 3 9 3s6-2 9-3" stroke-dasharray="0"/><circle cx="12" cy="8" r="1.6" fill="currentColor"/><circle cx="12" cy="20" r="1.6" fill="currentColor"/>',
    "pf-divide": '<rect x="3" y="3" width="12" height="12" rx="1.5"/><rect x="9" y="9" width="12" height="12" rx="1.5"/><path d="M9 9h6v6H9z" fill="currentColor" stroke="none"/>',
    "pf-minusback": '<rect x="3" y="3" width="12" height="12" rx="1.5" stroke-dasharray="2.2 2"/><path d="M15 9h6v12H9v-6h6z" fill="currentColor" stroke="none"/>',
    none: '<path d="M5 19 19 5" stroke="#ff453a" stroke-width="2.2"/>',
    guides: '<path d="M8 3v18M3 15h18" stroke-dasharray="3 2"/>',
    "add-anchor": '<path d="M3 20C6 13 11 10 18 10"/><rect x="7.5" y="11.5" width="4" height="4" fill="currentColor" stroke="none"/><path d="M18 2.5v5M15.5 5h5"/>',
    "del-anchor": '<path d="M3 20C6 13 11 10 18 10"/><rect x="7.5" y="11.5" width="4" height="4" fill="currentColor" stroke="none"/><path d="M15.5 5h5"/>',
    anchor: '<path d="M3 20C6 13 11 10 18 10"/><rect x="7.5" y="11.5" width="4" height="4" fill="currentColor" stroke="none"/><path d="m15 6.5 3-3 3 3"/>',
    arc: '<path d="M4 20C4 11 11 4 20 4"/><rect x="2.5" y="18.5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="18.5" y="2.5" width="3" height="3" fill="currentColor" stroke="none"/>',
    pgrid: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v18M3 12h18"/>',
    typepath: '<path d="M3 20C7 13 17 13 21 20"/><path d="M8 3.5h8M12 3.5v8"/>'
  };
  const PH = window.DS_UI_ICONS || {};
  // the gradient tool shows a real black-to-grey gradient swatch, so it's easy to spot
  let gradN = 0;
  const GRAD_SVG = cls => { const g = "cx-gsw-g" + (++gradN); return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#111"/><stop offset="1" stop-color="#d6d6d9"/></linearGradient></defs><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="url(#${g})" stroke="currentColor" stroke-opacity=".35" stroke-width="1"/></svg>`; };
  const ui = (id, cls = "") => (id === "gradient" ? GRAD_SVG(cls) : null) || (window.DS_MAT_SVG && window.DS_MAT_SVG(id, cls)) || (PH[id]
    ? `<svg class="${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${PH[id]}</svg>`
    : UI[id]
      ? `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[id]}</svg>`
      : icon(id, cls));
  // The Drafty Labs mark: ink in the interface text colour, one petal in the site blue
  const MARK_SVG = `<svg class="cx-mark" viewBox="174 174 652 652" aria-hidden="true"><path d="M490.39,820.79c-8.01,0,-15.98,-0.3,-23.85,-0.9,-152.81,-11.59,-274.85,-133.61,-286.43,-286.43,-0.6,-7.88,-0.9,-15.85,-0.9,-23.85,106.74,0,176.84,0,222.92,12.53,21.1,5.77,37.16,14.12,49.39,26.35,12.23,12.23,20.58,28.29,26.35,49.39v0.04c12.53,46.08,12.53,116.17,12.53,222.87Z" fill="currentColor"/><path d="M490.39,179.21c0,106.7,0,176.8,-12.53,222.87v0.04c-5.77,21.1,-14.12,37.16,-26.35,49.39,-12.23,12.23,-28.29,20.58,-49.39,26.35,-46.08,12.53,-116.17,12.53,-222.92,12.53,0,-8.01,0.3,-15.98,0.9,-23.85C191.7,313.73,313.73,191.7,466.54,180.11c7.88,-0.6,15.85,-0.9,23.85,-0.9Z" fill="currentColor"/><path d="M820.79,509.61c0,8.01,-0.3,15.98,-0.9,23.85,-11.59,152.81,-133.61,274.85,-286.43,286.43,-7.88,0.6,-15.85,0.9,-23.85,0.9,0,-106.7,0,-176.8,12.53,-222.87,5.73,-21.1,14.12,-37.2,26.35,-49.43,12.23,-12.23,28.29,-20.58,49.39,-26.35,46.08,-12.53,116.17,-12.53,222.92,-12.53Z" fill="currentColor"/><path d="M820.79,490.39c-106.74,0,-176.84,0,-222.92,-12.53,-21.1,-5.77,-37.16,-14.12,-49.39,-26.35,-12.23,-12.23,-20.63,-28.33,-26.35,-49.43v-0.04c-12.53,-46.08,-12.53,-116.17,-12.53,-222.83,8.01,0,15.98,0.3,23.85,0.9,152.81,11.59,274.85,133.61,286.43,286.43,0.6,7.88,0.9,15.85,0.9,23.85Z" fill="#1f7aff"/></svg>`;

  /* =====================================================================
     Data: tools, sizes, fonts, briefs, swatches, shapes
     ===================================================================== */
  // Dock groups: the first tool shows; the rest open from the little arrow
  const TOOL_GROUPS = [
    [["select", "Move", "V"], ["direct", "Edit Points", "A"], ["lasso", "Lasso", "Q"], ["magic-wand", "Magic Wand", "Y"]],
    [["artboard", "Artboard", "shift+O"], ["crop-tool", "Crop Image", ""]],
    "|",
    [["pen", "Pen", "P"], ["curvature", "Curvature", ""], ["add-anchor", "Add Anchor Point", "+"], ["del-anchor", "Delete Anchor Point", "-"], ["anchor", "Anchor Point", "shift+C"]],
    [["rect", "Rectangle", "M"], ["rounded", "Rounded Rectangle", ""], ["ellipse", "Ellipse", "L"], ["polygon", "Polygon", ""], ["star", "Star", ""]],
    [["line", "Line", "\\"], ["arc", "Arc", ""], ["spiral", "Spiral", ""], ["rgrid", "Rectangular Grid", ""], ["pgrid", "Polar Grid", ""]],
    [["pencil", "Pencil", "N"], ["brush", "Brush", "B"], ["blob", "Blob Brush", "shift+B"]],
    [["type", "Text", "T"], ["typepath", "Type on a Path", ""]],
    [["eraser", "Eraser", "shift+E"], ["scissors", "Scissors", "C"], ["knife", "Knife", ""]],
    "|",
    [["rotate", "Rotate", "R"], ["reflect", "Reflect", "O"]],
    [["scale", "Scale", "S"], ["shear", "Shear", ""], ["distort", "Free Distort", ""], ["width", "Width", "shift+W"]],
    [["shapebuilder", "Shape Builder", "shift+M"]],
    [["eyedropper", "Eyedropper", "I"], ["measure", "Measure", ""]],
    [["gradient", "Gradient", "G"]],
    "|",
    [["hand", "Hand", "H"], ["zoom", "Zoom", "Z"]]
  ];
  const TOOL_INFO = Object.fromEntries(TOOL_GROUPS.filter(g => g !== "|").flat().map(([id, name, key]) => [id, { name, key }]));
  const TOOL_HINT = {
    select: "Click to select. Drag to move. Shift-drag a corner keeps proportions, Alt-drag copies.",
    direct: "Click a path to edit its anchor points. Drag points and handles. Alt-click a point to make it smooth or a corner.",
    pen: "Click to add corner points, drag to pull curves. Click the first point to close. Enter finishes an open path.",
    pencil: "Drag to draw a freehand line in the stroke colour.",
    brush: "Drag to paint a thick brush stroke in the stroke colour.",
    type: "Click to type a line of text, or drag to make a text box.",
    line: "Drag to draw a line. Shift keeps it straight or at 45°.",
    rect: "Drag to draw. Shift makes a square, Alt draws from the centre. Click for a 100 px square.",
    rounded: "Drag to draw a rounded rectangle. Shift makes a square.",
    ellipse: "Drag to draw. Shift makes a circle, Alt draws from the centre.",
    polygon: "Drag to draw a hexagon.", star: "Drag to draw a five-point star.",
    rotate: "Select something, then drag to rotate it around its centre. Shift snaps to 15°.",
    scale: "Select something, then drag away from or towards its centre to scale it.",
    eyedropper: "Click an object to copy its colours and text style onto what's selected.",
    gradient: "Click and drag across a selected object to fill it with a gradient.",
    artboard: "Click an artboard to select it, drag to move it with its artwork, or drag on the pasteboard to make a new one.",
    hand: "Drag to move around. Hold Space with any tool to pan.",
    lasso: "Drag around objects to select them.",
    "magic-wand": "Click an object to select everything with the same fill colour.",
    "crop-tool": "Select an image, then drag the handles to crop it. Press Enter or Esc when done.",
    curvature: "Click to place points: the curve flows through them. Alt-click makes a corner. Click the first point to close, Enter to finish.",
    "add-anchor": "Click a path to add an anchor point.",
    "del-anchor": "Click an anchor point to remove it.",
    anchor: "Click an anchor to switch it between smooth and corner. Drag from an anchor to pull out new handles.",
    arc: "Drag to draw an arc. Shift keeps it circular.",
    spiral: "Drag out from the centre to draw a spiral.",
    rgrid: "Drag to draw a grid of rows and columns.",
    pgrid: "Drag to draw a polar grid. Shift keeps it circular.",
    blob: "Paint filled shapes that merge with touching shapes of the same colour. [ and ] change the size.",
    typepath: "Click a path or shape to type along its outline.",
    eraser: "Drag across filled shapes to erase parts of them. [ and ] change the size.",
    scissors: "Click a path to cut it at that point.",
    knife: "Drag a line across filled shapes to slice them apart.",
    reflect: "Select something, then click to flip it across a vertical axis, or drag to set the axis angle. Alt keeps the original.",
    shear: "Select something, then drag sideways or up and down to slant it.",
    distort: "Select a shape or path, then drag its corner handles to distort it.",
    width: "Drag sideways on a stroke to make it wider or thinner at that point. Drag a dot again to change it.",
    shapebuilder: "Select overlapping shapes first. Click or drag across areas to merge them; Alt-click or Alt-drag removes areas.",
    measure: "Drag to measure the distance and angle between two points.",
    zoom: "Click to zoom in, Alt-click to zoom out."
  };
  const SIZES = [
    ["Instagram post", 1080, 1080], ["Instagram portrait", 1080, 1350], ["Story", 1080, 1920],
    ["Poster", 1240, 1754], ["Presentation", 1920, 1080], ["YouTube thumbnail", 1280, 720],
    ["Facebook ad", 1200, 628], ["Business card", 1050, 600], ["Logo", 1000, 1000]
  ];
  // Fonts: the Google Fonts list in js/canvas-fonts.js plus Georgia. family -> weights, family -> style
  const FONTS = { "Georgia": [400, 700] }, FONT_CAT = { "Georgia": "Serif" };
  Object.entries(window.DS_CANVAS_FONTS || {}).forEach(([cat, list]) => list.forEach(([name, w]) => {
    FONTS[name] = String(w).split("").map(d => d * 100); FONT_CAT[name] = cat;
  }));
  const FONT_NAMES = Object.keys(FONTS).sort((a, b) => a.localeCompare(b));
  const FONT_TABS = [["", "All"], ["Sans", "Sans"], ["Serif", "Serif"], ["Display", "Display"], ["Handwriting", "Script"], ["Mono", "Mono"]];
  const WEIGHT_NAMES = { 100: "Thin", 200: "Extra light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra bold", 900: "Black" };
  const PAIRS = [["Bebas Neue", 400, "Inter", 400], ["Playfair Display", 700, "Lora", 400], ["Archivo Black", 400, "Inter", 400],
    ["Syne", 800, "Space Grotesk", 400], ["DM Serif Display", 400, "Inter", 400], ["Caveat", 700, "Poppins", 400]];
  const pal = name => ((DS.palettes || []).find(p => p.name === name) || { colors: ["#0f0f0f", "#1f7aff", "#ffffff"] }).colors;
  const BASIC = ["#ffffff", "#e5e5ea", "#aeaeb2", "#636366", "#2c2c2e", "#000000", "#ff453a", "#ff9f0a", "#ffd60a", "#32d74b", "#64d2ff",
    "#1f7aff", "#5e5ce6", "#bf5af2", "#ff375f", "#ac8e68"];
  const GRADIENTS = [["#1f7aff", "#7c5cff"], ["#ff6b35", "#ee4266"], ["#ffd23f", "#ff6b35"], ["#00c7be", "#1f7aff"], ["#ffffff", "#000000"], ["#f72585", "#4361ee"]];
  const BLENDS = [["source-over", "Normal"], ["multiply", "Multiply"], ["screen", "Screen"], ["overlay", "Overlay"], ["darken", "Darken"], ["lighten", "Lighten"],
    ["color-dodge", "Colour Dodge"], ["color-burn", "Colour Burn"], ["difference", "Difference"], ["hue", "Hue"], ["saturation", "Saturation"], ["color", "Colour"], ["luminosity", "Luminosity"]];
  const BRIEFS = [
    { title: "Coffee shop opening", client: "Bean There", size: 0, palette: "Coffee House",
      task: "An Instagram post announcing the grand opening of Bean There, a small neighbourhood coffee shop. Saturday, 8 AM.",
      tip: "Make the opening date impossible to miss." },
    { title: "Jazz night poster", client: "The Blue Room", size: 3, palette: "Midnight Neon",
      task: "A poster for Thursday Jazz Night at The Blue Room. 8 PM, free entry.",
      tip: "One big headline, then the details in a smaller, quieter size." },
    { title: "Fitness app launch", client: "Pulse", size: 2, palette: "Citrus Pop",
      task: "A story for the launch of Pulse, a 10-minute workout app. Add a clear call to action.",
      tip: "Keep the key text away from the top and bottom edges of a story." },
    { title: "Bakery business card", client: "Crumb & Co", size: 7, palette: "Peach Fuzz",
      task: "A business card for Crumb & Co, a family bakery. Name, phone and address.",
      tip: "Leave space around the edges. Cards get trimmed when printed." },
    { title: "YouTube thumbnail", client: "Design Tips Weekly", size: 5, palette: "Black & Amber",
      task: "A thumbnail for a video called \"5 design mistakes beginners make\".",
      tip: "Use 3 to 5 words, big enough to read on a phone." },
    { title: "Plant shop logo", client: "Leaf & Co", size: 8, palette: "Forest Floor",
      task: "A simple logo for Leaf & Co, a small plant shop.",
      tip: "Test it small: it should still read when it's tiny." },
    { title: "Sneaker sale ad", client: "Stride", size: 6, palette: "Miami Vice",
      task: "A Facebook ad for 40% off all sneakers this weekend only.",
      tip: "Lead with the number. 40% is the hook." },
    { title: "Book cover", client: "The Quiet Ocean", size: 3, palette: "Ocean Depths",
      task: "A cover for a novel called The Quiet Ocean by M. Rivers.",
      tip: "The title should still read as a small thumbnail in a shop." },
    { title: "Taco truck menu", client: "Loco Tacos", size: 3, palette: "Chilli Market",
      task: "A menu with five tacos and their prices for the Loco Tacos food truck.",
      tip: "Line the prices up on one edge so they're easy to scan." },
    { title: "Podcast cover", client: "Side Project", size: 0, palette: "Ultra Violet",
      task: "Cover art for Side Project, a podcast about building things after work.",
      tip: "Podcast apps show covers tiny. Keep it to the name and one shape." },
    { title: "Wedding invitation", client: "Ama & Leo", size: 3, palette: "Dusty Rose",
      task: "An invitation to the wedding of Ama & Leo, 14 June, Cape Town.",
      tip: "Pair one elegant serif with one simple sans." },
    { title: "Event ticket", client: "Neon Nights", size: 6, palette: "Tokyo Night",
      task: "A ticket for Neon Nights, a rooftop DJ party. Date, time, venue, seat.",
      tip: "Group the details so each one is easy to find." }
  ];

  /* =====================================================================
     Main menu (behind the logo) and its shortcuts
     ===================================================================== */
  // [label, shortcut, action, check?] · "-" separator · [label, [submenu]]
  const MENUS = [
    ["File", [["New Design", "mod+N", "new"], ["Your Designs", "", "home"], ["Open…", "mod+O", "open"], "-", ["Save", "mod+S", "save"], ["Save As Drafty Labs File…", "mod+shift+S", "save-file"], "-",
      ["Place Image…", "mod+shift+P", "place"], ["Insert QR Code…", "", "qr"], "-",
      ["Export…", "mod+shift+E", "export"], ["Export All Artboards (PNG)", "", "export-all"], ["Copy as PNG", "mod+shift+C", "copy-png"], ["Copy SVG Code", "", "copy-svg"], "-",
      ["Document Setup…", "mod+alt+P", "doc-setup"], ["Preflight", "", "print-panel:pre"]]],
    ["Edit", [["Undo", "mod+Z", "undo"], ["Redo", "mod+shift+Z", "redo"], "-", ["Cut", "mod+X", "cut"], ["Copy", "mod+C", "copy"], ["Paste", "mod+V", "paste"],
      ["Paste in Place", "mod+shift+V", "paste-in-place"], ["Paste in Front", "mod+F", "paste-front"], ["Paste in Back", "mod+B", "paste-back"], ["Duplicate", "mod+D", "duplicate"], ["Delete", "Del", "delete"], "-",
      ["Select All", "mod+A", "select-all"], ["Deselect", "mod+shift+A", "deselect"], ["Select Inverse", "", "select-inverse"], ["Global Swatches…", "", "sw-edit"],
      ["Select Same", [["Fill & Stroke", "", "same:look"], ["Fill Colour", "", "same:fill"], ["Stroke Colour", "", "same:stroke"], ["Stroke Weight", "", "same:strokeWidth"], ["Opacity", "", "same:opacity"], ["Font", "", "same:font"], ["Object Type", "", "same:type"]]], "-",
      ["Preferences…", "mod+,", "prefs"]]],
    ["Object", [["Transform", [["Transform Again", "mod+D", "transform-again"], ["Transform Each…", "mod+alt+shift+D", "transform-each"], "-", ["Flip Horizontal", "shift+H", "flip-h"], ["Flip Vertical", "shift+V", "flip-v"], ["Reset Rotation", "", "reset-rot"], ["Reset Size", "", "reset-scale"], ["Lock Proportions", "", "ratio"]]],
      ["Arrange", [["Bring to Front", "mod+shift+]", "front"], ["Bring Forward", "mod+]", "forward"], ["Send Backward", "mod+[", "backward"], ["Send to Back", "mod+shift+[", "back"]]],
      ["Align", [["Left", "", "align:left"], ["Horizontal Centre", "", "align:center"], ["Right", "", "align:right"], ["Top", "", "align:top"], ["Vertical Centre", "", "align:middle"], ["Bottom", "", "align:bottom"], "-", ["Distribute Horizontally", "", "dist:h"], ["Distribute Vertically", "", "dist:v"], "-", ["Align to Artboard", "", "toggle:alignAB", "alignAB"]]],
      ["Combine Shapes", [["Union", "", "bool:unite"], ["Subtract", "", "bool:subtract"], ["Intersect", "", "bool:intersect"], ["Exclude", "", "bool:exclude"], "-", ["Divide", "", "divide"], ["Minus Back", "", "minus-back"]]],
      ["Path", [["Join", "mod+J", "join"], ["Simplify", "", "simplify"], "-", ["Offset Path…", "", "offset-path"], ["Outline Stroke", "", "outline-stroke"], ["Width Profile", [["Uniform", "", "profile:uniform"], ["Taper End", "", "profile:taper-end"], ["Taper Start", "", "profile:taper-start"], ["Taper Both Ends", "", "profile:taper-both"], ["Bulge", "", "profile:bulge"], ["Pinch", "", "profile:pinch"], ["Brush", "", "profile:brush"]]], "-", ["Add Anchor Points", "", "tool:add-anchor"], ["Cut at Point", "", "tool:scissors"]]],
      ["Blend", [["Make Blend…", "mod+alt+B", "blend"]]],
      ["Crop Image", "", "crop-image"], ["Image Trace…", "", "trace"],
      "-", ["Group", "mod+G", "group"], ["Ungroup", "mod+shift+G", "ungroup"], ["Edit Inside Group", "", "iso"], ["Make Clipping Mask", "mod+7", "mask"], ["Release Clipping Mask", "mod+alt+7", "unmask"], "-",
      ["Text Wrap", [["Make", "", "wrap-make"], ["Release", "", "wrap-release"]]], ["Symbols", [["New Symbol", "F8", "sym-new"], ["Symbols Panel…", "", "symbols"], ["Edit Symbol", "", "iso"], ["Break Link to Symbol", "", "sym-break"]]], ["Repeat Grid…", "", "repeat"], ["Recolour Artwork…", "", "recolor"], ["Gradient Mesh", [["Create Gradient Mesh", "", "mesh-make"], ["Edit Mesh Points", "", "mesh-edit"], ["Release Mesh", "", "mesh-release"]]], ["Perspective", [["Attach to Left Plane…", "", "persp-attach:l"], ["Attach to Right Plane…", "", "persp-attach:r"], "-", ["Show Perspective Grid", "", "toggle:persp", "persp"]]], ["Pattern", [["Make Pattern…", "", "pattern-make"]]], ["Expand to Editable Path", "", "expand"], "-",
      ["Lock Selection", "mod+2", "lock"], ["Unlock All", "mod+alt+2", "unlock-all"], ["Hide Selection", "mod+3", "hide"], ["Show All", "mod+alt+3", "show-all"], "-",
      ["Artboards", [["New Artboard", "", "ab-new"], ["Duplicate Artboard", "", "ab-dup"], ["Fit to Artwork Bounds", "", "ab-fit"], ["Delete Artboard", "", "ab-delete"]]]]],
    ["Text", [["Change Case", [["UPPERCASE", "", "case:upper"], ["lowercase", "", "case:lower"], ["Title Case", "", "case:title"], ["Sentence case", "", "case:sentence"]]],
      ["Paragraph", [["Align Left", "", "talign:left"], ["Align Centre", "", "talign:center"], ["Align Right", "", "talign:right"], ["Justify", "", "talign:justify"]]], "-",
      ["Area Type", "", "area-type"], ["Point Type", "", "point-type"], ["Create Outlines", "mod+shift+O", "outline-text"], "-",
      ["Threaded Text", [["Create", "", "thread-make"], ["Add Linked Box", "", "thread-add"], ["Release Selection", "", "thread-release"], ["Remove Threading", "", "thread-remove"]]], ["Glyphs", "", "glyphs"], ["Fill With Placeholder Text", "", "lorem"], ["Font Pairs", "", "assets:text"]]],
    ["Effect", [["Drop Shadow", "", "fx:shadow"], ["Remove Drop Shadow", "", "fx:noshadow"], "-",
      ["Warp", [["Arc…", "", "warp:arc"], ["Arc Lower…", "", "warp:arc-lower"], ["Arc Upper…", "", "warp:arc-upper"], ["Bulge…", "", "warp:bulge"], ["Flag…", "", "warp:flag"], ["Wave…", "", "warp:wave"], ["Rise…", "", "warp:rise"], ["Squeeze…", "", "warp:squeeze"], ["Inflate…", "", "warp:inflate"], ["Twist…", "", "warp:twist"]]],
      ["Distort & Transform", [["Pucker & Bloat…", "", "fxp:pucker"], ["Roughen…", "", "fxp:roughen"], ["Zig Zag…", "", "fxp:zigzag"], ["Perspective…", "", "fxp:perspective"], ["Transform Each…", "", "transform-each"]]],
      ["Stylize", [["Round Corners…", "", "fxp:round-corners"], ["Inner Glow…", "", "glow:innerGlow"], ["Outer Glow…", "", "glow:outerGlow"], ["Feather…", "", "glow:feather"], "-", ["Clear Glow & Feather", "", "fx-clear"]]], "-",
      ["Image", [["Black and White", "", "fx:gray"], ["Sepia", "", "fx:sepia"], ["Invert", "", "fx:invert"], ["Blur", "", "fx:blur"], ["Clear Image Effects", "", "fx:clear"]]]]],
    ["View", [["Zoom In", "mod+=", "zoom-in"], ["Zoom Out", "mod+-", "zoom-out"], ["Zoom to Fit", "shift+1", "fit-all"], ["Zoom to Artboard", "shift+2", "fit"], ["Zoom to Selection", "shift+3", "fit-sel"], ["Actual Size", "mod+1", "actual"], "-",
      ["Preview", "mod+enter", "present"], ["Hide Interface", "mod+\\", "toggle:ui", "hideUI"], "-",
      ["Rulers", "shift+R", "toggle:rulers", "rulers"], ["Guides", "mod+;", "toggle:guides", "guides"], ["Lock Guides", "mod+alt+;", "toggle:lockGuides", "lockGuides"], ["Clear Guides", "", "clear-guides"], "-",
      ["Perspective Grid", "", "toggle:persp", "persp"], ["Grid", "mod+'", "toggle:grid", "grid"], ["Snap to Grid", "mod+shift+'", "toggle:snapGrid", "snapGrid"], ["Smart Guides", "mod+U", "toggle:smart", "smart"], ["Snap to Whole Pixels", "", "toggle:pixel", "pixel"], "-",
      ["Proof Colors", "", "toggle:proof", "proof"], ["Overprint Preview", "", "toggle:overprint", "overprint"], ["Separations Preview", "", "print-panel:sep"], ["Show Bleed", "", "toggle:bleed", "bleed"], "-",
      ["Units", [["Pixels", "", "units:px", "unit:px"], ["Points", "", "units:pt", "unit:pt"], ["Millimetres", "", "units:mm", "unit:mm"], ["Centimetres", "", "units:cm", "unit:cm"], ["Inches", "", "units:in", "unit:in"]]], "-", ["Minimap", "", "toggle:mini", "mini"], ["Artboard Names", "", "toggle:names", "names"], ["Light Interface", "", "toggle:light", "light"]]],
    ["Help", [["Command Palette", "mod+K", "palette"], ["Keyboard Shortcuts", "mod+/", "shortcuts"], "-", ["Design Basics course", "", "learn"], ["About Playground", "", "about"]]]
  ];

  /* =====================================================================
     Markup
     ===================================================================== */
  const dockBtn = g => {
    const [id, name, key] = g[0];
    return `<span class="cx-tool-wrap"><button type="button" class="cx-tool" data-tool="${id}" data-group='${JSON.stringify(g.map(t => t[0]))}' aria-label="${name}" data-tip="${name}${key ? ` · ${keyLabel(key)}` : ""}">${ui(id)}</button>${g.length > 1 ? `<button type="button" class="cx-tool-more" data-more aria-label="More tools">${ui("up")}</button>` : ""}</span>`;
  };
  root.innerHTML = `
    <header class="cx-top">
      <div class="cx-bar">
        <div class="cx-top-l">
          <button type="button" class="cx-brand" data-act="main-menu" aria-haspopup="true" aria-label="Main menu">${MARK_SVG}</button>
          <nav class="cx-mbar" data-mbar aria-label="Menu">${MENUS.map(([m], i) => `<button type="button" data-act="menu:${i}" aria-haspopup="true">${m}</button>`).join("")}</nav>
          <div class="cx-doctabs" data-doctabs role="tablist" aria-label="Open designs"></div>
        </div>
        <div class="cx-top-c">
          <input class="cx-docname" data-name value="" aria-label="Design name" spellcheck="false" maxlength="60">
          <span class="cx-saved" data-saved><i></i><em></em></span>
        </div>
        <div class="cx-top-r">
          <button type="button" class="cx-wsbtn" data-act="ws-menu" aria-haspopup="true" aria-label="Workspace" data-tip="Workspace">${ui("panels")}<span data-wsname></span>${ui("chev")}</button>
          <button type="button" class="cx-search" data-act="palette" aria-label="Command palette" data-tip="Command palette · ${keyLabel("mod+K")}">${ui("command")}<span>Search commands, layers, fonts</span><kbd>${keyLabel("mod+K")}</kbd></button>
          <span class="cx-pair2"><button type="button" class="cx-ico" data-act="undo" aria-label="Undo" data-tip="Undo · ${keyLabel("mod+Z")}">${ui("undo")}</button><button type="button" class="cx-ico" data-act="redo" aria-label="Redo" data-tip="Redo · ${keyLabel("mod+shift+Z")}">${ui("redo")}</button></span>
          <button type="button" class="cx-ico" data-act="present" aria-label="Preview" data-tip="Preview · ${keyLabel("mod+enter")}">${ui("play")}</button>
          <button type="button" class="cx-primary" data-act="export">${ui("export")}<span>Export</span></button>
        </div>
      </div>
      <div class="cx-ctrl" data-ctrl aria-label="Control bar"></div>
    </header>
    <div class="cx-body" data-body>
      <div class="cx-stage" data-stage><canvas></canvas></div>
      <canvas class="cx-ruler h" data-ruler="h" aria-hidden="true"></canvas>
      <canvas class="cx-ruler v" data-ruler="v" aria-hidden="true"></canvas>
      <span class="cx-corner" aria-hidden="true"></span>
      <aside class="cx-panel cx-left" data-left>
        <div class="cx-tabs" data-ltabs></div>
        <div class="cx-panel-body" data-lbody></div>
      </aside>
      <aside class="cx-panel cx-right" data-right>
        <div class="cx-insp-head" data-ihead></div>
        <div class="cx-panel-body" data-rbody></div>
      </aside>
      <div class="cx-split" data-split role="separator" aria-orientation="horizontal" aria-label="Resize panels"></div>
      <nav class="cx-dock" data-dock aria-label="Tools">
        <button type="button" class="cx-tool cx-alltools" data-act="all-tools" aria-label="All tools" data-tip="All tools">${ui("grid")}<span>All</span></button><span class="cx-dock-sep cx-alltools-sep"></span>
        ${TOOL_GROUPS.map(g => (g === "|" ? `<span class="cx-dock-sep"></span>` : dockBtn(g))).join("")}
        <span class="cx-dock-sep"></span>
        <div class="cx-paint" data-paint data-cp-side data-tip="Fill and stroke · X switches">
          <label class="cx-paint-s"><input type="color" data-paintin="stroke" aria-label="Stroke colour"></label>
          <label class="cx-paint-f"><input type="color" data-paintin="fill" aria-label="Fill colour"></label>
        </div>
        <button type="button" class="cx-tool" data-act="place" aria-label="Place image" data-tip="Place image · ${keyLabel("mod+shift+P")}">${ui("image")}</button>
      </nav>
      <footer class="cx-status" data-status>
        <div class="cx-navcard" data-navcard>
          <div class="cx-miniwrap"><div class="cx-navhead"><b>Navigator</b><span data-navz data-no-i18n></span></div><canvas class="cx-minimap" data-mini aria-label="Minimap"></canvas></div>
          <div class="cx-zoomrow">
            <button type="button" data-act="zoom-out" aria-label="Zoom out" data-tip="Zoom out · ${keyLabel("mod+-")}">${ui("minus")}</button>
            <button type="button" class="cx-zoomval" data-act="zoom-menu" data-zoomval aria-label="Zoom presets">100%</button>
            <button type="button" data-act="zoom-in" aria-label="Zoom in" data-tip="Zoom in · ${keyLabel("mod+=")}">${ui("plus")}</button>
            <button type="button" data-act="fit" aria-label="Zoom to artboard" data-tip="Zoom to artboard · ${keyLabel("shift+2")}">${ui("fit")}</button>
          </div>
        </div>
        <span class="cx-st-sep"></span>
        <button type="button" class="cx-st-arrow" data-act="ab-prev" aria-label="Previous artboard" data-tip="Previous artboard">${ui("left")}</button>
        <button type="button" class="cx-abchip" data-act="ab-menu" aria-haspopup="true" aria-label="Artboards"><span data-abchip></span>${ui("chev")}</button>
        <button type="button" class="cx-st-arrow" data-act="ab-next" aria-label="Next artboard" data-tip="Next artboard">${ui("right")}</button>
        <span class="cx-st-sep"></span>
        <span class="cx-hint" data-hint></span>
        <span class="cx-st-xy" data-xy data-no-i18n></span>
        <span class="cx-st-info" data-stinfo>
          <span class="cx-st-sep"></span><button type="button" class="cx-st-btn" data-act="doc-setup" data-stmode data-tip="Document Setup"></button>
          <span class="cx-st-sep"></span><button type="button" class="cx-st-btn" data-act="toggle:proof" data-stproof data-tip="Proof Colors"></button>
          <span class="cx-st-sep"></span><span class="cx-st-perf" data-stperf data-no-i18n></span>
          <span class="cx-st-sep"></span><span class="cx-st-saved" data-stsaved><i></i><em></em></span>
        </span>
      </footer>
      <div class="cx-measure" data-measure data-no-i18n hidden></div>
      <div class="cx-drop" data-drop><span>${ui("upload")}Drop images to place them</span></div>
      <div class="cx-toast" data-toast role="status"></div>
      <div class="cx-present-bar" data-presentbar><button type="button" data-act="ab-prev" aria-label="Previous artboard">${ui("left")}</button><span data-presentlabel data-no-i18n></span><button type="button" data-act="ab-next" aria-label="Next artboard">${ui("right")}</button><button type="button" data-act="present" aria-label="Close preview">${ui("close")}</button></div>
      <button type="button" class="cx-mobpanel" data-act="toggle-sheet" aria-label="Panels" data-tip="Panels">${ui("panels")}</button>
    </div>
    <div class="cx-menu" data-menupop hidden role="menu"></div>
    <div class="cx-modal" data-modal hidden><div class="cx-dialog" role="dialog" aria-modal="true" data-dialog></div></div>
    <div class="cx-palette" data-palette hidden><div class="cx-palette-box" role="dialog" aria-label="Command palette">
      <label class="cx-palette-in">${ui("command")}<input data-pq placeholder="Type a command, tool, icon, font or template…" aria-label="Search" spellcheck="false" autocomplete="off"><kbd>Esc</kbd></label>
      <div class="cx-palette-list" data-plist role="listbox"></div>
    </div></div>
    <input type="file" accept="image/*" multiple hidden data-file-img>
    <input type="file" accept="image/*" hidden data-file-replace>
    <input type="file" accept=".dlabs,.json,.svg,.pdf,.ai,.eps,application/json,image/svg+xml,application/pdf,application/postscript" hidden data-file-json>`;

  const stage = $("[data-stage]", root), body = $("[data-body]", root);
  const leftP = $("[data-left]", root), rightP = $("[data-right]", root), lBody = $("[data-lbody]", root), rBody = $("[data-rbody]", root);
  const lTabs = $("[data-ltabs]", root), iHead = $("[data-ihead]", root), dock = $("[data-dock]", root), ctrl = $("[data-ctrl]", root), mbar = $("[data-mbar]", root);
  const menuPop = $("[data-menupop]", root), modal = $("[data-modal]", root), dialog = $("[data-dialog]", root);
  const paletteEl = $("[data-palette]", root), pq = $("[data-pq]", root), plist = $("[data-plist]", root);
  const measureEl = $("[data-measure]", root), toastEl = $("[data-toast]", root), hintEl = $("[data-hint]", root);
  const nameIn = $("[data-name]", root), savedEl = $("[data-saved]", root), mini = $("[data-mini]", root);
  const rulerH = $("[data-ruler=h]", root), rulerV = $("[data-ruler=v]", root);

  /* =====================================================================
     Fabric setup
     ===================================================================== */
  // Handles, guides and marquees use the site's signature colour (Settings > Appearance), blue by default
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--ac").trim() || "#1f7aff";
  const tint = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16}, ${n >> 8 & 255}, ${n & 255}, ${a})`; };
  let UIC = accent();
  F.Object.prototype.set({
    transparentCorners: false, cornerColor: "#ffffff", cornerStrokeColor: UIC, borderColor: UIC,
    cornerSize: 7, cornerStyle: "rect", borderScaleFactor: 1, padding: 0, borderOpacityWhenMoving: .6
  });
  F.IText.prototype.set({ editingBorderColor: UIC, cursorColor: UIC, selectionColor: tint(UIC, .3) });
  // The selection handles: rounded-square corners, slim pills on the edges that follow the shape when it turns,
  // and a blue knob with a turn arrow for rotating. They draw at the same size at any zoom.
  (() => {
    const rad = F.util.degreesToRadians;
    F.Object.prototype.set({ cornerSize: 12, touchCornerSize: 28, borderScaleFactor: 1.25 });
    const lift = ctx => { ctx.shadowColor = "rgba(16, 24, 40, .2)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1; };
    const chip = (ctx, l, t, angle, w, h, r) => {
      ctx.save(); ctx.translate(l, t); ctx.rotate(angle); lift(ctx);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.fill();
      ctx.shadowColor = "transparent"; ctx.strokeStyle = UIC; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    };
    const corner = (ctx, l, t, s, o) => chip(ctx, l, t, rad(o.angle || 0), 10, 10, 3);
    const edge = sideways => (ctx, l, t, s, o) => chip(ctx, l, t, rad(o.angle || 0) + (sideways ? Math.PI / 2 : 0), 16, 6, 3);
    const turn = (ctx, l, t) => {
      ctx.save(); lift(ctx); ctx.shadowBlur = 5; ctx.fillStyle = UIC; ctx.beginPath(); ctx.arc(l, t, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      // a circular arrow, white
      const r = 3.9, a = -Math.PI * .15, ex = l + r * Math.cos(a), ey = t + r * Math.sin(a);
      ctx.save(); ctx.strokeStyle = ctx.fillStyle = "#fff"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(l, t, r, a, Math.PI * 1.35); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + 2.6, ey - .4); ctx.lineTo(ex - .6, ey - 2.8); ctx.lineTo(ex - .9, ey + 1.6); ctx.closePath(); ctx.fill(); ctx.restore();
    };
    // ordinary objects and text boxes keep separate sets of controls (a text box's side handles change its width)
    [F.Object.prototype.controls, F.Textbox && F.Textbox.prototype.controls].filter(Boolean).forEach(C => {
      ["tl", "tr", "bl", "br"].forEach(k => { if (C[k]) C[k].render = corner; });
      ["mt", "mb"].forEach(k => { if (C[k]) C[k].render = edge(false); });
      ["ml", "mr"].forEach(k => { if (C[k]) C[k].render = edge(true); });
      if (C.mtr) Object.assign(C.mtr, { render: turn, withConnection: true, offsetY: -30, sizeX: 20, sizeY: 20 });
    });
  })();
  if (F.Canvas2dFilterBackend) F.filterBackend = new F.Canvas2dFilterBackend();
  const PROPS = ["mesh", "name", "locked", "kind", "kindRadius", "anchors", "closed", "hasControls", "lockMovementX", "lockMovementY", "lockScalingX", "lockScalingY", "lockRotation", "maskShape", "lockRatio", "strokeAlign", "arrowStart", "arrowEnd", "textWrap", "wrapOffset", "fillSw", "strokeSw", "innerGlow", "outerGlow", "feather", "symbolId", "widthPts", "paints", "opFill", "opStroke", "otf", "tid", "tnext", "frameH", "tsep", "tover"];
  const cv = new F.Canvas($("canvas", stage), {
    preserveObjectStacking: true, stopContextMenu: true, fireRightClick: true, uniformScaling: false, uniScaleKey: "shiftKey",
    selectionColor: tint(UIC, .07), selectionBorderColor: UIC, selectionLineWidth: 1, targetFindTolerance: 4
  });
  document.addEventListener("ds-pref", e => {
    if (e.detail.name !== "accent") return;
    UIC = accent();
    F.Object.prototype.set({ cornerStrokeColor: UIC, borderColor: UIC });
    F.IText.prototype.set({ editingBorderColor: UIC, cursorColor: UIC, selectionColor: tint(UIC, .3) });
    cv.selectionColor = tint(UIC, .07); cv.selectionBorderColor = UIC; cv.requestRenderAll();
  });

  /* Corner handles keep proportions on touch screens (there is no Shift key there) and on anything whose
     proportions are locked; Shift flips that, as before. Side handles still stretch one way. */
  const ratioLocked = o => !!o && (o.type === "activeSelection" ? o.getObjects().every(x => x.lockRatio) : !!o.lockRatio);
  cv.on("mouse:down:before", e => {
    const ev = e.e || {}, touch = ev.pointerType === "touch" || /^touch/.test(ev.type || "");
    cv.uniformScaling = touch || ratioLocked(cv.getActiveObject());
  });
  cv.on("mouse:up", () => { cv.uniformScaling = false; });

  if (/[?&]cxdebug\b/.test(location.search)) window.__cx = { cv, act: (...x) => act(...x), apply: (...x) => apply(...x), get doc() { return doc; }, get hist() { return hist; }, snap: () => snapshot(), load: s => restore(s), get iso() { return iso; }, get keyObj() { return keyObj; }, get lastTx() { return lastTx; }, addText: k => addText(k) };
  // Rotate, Scale, Reflect and Shear work on what's already selected: a click must not drop it
  const keepSelection = cv._shouldClearSelection.bind(cv);
  cv._shouldClearSelection = (e, target) => (["rotate", "scale", "reflect", "shear"].includes(tool) ? false : keepSelection(e, target));

  /* ---------- Document state ---------- */
  const GUIDE = "#24c1ff", SMART = "#ff4fd8";
  // the desktop workspace's own typeface (also drawn on the canvas: rulers and artboard names)
  const PRO_FONT = '"Encode Sans Condensed", Inter, system-ui, sans-serif';
  const doc = { name: tr("Untitled design"), artboards: [], active: 0, guides: { v: [], h: [] } };
  const view = { alignAB: false, rulers: true, smart: true, guides: true, lockGuides: false, grid: false, snapGrid: false, pixel: true, names: true, mini: true, light: false, hideUI: false, bleed: true, proof: false, overprint: false, persp: false };
  const prefs = { nudge: 1, scaleStrokes: false, gridSize: 20, brush: 24, units: "px", engine: true, gpu: true };
  // sizes can show in px, pt, mm, cm or inches (72 per inch, like Illustrator)
  const UNITS = { px: 1, pt: 1, mm: 25.4 / 72, cm: 2.54 / 72, in: 1 / 72 };
  const UNIT_KEYS = new Set(["x", "y", "w", "h", "rx", "ab-w", "ab-h", "ab-x", "ab-y"]);
  const uf = () => UNITS[prefs.units] || 1;
  let swLink = null, fxLive = null, fxGlow = null, traceLive = null;
  const DEFAULT_PAINT = { fill: "#1f7aff", stroke: null, strokeWidth: 2 };
  const paint = Object.assign({ focus: "fill" }, DEFAULT_PAINT);
  const charState = { family: "Inter", weight: 600, size: 64 };
  let tool = "select", brief = null, abSelected = -1, present = false;
  const ab = () => doc.artboards[doc.active] || doc.artboards[0];
  const newArtboard = (w, h, x = 0, y = 0, bg = "#ffffff") => ({ name: `${tr("Artboard")} ${doc.artboards.length + 1}`, x, y, w, h, bg });
  const unit = () => { const a = ab(); return a ? Math.min(a.w, a.h) / 1080 : 1; };
  try { Object.assign(view, JSON.parse(localStorage.getItem("ds-canvas-view2") || "{}")); Object.assign(prefs, JSON.parse(localStorage.getItem("ds-canvas-prefs") || "{}")); } catch (e) { /* defaults */ }
  view.hideUI = false;
  // the editor follows the site's Light / Dark / Device setting, and its own Light interface switch changes that setting
  const siteLight = () => { const t = document.documentElement.dataset.theme; return t ? t !== "dark" : !matchMedia("(prefers-color-scheme: dark)").matches; };
  view.light = siteLight();
  const syncSiteTheme = () => {
    if (!!view.light === siteLight()) return;
    const t = view.light ? "light" : "dark";
    try { localStorage.setItem("ds-theme", t); } catch (e) { /* private mode */ }
    document.documentElement.dataset.theme = t;
  };
  const saveView = () => { try { localStorage.setItem("ds-canvas-view2", JSON.stringify(Object.assign({}, view, { hideUI: false }))); localStorage.setItem("ds-canvas-prefs", JSON.stringify(prefs)); } catch (e) { /* private mode */ } };
  const applyViewClasses = () => {
    syncSiteTheme();
    root.classList.toggle("has-rulers", !!view.rulers);
    root.classList.toggle("is-light", !!view.light);
    // the browser's own bar (and an installed app's status bar) matches the editor's top bar
    document.documentElement.classList.toggle("pg-light", !!view.light);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute("content", view.light ? "#ececec" : "#252525");
    root.classList.toggle("no-mini", !view.mini);
    root.classList.toggle("hide-ui", !!view.hideUI);
    root.classList.toggle("is-present", present);
    // the pasteboard colour comes from the theme (--x-paste in style.css)
    pasteCol = getComputedStyle(root).getPropertyValue("--x-paste").trim() || (view.light ? "#d9d9d9" : "#1b1b1b");
  };
  let pasteCol = "";
  applyViewClasses();
  const pasteColour = () => pasteCol;

  /* =====================================================================
     Pasteboard, artboards, grid (drawn under the artwork)
     ===================================================================== */
  const exporting = () => !cv.interactive;
  let exportBg = true, exportBleed = 0;
  cv._renderBackground = function (ctx) {
    const v = this.viewportTransform;
    if (!exporting()) {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = present ? "#000000" : pasteColour(); ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
    ctx.save();
    ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
    doc.artboards.forEach((a, i) => {
      if (exporting() && !exportBg) return;
      if (present && i !== doc.active) return;
      // a tight, crisp shadow, like a sheet of paper on the desk
      if (!exporting()) { ctx.shadowColor = view.light ? "rgba(0,0,0,.22)" : "rgba(0,0,0,.6)"; ctx.shadowBlur = 4 * (window.devicePixelRatio || 1); ctx.shadowOffsetY = 1 * (window.devicePixelRatio || 1); }
      ctx.fillStyle = a.bg || "#ffffff";
      const eb = exporting() ? exportBleed : 0;
      ctx.fillRect(a.x - eb, a.y - eb, a.w + 2 * eb, a.h + 2 * eb);
      ctx.shadowColor = "transparent";
    });
    if (view.grid && !exporting() && !present) {
      const g = prefs.gridSize, z = v[0];
      if (g * z >= 5) {
        ctx.lineWidth = 1 / z;
        doc.artboards.forEach(a => {
          ctx.save(); ctx.beginPath(); ctx.rect(a.x, a.y, a.w, a.h); ctx.clip();
          for (let x = a.x, i = 0; x <= a.x + a.w; x += g, i++) { ctx.strokeStyle = i % 5 ? tint(UIC, .08) : tint(UIC, .18); ctx.beginPath(); ctx.moveTo(x, a.y); ctx.lineTo(x, a.y + a.h); ctx.stroke(); }
          for (let y = a.y, i = 0; y <= a.y + a.h; y += g, i++) { ctx.strokeStyle = i % 5 ? tint(UIC, .08) : tint(UIC, .18); ctx.beginPath(); ctx.moveTo(a.x, y); ctx.lineTo(a.x + a.w, y); ctx.stroke(); }
          ctx.restore();
        });
      }
    }
    ctx.restore();
  };
  // Artboard names, guides and point handles over the artwork (main layer only)
  cv.on("after:render", ({ ctx }) => {
    if (exporting() || ctx !== cv.contextContainer) return;
    const v = cv.viewportTransform, z = v[0];
    if (present) {
      // in preview, hide whatever sits outside the artboard
      const a = ab();
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const d = window.devicePixelRatio || 1, x = (v[4] + a.x * z) * d, y = (v[5] + a.y * z) * d, w = a.w * z * d, h = a.h * z * d;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, ctx.canvas.width, y); ctx.fillRect(0, y + h, ctx.canvas.width, ctx.canvas.height); ctx.fillRect(0, y, x, h); ctx.fillRect(x + w, y, ctx.canvas.width, h);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
    doc.artboards.forEach((a, i) => {
      const on = i === doc.active, sel = tool === "artboard" && i === abSelected;
      // a hairline round every artboard, on screen only: black for the one being edited, grey for the rest
      ctx.lineWidth = 1 / z; ctx.strokeStyle = on || sel ? "#000000" : "#a1a1a6";
      ctx.strokeRect(a.x - .5 / z, a.y - .5 / z, a.w + 1 / z, a.h + 1 / z);
      if (doc.bleed > 0 && view.bleed !== false) {
        ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = "rgba(255,70,70,.9)"; ctx.lineWidth = 1 / z;
        ctx.strokeRect(a.x - doc.bleed, a.y - doc.bleed, a.w + 2 * doc.bleed, a.h + 2 * doc.bleed);
        if (doc.slug > 0) { ctx.setLineDash([4 / z, 3 / z]); ctx.strokeStyle = "rgba(60,140,255,.75)"; const sg = doc.bleed + doc.slug; ctx.strokeRect(a.x - sg, a.y - sg, a.w + 2 * sg, a.h + 2 * sg); }
        ctx.restore();
      }
      if (view.names) {
        ctx.font = `${on ? 600 : 500} ${(innerWidth >= 900 ? 12.5 : 11.5) / z}px ${innerWidth >= 900 ? PRO_FONT : "Inter, system-ui, sans-serif"}`;
        ctx.fillStyle = sel ? UIC : on ? (view.light ? "#1d1d1f" : "#f2f2f7") : "#8e8e93";
        ctx.fillText(a.name, a.x, a.y - 8 / z);
        const nameW = ctx.measureText(a.name).width;
        ctx.fillStyle = view.light ? "#aeaeb2" : "#636366";
        ctx.font = `500 ${(innerWidth >= 900 ? 12 : 11) / z}px ${innerWidth >= 900 ? PRO_FONT : "Inter, system-ui, sans-serif"}`;
        ctx.fillText(`${a.w} × ${a.h}`, a.x + nameW + 8 / z, a.y - 8 / z);
      }
    });
    const co = tool === "crop-tool" && cv.getActiveObject();
    if (co && co.type === "image" && !exporting()) {
      ctx.save();
      const m = co.calcTransformMatrix();
      ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.globalAlpha = .28;
      ctx.drawImage(co.getElement(), -co.width / 2 - (co.cropX || 0), -co.height / 2 - (co.cropY || 0));
      ctx.restore();
    }
    if (view.guides) {
      ctx.strokeStyle = GUIDE; ctx.lineWidth = 1 / z;
      const inv = F.util.invertTransform(v), tl = F.util.transformPoint(new F.Point(0, 0), inv), br = F.util.transformPoint(new F.Point(cv.width, cv.height), inv);
      doc.guides.v.forEach(x => { ctx.beginPath(); ctx.moveTo(x, tl.y); ctx.lineTo(x, br.y); ctx.stroke(); });
      doc.guides.h.forEach(y => { ctx.beginPath(); ctx.moveTo(tl.x, y); ctx.lineTo(br.x, y); ctx.stroke(); });
    }
    const o = cv.getActiveObject();
    if (tool === "direct" && o && o.kind === "vector" && o.anchors) {
      ctx.strokeStyle = UIC; ctx.lineWidth = 1 / z;
      o.anchors.forEach(an => {
        const p = toScene(o, an.x, an.y);
        [[an.ix, an.iy], [an.ox, an.oy]].forEach(([hx, hy]) => {
          if (!hx && !hy) return;
          const q = toScene(o, an.x + hx, an.y + hy);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        });
      });
    }
    ctx.restore();
    drawRulers();
    scheduleOverlay();
  });

  /* ---------- View: zoom and pan ---------- */
  const zoom = () => cv.getZoom();
  // the part of the stage not covered by floating panels
  function insets() {
    const phone = innerWidth < 900;
    if (present || view.hideUI || phone) return { l: 16, r: 16, t: present ? 24 : 24, b: present ? 80 : (phone ? 96 : 24) };
    const S = stage.getBoundingClientRect(), L = leftP.getBoundingClientRect(), R = rightP.getBoundingClientRect();
    // the panels dock beside the artwork, so only a panel that overlaps it counts
    const lo = L.left < S.left + 40 ? L.right - S.left : 0;
    return { l: Math.max(16, lo) + (view.rulers ? 18 : 0) + 24, r: Math.max(16, S.right - R.left + 24), t: (view.rulers ? 18 : 0) + 40, b: 100 };
  }
  function fitRect(r) {
    const W = cv.width, H = cv.height;
    if (!W || !H || !r || !r.w || !r.h) return;
    const p = insets(), aw = Math.max(80, W - p.l - p.r), ah = Math.max(80, H - p.t - p.b);
    const z = clamp(Math.min(aw / r.w, ah / r.h), .02, 64);
    cv.setViewportTransform([z, 0, 0, z, p.l + (aw - r.w * z) / 2 - r.x * z, p.t + (ah - r.h * z) / 2 - r.y * z]);
    afterView();
  }
  const fitArtboard = () => fitRect(ab());
  const allBounds = () => {
    let l = Infinity, t = Infinity, r = -Infinity, bt = -Infinity;
    const add = (x0, y0, x1, y1) => { if (x0 < l) l = x0; if (y0 < t) t = y0; if (x1 > r) r = x1; if (y1 > bt) bt = y1; };
    doc.artboards.forEach(a => add(a.x, a.y, a.x + a.w, a.y + a.h));
    // the engine already knows every box in a big file
    const known = engBoxes && engBoxes();
    if (known) known.forEach(q => add(q[0], q[1], q[2], q[3]));
    else cv.getObjects().forEach(o => { const b = o.getBoundingRect(true, true); add(b.left, b.top, b.left + b.width, b.top + b.height); });
    if (!isFinite(l)) return { x: 0, y: 0, w: 1, h: 1 };
    return { x: l, y: t, w: r - l, h: bt - t };
  };
  let navT = 0;
  // the minimap shows while the view moves, then fades away
  const pingNav = () => { if (!view.mini) return; root.classList.add("is-nav"); clearTimeout(navT); navT = setTimeout(() => root.classList.remove("is-nav"), 1400); };
  const zoomAt = (pt, z) => { cv.zoomToPoint(new F.Point(pt.x, pt.y), clamp(z, .02, 64)); pingNav(); afterView(); };
  const zoomCenter = z => { const p = insets(); zoomAt({ x: p.l + (cv.width - p.l - p.r) / 2, y: p.t + (cv.height - p.t - p.b) / 2 }, z); };
  function afterView() {
    cv.getObjects().forEach(o => o.setCoords());
    const a = cv.getActiveObject(); if (a) a.setCoords();
    $("[data-zoomval]", root).textContent = round(zoom() * 100, zoom() < .1 ? 1 : 0) + "%";
    if (typeof renderStatus === "function") { renderStatus(); renderTabs(); }
    cv.requestRenderAll();
  }
  const resize = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const first = !cv.width || cv.width === 300;
    cv.setDimensions({ width: Math.floor(r.width), height: Math.floor(r.height) });
    sizeRulers();
    if (first) fitArtboard(); else afterView();
  };
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage);
  // Status bar: the pointer's position, measured from the active artboard's top-left corner
  const xyEl = $("[data-xy]", root);
  let xyRaf = 0, xyEv = null;
  stage.addEventListener("pointermove", e => {
    xyEv = e;
    if (xyRaf) return;
    xyRaf = requestAnimationFrame(() => {
      xyRaf = 0;
      const r = stage.getBoundingClientRect(), p = F.util.transformPoint(new F.Point(xyEv.clientX - r.left, xyEv.clientY - r.top), F.util.invertTransform(cv.viewportTransform)), a = ab();
      xyEl.innerHTML = `<span>X</span>${Math.round(p.x - a.x)}<span>Y</span>${Math.round(p.y - a.y)}`;
    });
  });
  stage.addEventListener("pointerleave", () => { xyEl.textContent = ""; });
  /* Touch: two fingers pinch to zoom and drag to look around; press and hold a shape for its menu.
     Both listen before Fabric does (capture on window), so while two fingers are down Fabric sees
     nothing, and anything the first finger had started is put back when the gesture ends. */
  {
    let g = null, hold = 0, held = false, start = null;
    const at = (t, r) => ({ x: t.clientX - r.left, y: t.clientY - r.top });
    const two = e => { const r = stage.getBoundingClientRect(), a = at(e.touches[0], r), b = at(e.touches[1], r); return { m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), p: [a, b] }; };
    // two fingers on the selected shape scale it evenly and turn it; anywhere else they zoom the view
    const objOf = t => { const o = cv.getActiveObject(); return o && !o.isEditing && !o.locked && t.p.some(q => o.containsPoint(new F.Point(q.x, q.y))) ? o : null; };
    const base = (t, o) => (o ? { obj: o, d: t.d, a: t.a, m: t.m, sx: o.scaleX, sy: o.scaleY, ang: o.angle, c: o.getCenterPoint() } : { d: t.d, z: zoom(), m: t.m });
    const stopHold = () => { clearTimeout(hold); hold = 0; };
    // undo whatever a finger's drag had begun (moving a shape, a marquee) before a gesture took over
    const dropDrag = () => {
      const t = cv._currentTransform;
      if (t && t.target && t.original) { t.target.set({ left: t.original.left, top: t.original.top, scaleX: t.original.scaleX, scaleY: t.original.scaleY, angle: t.original.angle, skewX: t.original.skewX, skewY: t.original.skewY }); t.target.setCoords(); }
      cv._currentTransform = null; cv._groupSelector = null;
    };
    addEventListener("touchstart", e => {
      if (!stage.contains(e.target) || present || (homeEl && !homeEl.hidden)) return;
      if (e.touches.length === 1) {
        held = false; start = { x: e.touches[0].clientX, y: e.touches[0].clientY, ev: e };
        stopHold();
        if (tool === "select") hold = setTimeout(() => {
          hold = 0;
          const target = cv.findTarget(start.ev);
          if (!target) return;
          held = true;
          dropDrag(); cv.requestRenderAll();
          if (navigator.vibrate) navigator.vibrate(8);
          openContext({ clientX: start.x, clientY: start.y }, target, true);
        }, 480);
        return;
      }
      stopHold();
      e.preventDefault(); e.stopPropagation();
      if (!root.classList.contains("is-pinching")) { dropDrag(); root.classList.add("is-pinching"); }
      const t = two(e);
      g = base(t, g ? g.obj : objOf(t));
    }, { capture: true, passive: false });
    addEventListener("touchmove", e => {
      if (start && hold && Math.hypot(e.touches[0].clientX - start.x, e.touches[0].clientY - start.y) > 9) stopHold();
      if (held) { e.preventDefault(); e.stopPropagation(); return; }
      if (!g) return;
      e.preventDefault(); e.stopPropagation();
      if (e.touches.length < 2) return;
      const t = two(e);
      if (g.obj) {
        const o = g.obj, z = zoom(), s = t.d / g.d;
        let ang = g.ang + (t.a - g.a) * 180 / Math.PI; const near = Math.round(ang / 45) * 45; if (Math.abs(ang - near) < 4) ang = near;
        o.set({ scaleX: g.sx * s, scaleY: g.sy * s, angle: ((ang % 360) + 360) % 360 });
        o.setPositionByOrigin(new F.Point(g.c.x + (t.m.x - g.m.x) / z, g.c.y + (t.m.y - g.m.y) / z), "center", "center");
        o.setCoords(); cv.requestRenderAll(); liveTransform();
        return;
      }
      // zoom about the point between the fingers, then follow it as it moves
      cv.zoomToPoint(new F.Point(t.m.x, t.m.y), clamp(g.z * t.d / g.d, .02, 64));
      const v = cv.viewportTransform; v[4] += t.m.x - g.m.x; v[5] += t.m.y - g.m.y;
      cv.setViewportTransform(v);
      g.m = t.m;
      pingNav();
    }, { capture: true, passive: false });
    const end = e => {
      stopHold();
      if (held && e.touches.length === 0) { held = false; cv._currentTransform = null; cv._groupSelector = null; return; }
      if (!g) return;
      if (e.touches.length >= 2) { const t = two(e); g = base(t, g.obj); e.stopPropagation(); return; }
      if (e.touches.length === 1) { e.stopPropagation(); return; }  // wait for the last finger
      // the last finger is up: Fabric gets this one so it can finish, then anything it did is undone
      const obj = g.obj;
      g = null; root.classList.remove("is-pinching");
      cv._currentTransform = null; cv._groupSelector = null;
      if (obj) { setTimeout(() => { cv.setActiveObject(obj); cv.fire("object:modified", { target: obj }); cv.requestRenderAll(); }, 0); return; }
      afterView(); saveView();
      setTimeout(() => {
        clearTimeout(commitT); pending = "";
        if (hist.stack[hist.i] && !sameParts(snapParts(), hist.stack[hist.i])) restore(joinParts(hist.stack[hist.i]));
      }, 0);
    };
    addEventListener("touchend", end, { capture: true, passive: false });
    addEventListener("touchcancel", end, { capture: true, passive: false });
  }
  stage.addEventListener("wheel", e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.altKey) {
      const r = stage.getBoundingClientRect();
      zoomAt({ x: e.clientX - r.left, y: e.clientY - r.top }, zoom() * Math.pow(1.0018, -e.deltaY * (e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 50 ? 4 : 1)));
    } else {
      cv.relativePan(new F.Point(-(e.shiftKey ? e.deltaY : e.deltaX), -(e.shiftKey ? 0 : e.deltaY)));
      pingNav(); afterView();
    }
  }, { passive: false });

  /* ---------- Rulers ---------- */
  const DPR = () => window.devicePixelRatio || 1;
  function sizeRulers() {
    [rulerH, rulerV].forEach(c => { const r = c.getBoundingClientRect(); c.width = Math.round(r.width * DPR()); c.height = Math.round(r.height * DPR()); });
    drawRulers();
  }
  let mouseScreen = null;
  function drawRulers() {
    if (!view.rulers || present || !rulerH.width) return;
    const v = cv.viewportTransform, z = v[0], a = ab() || { x: 0, y: 0 };
    const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
    const major = steps.find(s => s * z >= 70) || 10000, minor = major / (major % 5 === 0 && major >= 5 ? 5 : 2);
    const selO = cv.getActiveObject(), sb = selO ? selO.getBoundingRect() : null;
    const bg = view.light ? "#f5f5f7" : "#18181b", fg = view.light ? "#8e8e93" : "#6e6e73", tick = view.light ? "#c7c7cc" : "#3a3a3c";
    [[rulerH, true], [rulerV, false]].forEach(([c, horiz]) => {
      const x = c.getContext("2d"), d = DPR(), W = c.width / d, H = c.height / d;
      x.setTransform(d, 0, 0, d, 0, 0);
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const len = horiz ? W : H, off = horiz ? v[4] + a.x * z : v[5] + a.y * z;
      if (sb) { x.fillStyle = tint(UIC, .22); if (horiz) x.fillRect(sb.left, 0, sb.width, H); else x.fillRect(0, sb.top, W, sb.height); }
      x.strokeStyle = tick; x.fillStyle = fg; x.lineWidth = 1; x.font = innerWidth >= 900 ? `500 10px ${PRO_FONT}` : "500 9px Inter, system-ui, sans-serif";
      const start = Math.floor(-off / z / minor) * minor, end = (len - off) / z;
      x.beginPath();
      for (let u = start; u <= end; u += minor) {
        const s = Math.round(off + u * z) + .5, isMajor = Math.abs(u / major - Math.round(u / major)) < 1e-6;
        const t = isMajor ? (horiz ? H : W) * .6 : (horiz ? H : W) * .25;
        if (horiz) { x.moveTo(s, H); x.lineTo(s, H - t); } else { x.moveTo(W, s); x.lineTo(W - t, s); }
        if (isMajor) {
          const label = String(round(u * uf(), 2));
          if (horiz) x.fillText(label, s + 3, 9);
          else { x.save(); x.translate(9, s + 3); x.rotate(-Math.PI / 2); x.fillText(label, -x.measureText(label).width - 3, 0); x.restore(); }
        }
      }
      x.stroke();
      if (mouseScreen) { x.strokeStyle = UIC; x.beginPath(); const m = (horiz ? mouseScreen.x : mouseScreen.y) + .5; if (horiz) { x.moveTo(m, 0); x.lineTo(m, H); } else { x.moveTo(0, m); x.lineTo(W, m); } x.stroke(); }
    });
  }
  // Drag from a ruler to make a guide; drag a guide back onto a ruler to remove it
  let guideDrag = null;
  const stagePt = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, inside: e.clientX >= r.left + (view.rulers ? 18 : 0) && e.clientX <= r.right && e.clientY >= r.top + (view.rulers ? 18 : 0) && e.clientY <= r.bottom }; };
  const sceneOf = sp => F.util.transformPoint(new F.Point(sp.x, sp.y), F.util.invertTransform(cv.viewportTransform));
  [[rulerH, "h"], [rulerV, "v"]].forEach(([c, axis]) => c.addEventListener("pointerdown", e => {
    if (view.lockGuides) return;
    e.preventDefault();
    guideDrag = { axis, index: doc.guides[axis].push(-1e9) - 1, ruler: true };
    view.guides = true;
  }));
  window.addEventListener("pointermove", e => {
    if (!guideDrag || !guideDrag.ruler) return;
    const p = sceneOf(stagePt(e));
    doc.guides[guideDrag.axis][guideDrag.index] = guideDrag.axis === "h" ? round(p.y) : round(p.x);
    showMeasure(e, guideDrag.axis === "h" ? `Y  ${round(p.y - ab().y)}` : `X  ${round(p.x - ab().x)}`);
    cv.requestRenderAll();
  });
  window.addEventListener("pointerup", e => {
    if (!guideDrag || !guideDrag.ruler) return;
    if (!stagePt(e).inside) doc.guides[guideDrag.axis].splice(guideDrag.index, 1);
    guideDrag = null; hideMeasure(); cv.requestRenderAll(); note("Guide"); changed();
  });

  /* =====================================================================
     Fonts
     ===================================================================== */
  const fontReady = {}, fontCss = {};
  const fontQ = f => encodeURIComponent(f).replace(/%20/g, "+");
  // A font's stylesheet goes in the first time a design uses it
  const ensureFontCss = family => {
    if (!FONTS[family] || family === "Georgia") return Promise.resolve();
    return fontCss[family] || (fontCss[family] = new Promise(res => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = `https://fonts.googleapis.com/css2?family=${fontQ(family)}:wght@${FONTS[family].join(";")}&display=swap`;
      l.onload = l.onerror = () => res();
      document.head.appendChild(l);
    }));
  };
  // Font menu previews load just the letters of each name, under their own family name,
  // so a preview never stands in for the full font on the canvas
  const previewed = new Set();
  const previewFonts = names => {
    names = [...new Set(names)].filter(f => FONTS[f] && f !== "Georgia" && !previewed.has(f));
    if (!names.length) return;
    names.forEach(f => previewed.add(f));
    const fams = names.map(f => `family=${fontQ(f)}:wght@${FONTS[f].includes(400) ? 400 : FONTS[f][0]}`).join("&");
    fetch(`https://fonts.googleapis.com/css2?${fams}&text=${encodeURIComponent([...new Set(names.join(""))].join(""))}`)
      .then(r => (r.ok ? r.text() : Promise.reject()))
      .then(css => { const st = document.createElement("style"); st.textContent = css.replace(/font-family: '([^']+)'/g, "font-family: '$1 Preview'"); document.head.appendChild(st); })
      .catch(() => names.forEach(f => previewed.delete(f)));
  };
  const fontFace = f => (f === "Georgia" ? "Georgia" : `'${f} Preview', '${f}'`);
  const loadFont = (family, weight = 400) => {
    if (family === "Georgia" || !document.fonts) return Promise.resolve();
    const key = family + weight;
    if (!fontReady[key]) fontReady[key] = ensureFontCss(family).then(() => document.fonts.load(`${weight} 40px "${family}"`)).then(() => { F.util.clearFabricFontCache(family); }).catch(() => {});
    return fontReady[key];
  };
  const isText = o => o && (o.type === "textbox" || o.type === "i-text" || o.type === "text");
  const flat = objs => objs.flatMap(o => (o.type === "group" ? flat(o.getObjects()) : [o]));
  const loadFontsOf = objs => Promise.all(flat(objs).filter(isText).map(o => loadFont(o.fontFamily, o.fontWeight)));
  const refreshText = () => { flat(cv.getObjects()).forEach(o => { if (o.initDimensions) { o.initDimensions(); o.setCoords(); o.dirty = true; } }); cv.requestRenderAll(); };

  /* ---------- OpenType features
     A text object's "otf" lists the font features turned on ("smcp,onum") and the default ones turned
     off ("-liga"); "-kern" turns kerning off. The web fonts the editor shows leave most features out,
     so a text object that uses them draws with a copy of its family's full font file from the google/fonts
     repository, changed in the browser so those features always apply. */
  const OT_DEFAULT_ON = new Set(["liga", "calt", "kern"]);
  let otMeta = null, otMetaP = null;
  const otLoadMeta = () => otMetaP || (otMetaP = loadScript("js/canvas-ot.js").then(() => (otMeta = window.DS_CANVAS_OT)).catch(e => { otMetaP = null; throw e; }));
  const otList = o => String(o.otf || "").split(",").filter(Boolean);
  const otOn = (o, t) => (OT_DEFAULT_ON.has(t) ? !otList(o).includes("-" + t) : otList(o).includes(t));
  const otKeyOf = o => otList(o).filter(t => t !== "-kern").sort().join(",");
  const otNoKern = o => !!o.otf && otList(o).includes("-kern");
  const otFeatsOf = family => (otMeta && otMeta.fonts[family] && otMeta.fonts[family].f) || {};
  const otBufs = {}, otFaces = {};
  let otCount = 0;
  const otUrl = p => `https://raw.githubusercontent.com/google/fonts/${otMeta.sha}/${p.split("/").map(encodeURIComponent).join("/")}`;
  // which full font file draws this family at this weight and style, and how to register it
  function otSource(family, weight, italic) {
    const m = otMeta && otMeta.fonts[family]; if (!m) return null;
    if (m.u || m.i) {
      const p = italic && m.i ? m.i : m.u || m.i;
      return { path: p, desc: { weight: m.w ? m.w.replace("-", " ") : "400", style: p === m.i ? "italic" : "normal" } };
    }
    const set = (italic && m.s.i) || m.s.u || m.s.i, ws = Object.keys(set).map(Number);
    const want = weight === "bold" ? 700 : +weight || 400, best = ws.reduce((b, x) => (Math.abs(x - want) < Math.abs(b - want) ? x : b), ws[0]);
    return { path: set[best], desc: { weight: String(best), style: set === m.s.i ? "italic" : "normal" } };
  }
  // the name of this text's ready font variant, or "" while it loads (loading starts here)
  function otFace(o, st) {
    if (!o.otf) return "";
    const fk = otKeyOf(o); if (!fk) return "";
    if (!otMeta) { otLoadMeta().then(otRefresh).catch(() => {}); return ""; }
    const s = st || o, src = otSource(s.fontFamily, s.fontWeight, s.fontStyle === "italic");
    if (!src) return "";
    const k = src.path + "|" + fk;
    let f = otFaces[k];
    if (!f) {
      f = otFaces[k] = { name: "DS OpenType " + (++otCount), state: "loading" };
      const on = [], off = [];
      fk.split(",").forEach(t => (t[0] === "-" ? off.push(t.slice(1)) : on.push(t)));
      (otBufs[src.path] || (otBufs[src.path] = fetch(otUrl(src.path)).then(r => { if (!r.ok) throw new Error("font file"); return r.arrayBuffer(); })))
        .then(buf => { const b = otPatch(buf, on, off); if (!b) throw new Error("features"); return new FontFace(f.name, b, src.desc).load(); })
        .then(face => { document.fonts.add(face); f.state = "ready"; otRefresh(); })
        .catch(() => { f.state = "failed"; delete otBufs[src.path]; otRefresh(); });
    }
    return f.state === "ready" ? f.name : "";
  }
  // "ready", "loading" or "failed" for the panel
  const otState = o => {
    if (!otKeyOf(o)) return "ready";
    if (!otMeta) return "loading";
    const src = otSource(o.fontFamily, o.fontWeight, o.fontStyle === "italic"), f = src && otFaces[src.path + "|" + otKeyOf(o)];
    return f ? f.state : "loading";
  };
  let otRefreshT = 0;
  function otRefresh() {
    cancelAnimationFrame(otRefreshT);
    otRefreshT = requestAnimationFrame(() => {
      flat(cv.getObjects()).forEach(o => { if (isText(o) && o.otf) { o.initDimensions(); o.setCoords(); o.set("dirty", true); } });
      cv.requestRenderAll();
      if (typeof refreshUI === "function") refreshUI();
    });
  }
  /* ---------- Threaded text
     Area text boxes can be linked so one story flows from box to box, like Illustrator's threaded text.
     A threaded box keeps a fixed frame height ("frameH"); each box holds the part of the story that fits,
     "tsep" is the space or line break swallowed where it was cut, and the last box keeps the text that
     doesn't fit in "tover" (shown as a red + on its out port). Boxes are linked by "tid" and "tnext". */
  const newTid = () => "t" + Math.random().toString(36).slice(2, 10);
  const tBoxes = () => cv.getObjects().filter(o => o.type === "textbox");
  const tById = id => (id ? tBoxes().find(o => o.tid === id) : null);
  const tPrev = o => (o.tid ? tBoxes().find(x => x !== o && x.tnext === o.tid) : null);
  const threaded = o => !!(o && o.type === "textbox" && o.tid && (o.tnext || tPrev(o)));
  function chainOf(o) {
    let h = o; const seen = new Set([o]);
    for (let p = tPrev(h); p && !seen.has(p); p = tPrev(h)) { seen.add(p); h = p; }
    const out = []; const s2 = new Set();
    for (let b = h; b && !s2.has(b); b = tById(b.tnext)) { s2.add(b); out.push(b); }
    return out;
  }
  const storyOf = ch => ch.map((b, i) => b.text + (i < ch.length - 1 ? b.tsep || "" : b.tover || "")).join("");
  {
    // a threaded box keeps its frame height and clips what's past it while you type
    const TB = F.Textbox.prototype, id0 = TB.initDimensions, r0 = TB._render;
    TB.initDimensions = function () { id0.call(this); if (this.frameH > 0) this.height = this.frameH; };
    TB._render = function (ctx) {
      if (!(this.frameH > 0)) return r0.call(this, ctx);
      ctx.save(); ctx.beginPath(); ctx.rect(-this.width / 2 - this.fontSize, -this.height / 2 - this.fontSize, this.width + 2 * this.fontSize, this.height + this.fontSize + 2); ctx.clip();
      r0.call(this, ctx); ctx.restore();
    };
  }
  // where the wrapped lines of a box start and end in its text, the way Fabric splits it
  function lineSpans(b) {
    const G = F.util.string.graphemeSplit(b.text), starts = [], ends = [];
    let cc = 0;
    b._textLines.forEach((ln, i) => {
      if (i > 0 && (G[cc] === "\n" || /[ \t]/.test(G[cc] || ""))) cc++;
      starts.push(cc); cc += ln.length; ends.push(cc);
    });
    return { G, starts, ends };
  }
  // how many lines of a box fit its frame
  function fitLines(b) {
    let h = 0, n = 0; const L = b._textLines.length;
    for (; n < L; n++) { const lh = b.getHeightOfLine(n); if (h + lh / b.lineHeight > b.frameH + .5) break; h += lh; }
    return n;
  }
  // the part of a box's text that fits, the separator at the cut and the rest
  function splitFit(b) {
    const n = fitLines(b), L = b._textLines.length;
    if (n >= L) return { keep: b.text, sep: "", rest: "" };
    const { G, starts, ends } = lineSpans(b), e = n ? ends[n - 1] : 0;
    return { keep: G.slice(0, e).join(""), sep: G.slice(e, starts[n]).join(""), rest: G.slice(starts[n]).join("") };
  }
  // pour a story into a chain of boxes, from the first
  function flowChain(ch, story) {
    let rest = story;
    ch.forEach((b, i) => {
      const last = i === ch.length - 1;
      if (!(b.frameH > 0)) b.frameH = Math.max(b.fontSize * b.lineHeight, b.height);
      b.set("text", rest); b.initDimensions();
      const r = splitFit(b);
      if (r.keep !== b.text) { b.set("text", r.keep); b.initDimensions(); }
      b.tsep = last ? "" : r.sep; b.tover = last ? r.sep + r.rest : "";
      rest = last ? "" : r.rest;
      b.set("dirty", true); b.setCoords();
    });
    cv.requestRenderAll();
  }
  const reflow = o => { const ch = chainOf(o); flowChain(ch, storyOf(ch)); };
  // while one box is being typed in, the text past its frame flows on into the boxes after it
  cv.on("text:editing:entered", e => {
    const o = e.target; if (!o || !(o.frameH > 0)) return;
    const ch = chainOf(o), k = ch.indexOf(o);
    o.__tail = k === ch.length - 1 ? o.tover || "" : (o.tsep || "") + storyOf(ch.slice(k + 1));
    o.__tsep = k === ch.length - 1 ? "" : o.tsep || "";
  });
  cv.on("text:changed", e => {
    const o = e.target; if (!o || !(o.frameH > 0) || o.__tail == null) return;
    const ch = chainOf(o), k = ch.indexOf(o), down = ch.slice(k + 1);
    if (!down.length) return;
    const r = splitFit(o), after = o.__tail.slice(o.__tsep.length);
    flowChain(down, r.rest ? r.rest + o.__tail : after);
  });
  cv.on("text:editing:exited", e => {
    const o = e.target; if (!o || o.__tail == null) return;
    const tail = o.__tail; o.__tail = o.__tsep = null;
    if (!(o.frameH > 0)) return;
    const ch = chainOf(o), k = ch.indexOf(o);
    flowChain(ch.slice(k), o.text + tail);
    changed(); refreshUI();
  });
  // resizing a threaded frame changes its size, not its type size, and the story reflows
  const tResize = e => {
    const o = e.target; if (!o || o.type !== "textbox" || !(o.frameH > 0)) return;
    if (o.scaleX !== 1 || o.scaleY !== 1) {
      const sx = Math.abs(o.scaleX), sy = Math.abs(o.scaleY);
      o.set({ width: Math.max(20, o.width * sx), scaleX: 1, scaleY: 1 }); o.frameH = Math.max(o.fontSize * .5, o.frameH * sy);
    }
    reflow(o);
  };
  cv.on({ "object:scaling": tResize, "object:resizing": tResize, "object:modified": e => { if (e.target && e.target.frameH > 0 && e.target.type === "textbox") tResize(e); } });
  // a pasted or duplicated box starts out of the thread; a deleted box's text flows on into the others
  cv.on("object:added", e => {
    const o = e.target; if (!o || o.type !== "textbox" || !o.tid || hist.busy) return;
    if (tBoxes().some(x => x !== o && x.tid === o.tid)) { o.text = o.text + (o.tover || ""); o.tid = o.tnext = o.tsep = o.tover = ""; o.frameH = 0; o.initDimensions(); o.setCoords(); }
  });
  cv.on("object:removed", e => {
    const o = e.target; if (!o || o.type !== "textbox" || !o.tid || hist.busy) return;
    const prev = tPrev(o), next = tById(o.tnext);
    if (!prev && !next) return;
    const before = prev ? chainOf(prev) : [], after = next ? chainOf(next).filter(x => x !== o) : [];
    const story = storyOf([...before, o, ...after]);
    if (prev) prev.tnext = o.tnext || "";
    const ch = before.length ? before.concat(after.filter(x => !before.includes(x))) : after;
    if (ch.length) flowChain(ch, story);
  });
  // the ports: in at the top left, out at the bottom right, with the thread drawn between boxes
  const portAt = (o, out) => F.util.transformPoint(new F.Point(out ? o.width / 2 : -o.width / 2, out ? o.height / 2 - 9 : -o.height / 2 + 9), o.calcTransformMatrix());
  function drawThreads(c, z) {
    const a = cv.getActiveObject();
    if (!a || a.type !== "textbox" || !(a.frameH > 0) || exporting()) return;
    const ch = chainOf(a), s = 9 / z;
    c.save(); c.lineWidth = 1 / z; c.strokeStyle = UIC;
    for (let i = 0; i < ch.length - 1; i++) {
      const p = portAt(ch[i], true), q = portAt(ch[i + 1], false);
      c.beginPath(); c.moveTo(p.x, p.y);
      const dx = Math.max(40 / z, Math.abs(q.x - p.x) / 2);
      c.bezierCurveTo(p.x + dx, p.y, q.x - dx, q.y, q.x, q.y); c.stroke();
    }
    ch.forEach((b, i) => {
      [false, true].forEach(out => {
        const p = portAt(b, out), linked = out ? i < ch.length - 1 : i > 0, over = out && i === ch.length - 1 && !!b.tover;
        c.fillStyle = "#ffffff"; c.strokeStyle = over ? "#e5322d" : UIC;
        c.fillRect(p.x - s / 2, p.y - s / 2, s, s); c.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
        c.beginPath();
        if (over) { c.moveTo(p.x - s * .28, p.y); c.lineTo(p.x + s * .28, p.y); c.moveTo(p.x, p.y - s * .28); c.lineTo(p.x, p.y + s * .28); c.stroke(); }
        else if (linked) { c.fillStyle = UIC; c.moveTo(p.x - s * .18, p.y - s * .26); c.lineTo(p.x + s * .26, p.y); c.lineTo(p.x - s * .18, p.y + s * .26); c.closePath(); c.fill(); }
      });
    });
    c.restore();
  }
  cv.on("after:render", () => {
    const c = cv.contextTop; if (!c || cv.isDrawingMode) return;
    const v = cv.viewportTransform; c.save(); c.transform(v[0], v[1], v[2], v[3], v[4], v[5]); drawThreads(c, v[0]); c.restore();
  });
  // a click on a box's out port adds a linked box after it, like drawing a new frame from the port
  cv.upperCanvasEl.addEventListener("pointerdown", e => {
    const a = cv.getActiveObject();
    if (e.button !== 0 || !a || a.type !== "textbox" || a.isEditing || a.locked) return;
    const r = cv.upperCanvasEl.getBoundingClientRect(), v = cv.viewportTransform;
    const p = F.util.transformPoint(new F.Point(e.clientX - r.left, e.clientY - r.top), F.util.invertTransform(v)), o = portAt(a, true);
    if (Math.abs(p.x - o.x) > 8 / v[0] || Math.abs(p.y - o.y) > 8 / v[0]) return;
    e.preventDefault(); e.stopImmediatePropagation();
    threadAdd(a);
  }, true);
  function threadAdd(src) {
    const o = src || cv.getActiveObject();
    if (!o || o.type !== "textbox") { toast(tr("Select an area text box to add a linked box after it.")); return; }
    if (o.isEditing) o.exitEditing();
    const story = storyOf(chainOf(o));
    if (!(o.frameH > 0)) o.frameH = o.height;
    if (!o.tid) o.tid = newTid();
    const props = o.toObject(PROPS);
    ["type", "version", "tid", "tnext", "tsep", "tover", "text", "name"].forEach(x => delete props[x]);
    const n = new F.Textbox("", Object.assign(props, { frameH: o.frameH, width: o.width }));
    n.tid = newTid(); n.tnext = o.tnext || ""; o.tnext = n.tid; n.name = tr("Text");
    const g = 40, br = o.getBoundingRect(true, true);
    n.set({ left: br.left + br.width + g, top: br.top, angle: 0 }); n.initDimensions(); n.setCoords();
    hist.busy++; cv.insertAt(n, cv.getObjects().indexOf(o) + 1); applyToolState && applyToolState(n); hist.busy--;
    flowChain(chainOf(o), story);
    cv.setActiveObject(n); note("Add Linked Box"); changed(); refreshUI();
  }
  function threadMake() {
    const sel = cv.getObjects().filter(o => active().includes(o) && o.type === "textbox");
    if (sel.length < 2) { toast(tr("Select two or more area text boxes to thread.")); return; }
    sel.forEach(o => { if (o.isEditing) o.exitEditing(); });
    const list = [], parts = [];
    sel.forEach(o => { if (list.includes(o)) return; const ch = threaded(o) ? chainOf(o) : [o]; parts.push(storyOf(ch)); ch.forEach(b => list.push(b)); });
    list.forEach((b, i) => {
      if (b.scaleX !== 1 || b.scaleY !== 1) { b.set({ width: b.width * Math.abs(b.scaleX), fontSize: b.fontSize * Math.abs(b.scaleY), scaleX: 1, scaleY: 1 }); b.initDimensions(); }
      if (!(b.frameH > 0)) b.frameH = b.height;
      if (!b.tid) b.tid = newTid();
    });
    list.forEach((b, i) => { b.tnext = i < list.length - 1 ? list[i + 1].tid : ""; });
    flowChain(list, parts.join("\n"));
    note("Thread Text"); changed(); refreshUI();
  }
  // take the selected boxes out of their threads; the story flows on into the boxes left
  function threadRelease() {
    const sel = cv.getObjects().filter(o => active().includes(o) && threaded(o));
    sel.forEach(o => {
      if (o.isEditing) o.exitEditing();
      const ch = chainOf(o), story = storyOf(ch), rest = ch.filter(x => x !== o), prev = tPrev(o);
      if (prev) prev.tnext = o.tnext || "";
      o.tnext = o.tsep = o.tover = ""; o.tid = newTid(); o.set("text", ""); o.initDimensions(); o.setCoords();
      if (rest.length) flowChain(rest, story);
    });
    cv.requestRenderAll(); note("Release Thread"); changed(); refreshUI();
  }
  // unlink whole threads: each box keeps the text it shows and grows to fit again
  function threadRemove(list) {
    const sel = (list || cv.getObjects().filter(o => active().includes(o))).filter(threaded), done = new Set();
    sel.forEach(o => {
      if (done.has(o)) return;
      chainOf(o).forEach((b, i, ch) => {
        done.add(b);
        if (b.isEditing) b.exitEditing();
        const extra = i === ch.length - 1 ? b.tover || "" : "";
        b.tnext = b.tsep = b.tover = ""; b.frameH = 0;
        b.set("text", b.text + extra); b.initDimensions(); b.set("dirty", true); b.setCoords();
      });
    });
    cv.requestRenderAll();
    if (!list) { note("Remove Threading"); changed(); refreshUI(); }
  }
  // the inspector row for an area text box
  function threadRow(o) {
    const ch = threaded(o) ? chainOf(o) : [o], k = ch.indexOf(o), over = !!ch[ch.length - 1].tover;
    const state = ch.length > 1 ? `${tr("Box")} ${k + 1} ${tr("of")} ${ch.length}` : tr("Not threaded");
    return `<div class="cx-row cx-thread"><span class="cx-lbl">${tr("Thread")}</span><span class="cx-thread-s${over ? " is-over" : ""}">${state}${over ? ` · ${tr("overset")}` : ""}</span>
      <button type="button" class="cx-ib" data-act="thread-add" aria-label="${esc(tr("Add linked box"))}" data-tip="${esc(tr("Add a linked box after this one"))}">${ui("plus")}</button>
      ${ch.length > 1 ? `<button type="button" class="cx-ib" data-act="thread-release" aria-label="${esc(tr("Release from thread"))}" data-tip="${esc(tr("Take this box out of the thread"))}">${ui("close")}</button>` : ""}</div>`;
  }

  // A copy of a TrueType/OpenType font in which chosen GSUB features always apply and chosen default
  // ones never do. The features' lookups are gathered under one extra feature with a tag shapers apply
  // by default in their main pass ('rclt', or 'clig' when the font already uses it), added to every
  // language system, so they run in the same pass and order as features turned on in CSS.
  function otPatch(src, on, off) {
    const buf = src.slice(0), dv = new DataView(buf), u8 = new Uint8Array(buf), tag = p => String.fromCharCode(u8[p], u8[p + 1], u8[p + 2], u8[p + 3]);
    const nt = dv.getUint16(4); let rec = -1, fvarAt = -1;
    for (let i = 0; i < nt; i++) { const t = tag(12 + 16 * i); if (t === "GSUB") rec = 12 + 16 * i; if (t === "fvar") fvarAt = dv.getUint32(12 + 16 * i + 8); }
    // the web fonts the editor shows are instances at each axis's default, apart from weight: pin the
    // other axes the same way so turning a feature on changes nothing else (canvas applies optical size)
    if (fvarAt >= 0) {
      const ao = fvarAt + dv.getUint16(fvarAt + 4), n = dv.getUint16(fvarAt + 8), as = dv.getUint16(fvarAt + 10), ic = dv.getUint16(fvarAt + 12), is = dv.getUint16(fvarAt + 14);
      for (let a = 0; a < n; a++) {
        const r = ao + a * as; if (tag(r) === "wght") continue;
        const d = dv.getInt32(r + 8); dv.setInt32(r + 4, d); dv.setInt32(r + 12, d);
        for (let k = 0; k < ic; k++) dv.setInt32(ao + n * as + k * is + 4 + 4 * a, d);
      }
    }
    if (rec < 0) return on.length || off.length ? null : buf;
    const g = dv.getUint32(rec + 8), glen = dv.getUint32(rec + 12);
    const minor = dv.getUint16(g + 2), hdr = minor >= 1 ? 14 : 10;
    const sl = dv.getUint16(g + 4), fl = dv.getUint16(g + 6), ll = dv.getUint16(g + 8), fv = minor >= 1 ? dv.getUint32(g + 10) : 0;
    const fc = dv.getUint16(g + fl), feats = [];
    for (let i = 0; i < fc; i++) {
      const r = g + fl + 2 + 6 * i, ft = g + fl + dv.getUint16(r + 4), lc = dv.getUint16(ft + 2), idx = [];
      for (let k = 0; k < lc; k++) idx.push(dv.getUint16(ft + 4 + 2 * k));
      feats.push({ tag: tag(r), idx });
    }
    const readLs = p => { const n = dv.getUint16(p + 4), f = []; for (let k = 0; k < n; k++) f.push(dv.getUint16(p + 6 + 2 * k)); return { req: dv.getUint16(p + 2), f }; };
    const scripts = [], sc = dv.getUint16(g + sl);
    for (let i = 0; i < sc; i++) {
      const r = g + sl + 2 + 6 * i, so = g + sl + dv.getUint16(r + 4), dl = dv.getUint16(so), n = dv.getUint16(so + 2), langs = [];
      for (let j = 0; j < n; j++) langs.push({ tag: tag(so + 4 + 6 * j), ls: readLs(so + dv.getUint16(so + 4 + 6 * j + 4)) });
      scripts.push({ tag: tag(r), def: dl ? readLs(so + dl) : null, langs });
    }
    const onS = new Set(on), offS = new Set(off), carry = new Set();
    feats.forEach(f => { if (onS.has(f.tag)) f.idx.forEach(x => carry.add(x)); });
    const lk = [...carry].sort((a, b) => a - b);
    const used = new Set(feats.map(f => f.tag)), ctag = !used.has("rclt") ? "rclt" : !used.has("clig") ? "clig" : null;
    if (lk.length && !ctag) return null;
    const all = feats.map(f => ({ tag: offS.has(f.tag) ? "zzzz" : f.tag, idx: f.idx }));
    const ci = all.length;
    if (lk.length) all.push({ tag: ctag, idx: lk });
    // new ScriptList: every language system also lists the carrier
    const S = [], w16 = (a, v) => a.push(v >> 8 & 255, v & 255), wtag = (a, t) => { for (let c = 0; c < 4; c++) a.push(t.charCodeAt(c)); };
    const lsBytes = ls => { const a = []; const f = lk.length ? ls.f.concat(ci) : ls.f; w16(a, 0); w16(a, ls.req); w16(a, f.length); f.forEach(x => w16(a, x)); return a; };
    const scriptBytes = s => {
      const head = 4 + 6 * s.langs.length, parts = [], a = [];
      let at = head;
      const d = s.def ? lsBytes(s.def) : null; const dAt = d ? at : 0; if (d) { parts.push(d); at += d.length; }
      const lAt = s.langs.map(l => { const b = lsBytes(l.ls); parts.push(b); const p = at; at += b.length; return p; });
      w16(a, dAt); w16(a, s.langs.length); s.langs.forEach((l, j) => { wtag(a, l.tag); w16(a, lAt[j]); });
      parts.forEach(p => a.push(...p)); return a;
    };
    { const bodies = scripts.map(scriptBytes); let at = 2 + 6 * scripts.length; w16(S, scripts.length);
      const offs = bodies.map(b => { const p = at; at += b.length; return p; });
      scripts.forEach((s, i) => { wtag(S, s.tag); w16(S, offs[i]); }); bodies.forEach(b => S.push(...b)); }
    if (S.length & 1) S.push(0);
    // new FeatureList
    const Fb = []; { let at = 2 + 6 * all.length; w16(Fb, all.length);
      const offs = all.map(f => { const p = at; at += 4 + 2 * f.idx.length; return p; });
      all.forEach((f, i) => { wtag(Fb, f.tag); w16(Fb, offs[i]); });
      all.forEach(f => { w16(Fb, 0); w16(Fb, f.idx.length); f.idx.forEach(x => w16(Fb, x)); }); }
    if (Fb.length & 1) Fb.push(0);
    const D = S.length + Fb.length;
    if (ll + D > 0xffff || hdr + S.length > 0xffff) return null;
    const nlen = hdr + D + (glen - hdr), ng = new Uint8Array(nlen), nd = new DataView(ng.buffer);
    ng.set(u8.subarray(g, g + hdr), 0);
    nd.setUint16(4, hdr); nd.setUint16(6, hdr + S.length); nd.setUint16(8, ll + D); if (fv) nd.setUint32(10, fv + D);
    ng.set(S, hdr); ng.set(Fb, hdr + S.length); ng.set(u8.subarray(g + hdr, g + glen), hdr + D);
    const base = (buf.byteLength + 3) & ~3, out = new Uint8Array(base + ((nlen + 3) & ~3));
    out.set(u8, 0); out.set(ng, base);
    const od = new DataView(out.buffer);
    let sum = 0; for (let p = 0; p < nlen; p += 4) sum = (sum + ((ng[p] << 24) | ((ng[p + 1] || 0) << 16) | ((ng[p + 2] || 0) << 8) | (ng[p + 3] || 0))) >>> 0;
    od.setUint32(rec + 4, sum); od.setUint32(rec + 8, base); od.setUint32(rec + 12, nlen);
    return out.buffer;
  }
  {
    const TP = F.Text.prototype;
    const gfd0 = TP._getFontDeclaration, gfc0 = TP.getFontCache, sts0 = TP._setTextStyles, rc0 = TP._renderChars, ml0 = TP._measureLine, gss0 = TP.getSvgStyles;
    const own = (o, st) => !st || !st.fontFamily || st.fontFamily === o.fontFamily;
    TP._getFontDeclaration = function (st, forM) {
      const n = this.otf && own(this, st) ? otFace(this, st) : "";
      if (!n) return gfd0.call(this, st, forM);
      const s = st || this;
      return [s.fontStyle, s.fontWeight, forM ? this.CACHE_FONT_SIZE + "px" : s.fontSize + "px", `"${n}", "${s.fontFamily}"`].join(" ");
    };
    TP.getFontCache = function (decl) {
      if (!this.otf) return gfc0.call(this, decl);
      const n = own(this, decl) ? otFace(this, decl) : "", nk = otNoKern(this);
      if (!n && !nk) return gfc0.call(this, decl);
      const key = (n || decl.fontFamily.toLowerCase()) + (nk ? "~nokern" : ""), p = (decl.fontStyle + "_" + decl.fontWeight).toLowerCase();
      const c = F.charWidthsCache[key] || (F.charWidthsCache[key] = {});
      return c[p] || (c[p] = {});
    };
    TP._setTextStyles = function (ctx, st, forM) {
      sts0.call(this, ctx, st, forM);
      if ("fontKerning" in ctx) ctx.fontKerning = otNoKern(this) ? "none" : "auto";
    };
    // with tracking, Fabric draws letter by letter, which would break ligatures and contextual
    // features: draw the line in one go with the canvas's own letter spacing instead
    TP._renderChars = function (method, ctx, line, left, top, li) {
      if (this.otf && this.charSpacing && "letterSpacing" in ctx && !this.path && this.direction !== "rtl" && this.textAlign.indexOf("justify") < 0 && this.isEmptyStyles(li) && otFace(this)) {
        const lh = this.getHeightOfLine(li);
        ctx.save(); ctx.letterSpacing = (this.charSpacing / 1000) * this.fontSize + "px";
        this._renderChar(method, ctx, li, 0, line.join(""), left, top - (lh * this._fontSizeFraction) / this.lineHeight, lh);
        ctx.restore();
        return;
      }
      return rc0.call(this, method, ctx, line, left, top, li);
    };
    // letters are measured one pair at a time; a feature that looks further along the line (fractions,
    // contextual alternates) changes the whole line's width, so the letters are scaled to the shaped line
    TP._measureLine = function (li) {
      const r = ml0.call(this, li);
      if (!this.otf || this.path || !this.isEmptyStyles(li) || !otFace(this)) return r;
      const line = this._textLines[li], B = this.__charBounds[li];
      if (!line || line.length < 2 || !B) return r;
      const ctx = this.getMeasuringContext(); this._setTextStyles(ctx, this, true);
      const shaped = (ctx.measureText(line.join("")).width * this.fontSize) / this.CACHE_FONT_SIZE;
      const cs = this.charSpacing ? this._getWidthOfCharSpacing() : 0;
      let sum = 0; for (let i = 0; i < line.length; i++) sum += B[i].kernedWidth - cs;
      if (!(sum > 0) || Math.abs(shaped - sum) < .01) return r;
      const k = shaped / sum;
      for (let i = 0; i < line.length; i++) {
        const b = B[i]; b.width = (b.width - cs) * k + cs; b.kernedWidth = (b.kernedWidth - cs) * k + cs;
        b.left = i ? B[i - 1].left + B[i - 1].width + b.kernedWidth - b.width : 0;
      }
      const last = B[line.length - 1]; if (B[line.length]) B[line.length].left = last.left + last.width;
      r.width = B.slice(0, line.length).reduce((n, b) => n + b.kernedWidth, 0);
      return r;
    };
    // SVG keeps the features as CSS, for apps that have the full font installed
    TP.getSvgStyles = function (skip) {
      const s = gss0.call(this, skip), l = otList(this); if (!l.length) return s;
      const ff = l.filter(t => t !== "-kern").map(t => (t[0] === "-" ? `'${t.slice(1)}' 0` : `'${t}' 1`));
      return s + (ff.length ? ` font-feature-settings: ${ff.join(", ")};` : "") + (otNoKern(this) ? " font-kerning: none;" : "");
    };
  }

  /* =====================================================================
     Vector paths: anchors with handles, editable with Edit Points
     anchor = { x, y, ix, iy, ox, oy } in the path's own coordinates
     ===================================================================== */
  const f2 = n => (Math.round(n * 100) / 100).toString();
  const A = (x, y, ix = 0, iy = 0, ox = 0, oy = 0) => ({ x, y, ix, iy, ox, oy });
  const pathFrom = (pts, closed) => {
    if (!pts.length) return "M 0 0";
    const seg = (a, b) => ((a.ox || a.oy || b.ix || b.iy)
      ? ` C ${f2(a.x + a.ox)} ${f2(a.y + a.oy)} ${f2(b.x + b.ix)} ${f2(b.y + b.iy)} ${f2(b.x)} ${f2(b.y)}`
      : ` L ${f2(b.x)} ${f2(b.y)}`);
    let d = `M ${f2(pts[0].x)} ${f2(pts[0].y)}`;
    for (let i = 1; i < pts.length; i++) d += seg(pts[i - 1], pts[i]);
    if (closed && pts.length > 2) d += seg(pts[pts.length - 1], pts[0]) + " Z";
    return d;
  };
  const vector = (pts, closed, opts = {}) => new F.Path(pathFrom(pts, closed), Object.assign({ anchors: pts, closed, kind: "vector", objectCaching: false }, opts));
  const toScene = (o, x, y) => F.util.transformPoint(new F.Point(x - o.pathOffset.x, y - o.pathOffset.y), o.calcTransformMatrix());
  const toLocal = (o, x, y) => { const p = F.util.transformPoint(new F.Point(x, y), F.util.invertTransform(o.calcTransformMatrix())); return { x: p.x + o.pathOffset.x, y: p.y + o.pathOffset.y }; };
  function rebuild(o) {
    const M = o.calcTransformMatrix(), po = { x: o.pathOffset.x, y: o.pathOffset.y };
    o._setPath(pathFrom(o.anchors, o.closed));
    const c = F.util.transformPoint(new F.Point(o.pathOffset.x - po.x, o.pathOffset.y - po.y), M);
    o.setPositionByOrigin(c, "center", "center");
    o.dirty = true; o.setCoords();
  }
  const K = 0.5523;
  function shapeAnchors(o) {
    const w = o.width, h = o.height;
    switch (o.type) {
      case "rect": {
        const r = Math.min(o.rx || 0, w / 2, h / 2), k = K * r;
        if (!r) return [A(0, 0), A(w, 0), A(w, h), A(0, h)];
        return [A(r, 0, -k, 0, 0, 0), A(w - r, 0, 0, 0, k, 0), A(w, r, 0, -k, 0, 0), A(w, h - r, 0, 0, 0, k),
          A(w - r, h, k, 0, 0, 0), A(r, h, 0, 0, -k, 0), A(0, h - r, 0, k, 0, 0), A(0, r, 0, 0, 0, -k)];
      }
      case "circle": case "ellipse": {
        const rx = o.type === "circle" ? o.radius : o.rx, ry = o.type === "circle" ? o.radius : o.ry;
        return [A(rx, 0, -K * rx, 0, K * rx, 0), A(2 * rx, ry, 0, -K * ry, 0, K * ry), A(rx, 2 * ry, K * rx, 0, -K * rx, 0), A(0, ry, 0, K * ry, 0, -K * ry)];
      }
      case "triangle": return [A(w / 2, 0), A(w, h), A(0, h)];
      case "polygon": case "polyline": return o.points.map(p => A(p.x, p.y));
      case "line": { const p = o.calcLinePoints(); return [A(p.x1, p.y1), A(p.x2, p.y2)]; }
      case "path": { const r = pathAnchors(o); return r ? r.pts : null; }
      default: return null;
    }
  }
  // A single-outline path's commands as anchors (paths with several outlines stay as they are)
  function pathAnchors(o) {
    const cmds = o.path;
    if (!cmds || o.anchors || cmds.filter(c => c[0] === "M" || c[0] === "m").length !== 1) return null;
    const pts = [];
    let closed = false;
    for (const c of cmds) {
      const [k, ...n] = c, last = pts[pts.length - 1];
      if (k === "M" || k === "L") pts.push(A(n[0], n[1]));
      else if (k === "C") { last.ox = n[0] - last.x; last.oy = n[1] - last.y; pts.push(A(n[4], n[5], n[2] - n[4], n[3] - n[5])); }
      else if (k === "Q") { last.ox = (n[0] - last.x) * 2 / 3; last.oy = (n[1] - last.y) * 2 / 3; pts.push(A(n[2], n[3], (n[0] - n[2]) * 2 / 3, (n[1] - n[3]) * 2 / 3)); }
      else if (k === "Z" || k === "z") closed = true;
      else return null;
    }
    // "Z" draws the closing segment itself, so a repeated start point goes
    if (closed && pts.length > 2) { const f = pts[0], l = pts[pts.length - 1]; if (Math.hypot(f.x - l.x, f.y - l.y) < 1e-6) { f.ix = l.ix; f.iy = l.iy; pts.pop(); } }
    return pts.length > 1 ? { pts, closed } : null;
  }
  // A live shape as an editable path (detached; the caller decides whether to swap it in)
  function asVector(o) {
    if (o.kind === "vector") return o;
    const pts = shapeAnchors(o);
    if (!pts) return null;
    const closed = o.type === "path" ? pathAnchors(o).closed : !(o.type === "line" || o.type === "polyline");
    const p = vector(pts, closed, {
      fill: o.type === "line" ? null : o.fill, stroke: o.stroke, strokeWidth: o.strokeWidth, strokeUniform: o.strokeUniform, strokeDashArray: o.strokeDashArray,
      strokeLineCap: o.strokeLineCap, strokeLineJoin: o.strokeLineJoin, opacity: o.opacity, shadow: o.shadow, name: o.name, globalCompositeOperation: o.globalCompositeOperation,
      angle: o.angle, scaleX: o.scaleX, scaleY: o.scaleY, flipX: o.flipX, flipY: o.flipY, skewX: o.skewX, skewY: o.skewY
    });
    p.setPositionByOrigin(o.getCenterPoint(), "center", "center");
    return p;
  }
  function expand(o) {
    if (!o || o.kind === "vector") return o;
    const p = asVector(o);
    if (!p) return o;
    const i = cv.getObjects().indexOf(o);
    hist.busy++;
    cv.remove(o); cv.insertAt(p, i);
    hist.busy--;
    applyToolState(p);
    p.setCoords();
    return p;
  }
  let anchorSel = -1;
  function vectorControls(o) {
    const controls = {};
    const pos = (i, which) => (dim, finalMatrix, obj) => {
      const a = obj.anchors[i];
      if (!a) return new F.Point(-999, -999);
      const lx = a.x + (which === "i" ? a.ix : which === "o" ? a.ox : 0), ly = a.y + (which === "i" ? a.iy : which === "o" ? a.oy : 0);
      return F.util.transformPoint(new F.Point(lx - obj.pathOffset.x, ly - obj.pathOffset.y), F.util.multiplyTransformMatrices(obj.canvas.viewportTransform, obj.calcTransformMatrix()));
    };
    o.anchors.forEach((a, i) => {
      controls["a" + i] = new F.Control({
        positionHandler: pos(i, "a"), cursorStyle: "pointer", actionName: "modifyPath",
        mouseDownHandler: e => { anchorSel = i; if (e.altKey) { toggleSmooth(o, i); return true; } return false; },
        actionHandler: (e, t, x, y) => { const l = toLocal(o, x, y), an = o.anchors[i]; an.x = l.x; an.y = l.y; rebuild(o); showMeasure(e, `X  ${round(x - ab().x)}   Y  ${round(y - ab().y)}`); return true; },
        render: (ctx, left, top) => { ctx.save(); ctx.fillStyle = i === anchorSel ? UIC : "#ffffff"; ctx.strokeStyle = UIC; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.rect(left - 3.5, top - 3.5, 7, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
      });
      ["i", "o"].forEach(w => {
        controls[w + i] = new F.Control({
          positionHandler: pos(i, w), cursorStyle: "crosshair", actionName: "modifyPath",
          actionHandler: (e, t, x, y) => {
            const l = toLocal(o, x, y), an = o.anchors[i];
            an[w + "x"] = l.x - an.x; an[w + "y"] = l.y - an.y;
            if (!e.altKey) { const ow = w === "i" ? "o" : "i"; if (an[ow + "x"] || an[ow + "y"]) { an[ow + "x"] = -an[w + "x"]; an[ow + "y"] = -an[w + "y"]; } }
            rebuild(o); return true;
          },
          render: (ctx, left, top) => {
            const an = o.anchors[i];
            if (!an || (!an[w + "x"] && !an[w + "y"])) return;
            ctx.save(); ctx.fillStyle = UIC; ctx.beginPath(); ctx.arc(left, top, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          }
        });
      });
    });
    return controls;
  }
  function toggleSmooth(o, i) {
    const a = o.anchors[i], n = o.anchors.length;
    if (a.ix || a.iy || a.ox || a.oy) { a.ix = a.iy = a.ox = a.oy = 0; }
    else {
      const p = o.anchors[(i - 1 + n) % n], q = o.anchors[(i + 1) % n];
      const dx = (q.x - p.x) / 6, dy = (q.y - p.y) / 6;
      a.ix = -dx; a.iy = -dy; a.ox = dx; a.oy = dy;
    }
    rebuild(o); cv.requestRenderAll(); note("Edit Points"); changed();
  }
  // Tools that give the selected object its own handles: Edit Points, Free Distort, Crop Image
  function setDirectControls() {
    const cur = cv.getActiveObject();
    cv.getObjects().forEach(o => { if (o.__direct && (o.__direct !== tool || o !== cur)) { delete o.controls; o.hasBorders = true; o.__direct = false; delete o.__dist; } });
    const o = cur;
    if (o && o.type !== "activeSelection" && o.__direct !== tool) {
      if (tool === "direct" || tool === "distort") {
        const v = o.kind === "vector" ? o : (isText(o) || o.type === "image" || o.type === "group") ? null : expand(o);
        if (v && v.kind === "vector") {
          if (v !== o) { cv.setActiveObject(v); note("Expand"); changed(); }
          if (tool === "direct") { v.controls = vectorControls(v); v.hasBorders = false; v.__direct = "direct"; anchorSel = -1; }
          else startDistort(v);
        } else if (tool === "distort") toast(tr("Free Distort works on shapes and paths."));
      } else if (tool === "crop-tool") {
        if (o.type === "image") { o.controls = cropControls(o); o.hasBorders = true; o.__direct = "crop-tool"; }
        else toast(tr("Select an image to crop it."));
      }
    }
    cv.requestRenderAll();
  }

  /* =====================================================================
     History (with labels) and autosave
     ===================================================================== */
  const store = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("ds-canvas", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("d");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const run = (mode, fn) => open().then(db => new Promise((res, rej) => {
      const tx = db.transaction("d", mode), req = fn(tx.objectStore("d"));
      tx.oncomplete = () => res(req && req.result); tx.onerror = () => rej(tx.error);
    }));
    return { get: k => run("readonly", s => s.get(k)), set: (k, v) => run("readwrite", s => s.put(v, k)), del: k => run("readwrite", s => s.delete(k)) };
  })();
  // Every design has its own id and is stored as "doc:<id>"; "index" lists them (name, size, when, a thumbnail)
  // for the Your designs screen. The open design's id is remembered so a reload reopens it.
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let curId = null, index = [], homeEl = null;
  const entry = id => index.find(e => e.id === id);
  const saveIndex = () => store.set("index", index);
  const remember = () => { try { if (curId) localStorage.setItem("ds-canvas-cur", curId); } catch (e) { /* private mode */ } };
  const hist = { stack: [], meta: [], i: -1, busy: 0 };
  let pending = "";
  // the label the next history step gets (the first one set wins)
  const note = l => { if (!pending && !hist.busy) pending = l; };
  // A history step is kept in parts: the document around the objects, and one string per object.
  // Joined back together it is exactly the saved file. Objects that didn't change share the same
  // string with the step before, so a very big file keeps a long undo history in little memory.
  const OBJ_SLOT = "@@ds-objects@@", OBJ_SLOT_J = JSON.stringify(OBJ_SLOT);
  const snapParts = () => {
    const c = cv.toJSON(PROPS), objs = c.objects || [];
    c.objects = OBJ_SLOT;
    const head = JSON.stringify({
      app: "draft-studio-canvas", v: 2, name: doc.name, artboards: doc.artboards, active: doc.active, guides: doc.guides, swatches: doc.swatches, symbols: doc.symbols, patterns: doc.patterns, persp: doc.persp || null,
      print: { color: doc.color, paper: doc.paper, tac: doc.tac, bleed: doc.bleed, slug: doc.slug },
      brief: brief ? BRIEFS.indexOf(brief) : -1, canvas: c
    });
    const k = head.indexOf(OBJ_SLOT_J);
    return { pre: head.slice(0, k), post: head.slice(k + OBJ_SLOT_J.length), pieces: objs.map(o => JSON.stringify(o)), own: 0 };
  };
  const joinParts = e => e.pre + "[" + e.pieces.join(",") + "]" + e.post;
  const snapshot = () => joinParts(snapParts());
  const sizeOf = e => e.pieces.reduce((n, x) => n + x.length + 1, e.pre.length + e.post.length);
  const sameParts = (a, b) => {
    if (!a || !b || a.pre !== b.pre || a.post !== b.post || a.pieces.length !== b.pieces.length) return false;
    for (let i = 0; i < a.pieces.length; i++) if (a.pieces[i] !== b.pieces[i]) return false;
    return true;
  };
  // reuse the previous step's strings for every object that's unchanged; returns the bytes this step adds
  const share = (e, prev) => {
    let own = e.pre.length + e.post.length;
    const P = prev ? prev.pieces : [], N = e.pieces;
    let a = 0; while (a < N.length && a < P.length && N[a] === P[a]) { N[a] = P[a]; a++; }
    let z = 0; while (z < N.length - a && z < P.length - a && N[N.length - 1 - z] === P[P.length - 1 - z]) { N[N.length - 1 - z] = P[P.length - 1 - z]; z++; }
    if (a + z < N.length) {
      const seen = new Map(); for (let i = a; i < P.length - z; i++) seen.set(P[i], P[i]);
      for (let i = a; i < N.length - z; i++) { const hit = seen.get(N[i]); if (hit !== undefined) N[i] = hit; else own += N[i].length + 1; }
    }
    e.own = own;
    return own;
  };
  let commitT = 0, saveT = 0;
  let engHook = null, engView = null, engMini = null, engBoxes = null, engGpu = false;
  const changed = () => { if (engHook) engHook(); if (hist.busy) return; clearTimeout(commitT); commitT = setTimeout(commit, 180); };
  function commit() {
    const e = snapParts();
    const label = pending || "Change"; pending = "";
    const prev = hist.stack[hist.i];
    if (sameParts(e, prev)) return;
    share(e, prev);
    hist.stack = hist.stack.slice(0, hist.i + 1); hist.meta = hist.meta.slice(0, hist.i + 1);
    hist.stack.push(e); hist.meta.push({ label, time: Date.now() });
    const drop = () => { hist.stack.shift(); hist.meta.shift(); if (hist.stack[0]) hist.stack[0].own = sizeOf(hist.stack[0]); };
    if (hist.stack.length > 100) drop();
    // a very big file keeps fewer steps, so the undo history stays under about 160 MB;
    // only what each step changed counts, since unchanged objects are shared
    let total = hist.stack.reduce((n, x) => n + x.own, 0);
    while (total > 80e6 && hist.stack.length > 2) { total -= hist.stack[0].own + hist.stack[1].own; drop(); total += hist.stack[0].own; }
    hist.i = hist.stack.length - 1;
    persist(joinParts(e));
    refreshUI();
  }
  const setSaved = (state, text) => {
    savedEl.dataset.state = state; $("em", savedEl).textContent = tr(text);
    const st = $("[data-stsaved]", root); if (st) { st.dataset.state = state; $("em", st).textContent = state === "ok" ? tr("Saved on this device") : tr(text); }
  };
  let saveFn = null;
  const persist = s => {
    clearTimeout(saveT);
    setSaved("busy", "Saving…");
    saveFn = () => { saveFn = null; return saveDesign(s).then(() => setSaved("ok", "Saved")).catch(() => setSaved("err", "Not saved: download a project file")); };
    saveT = setTimeout(() => saveFn && saveFn(), 450);
  };
  // write any change that's still waiting, now (before switching designs or showing Your designs)
  const flushSave = () => { clearTimeout(commitT); if (!hist.busy) commit(); clearTimeout(saveT); return saveFn ? saveFn() : Promise.resolve(); };
  function saveDesign(s) {
    if (!curId) curId = newId();
    const id = curId;
    return store.set("doc:" + id, s).then(() => {
      let e = entry(id);
      if (!e) { e = { id }; index.unshift(e); }
      const a = doc.artboards[0] || {};
      Object.assign(e, { name: doc.name, updated: Date.now(), w: a.w, h: a.h, n: doc.artboards.length });
      if (id === curId) { const t = thumbNow(); if (t) e.thumb = t; }
      index.sort((p, q) => q.updated - p.updated);
      remember();
      return saveIndex();
    });
  }
  // a small picture of the artboard you're on, for the Your designs screen
  function thumbNow() {
    try {
      const a = ab(); if (!a) return "";
      const wasPresent = present; present = false;
      const v = cv.viewportTransform, z = v[0];
      const url = cv.toDataURL({ format: "jpeg", quality: .82, multiplier: 420 / Math.max(a.w, a.h) / z, left: v[4] + a.x * z, top: v[5] + a.y * z, width: a.w * z, height: a.h * z });
      present = wasPresent;
      return url;
    } catch (e) { return ""; }
  }
  function restore(s, { keepHistory = true, refit = false } = {}) {
    let d;
    try { d = typeof s === "string" ? JSON.parse(s) : s; } catch (e) { return Promise.reject(e); }
    if (!d || !d.canvas) return Promise.reject(new Error("not a design"));
    if (iso) exitIso(true);
    hist.busy++;
    doc.name = d.name || tr("Untitled design");
    nameIn.value = doc.name;
    doc.artboards = d.artboards && d.artboards.length ? d.artboards : [{ name: `${tr("Artboard")} 1`, x: 0, y: 0, w: d.W || 1080, h: d.H || 1080, bg: d.canvas.background || "#ffffff" }];
    doc.active = clamp(d.active || 0, 0, doc.artboards.length - 1);
    doc.guides = d.guides || { v: [], h: [] };
    doc.swatches = d.swatches || [];
    doc.symbols = d.symbols || [];
    doc.patterns = d.patterns || []; doc.persp = d.persp || null; meshEd = null;
    printDefaults(); if (d.print) Object.assign(doc, { color: d.print.color === "cmyk" ? "cmyk" : "rgb", paper: d.print.paper || "coated", tac: d.print.tac || 300, bleed: d.print.bleed || 0, slug: d.print.slug || 0 });
    brief = BRIEFS[d.brief] || null;
    const json = Object.assign({}, d.canvas);
    delete json.background;
    return new Promise(res => {
      cv.loadFromJSON(json, () => {
        cv.backgroundColor = null;
        cv.getObjects().forEach(o => applyToolState(o));
        loadFontsOf(cv.getObjects()).then(refreshText);
        if (refit) fitArtboard();
        cv.renderAll();
        hist.busy--;
        if (!keepHistory) freshHistory(tr("Open"));
        refreshUI();
        res();
      });
    });
  }
  const jump = i => {
    if (i < 0 || i >= hist.stack.length || i === hist.i) return;
    hist.i = i;
    const s = joinParts(hist.stack[i]);
    restore(s).then(() => persist(s));
  };
  const step = d => jump(hist.i + d);
  cv.on({
    "object:added": e => { note(tr("Add") + " " + tr(e.target.name || typeName(e.target))); changed(); },
    "object:removed": () => { note("Delete"); changed(); },
    "object:modified": e => { note(tr("Edit") + " " + tr((e.target && (e.target.name || typeName(e.target))) || "")); changed(); }
  });
  nameIn.addEventListener("change", () => { doc.name = nameIn.value.trim() || tr("Untitled design"); note("Rename"); changed(); });
  nameIn.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === "Escape") nameIn.blur(); });

  /* =====================================================================
     Selection helpers and object actions
     ===================================================================== */
  const active = () => cv.getActiveObjects();
  const kindOf = o => (!o ? "none" : o.type === "activeSelection" ? "multi" : o.kind === "icon" ? "icon" : isText(o) ? "text" : o.type === "image" ? "image"
    : o.type === "group" ? (o.clipPath ? "masked" : "group") : o.kind === "vector" || o.type === "path" ? "path" : "shape");
  const typeName = o => {
    if (!o) return "No Selection";
    if (o.type === "activeSelection") return "Mixed Objects";
    if (o.type === "group" && o.clipPath) return "Clipping Group";
    return { rect: "Rectangle", ellipse: "Ellipse", circle: "Ellipse", triangle: "Path", line: "Line", polygon: "Path", path: "Path", textbox: "Text", "i-text": "Text", image: "Image", group: o.kind === "icon" ? "Icon" : "Group" }[o.type] || "Object";
  };
  const reselect = list => {
    cv.discardActiveObject();
    if (list.length === 1) cv.setActiveObject(list[0]);
    else if (list.length > 1) cv.setActiveObject(new F.ActiveSelection(list, { canvas: cv }));
    cv.requestRenderAll();
  };
  const lockState = (o, on) => o.set({ locked: on, hasControls: !on, lockMovementX: on, lockMovementY: on, lockScalingX: on, lockScalingY: on, lockRotation: on });
  const iconParts = o => (o.kind === "icon" && o.type === "group" ? o.getObjects() : [o]);
  function applyToolState(o) {
    const s = ["select", "direct", "distort", "crop-tool"].includes(tool);
    o.selectable = s;
    o.evented = !(tool === "pen" || tool === "hand" || tool === "zoom" || tool === "artboard");
    if (o.strokeUniform === undefined || o.__new) o.strokeUniform = !prefs.scaleStrokes;
  }
  function addObject(o, { select = true, at = null } = {}) {
    o.__new = true; applyToolState(o); delete o.__new;
    if (at) o.setPositionByOrigin(new F.Point(at.x, at.y), "center", "center");
    cv.add(o);
    o.setCoords();
    if (select) cv.setActiveObject(o);
    cv.requestRenderAll();
    return o;
  }
  const placeCentre = (o, scale = true) => {
    const a = ab(), k = scale ? unit() : 1;
    if (k !== 1) { if (isText(o)) o.set({ fontSize: o.fontSize * k, width: o.width * k }); else o.set({ scaleX: (o.scaleX || 1) * k, scaleY: (o.scaleY || 1) * k }); }
    if (o.initDimensions) o.initDimensions();
    return addObject(o, { at: { x: a.x + a.w / 2, y: a.y + a.h / 2 } });
  };
  function removeSel() {
    const list = active().filter(o => !o.locked);
    if (!list.length) return;
    cv.discardActiveObject();
    note("Delete");
    list.forEach(o => cv.remove(o));
    cv.requestRenderAll();
  }
  let clip = null;
  const copy = () => { const o = cv.getActiveObject(); if (o) o.clone(c => { clip = c; }, PROPS); };
  function paste(inPlace = false) {
    if (!clip) return;
    clip.clone(c => {
      cv.discardActiveObject();
      const off = inPlace ? 0 : 20 / zoom();
      c.set({ left: c.left + off, top: c.top + off, evented: true });
      note("Paste");
      if (c.type === "activeSelection") { c.canvas = cv; c.forEachObject(o => { applyToolState(o); cv.add(o); }); c.setCoords(); }
      else { applyToolState(c); cv.add(c); }
      if (!inPlace) clip.set({ left: clip.left + off, top: clip.top + off });
      cv.setActiveObject(c);
      cv.requestRenderAll();
    }, PROPS);
  }
  const duplicate = () => { const o = cv.getActiveObject(); if (!o) return; o.clone(c => { clip = c; note("Duplicate"); paste(); }, PROPS); };
  const cut = () => { copy(); removeSel(); };
  function align(dir) {
    const list = active();
    if (!list.length) return;
    const multi = list.length > 1;
    cv.discardActiveObject();
    const boxes = list.map(o => o.getBoundingRect(true, true));
    const a = ab();
    const ki = keyObj ? list.indexOf(keyObj) : -1;
    const ref = multi && view.alignAB ? { left: a.x, top: a.y, width: a.w, height: a.h } : multi && ki > -1 ? boxes[ki] : multi ? boxes.reduce((p, b) => {
      const l = Math.min(p.left, b.left), t = Math.min(p.top, b.top);
      return { left: l, top: t, width: Math.max(p.left + p.width, b.left + b.width) - l, height: Math.max(p.top + p.height, b.top + b.height) - t };
    }) : { left: a.x, top: a.y, width: a.w, height: a.h };
    list.forEach((o, i) => {
      const b = boxes[i];
      const dx = { left: ref.left - b.left, center: ref.left + ref.width / 2 - (b.left + b.width / 2), right: ref.left + ref.width - (b.left + b.width) }[dir] || 0;
      const dy = { top: ref.top - b.top, middle: ref.top + ref.height / 2 - (b.top + b.height / 2), bottom: ref.top + ref.height - (b.top + b.height) }[dir] || 0;
      o.set({ left: o.left + dx, top: o.top + dy }); o.setCoords();
    });
    reselect(list);
    note("Align"); changed();
  }
  function distribute(axis) {
    const list = active();
    if (list.length < 3) { toast(tr("Select three or more objects to distribute them.")); return; }
    cv.discardActiveObject();
    const items = list.map(o => ({ o, b: o.getBoundingRect(true, true) })).sort((p, q) => (axis === "h" ? p.b.left - q.b.left : p.b.top - q.b.top));
    const first = items[0].b, last = items[items.length - 1].b;
    const span = axis === "h" ? last.left + last.width - first.left : last.top + last.height - first.top;
    const total = items.reduce((s, it) => s + (axis === "h" ? it.b.width : it.b.height), 0);
    const gap = (span - total) / (items.length - 1);
    let cur = axis === "h" ? first.left : first.top;
    items.forEach(({ o, b }) => {
      if (axis === "h") { o.set("left", o.left + (cur - b.left)); cur += b.width + gap; } else { o.set("top", o.top + (cur - b.top)); cur += b.height + gap; }
      o.setCoords();
    });
    reselect(list.slice());
    note("Distribute"); changed();
  }
  const arrange = how => {
    const o = cv.getActiveObject();
    if (!o) return;
    ({ front: () => cv.bringToFront(o), back: () => cv.sendToBack(o), forward: () => cv.bringForward(o), backward: () => cv.sendBackwards(o) })[how]();
    cv.requestRenderAll(); note("Arrange"); changed();
  };
  const group = () => { const o = cv.getActiveObject(); if (o && o.type === "activeSelection") { const g = o.toGroup(); g.set({ name: "Group" }); applyToolState(g); cv.requestRenderAll(); note("Group"); changed(); } };
  const ungroup = () => {
    const o = cv.getActiveObject();
    if (!o || o.type !== "group") return;
    if (o.clipPath) { unmask(); return; }
    o.toActiveSelection(); cv.getActiveObjects().forEach(applyToolState); cv.requestRenderAll(); note("Ungroup"); changed();
  };

  /* ---------- Clipping masks: the top object shapes what's under it ---------- */
  function mask() {
    const list = active();
    if (list.length < 2) { toast(tr("Select a shape on top of what it should mask.")); return; }
    const objs = cv.getObjects().filter(o => list.includes(o));
    const shape = objs[objs.length - 1], rest = objs.slice(0, -1);
    if (isText(shape) || shape.type === "image" || shape.type === "group") { toast(tr("The top object must be a shape.")); return; }
    cv.discardActiveObject();
    const index = cv.getObjects().indexOf(rest[0]);
    hist.busy++;
    objs.forEach(o => cv.remove(o));
    hist.busy--;
    const g = new F.Group(rest, { name: "Clipping Group" });
    shape.clone(c => {
      const gc = g.getCenterPoint(), sc = shape.getCenterPoint();
      c.set({ left: sc.x - gc.x, top: sc.y - gc.y, originX: "center", originY: "center", absolutePositioned: false, fill: "#000", stroke: null, opacity: 1, shadow: null });
      g.clipPath = c;
      g.maskShape = shape.toObject(PROPS);
      applyToolState(g);
      note("Make Clipping Mask");
      cv.insertAt(g, Math.max(0, index));
      cv.setActiveObject(g);
      cv.requestRenderAll(); changed();
    }, PROPS);
  }
  function unmask() {
    const g = cv.getActiveObject();
    if (!g || g.type !== "group" || !g.clipPath) return;
    const data = g.maskShape;
    g.clipPath = null; delete g.maskShape;
    note("Release Clipping Mask");
    g.toActiveSelection();
    cv.getActiveObjects().forEach(applyToolState);
    if (data) F.util.enlivenObjects([data], ([shape]) => { if (shape) { applyToolState(shape); cv.add(shape); } cv.requestRenderAll(); changed(); });
    else { cv.requestRenderAll(); changed(); }
  }

  /* ---------- Combine shapes (paper.js boolean operations) ---------- */
  let paperReady = null;
  const ensurePaper = () => paperReady || (paperReady = (window.paper ? Promise.resolve() : loadScript("js/vendor/paper-core.min.js"))
    .then(() => { window.paper.setup(document.createElement("canvas")); }));
  // Outline of an object as SVG path data in scene coordinates
  function sceneData(o, keepOpen = false) {
    if (o.type === "path" && !o.anchors) {
      // fabric keeps paths as absolute M, L, C, Q and Z commands
      return o.path.map(c => {
        const [cmd, ...n] = c, pts = [];
        for (let i = 0; i < n.length; i += 2) { const p = toScene(o, n[i], n[i + 1]); pts.push(f2(p.x), f2(p.y)); }
        return cmd + " " + pts.join(" ");
      }).join(" ");
    }
    const v = asVector(o);
    if (!v) return null;
    const P = (x, y) => toScene(v, x, y), an = v.anchors;
    const pt = an.map(a => ({ p: P(a.x, a.y), i: P(a.x + a.ix, a.y + a.iy), o: P(a.x + a.ox, a.y + a.oy) }));
    const seg = (j, k) => ((an[j].ox || an[j].oy || an[k].ix || an[k].iy)
      ? ` C ${f2(pt[j].o.x)} ${f2(pt[j].o.y)} ${f2(pt[k].i.x)} ${f2(pt[k].i.y)} ${f2(pt[k].p.x)} ${f2(pt[k].p.y)}`
      : ` L ${f2(pt[k].p.x)} ${f2(pt[k].p.y)}`);
    let d = `M ${f2(pt[0].p.x)} ${f2(pt[0].p.y)}`;
    for (let i = 1; i < an.length; i++) d += seg(i - 1, i);
    return keepOpen && !v.closed ? d : d + seg(an.length - 1, 0) + " Z";
  }
  const combinable = () => cv.getObjects().filter(o => active().includes(o)).filter(o => !isText(o) && o.type !== "image" && o.type !== "group");
  async function combine(op) {
    const list = combinable();
    if (list.length < 2) { toast(tr("Select two or more shapes to combine.")); return; }
    cv.discardActiveObject();
    try { await ensurePaper(); } catch (e) { paperReady = null; toast(tr("Couldn't load the shape tools. Check your connection.")); return; }
    const P = window.paper;
    const items = list.map(o => P.PathItem.create(sceneData(o)));
    let res = items[0];
    for (let i = 1; i < items.length; i++) res = res[op](items[i]);
    const d = res.pathData;
    if (!d) { P.project.clear(); reselect(list); toast(tr("Nothing left after combining.")); return; }
    const base = list[0], label = { unite: "Union", subtract: "Subtract", intersect: "Intersect", exclude: "Exclude" }[op];
    const one = op !== "exclude" && fromPaper(res, Object.assign(styleOf(base), { fill: base.fill || "#1f7aff" }), label);
    const out = one && one.length === 1 ? one[0] : new F.Path(d, { fill: base.fill || "#1f7aff", stroke: base.stroke, strokeWidth: base.strokeWidth, opacity: base.opacity, shadow: base.shadow,
      fillRule: op === "exclude" ? "evenodd" : "nonzero", name: label, kind: "shape", strokeUniform: !prefs.scaleStrokes });
    P.project.clear();
    const index = cv.getObjects().indexOf(base);
    hist.busy++;
    list.forEach(o => cv.remove(o));
    hist.busy--;
    applyToolState(out);
    note(label);
    cv.insertAt(out, index);
    cv.setActiveObject(out);
    cv.requestRenderAll();
    changed(); refreshUI();
  }

  /* =====================================================================
     Paint: fill and stroke
     ===================================================================== */
  const toHex = c => {
    if (!c || typeof c !== "string") return null;
    try { return "#" + new F.Color(c).toHex().toLowerCase(); } catch (e) { return null; }
  };
  const isGrad = c => c && typeof c === "object" && c.colorStops;
  const alphaOf = c => { if (!c || typeof c !== "string") return 1; try { return Math.round(new F.Color(c).getAlpha() * 1000) / 1000; } catch (e) { return 1; } };
  const solidCss = c => { if (!c || typeof c !== "string") return null; try { const x = new F.Color(c); return x.getAlpha() < 1 ? x.toRgba() : "#" + x.toHex().toLowerCase(); } catch (e) { return null; } };
  const paintCss = c => (c && typeof c === "object" && c.source && !c.colorStops ? `url("${c.source.src || ""}") center / 14px` : isGrad(c) ? `linear-gradient(90deg, ${c.colorStops.map(s => `${s.color} ${round(s.offset * 100)}%`).join(", ")})` : solidCss(c) || "transparent");
  // the colour picker writes opacity next to the hex (data-alpha); turn that into the colour Fabric gets
  const pickVal = el => { const a = el.dataset.alpha; if (a == null || a === "" || +a >= .999) return el.value; const x = new F.Color(el.value); x.setAlpha(+a); return x.toRgba(); };
  // colours already in the design, for the picker's "In this design" row
  window.DS_DOC_COLORS = () => {
    const out = [], add = c => { if (typeof c !== "string") return; let k; try { const x = new F.Color(c); if (!x.getSource()) return; k = "#" + x.toHex().toLowerCase() + (x.getAlpha() < .999 ? Math.round(x.getAlpha() * 255).toString(16).padStart(2, "0") : ""); } catch (e) { return; } if (!out.includes(k)) out.push(k); };
    flat(cv.getObjects()).forEach(o => { [o.fill, o.stroke].forEach(c => isGrad(c) ? c.colorStops.forEach(st => add(st.color)) : add(c)); });
    doc.artboards.forEach(a => add(a.bg));
    return out;
  };
  const firstOf = (k, o = cv.getActiveObject()) => {
    if (!o) return paint[k];
    const t = o.type === "activeSelection" ? o.getObjects()[0] : o;
    const p = iconParts(t)[0];
    if (t.type === "group" && t.kind !== "icon") { const f = flat([t])[0]; return f ? f[k] : null; }
    return t.kind === "icon" && k === "fill" ? p.stroke : t.kind === "icon" ? null : p[k];
  };
  function setPaint(k, v, commitNow = true) {
    const list = active();
    if (!list.length) { paint[k] = v; if (k === "stroke" && v && !paint.strokeWidth) paint.strokeWidth = 2; syncPaint(); return; }
    list.forEach(o => {
      if (o.kind === "icon") { if (k === "fill") iconParts(o).forEach(p => p.set("stroke", v)); o.dirty = true; return; }
      if (o.type === "group") { flat([o]).forEach(p => { if (k === "fill" ? p.fill : p.stroke) { p.set(k, v); p[k + "Sw"] = swLink; } }); o.dirty = true; return; }
      if (k === "fill" && o.type === "line") { o.set("stroke", v); o.strokeSw = swLink; return; }
      o.set(k, v); o[k + "Sw"] = swLink;
      if (k === "stroke" && v && !o.strokeWidth) o.set("strokeWidth", 2);
    });
    cv.requestRenderAll();
    syncPaint();
    if (commitNow) { note(k === "fill" ? "Fill" : "Stroke"); changed(); }
  }
  function syncPaint() {
    const f = $(".cx-paint-f", root), s = $(".cx-paint-s", root);
    // with a selection the swatches show its colours, otherwise the colours for new shapes
    const sel = active().length > 0, fill = sel ? firstOf("fill") : paint.fill, stroke = sel ? firstOf("stroke") : paint.stroke;
    f.style.setProperty("--c", paintCss(fill)); f.classList.toggle("is-none", !fill);
    s.style.setProperty("--c", paintCss(stroke)); s.classList.toggle("is-none", !stroke);
    $("[data-paintin=fill]", root).value = toHex(isGrad(fill) ? fill.colorStops[0].color : fill) || "#ffffff";
    $("[data-paintin=stroke]", root).value = toHex(isGrad(stroke) ? stroke.colorStops[0].color : stroke) || "#000000";
    $("[data-paintin=fill]", root).dataset.alpha = isGrad(fill) ? 1 : alphaOf(fill);
    $("[data-paintin=stroke]", root).dataset.alpha = isGrad(stroke) ? 1 : alphaOf(stroke);
    $("[data-paint]", root).dataset.focus = paint.focus;
  }
  // The swatches recolour the selection live (one undo step when the picker closes),
  // or set the colours for the next shapes when nothing is selected
  const paintIn = (e, done) => {
    const k = e.target.dataset.paintin;
    if (!k) return;
    paint.focus = k;
    const pv = pickVal(e.target);
    if (active().length) { setPaint(k, pv, done); if (done) refreshUI(); return; }
    paint[k] = pv;
    if (k === "stroke" && !paint.strokeWidth) paint.strokeWidth = 2;
    syncPaint();
  };
  $("[data-paint]", root).addEventListener("input", e => paintIn(e, false));
  $("[data-paint]", root).addEventListener("change", e => paintIn(e, true));
  const swapPaint = () => {
    const f = firstOf("fill"), s = firstOf("stroke");
    if (!active().length) { paint.fill = s; paint.stroke = f; syncPaint(); return; }
    active().forEach(o => { if (o.type !== "group" && o.kind !== "icon") o.set({ fill: s, stroke: f, strokeWidth: f && !o.strokeWidth ? 2 : o.strokeWidth }); });
    cv.requestRenderAll(); syncPaint(); note("Swap Fill and Stroke"); changed(); refreshUI();
  };
  const defaultPaint = () => { Object.assign(paint, DEFAULT_PAINT); if (active().length) { setPaint("fill", DEFAULT_PAINT.fill); setPaint("stroke", null); } syncPaint(); refreshUI(); };
  function gradientFor(o, stops, type = "linear", angle = 0) {
    const w = o.width || 100, h = o.height || 100;
    const r = angle * Math.PI / 180, dx = Math.cos(r), dy = Math.sin(r), L = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const cx = w / 2, cy = h / 2;   // gradient coordinates start at the object's top-left
    const coords = type === "radial"
      ? { x1: cx, y1: cy, r1: 0, x2: cx, y2: cy, r2: Math.max(w, h) / 2 }
      : { x1: cx - dx * L, y1: cy - dy * L, x2: cx + dx * L, y2: cy + dy * L };
    const g = new F.Gradient({ type, coords, colorStops: stops.map((c, i) => ({ offset: i / (stops.length - 1), color: c })) });
    g.angle = angle;
    return g;
  }
  function setGradient(stops, type = "linear", angle = 0) {
    active().forEach(o => { if (o.type !== "group" && o.kind !== "icon" && o.type !== "line") { o.set("fill", gradientFor(o, stops, type, angle)); o.dirty = true; } });
    cv.requestRenderAll(); note("Gradient"); changed(); refreshUI();
  }
  const gradStops = c => (isGrad(c) ? c.colorStops.map(s => toHex(s.color) || "#000000") : [toHex(c) || "#1f7aff", "#7c5cff"]);

  /* =====================================================================
     Tools
     ===================================================================== */
  let drag = null, pen = null, spaceHeld = false, toolBeforeSpace = null;
  const groupTool = {};
  function setTool(id, temp = false) {
    if (pen && id !== "pen") finishPen(false);
    if (curv && id !== "curvature") finishCurv(false);
    t2 = null; mouseBrush = null; sb = null;
    if (cv.getActiveObject() && cv.getActiveObject().isEditing) cv.getActiveObject().exitEditing();
    tool = id;
    if (!temp) TOOL_GROUPS.forEach(g => { if (g !== "|" && g.some(t => t[0] === id)) groupTool[g[0][0]] = id; });
    $$(".cx-tool[data-group]", root).forEach(b => {
      const g = JSON.parse(b.dataset.group), cur = g.includes(id) ? id : (groupTool[g[0]] || g[0]);
      if (b.dataset.tool !== cur) { b.dataset.tool = cur; b.innerHTML = ui(cur); const info = TOOL_INFO[cur]; b.setAttribute("aria-label", tr(info.name)); b.dataset.tip = tr(info.name) + (info.key ? ` · ${keyLabel(info.key)}` : ""); }
      b.classList.toggle("is-on", g.includes(id));
    });
    const drawing = id === "pencil" || id === "brush";
    cv.isDrawingMode = drawing;
    if (drawing) {
      const b = new F.PencilBrush(cv);
      b.color = toHex(paint.stroke) || toHex(paint.fill) || "#000000";
      b.width = id === "brush" ? Math.max(8, (paint.strokeWidth || 2) * 5) : Math.max(2, paint.strokeWidth || 2);
      b.strokeLineCap = "round"; b.strokeLineJoin = "round"; b.decimate = id === "brush" ? 2.5 : 1.5;
      cv.freeDrawingBrush = b;
    }
    cv.selection = id === "select" || id === "direct";
    cv.skipTargetFind = !["select", "direct", "type", "eyedropper", "gradient", "magic-wand", "typepath", "distort", "crop-tool"].includes(id);
    if (["eraser", "blob", "knife", "shapebuilder"].includes(id)) ensurePaper().catch(() => {});
    if (id === "shapebuilder") sbStart().then(ok => { if (!ok && tool === "shapebuilder") toast(tr("Select two or more overlapping shapes, then use the Shape Builder.")); });
    cv.getObjects().forEach(applyToolState);
    const cursors = { select: "default", direct: "default", pen: "crosshair", type: "text", line: "crosshair", rect: "crosshair", rounded: "crosshair", ellipse: "crosshair",
      polygon: "crosshair", star: "crosshair", rotate: "crosshair", scale: "crosshair", eyedropper: "copy", gradient: "crosshair", artboard: "default", hand: "grab", zoom: "zoom-in",
      lasso: "crosshair", "magic-wand": "pointer", "crop-tool": "default", distort: "default", typepath: "text", eraser: "none", blob: "none", "add-anchor": "copy", "del-anchor": "pointer", anchor: "pointer", shapebuilder: "cell" };
    cv.defaultCursor = cursors[id] || "crosshair";
    cv.hoverCursor = id === "select" || id === "direct" ? "move" : cv.defaultCursor;
    if (id === "artboard") { abSelected = doc.active; cv.discardActiveObject(); }
    setDirectControls();
    if (!temp) showHint();
    cv.requestRenderAll();
    if (!temp) refreshUI();
  }
  // the status bar names the current tool and how to use it
  const showHint = () => { hintEl.innerHTML = `<b>${tr(TOOL_INFO[tool].name)}</b><span>${tr(TOOL_HINT[tool])}</span>`; };
  dock.addEventListener("click", e => {
    const more = e.target.closest("[data-more]");
    if (more) { openFlyout(more.previousElementSibling); return; }
    const b = e.target.closest(".cx-tool[data-group]");
    if (b) { setTool(b.dataset.tool); return; }
    const a = e.target.closest("[data-act]");
    if (a) { act(a.dataset.act, a, e); return; }
    const p = e.target.closest("[data-paint] label");
    if (p) { paint.focus = p.classList.contains("cx-paint-f") ? "fill" : "stroke"; syncPaint(); }
  });
  dock.addEventListener("contextmenu", e => { const b = e.target.closest(".cx-tool[data-group]"); if (b && JSON.parse(b.dataset.group).length > 1) { e.preventDefault(); openFlyout(b); } });
  function openFlyout(b) {
    const g = JSON.parse(b.dataset.group);
    menuPop.innerHTML = g.map(id => `<button type="button" data-fly="${id}" class="${id === tool ? "is-checked" : ""}"><i>${ui(id)}</i><span>${tr(TOOL_INFO[id].name)}</span><kbd>${keyLabel(TOOL_INFO[id].key)}</kbd></button>`).join("");
    menuPop.dataset.mode = "fly";
    menuPop.hidden = false;
    const R = root.getBoundingClientRect(), r = b.getBoundingClientRect();
    if (innerWidth >= 900) {
      // beside the tool column
      menuPop.style.left = (r.right - R.left + 6) + "px";
      menuPop.style.top = clamp(r.top - R.top - 4, 8, R.height - menuPop.offsetHeight - 8) + "px";
    } else {
      menuPop.style.left = clamp(r.left - R.left - 8, 8, R.width - menuPop.offsetWidth - 8) + "px";
      menuPop.style.top = (r.top - R.top - menuPop.offsetHeight - 12) + "px";
    }
  }

  /* ---------- Measurement tip ---------- */
  function showMeasure(e, text) {
    const R = body.getBoundingClientRect();
    measureEl.textContent = text; measureEl.hidden = false;
    measureEl.style.transform = `translate(${Math.round(e.clientX - R.left + 14)}px, ${Math.round(e.clientY - R.top + 18)}px)`;
  }
  const hideMeasure = () => { measureEl.hidden = true; };

  /* ---------- Smart guides: snap to artboard, objects, ruler guides and grid ---------- */
  let smart = [];
  const snapTargets = exclude => {
    const xs = [], ys = [];
    const a = ab();
    if (a) { xs.push(a.x, a.x + a.w / 2, a.x + a.w); ys.push(a.y, a.y + a.h / 2, a.y + a.h); }
    if (view.guides) { xs.push(...doc.guides.v); ys.push(...doc.guides.h); }
    // in a big file, only what's on screen is a target, and the engine already knows every box
    const known = engView && engView();
    if (known) known.forEach(([t, r]) => {
      if (exclude(t) || !t.visible) return;
      xs.push(r[0], (r[0] + r[2]) / 2, r[2]); ys.push(r[1], (r[1] + r[3]) / 2, r[3]);
    });
    else cv.getObjects().forEach(t => {
      if (exclude(t) || !t.visible) return;
      const r = t.getBoundingRect(true, true);
      xs.push(r.left, r.left + r.width / 2, r.left + r.width); ys.push(r.top, r.top + r.height / 2, r.top + r.height);
    });
    return { xs, ys };
  };
  const nearest = (targets, mine, th) => {
    let best = null;
    targets.forEach(v => mine.forEach(m => { const d = v - m; if (Math.abs(d) < th && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, v }; }));
    return best;
  };
  function snapPoint(p, exclude = () => false) {
    if (view.snapGrid) { const g = prefs.gridSize, a = ab(); p.x = a.x + Math.round((p.x - a.x) / g) * g; p.y = a.y + Math.round((p.y - a.y) / g) * g; }
    else if (view.pixel) { p.x = Math.round(p.x); p.y = Math.round(p.y); }
    if (!view.smart) return p;
    const { xs, ys } = snapTargets(exclude), th = 6 / zoom();
    const bx = nearest(xs, [p.x], th), by = nearest(ys, [p.y], th);
    smart = [];
    if (bx) { p.x += bx.d; smart.push({ x: bx.v }); }
    if (by) { p.y += by.d; smart.push({ y: by.v }); }
    return p;
  }
  cv.on("object:moving", e => {
    const o = e.target;
    if (view.snapGrid) {
      const g = prefs.gridSize, a = ab(), b = o.getBoundingRect(true, true);
      o.left += a.x + Math.round((b.left - a.x) / g) * g - b.left; o.top += a.y + Math.round((b.top - a.y) / g) * g - b.top;
    } else if (view.pixel) { o.left = Math.round(o.left); o.top = Math.round(o.top); }
    smart = [];
    if (view.smart) {
      const b = o.getBoundingRect(true, true);
      const { xs, ys } = o.__snapT || (o.__snapT = snapTargets(t => t === o || (o.type === "activeSelection" && o.contains(t)))), th = 6 / zoom();
      const bx = nearest(xs, [b.left, b.left + b.width / 2, b.left + b.width], th);
      const by = nearest(ys, [b.top, b.top + b.height / 2, b.top + b.height], th);
      if (bx) { o.left += bx.d; smart.push({ x: bx.v }); }
      if (by) { o.top += by.d; smart.push({ y: by.v }); }
    }
    o.setCoords();
    if (o.__start) showMeasure(e.e, `Δx  ${round(o.left - o.__start.left)}\nΔy  ${round(o.top - o.__start.top)}`);
  });
  cv.on("object:scaling", e => { const o = e.target; showMeasure(e.e, `W  ${round(o.getScaledWidth())}\nH  ${round(o.getScaledHeight())}`); });
  cv.on("object:rotating", e => { showMeasure(e.e, `${round(e.target.angle, 1)}°`); });
  cv.on("before:transform", e => { const o = e.transform.target; o.__start = { left: o.left, top: o.top }; o.__snapT = null; });
  cv.on("before:render", () => { if (cv.contextTop && !cv.isDrawingMode) cv.clearContext(cv.contextTop); });
  cv.on("after:render", () => drawTop());
  function drawTop() {
    const c = cv.contextTop;
    if (!c || exporting() || cv.isDrawingMode) return;
    const v = cv.viewportTransform;
    c.save();
    c.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
    const z = v[0];
    drawPro(c, z);
    if (smart.length) {
      c.strokeStyle = SMART; c.lineWidth = 1 / z;
      const inv = F.util.invertTransform(v), tl = F.util.transformPoint(new F.Point(0, 0), inv), br = F.util.transformPoint(new F.Point(cv.width, cv.height), inv);
      smart.forEach(g => { c.beginPath(); if (g.x != null) { c.moveTo(g.x, tl.y); c.lineTo(g.x, br.y); } else { c.moveTo(tl.x, g.y); c.lineTo(br.x, g.y); } c.stroke(); });
    }
    if (pen && pen.pts.length) {
      c.strokeStyle = UIC; c.lineWidth = 1.5 / z;
      c.stroke(new Path2D(pathFrom(pen.pts, false)));
      const last = pen.pts[pen.pts.length - 1];
      if (pen.hover && !pen.down) {
        c.setLineDash([4 / z, 3 / z]);
        c.beginPath(); c.moveTo(last.x, last.y);
        c.bezierCurveTo(last.x + last.ox, last.y + last.oy, pen.hover.x, pen.hover.y, pen.hover.x, pen.hover.y); c.stroke();
        c.setLineDash([]);
      }
      pen.pts.forEach((p, i) => {
        if (p === last) [[p.ix, p.iy], [p.ox, p.oy]].forEach(([hx, hy]) => { if (hx || hy) { c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + hx, p.y + hy); c.stroke(); c.beginPath(); c.arc(p.x + hx, p.y + hy, 3 / z, 0, Math.PI * 2); c.fillStyle = UIC; c.fill(); } });
        const s = (i === 0 && pen.closeHover ? 10 : 7) / z;
        c.fillStyle = i === pen.pts.length - 1 ? UIC : "#ffffff"; c.fillRect(p.x - s / 2, p.y - s / 2, s, s); c.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
      });
    }
    if (drag && drag.abNew) {
      c.strokeStyle = UIC; c.lineWidth = 1 / z; c.setLineDash([5 / z, 4 / z]);
      c.strokeRect(drag.abNew.x, drag.abNew.y, drag.abNew.w, drag.abNew.h); c.setLineDash([]);
    }
    if (drag && drag.box && drag.kind === "type") {
      c.strokeStyle = UIC; c.lineWidth = 1 / z; c.strokeRect(drag.box.x, drag.box.y, drag.box.w, drag.box.h);
    }
    if (TOOLS2[tool] && TOOLS2[tool].draw) TOOLS2[tool].draw(c, z);
    c.restore();
  }
  const topRender = () => { if (cv.contextTop) cv.clearContext(cv.contextTop); drawTop(); };

  /* ---------- Shapes drawn by dragging ---------- */
  const SHAPE_TOOLS = ["rect", "rounded", "ellipse", "polygon", "star", "line", "arc", "spiral", "rgrid", "pgrid"];
  const STAR = (n, inner = .42) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? inner : 1, a = Math.PI / n * i - Math.PI / 2; return { x: .5 + .5 * r * Math.cos(a), y: .5 + .5 * r * Math.sin(a) }; });
  const POLY = n => Array.from({ length: n }, (_, i) => { const a = Math.PI * 2 / n * i - Math.PI / 2; return { x: .5 + .5 * Math.cos(a), y: .5 + .5 * Math.sin(a) }; });
  // open paths and grids are drawn with the stroke colour (or the fill colour when there's no stroke)
  const lineLook = () => ({ fill: null, stroke: toHex(paint.stroke) || toHex(isGrad(paint.fill) ? null : paint.fill) || "#000000", strokeWidth: Math.max(1, paint.strokeWidth || 2), strokeLineCap: "round", strokeLineJoin: "round", strokeUniform: !prefs.scaleStrokes });
  const shapePaint = () => ({ fill: paint.fill, stroke: paint.stroke, strokeWidth: paint.stroke ? paint.strokeWidth : 0, strokeUniform: !prefs.scaleStrokes });
  function shapeBox(p0, p, e) {
    let w = p.x - p0.x, h = p.y - p0.y;
    if (e && e.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
    if (e && e.altKey) return { x: p0.x - Math.abs(w), y: p0.y - Math.abs(h), w: Math.abs(w) * 2, h: Math.abs(h) * 2 };
    return { x: Math.min(p0.x, p0.x + w), y: Math.min(p0.y, p0.y + h), w: Math.abs(w), h: Math.abs(h) };
  }
  function makeShape(kind, b, p0, p1, e) {
    const st = shapePaint();
    switch (kind) {
      case "rect": return new F.Rect(Object.assign({ left: b.x, top: b.y, width: b.w, height: b.h, name: "Rectangle", kind: "shape" }, st));
      case "rounded": { const r = Math.min(24, b.w / 4, b.h / 4); return new F.Rect(Object.assign({ left: b.x, top: b.y, width: b.w, height: b.h, rx: r, ry: r, name: "Rounded Rectangle", kind: "shape" }, st)); }
      case "ellipse": return new F.Ellipse(Object.assign({ left: b.x, top: b.y, rx: b.w / 2, ry: b.h / 2, name: "Ellipse", kind: "shape" }, st));
      case "polygon": case "star": {
        const unitPts = kind === "star" ? STAR(5) : POLY(6);
        return vector(unitPts.map(q => A(b.x + q.x * b.w, b.y + q.y * b.h)), true, Object.assign({ name: kind === "star" ? "Star" : "Polygon" }, st));
      }
      case "line": {
        let x2 = p1.x, y2 = p1.y;
        if (e && e.shiftKey) { const ang = Math.round(Math.atan2(y2 - p0.y, x2 - p0.x) / (Math.PI / 4)) * Math.PI / 4, len = Math.hypot(x2 - p0.x, y2 - p0.y); x2 = p0.x + Math.cos(ang) * len; y2 = p0.y + Math.sin(ang) * len; }
        return new F.Line([p0.x, p0.y, x2, y2], { stroke: toHex(paint.stroke) || toHex(paint.fill) || "#000000", strokeWidth: Math.max(1, paint.strokeWidth || 2), strokeLineCap: "round", strokeUniform: !prefs.scaleStrokes, name: "Line", kind: "shape" });
      }
      case "arc": {
        // a quarter ellipse from where the drag starts to where it ends
        let x1 = p1.x, y1 = p1.y;
        if (e && e.shiftKey) { const m = Math.max(Math.abs(x1 - p0.x), Math.abs(y1 - p0.y)); x1 = p0.x + Math.sign(x1 - p0.x || 1) * m; y1 = p0.y + Math.sign(y1 - p0.y || 1) * m; }
        return vector([A(p0.x, p0.y, 0, 0, 0, K * (y1 - p0.y)), A(x1, y1, -K * (x1 - p0.x), 0, 0, 0)], false, Object.assign({ name: "Arc" }, lineLook()));
      }
      case "spiral": {
        // an Archimedean spiral: four turns, drawn out from the centre
        const R = Math.max(1, Math.hypot(p1.x - p0.x, p1.y - p0.y)), a0 = Math.atan2(p1.y - p0.y, p1.x - p0.x), turns = 4, n = turns * 8;
        const pts = Array.from({ length: n + 1 }, (_, i) => { const a = a0 + i / n * turns * Math.PI * 2, r = R * (1 - i / n); return { x: p0.x + Math.cos(a) * r, y: p0.y + Math.sin(a) * r }; });
        return vector(curvAnchors(pts, false), false, Object.assign({ name: "Spiral" }, lineLook()));
      }
      case "rgrid": {
        const cols = 5, rows = 5;
        let d = `M ${f2(b.x)} ${f2(b.y)} H ${f2(b.x + b.w)} V ${f2(b.y + b.h)} H ${f2(b.x)} Z`;
        for (let i = 1; i < cols; i++) d += ` M ${f2(b.x + b.w * i / cols)} ${f2(b.y)} V ${f2(b.y + b.h)}`;
        for (let i = 1; i < rows; i++) d += ` M ${f2(b.x)} ${f2(b.y + b.h * i / rows)} H ${f2(b.x + b.w)}`;
        return new F.Path(d, Object.assign({ name: "Rectangular Grid", kind: "shape" }, lineLook()));
      }
      case "pgrid": {
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rings = 4, spokes = 8;
        let d = "";
        for (let i = 1; i <= rings; i++) {
          const rx = b.w / 2 * i / rings, ry = b.h / 2 * i / rings, kx = K * rx, ky = K * ry;
          d += ` M ${f2(cx + rx)} ${f2(cy)} C ${f2(cx + rx)} ${f2(cy + ky)} ${f2(cx + kx)} ${f2(cy + ry)} ${f2(cx)} ${f2(cy + ry)} C ${f2(cx - kx)} ${f2(cy + ry)} ${f2(cx - rx)} ${f2(cy + ky)} ${f2(cx - rx)} ${f2(cy)}`
            + ` C ${f2(cx - rx)} ${f2(cy - ky)} ${f2(cx - kx)} ${f2(cy - ry)} ${f2(cx)} ${f2(cy - ry)} C ${f2(cx + kx)} ${f2(cy - ry)} ${f2(cx + rx)} ${f2(cy - ky)} ${f2(cx + rx)} ${f2(cy)} Z`;
        }
        for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; d += ` M ${f2(cx)} ${f2(cy)} L ${f2(cx + Math.cos(a) * b.w / 2)} ${f2(cy + Math.sin(a) * b.h / 2)}`; }
        return new F.Path(d.trim(), Object.assign({ name: "Polar Grid", kind: "shape" }, lineLook()));
      }
      default: return null;
    }
  }

  /* ---------- Pen ---------- */
  function finishPen(closed) {
    if (!pen) return;
    const pts = pen.pts;
    pen = null;
    if (pts.length >= 2) {
      const o = vector(pts.map(p => Object.assign({}, p)), closed, {
        fill: closed ? paint.fill : null, stroke: paint.stroke || (closed ? null : "#000000"), strokeWidth: Math.max(1, paint.strokeWidth || 2), strokeUniform: !prefs.scaleStrokes, name: "Path"
      });
      if (!o.stroke && !o.fill) o.set({ stroke: "#000000" });
      addObject(o);
    }
    topRender();
  }

  /* ---------- Curvature: click points and the curve flows through them ---------- */
  let curv = null;
  const curvAnchors = (pts, closed) => {
    const n = pts.length;
    return pts.map((q, i) => {
      if (q.corner) return A(q.x, q.y);
      const prev = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const tx = (next.x - prev.x) / 6, ty = (next.y - prev.y) / 6;
      return A(q.x, q.y, -tx, -ty, tx, ty);
    });
  };
  function finishCurv(closed) {
    if (!curv) return;
    const pts = curv.pts;
    curv = null;
    if (pts.length >= 2) {
      const o = vector(curvAnchors(pts, closed), closed, {
        fill: closed ? paint.fill : null, stroke: paint.stroke || (closed ? null : "#000000"), strokeWidth: Math.max(1, paint.strokeWidth || 2), strokeUniform: !prefs.scaleStrokes, name: "Path"
      });
      if (!o.stroke && !o.fill) o.set({ stroke: "#000000" });
      addObject(o);
    }
    topRender();
  }

  /* ---------- Path geometry shared by the anchor, cutting and distort tools ---------- */
  const editable = o => !!o && o.visible !== false && !o.locked && !isText(o) && o.type !== "image" && o.type !== "group" && o.type !== "activeSelection";
  const styleOf = o => ({ fill: o.fill, stroke: o.stroke, strokeWidth: o.strokeWidth, strokeUniform: o.strokeUniform, strokeDashArray: o.strokeDashArray,
    strokeLineCap: o.strokeLineCap, strokeLineJoin: o.strokeLineJoin, opacity: o.opacity, shadow: o.shadow, globalCompositeOperation: o.globalCompositeOperation });
  // anchors in scene coordinates (handles stay relative to their anchor)
  const sceneAnchors = v => v.anchors.map(a => {
    const p = toScene(v, a.x, a.y), i = toScene(v, a.x + a.ix, a.y + a.iy), q = toScene(v, a.x + a.ox, a.y + a.oy);
    return A(p.x, p.y, i.x - p.x, i.y - p.y, q.x - p.x, q.y - p.y);
  });
  const reversed = pts => pts.slice().reverse().map(a => A(a.x, a.y, a.ox, a.oy, a.ix, a.iy));
  const bez = (c, t) => { const u = 1 - t; return { x: u * u * u * c[0].x + 3 * u * u * t * c[1].x + 3 * u * t * t * c[2].x + t * t * t * c[3].x, y: u * u * u * c[0].y + 3 * u * u * t * c[1].y + 3 * u * t * t * c[2].y + t * t * t * c[3].y }; };
  const isOpenPath = o => (o.kind === "vector" ? !o.closed : o.type === "line" || o.type === "polyline" || (o.type === "path" && !o.fill));
  // the path segment nearest to p, on the top-most object within tol: { o, j, t, pt }
  function segmentAt(p, tol = 6 / zoom()) {
    for (const o of cv.getObjects().slice().reverse()) {
      if (!editable(o)) continue;
      const v = o.kind === "vector" ? o : asVector(o);
      if (!v) continue;
      const sa = sceneAnchors(v), n = sa.length;
      let best = null;
      for (let j = 0; j < (v.closed ? n : n - 1); j++) {
        const a = sa[j], b = sa[(j + 1) % n], c = [a, { x: a.x + a.ox, y: a.y + a.oy }, { x: b.x + b.ix, y: b.y + b.iy }, b];
        let bt = 0, bd = Infinity;
        for (let s = 0; s <= 48; s++) { const q = bez(c, s / 48), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; bt = s / 48; } }
        for (let st = 1 / 96; st > 1e-4; st /= 2) [bt - st, bt + st].forEach(t => { if (t < 0 || t > 1) return; const q = bez(c, t), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; bt = t; } });
        if (bd < tol && (!best || bd < best.d)) best = { o, j, t: bt, d: bd, pt: bez(c, bt) };
      }
      if (best) return best;
    }
    return null;
  }
  // the anchor point nearest to p: { o, i, pt }
  function anchorAt(p, tol = 7 / zoom()) {
    for (const o of cv.getObjects().slice().reverse()) {
      if (!editable(o)) continue;
      const v = o.kind === "vector" ? o : asVector(o);
      if (!v) continue;
      let best = null;
      sceneAnchors(v).forEach((a, i) => { const d = Math.hypot(a.x - p.x, a.y - p.y); if (d < tol && (!best || d < best.d)) best = { o, i, d, pt: a }; });
      if (best) return best;
    }
    return null;
  }
  // live shapes become editable paths the moment a tool needs their points
  const ensureVector = o => (o.kind === "vector" ? o : expand(o));
  // split segment j at t (de Casteljau); returns the new anchor's index
  function splitAt(v, j, t) {
    const an = v.anchors, n = an.length, a = an[j], b = an[(j + 1) % n];
    const curved = a.ox || a.oy || b.ix || b.iy;
    const L = (u, w) => ({ x: u.x + (w.x - u.x) * t, y: u.y + (w.y - u.y) * t });
    const p0 = { x: a.x, y: a.y }, p1 = { x: a.x + a.ox, y: a.y + a.oy }, p2 = { x: b.x + b.ix, y: b.y + b.iy }, p3 = { x: b.x, y: b.y };
    const p01 = L(p0, p1), p12 = L(p1, p2), p23 = L(p2, p3), p012 = L(p01, p12), p123 = L(p12, p23), m = L(p012, p123);
    const N = curved ? A(m.x, m.y, p012.x - m.x, p012.y - m.y, p123.x - m.x, p123.y - m.y) : A(m.x, m.y);
    if (curved) { a.ox = p01.x - a.x; a.oy = p01.y - a.y; b.ix = p23.x - b.x; b.iy = p23.y - b.y; }
    an.splice(j + 1, 0, N);
    return j + 1;
  }
  const refreshPath = v => { rebuild(v); if (v.__direct === "direct") v.controls = vectorControls(v); cv.requestRenderAll(); };
  function replaceObj(o, list) {
    const i = cv.getObjects().indexOf(o);
    hist.busy++;
    cv.remove(o);
    list.forEach((n, k) => { applyToolState(n); cv.insertAt(n, i + k); n.setCoords(); });
    hist.busy--;
  }

  function addAnchorAt(p) {
    const h = segmentAt(p);
    if (!h) return;
    const v = ensureVector(h.o);
    splitAt(v, h.j, h.t);
    refreshPath(v); note("Add Anchor Point"); changed();
  }
  function deleteAnchorAt(p) {
    const h = anchorAt(p);
    if (!h) return;
    const v = ensureVector(h.o);
    if (v.anchors.length <= (v.closed ? 3 : 2)) { toast(tr("A path needs at least that many points.")); return; }
    v.anchors.splice(h.i, 1);
    refreshPath(v); note("Delete Anchor Point"); changed();
  }
  function cutAt(p) {
    const h = segmentAt(p);
    if (!h) return;
    const v = ensureVector(h.o), k = splitAt(v, h.j, h.t), an = v.anchors;
    if (v.closed) {
      // the closed path opens at the cut
      const pts = [...an.slice(k), ...an.slice(0, k + 1)].map(a => Object.assign({}, a));
      pts[0].ix = pts[0].iy = 0; pts[pts.length - 1].ox = pts[pts.length - 1].oy = 0;
      v.anchors = pts; v.closed = false;
      refreshPath(v);
    } else {
      // an open path becomes two paths
      const sa = sceneAnchors(v), second = sa.slice(k).map(a => Object.assign({}, a));
      second[0].ix = second[0].iy = 0;
      v.anchors = an.slice(0, k + 1); v.anchors[k].ox = v.anchors[k].oy = 0;
      refreshPath(v);
      if (second.length > 1) { const w = vector(second, false, Object.assign(styleOf(v), { name: v.name || "Path" })); hist.busy++; applyToolState(w); cv.insertAt(w, cv.getObjects().indexOf(v) + 1); hist.busy--; }
    }
    note("Cut Path"); changed(); refreshUI();
  }

  /* ---------- paper.js results back into objects ---------- */
  // Single outlines become editable paths; outlines with holes stay compound paths
  function fromPaper(item, style, name) {
    const parts = (item.children ? item.children.slice() : [item]).filter(c => c.segments && c.segments.length > 1);
    if (!parts.length) return [];
    const toAnchors = path => path.segments.map(sg => A(sg.point.x, sg.point.y, sg.handleIn.x, sg.handleIn.y, sg.handleOut.x, sg.handleOut.y));
    const outerDir = parts.reduce((b, c) => (Math.abs(c.area) > Math.abs(b.area) ? c : b)).clockwise;
    const outers = parts.filter(c => c.clockwise === outerDir), holes = parts.filter(c => c.clockwise !== outerDir);
    return outers.map(out => {
      const mine = holes.filter(h => out.contains(h.interiorPoint));
      const opts = Object.assign({}, style, { name, strokeUniform: !prefs.scaleStrokes });
      if (!mine.length) return vector(toAnchors(out), out.closed, opts);
      return new F.Path([out, ...mine].map(c => c.pathData).join(" "), Object.assign(opts, { fillRule: "evenodd", kind: "shape" }));
    });
  }
  const paperOf = o => { const d = sceneData(o); return d ? window.paper.PathItem.create(d) : null; };
  const boxHit = (o, b) => { const r = o.getBoundingRect(true, true); return !(r.left > b.right || r.left + r.width < b.left || r.top > b.bottom || r.top + r.height < b.top); };
  // the outline of a round brush dragged through pts
  function strokeOutline(pts, r) {
    const P = window.paper;
    const kept = pts.filter((q, i) => i === 0 || i === pts.length - 1 || Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > 0);
    const step = [kept[0]];
    kept.forEach(q => { const l = step[step.length - 1]; if (Math.hypot(q.x - l.x, q.y - l.y) >= r * .5) step.push(q); });
    if (step[step.length - 1] !== kept[kept.length - 1]) step.push(kept[kept.length - 1]);
    let res = new P.Path.Circle(new P.Point(step[0].x, step[0].y), r);
    for (let i = 1; i < step.length; i++) {
      const a = step[i - 1], b = step[i], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L * r, ny = (b.x - a.x) / L * r;
      const quad = new P.Path({ segments: [[a.x + nx, a.y + ny], [b.x + nx, b.y + ny], [b.x - nx, b.y - ny], [a.x - nx, a.y - ny]], closed: true });
      const dot = new P.Path.Circle(new P.Point(b.x, b.y), r);
      const next = res.unite(quad).unite(dot);
      [res, quad, dot].forEach(x => x.remove());
      res = next;
    }
    return res;
  }
  // which objects a cutting stroke can change: filled, closed shapes and paths
  const cuttable = o => editable(o) && !!o.fill && !isOpenPath(o);

  async function eraseAlong(pts, r) {
    await ensurePaper();
    const cut = strokeOutline(pts, r), cb = cut.bounds;
    let touched = 0;
    cv.getObjects().slice().forEach(o => {
      if (!cuttable(o) || !boxHit(o, cb)) return;
      const item = paperOf(o);
      if (!item) return;
      const res = item.subtract(cut);
      if (Math.abs(Math.abs(res.area) - Math.abs(item.area)) < .5) return;
      touched++;
      replaceObj(o, fromPaper(res, styleOf(o), o.name || "Path"));
    });
    window.paper.project.clear();
    if (touched) { cv.discardActiveObject(); note("Erase"); changed(); refreshUI(); }
    cv.requestRenderAll();
  }
  async function blobAlong(pts, r) {
    await ensurePaper();
    let shape = strokeOutline(pts, r);
    const fill = toHex(isGrad(paint.fill) ? null : paint.fill) || toHex(paint.stroke) || "#000000";
    // touching blobs of the same colour join the new one
    const merge = cv.getObjects().filter(o => o.name === "Blob" && toHex(o.fill) === fill && editable(o) && boxHit(o, shape.bounds));
    let at = cv.getObjects().length;
    merge.forEach(o => {
      const item = paperOf(o);
      if (!item || !(item.intersects(shape) || item.contains(shape.interiorPoint) || shape.contains(item.interiorPoint))) return;
      shape = shape.unite(item);
      at = Math.min(at, cv.getObjects().indexOf(o));
      hist.busy++; cv.remove(o); hist.busy--;
    });
    const out = fromPaper(shape, { fill, stroke: null, strokeWidth: 0 }, "Blob");
    window.paper.project.clear();
    hist.busy++;
    out.forEach((n, k) => { applyToolState(n); cv.insertAt(n, at + k); n.setCoords(); });
    hist.busy--;
    note(tr("Draw") + " " + tr("Blob")); changed(); cv.requestRenderAll(); refreshUI();
  }
  async function knifeAlong(pts) {
    if (pts.length < 2) return;
    await ensurePaper();
    const blade = strokeOutline(pts, .35 / zoom()), bb = blade.bounds;
    let touched = 0;
    cv.getObjects().slice().forEach(o => {
      if (!cuttable(o) || !boxHit(o, bb)) return;
      const item = paperOf(o);
      if (!item || !item.intersects(blade)) return;
      const pieces = fromPaper(item.subtract(blade), styleOf(o), o.name || "Path");
      if (pieces.length < 2) return;
      touched++;
      replaceObj(o, pieces);
    });
    window.paper.project.clear();
    if (touched) { cv.discardActiveObject(); note("Knife"); changed(); refreshUI(); } else toast(tr("Drag all the way across a filled shape to slice it."));
    cv.requestRenderAll();
  }

  /* ---------- Shape Builder: merge or remove the areas where shapes overlap ---------- */
  let sb = null;
  async function sbStart(list = combinable()) {
    sb = null;
    if (list.length < 2) return false;
    // objects inside a multiple selection report positions relative to it, so let it go first
    if (cv.getActiveObject() && cv.getActiveObject().type === "activeSelection") cv.discardActiveObject();
    await ensurePaper();
    window.paper.project.clear();
    sb = { shapes: list, items: list.map(o => window.paper.PathItem.create(sceneData(o))), hover: null, picks: null };
    cv.requestRenderAll(); renderCtrl(); topRender();
    return true;
  }
  function sbRegion(p) {
    const P = window.paper, pt = new P.Point(p.x, p.y);
    const inside = sb.items.map((it, i) => (it.contains(pt) ? i : -1)).filter(i => i > -1);
    if (!inside.length) return null;
    let r = sb.items[inside[0]].clone({ insert: false });
    inside.slice(1).forEach(i => { r = r.intersect(sb.items[i], { insert: false }); });
    sb.items.forEach((it, i) => { if (!inside.includes(i)) r = r.subtract(it, { insert: false }); });
    return { key: inside.join(","), inside, path: r, d: r.pathData };
  }
  function sbFinish(remove) {
    const picks = Object.values(sb.picks || {});
    sb.picks = null;
    if (!picks.length) return;
    let area = picks[0].path;
    picks.slice(1).forEach(r => { area = area.unite(r.path, { insert: false }); });
    const order = cv.getObjects(), involved = [...new Set(picks.flatMap(r => r.inside))];
    const top = involved.reduce((b, i) => (order.indexOf(sb.shapes[i]) > order.indexOf(sb.shapes[b]) ? i : b), involved[0]);
    const kept = [];
    let insertAt = order.indexOf(sb.shapes[top]) + 1;
    sb.shapes.forEach((o, i) => {
      if (!involved.includes(i)) { kept.push(o); return; }
      const rest = fromPaper(sb.items[i].subtract(area, { insert: false }), styleOf(o), o.name || "Shape");
      if (cv.getObjects().indexOf(o) < insertAt) insertAt += rest.length - 1;
      replaceObj(o, rest);
      kept.push(...rest);
    });
    if (!remove) {
      const made = fromPaper(area, styleOf(sb.shapes[top]), "Shape");
      hist.busy++;
      made.forEach((n, k) => { applyToolState(n); cv.insertAt(n, Math.min(insertAt + k, cv.getObjects().length)); n.setCoords(); });
      hist.busy--;
      kept.push(...made);
    }
    note(remove ? "Shape Builder: Remove" : "Shape Builder: Merge"); changed();
    sbStart(kept.filter(o => cv.getObjects().includes(o))).then(() => { refreshUI(); topRender(); });
  }

  /* ---------- Type on a path ---------- */
  function typeOnPath(o) {
    const d = o && !isText(o) && sceneData(o, true);
    if (!d) { toast(tr("Click a path or shape to type along it.")); return; }
    const path = new F.Path(d, { fill: null, stroke: null, strokeWidth: 0 });
    const fill = toHex(paint.fill) && !["#ffffff", DEFAULT_PAINT.fill].includes(toHex(paint.fill)) ? paint.fill : "#0f0f0f";
    const size = Math.max(12, Math.round(Math.min(64 * unit(), Math.max(path.width, path.height) / 8)));
    const t = new F.IText(tr("Type along the path"), { fontFamily: charState.family, fontWeight: charState.weight, fontSize: size, fill, path, left: path.left, top: path.top, name: "Text on Path", kind: "text", charSpacing: 0 });
    loadFont(charState.family, charState.weight).then(() => {
      setTool("select");
      addObject(t);
      t.enterEditing(); t.selectAll();
      refreshUI();
    });
  }

  /* ---------- Free Distort: drag the four corners ---------- */
  function startDistort(v) {
    const xs = v.anchors.map(a => a.x), ys = v.anchors.map(a => a.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
    v.__dist = { x0, y0, w: Math.max(1e-6, x1 - x0), h: Math.max(1e-6, y1 - y0), a0: v.anchors.map(a => Object.assign({}, a)), c: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] };
    const dist = v.__dist;
    const map = (x, y) => {
      const u = (x - dist.x0) / dist.w, w = (y - dist.y0) / dist.h, [a, b, c, d] = dist.c;
      return { x: (1 - u) * (1 - w) * a.x + u * (1 - w) * b.x + u * w * c.x + (1 - u) * w * d.x, y: (1 - u) * (1 - w) * a.y + u * (1 - w) * b.y + u * w * c.y + (1 - u) * w * d.y };
    };
    const controls = {};
    dist.c.forEach((cn, k) => {
      controls["d" + k] = new F.Control({
        positionHandler: (dim, m, obj) => F.util.transformPoint(new F.Point(dist.c[k].x - obj.pathOffset.x, dist.c[k].y - obj.pathOffset.y), F.util.multiplyTransformMatrices(obj.canvas.viewportTransform, obj.calcTransformMatrix())),
        cursorStyle: "crosshair", actionName: "distort",
        actionHandler: (e, tr2, x, y) => {
          dist.c[k] = toLocal(v, x, y);
          v.anchors = dist.a0.map(a => {
            const p = map(a.x, a.y), i = map(a.x + a.ix, a.y + a.iy), q = map(a.x + a.ox, a.y + a.oy);
            return A(p.x, p.y, i.x - p.x, i.y - p.y, q.x - p.x, q.y - p.y);
          });
          rebuild(v);
          return true;
        },
        render: (ctx, left, top) => { ctx.save(); ctx.fillStyle = "#ffffff"; ctx.strokeStyle = UIC; ctx.lineWidth = 1.5; ctx.fillRect(left - 4, top - 4, 8, 8); ctx.strokeRect(left - 4, top - 4, 8, 8); ctx.restore(); }
      });
    });
    v.controls = controls; v.hasBorders = false; v.__direct = "distort";
  }

  /* ---------- Crop Image: drag the edges of a picture ---------- */
  function cropControls(o) {
    const el = o.getElement(), W = el.naturalWidth || el.width, H = el.naturalHeight || el.height;
    const M = () => o.calcTransformMatrix();
    const edges = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1], tl: [-1, -1], tr: [1, -1], bl: [-1, 1], br: [1, 1] };
    const controls = {};
    Object.entries(edges).forEach(([key, [ex, ey]]) => {
      controls["c" + key] = new F.Control({
        x: ex / 2, y: ey / 2, cursorStyle: ex && ey ? (ex * ey > 0 ? "nwse-resize" : "nesw-resize") : ex ? "ew-resize" : "ns-resize", actionName: "crop",
        actionHandler: (e, t, x, y) => {
          const l = F.util.transformPoint(new F.Point(x, y), F.util.invertTransform(M()));
          let dx = 0, dy = 0, cx = o.cropX || 0, cy = o.cropY || 0, w = o.width, h = o.height;
          if (ex < 0) { const nl = clamp(l.x, -w / 2 - cx, w / 2 - 8); dx = nl + w / 2; cx += dx; w -= dx; }
          if (ex > 0) { const nr = clamp(l.x, -w / 2 + 8, w / 2 + (W - cx - w)); dx = nr - w / 2; w += dx; }
          if (ey < 0) { const nt = clamp(l.y, -h / 2 - cy, h / 2 - 8); dy = nt + h / 2; cy += dy; h -= dy; }
          if (ey > 0) { const nb = clamp(l.y, -h / 2 + 8, h / 2 + (H - cy - h)); dy = nb - h / 2; h += dy; }
          const c = F.util.transformPoint(new F.Point(dx / 2, dy / 2), M());
          o.set({ cropX: cx, cropY: cy, width: w, height: h });
          if (o.kindRadius) { const r = o.kindRadius / (o.scaleX || 1); o.set("clipPath", new F.Rect({ width: w, height: h, rx: r, ry: r, originX: "center", originY: "center" })); }
          o.setPositionByOrigin(c, "center", "center");
          o.setCoords();
          return true;
        },
        render: (ctx, left, top) => {
          ctx.save(); ctx.fillStyle = "#ffffff"; ctx.strokeStyle = UIC; ctx.lineWidth = 1.5;
          if (ex && ey) { ctx.fillRect(left - 4.5, top - 4.5, 9, 9); ctx.strokeRect(left - 4.5, top - 4.5, 9, 9); }
          else { const w2 = ex ? 4 : 12, h2 = ex ? 12 : 4; ctx.fillRect(left - w2 / 2, top - h2 / 2, w2, h2); ctx.strokeRect(left - w2 / 2, top - h2 / 2, w2, h2); }
          ctx.restore();
        }
      });
    });
    return controls;
  }

  /* ---------- Join, Simplify, Blend ---------- */
  function joinPaths() {
    const list = active().filter(o => editable(o) && isOpenPath(o));
    if (list.length === 1) { const v = ensureVector(list[0]); v.closed = true; refreshPath(v); note("Join"); changed(); refreshUI(); return; }
    if (list.length !== 2) { toast(tr("Select one or two open paths to join.")); return; }
    cv.discardActiveObject();
    const [v1, v2] = list.map(ensureVector);
    let a = sceneAnchors(v1), b = sceneAnchors(v2);
    const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), ends = [[d(a[a.length - 1], b[0]), 0], [d(a[a.length - 1], b[b.length - 1]), 1], [d(a[0], b[0]), 2], [d(a[0], b[b.length - 1]), 3]].sort((x, y) => x[0] - y[0])[0];
    if (ends[1] === 1) b = reversed(b);
    if (ends[1] === 2) a = reversed(a);
    if (ends[1] === 3) { a = reversed(a); b = reversed(b); }
    const last = a[a.length - 1], first = b[0];
    const pts = d(last, first) < 4 / zoom() ? [...a.slice(0, -1), A((last.x + first.x) / 2, (last.y + first.y) / 2, last.ix, last.iy, first.ox, first.oy), ...b.slice(1)] : [...a, ...b];
    const out = vector(pts, false, Object.assign(styleOf(v1), { name: v1.name || "Path" }));
    hist.busy++; cv.remove(v2); hist.busy--;
    replaceObj(v1, [out]);
    cv.setActiveObject(out); note("Join"); changed(); refreshUI();
  }
  async function simplifyPaths() {
    const list = combinable();
    if (!list.length) { toast(tr("Select a path to simplify.")); return; }
    await ensurePaper();
    cv.discardActiveObject();
    const made = [];
    list.forEach(o => {
      const item = paperOf(o);
      if (!item) return;
      const tol = Math.max(.5, 2.5 / zoom());
      (item.children || [item]).forEach(c => c.simplify && c.simplify(tol));
      const out = fromPaper(item, styleOf(o), o.name || "Path");
      if (out.length) { replaceObj(o, out); made.push(...out); }
    });
    window.paper.project.clear();
    reselect(made); note("Simplify"); changed(); refreshUI();
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  const mixColour = (x, y, t) => {
    const X = toHex(x), Y = toHex(y);
    if (!X || !Y) return t < .5 ? x : y;
    const p = new F.Color(X).getSource(), q = new F.Color(Y).getSource();
    return "#" + new F.Color(`rgb(${[0, 1, 2].map(i => Math.round(lerp(p[i], q[i], t))).join(",")})`).toHex().toLowerCase();
  };
  // evenly spaced points round an outline, starting from its top-most point
  function samplePoints(o, n) {
    const P = window.paper, item = paperOf(o);
    const path = item.children ? item.children[0] : item, L = path.length;
    const pts = Array.from({ length: n }, (_, i) => path.getPointAt(L * i / n));
    const s = pts.reduce((b, p, i) => (p.y < pts[b].y ? i : b), 0);
    const out = [...pts.slice(s), ...pts.slice(0, s)].map(p => A(p.x, p.y));
    return path.clockwise ? out : [out[0], ...out.slice(1).reverse()];
  }
  function blendDialog() {
    if (active().length !== 2) { toast(tr("Select two objects to blend between.")); return; }
    openDialog("Blend", `<div class="cx-form">${num("bl-steps", 6, { label: "Steps", min: 1, max: 100, d: 0, wide: true })}
      <p class="cx-note">Makes the in-between steps from one object to the other: position, size, rotation, colour and, for shapes, the outline.</p></div>`, [["Cancel", "close-dialog"], ["Blend", "do-blend", true]]);
  }
  async function doBlend() {
    const steps = clamp(+($('[data-k="bl-steps"]', dialog) || {}).value || 6, 1, 100);
    closeDialog();
    const [a, b] = cv.getObjects().filter(o => active().includes(o));
    if (!a || !b) return;
    cv.discardActiveObject();
    const va = editable(a) && asVector(a), vb = editable(b) && asVector(b);
    let sa = null, sb2 = null, closed = false;
    if (va && vb && va.closed === vb.closed) {
      closed = va.closed;
      if (va.anchors.length === vb.anchors.length) { sa = sceneAnchors(va); sb2 = sceneAnchors(vb); }
      else if (closed) { await ensurePaper(); sa = samplePoints(a, 72); sb2 = samplePoints(b, 72); window.paper.project.clear(); }
    }
    const ca = a.getCenterPoint(), cb = b.getCenterPoint(), made = [];
    for (let k = 1; k <= steps; k++) {
      const t = k / (steps + 1);
      const look = { fill: mixColour(a.fill, b.fill, t), stroke: mixColour(a.stroke, b.stroke, t), strokeWidth: lerp(a.strokeWidth || 0, b.strokeWidth || 0, t), opacity: lerp(a.opacity ?? 1, b.opacity ?? 1, t) };
      if (sa) {
        const pts = sa.map((p, i) => { const q = sb2[i]; return A(lerp(p.x, q.x, t), lerp(p.y, q.y, t), lerp(p.ix, q.ix, t), lerp(p.iy, q.iy, t), lerp(p.ox, q.ox, t), lerp(p.oy, q.oy, t)); });
        made.push(vector(pts, closed, Object.assign({ strokeUniform: !prefs.scaleStrokes, name: "Blend Step" }, look)));
      } else {
        const c = await new Promise(res => a.clone(res, PROPS));
        c.set({ scaleX: lerp(a.scaleX, b.scaleX * (b.width / (a.width || 1)), t), scaleY: lerp(a.scaleY, b.scaleY * (b.height / (a.height || 1)), t), angle: lerp(a.angle, b.angle, t), opacity: look.opacity, name: "Blend Step" });
        if (a.type !== "image" && a.type !== "group") c.set({ fill: look.fill, stroke: look.stroke });
        c.setPositionByOrigin(new F.Point(lerp(ca.x, cb.x, t), lerp(ca.y, cb.y, t)), "center", "center");
        made.push(c);
      }
    }
    const i = cv.getObjects().indexOf(a);
    hist.busy++;
    made.forEach((n, k) => { applyToolState(n); cv.insertAt(n, i + 1 + k); n.setCoords(); });
    hist.busy--;
    reselect([a, ...made, b]);
    group();
    const g = cv.getActiveObject();
    if (g && g.type === "group") g.set({ name: "Blend" });
    note("Blend"); changed(); refreshUI();
  }

  /* ---------- Tools that draw on top or need their own state ---------- */
  let t2 = null;   // the current drag of one of these tools
  const pointInPoly = (p, poly) => { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside; } return inside; };
  const brushR = () => Math.max(.5, prefs.brush / 2);
  const needActive = () => { const o = cv.getActiveObject(); if (!o) toast(tr("Select something first.")); return o; };
  const TOOLS2 = {
    lasso: {
      down: p => { t2 = { pts: [p] }; },
      move: p => { if (!t2) return; const l = t2.pts[t2.pts.length - 1]; if (Math.hypot(p.x - l.x, p.y - l.y) * zoom() > 2) { t2.pts.push(p); topRender(); } },
      up: (p, e) => {
        const poly = t2 ? t2.pts : []; t2 = null; topRender();
        if (poly.length < 3) { cv.discardActiveObject(); cv.requestRenderAll(); refreshUI(); return; }
        const hit = cv.getObjects().filter(o => {
          if (o.visible === false || o.locked) return false;
          const r = o.getBoundingRect(true, true), c = o.getCenterPoint();
          return [c, { x: r.left, y: r.top }, { x: r.left + r.width, y: r.top }, { x: r.left, y: r.top + r.height }, { x: r.left + r.width, y: r.top + r.height }].some(q => pointInPoly(q, poly));
        });
        reselect(e.shiftKey ? [...new Set([...active(), ...hit])] : hit); refreshUI();
      },
      draw: (c, z) => { if (!t2) return; c.strokeStyle = UIC; c.lineWidth = 1 / z; c.setLineDash([4 / z, 3 / z]); c.fillStyle = tint(UIC, .06); c.beginPath(); t2.pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.closePath(); c.fill(); c.stroke(); c.setLineDash([]); }
    },
    "magic-wand": {
      down: (p, e, opt) => {
        const t = opt.target;
        if (!t) { cv.discardActiveObject(); cv.requestRenderAll(); refreshUI(); return; }
        const key = o => (o.kind === "icon" ? toHex(iconParts(o)[0].stroke) : toHex(isGrad(o.fill) ? null : o.fill) || "s:" + toHex(o.stroke));
        const k = key(t);
        const same = cv.getObjects().filter(o => o.visible !== false && !o.locked && key(o) === k);
        reselect(e.shiftKey ? [...new Set([...active(), ...same])] : same); refreshUI();
        toast(`${same.length} ${tr(same.length === 1 ? "object" : "objects")}`);
      }
    },
    curvature: {
      down: (p, e) => {
        if (!curv) curv = { pts: [] };
        const f = curv.pts[0];
        if (f && curv.pts.length > 2 && Math.hypot(p.x - f.x, p.y - f.y) * zoom() < 9) { finishCurv(true); return; }
        const q = snapPoint({ x: p.x, y: p.y });
        curv.pts.push({ x: q.x, y: q.y, corner: e.altKey }); topRender();
      },
      move: p => {
        if (!curv) return;
        const f = curv.pts[0];
        curv.closeHover = f && curv.pts.length > 2 && Math.hypot(p.x - f.x, p.y - f.y) * zoom() < 9;
        curv.hover = curv.closeHover ? null : snapPoint({ x: p.x, y: p.y });
        topRender();
      },
      draw: (c, z) => {
        if (!curv || !curv.pts.length) return;
        const pts = curv.hover ? [...curv.pts, curv.hover] : curv.pts;
        c.strokeStyle = UIC; c.lineWidth = 1.5 / z;
        if (pts.length > 1) c.stroke(new Path2D(pathFrom(curvAnchors(pts, !!curv.closeHover), !!curv.closeHover)));
        curv.pts.forEach((q, i) => { const s = (i === 0 && curv.closeHover ? 10 : 7) / z; c.fillStyle = "#ffffff"; c.beginPath(); c.arc(q.x, q.y, s / 2, 0, Math.PI * 2); c.fill(); c.stroke(); });
      }
    },
    "add-anchor": { down: p => { addAnchorAt(p); t2 = { seg: segmentAt(p) }; topRender(); }, move: p => { t2 = { seg: segmentAt(p) }; topRender(); }, draw: (c, z) => drawHover(c, z, "seg") },
    "del-anchor": { down: p => { deleteAnchorAt(p); t2 = { anc: anchorAt(p) }; topRender(); }, move: p => { t2 = { anc: anchorAt(p) }; topRender(); }, draw: (c, z) => drawHover(c, z, "anc") },
    anchor: {
      down: p => { const h = anchorAt(p); if (!h) return; const v = ensureVector(h.o); t2 = { conv: { v, i: h.i, moved: false } }; },
      move: (p, e) => {
        if (t2 && t2.conv) {
          const { v, i } = t2.conv, a = v.anchors[i], l = toLocal(v, p.x, p.y);
          if (!t2.conv.moved && Math.hypot(l.x - a.x, l.y - a.y) * zoom() < 3) return;
          t2.conv.moved = true;
          a.ox = l.x - a.x; a.oy = l.y - a.y; a.ix = -a.ox; a.iy = -a.oy;
          rebuild(v); cv.requestRenderAll(); showMeasure(e, `${round(Math.hypot(a.ox, a.oy))} px`); return;
        }
        t2 = { anc: anchorAt(p) }; topRender();
      },
      up: () => { const cnv = t2 && t2.conv; t2 = null; if (!cnv) return; if (cnv.moved) { note("Convert Anchor Point"); changed(); } else toggleSmooth(cnv.v, cnv.i); refreshUI(); },
      draw: (c, z) => drawHover(c, z, "anc")
    },
    scissors: { down: p => { cutAt(p); t2 = null; topRender(); }, move: p => { t2 = { seg: segmentAt(p) }; topRender(); }, draw: (c, z) => drawHover(c, z, "seg") },
    eraser: brushTool(false),
    blob: brushTool(true),
    knife: {
      down: p => { t2 = { pts: [p] }; },
      move: p => { if (!t2) return; t2.pts.push(p); topRender(); },
      up: () => { const pts = t2 ? t2.pts : []; t2 = null; topRender(); knifeAlong(pts); },
      draw: (c, z) => { if (!t2) return; c.strokeStyle = "#ff3b30"; c.lineWidth = 1.25 / z; c.beginPath(); t2.pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); }
    },
    typepath: { down: (p, e, opt) => typeOnPath(opt.target) },
    reflect: {
      down: p => { const o = needActive(); if (!o) return; t2 = { o, c: o.getCenterPoint(), p }; },
      move: (p, e) => { if (!t2) return; t2.p = p; t2.shift = e.shiftKey; const d = Math.hypot(p.x - t2.c.x, p.y - t2.c.y); if (d * zoom() > 4) showMeasure(e, `${round(axisAngle())}°`); topRender(); },
      up: (p, e) => {
        if (!t2) return;
        const { o, c } = t2, phi = Math.hypot(p.x - c.x, p.y - c.y) * zoom() > 4 ? axisAngle() : 90;
        t2 = null; topRender();
        const go = target => { target.set({ flipY: !target.flipY, angle: (((2 * phi - target.angle) % 360) + 360) % 360 }); target.setPositionByOrigin(c, "center", "center"); target.setCoords(); cv.requestRenderAll(); cv.fire("object:modified", { target }); note("Reflect"); changed(); refreshUI(); };
        if (e.altKey && o.type !== "activeSelection") o.clone(cp => { applyToolState(cp); hist.busy++; cv.insertAt(cp, cv.getObjects().indexOf(o) + 1); hist.busy--; cv.setActiveObject(cp); go(cp); }, PROPS);
        else go(o);
      },
      draw: (c, z) => {
        if (!t2 || Math.hypot(t2.p.x - t2.c.x, t2.p.y - t2.c.y) * zoom() < 4) return;
        const a = axisAngle() * Math.PI / 180, L = 4000;
        c.strokeStyle = UIC; c.lineWidth = 1 / z; c.setLineDash([6 / z, 4 / z]);
        c.beginPath(); c.moveTo(t2.c.x - Math.cos(a) * L, t2.c.y - Math.sin(a) * L); c.lineTo(t2.c.x + Math.cos(a) * L, t2.c.y + Math.sin(a) * L); c.stroke(); c.setLineDash([]);
      }
    },
    shear: {
      down: p => { const o = needActive(); if (!o) return; t2 = { o, p0: p, c: o.getCenterPoint(), sx: o.skewX || 0, sy: o.skewY || 0, w: o.getScaledWidth(), h: o.getScaledHeight() }; },
      move: (p, e) => {
        if (!t2) return;
        const { o } = t2, dx = p.x - t2.p0.x, dy = p.y - t2.p0.y;
        if (Math.abs(dx) >= Math.abs(dy)) o.set({ skewX: clamp(t2.sx + Math.atan2(dx, t2.h / 2) * 180 / Math.PI, -80, 80), skewY: t2.sy });
        else o.set({ skewY: clamp(t2.sy + Math.atan2(dy, t2.w / 2) * 180 / Math.PI, -80, 80), skewX: t2.sx });
        o.setPositionByOrigin(t2.c, "center", "center"); o.setCoords(); cv.requestRenderAll();
        showMeasure(e, `${round(Math.abs(dx) >= Math.abs(dy) ? o.skewX : o.skewY, 1)}°`);
      },
      up: () => { if (!t2) return; const o = t2.o; t2 = null; cv.fire("object:modified", { target: o }); note("Shear"); changed(); refreshUI(); }
    },
    shapebuilder: {
      down: (p, e) => { if (!sb) { toast(tr("Select two or more overlapping shapes, then use the Shape Builder.")); return; } sb.picks = {}; sb.remove = e.altKey; const r = sbRegion(p); if (r) sb.picks[r.key] = r; topRender(); },
      move: (p, e) => {
        if (!sb) return;
        const r = sbRegion(p);
        if (sb.picks) { if (r && !sb.picks[r.key]) sb.picks[r.key] = r; }
        else sb.hover = r;
        sb.alt = e.altKey;
        topRender();
      },
      up: () => { if (sb && sb.picks) sbFinish(sb.remove); },
      draw: (c, z) => {
        if (!sb) return;
        c.strokeStyle = tint(UIC, .7); c.lineWidth = 1 / z;
        sb.items.forEach(it => c.stroke(new Path2D(it.pathData)));
        const list = sb.picks ? Object.values(sb.picks) : sb.hover ? [sb.hover] : [];
        const del = sb.picks ? sb.remove : sb.alt;
        c.fillStyle = del ? "rgba(255,59,48,.28)" : tint(UIC, .28); c.strokeStyle = del ? "#ff3b30" : UIC; c.lineWidth = 1.5 / z;
        list.forEach(r => { if (!r.d) return; const p2 = new Path2D(r.d); c.fill(p2); c.stroke(p2); });
      }
    },
    measure: {
      down: p => { t2 = { p0: snapPoint({ x: p.x, y: p.y }), p1: null }; },
      move: (p, e) => {
        if (!t2 || t2.done) return;
        const q = snapPoint({ x: p.x, y: p.y });
        t2.p1 = q;
        const dx = q.x - t2.p0.x, dy = q.y - t2.p0.y, d = Math.hypot(dx, dy), ang = ((-Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360;
        t2.text = `${round(d, 1)} px · ${round(ang, 1)}° · W ${round(Math.abs(dx), 1)} · H ${round(Math.abs(dy), 1)}`;
        showMeasure(e, `${round(d, 1)} px\n${round(ang, 1)}°`);
        hintEl.innerHTML = `<b>${tr("Measure")}</b><span data-no-i18n>${t2.text}</span>`;
        topRender();
      },
      up: () => { if (t2) t2.done = true; },
      draw: (c, z) => {
        if (!t2 || !t2.p1) return;
        const { p0, p1 } = t2;
        c.strokeStyle = "#ff3fa4"; c.lineWidth = 1 / z;
        c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
        [p0, p1].forEach(q => { c.beginPath(); c.arc(q.x, q.y, 3 / z, 0, Math.PI * 2); c.fillStyle = "#ff3fa4"; c.fill(); });
      }
    }
  };
  function axisAngle() {
    let a = Math.atan2(t2.p.y - t2.c.y, t2.p.x - t2.c.x) * 180 / Math.PI;
    if (t2.shift) a = Math.round(a / 45) * 45;
    return a;
  }
  function brushTool(blob) {
    return {
      down: p => { t2 = { pts: [p] }; topRender(); },
      move: p => { if (t2) { t2.pts.push(p); } else t2 = null; mouseBrush = p; topRender(); },
      up: () => { const pts = t2 ? t2.pts : []; t2 = null; topRender(); if (pts.length) (blob ? blobAlong : eraseAlong)(pts, brushR()); },
      draw: (c, z) => {
        const r = brushR();
        if (t2 && t2.pts.length) {
          c.save(); c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = r * 2;
          c.strokeStyle = blob ? (toHex(paint.fill) || "#000000") : "rgba(255,59,48,.35)"; c.globalAlpha = blob ? .55 : 1;
          c.beginPath(); t2.pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); if (t2.pts.length === 1) c.lineTo(t2.pts[0].x + .01, t2.pts[0].y); c.stroke(); c.restore();
        }
        if (mouseBrush) { c.strokeStyle = "rgba(127,127,127,.9)"; c.lineWidth = 1 / z; c.beginPath(); c.arc(mouseBrush.x, mouseBrush.y, r, 0, Math.PI * 2); c.stroke(); }
      }
    };
  }
  let mouseBrush = null;
  // hover feedback for the anchor tools: the point on the path, or the anchor
  function drawHover(c, z, what) {
    const h = t2 && t2[what];
    if (!h) return;
    const v = h.o.kind === "vector" ? h.o : asVector(h.o);
    if (v) { c.strokeStyle = UIC; c.lineWidth = 1 / z; c.stroke(new Path2D(sceneData(v, true))); sceneAnchors(v).forEach(a => { const s = 6 / z; c.fillStyle = "#ffffff"; c.fillRect(a.x - s / 2, a.y - s / 2, s, s); c.strokeRect(a.x - s / 2, a.y - s / 2, s, s); }); }
    const q = h.pt, s = 9 / z;
    c.fillStyle = what === "anc" ? UIC : "#ffffff"; c.strokeStyle = UIC; c.lineWidth = 1.5 / z;
    if (what === "anc") { c.fillRect(q.x - s / 2, q.y - s / 2, s, s); c.strokeRect(q.x - s / 2, q.y - s / 2, s, s); }
    else { c.beginPath(); c.arc(q.x, q.y, 4 / z, 0, Math.PI * 2); c.fill(); c.stroke(); }
  }

  /* ---------- Mouse ---------- */
  let panning = null;
  cv.on("mouse:down", opt => {
    const e = opt.e;
    closeMenus();
    if (e.button === 2) { openContext(e, opt.target); return; }
    const sp = cv.getPointer(e, true), p = cv.getPointer(e);
    if (tool === "hand" || spaceHeld || e.button === 1 || present) { panning = { x: e.clientX, y: e.clientY }; cv.setCursor("grabbing"); return; }
    if ((tool === "select" || tool === "direct") && !opt.target && view.guides && !view.lockGuides) {
      const tol = 4 / zoom();
      const vi = doc.guides.v.findIndex(x => Math.abs(x - p.x) < tol), hi = doc.guides.h.findIndex(y => Math.abs(y - p.y) < tol);
      if (vi > -1 || hi > -1) { cv.selection = false; guideDrag = vi > -1 ? { axis: "v", index: vi } : { axis: "h", index: hi }; return; }
    }
    if (tool === "select" && e.altKey && opt.target && !opt.target.locked) {
      const t = opt.target;
      t.clone(c => { applyToolState(c); hist.busy++; cv.insertAt(c, cv.getObjects().indexOf(t)); hist.busy--; }, PROPS);
    }
    if (tool === "zoom") { zoomAt(sp, zoom() * (e.altKey ? 1 / 1.6 : 1.6)); return; }
    if (TOOLS2[tool]) {
      const sel = cv.getActiveObject();
      if (sel && sel.type === "activeSelection" && !["lasso", "magic-wand", "reflect", "shear", "shapebuilder"].includes(tool)) cv.discardActiveObject();
      if (TOOLS2[tool].down) TOOLS2[tool].down(p, e, opt);
      return;
    }
    if (tool === "pen") {
      if (!pen) pen = { pts: [] };
      const first = pen.pts[0];
      if (first && pen.pts.length > 2 && Math.hypot(p.x - first.x, p.y - first.y) * zoom() < 9) { finishPen(true); return; }
      const q = snapPoint({ x: p.x, y: p.y });
      pen.pts.push(A(q.x, q.y)); pen.down = true;
      topRender();
      return;
    }
    if (SHAPE_TOOLS.includes(tool)) { const q = snapPoint({ x: p.x, y: p.y }); drag = { kind: tool, p0: q, obj: null }; return; }
    if (tool === "type") {
      if (opt.target && isText(opt.target)) { const t = opt.target; setTool("select"); cv.setActiveObject(t); t.enterEditing(); t.setCursorByClick(e); return; }
      drag = { kind: "type", p0: { x: p.x, y: p.y } }; return;
    }
    const o = cv.getActiveObject();
    if (tool === "rotate" && o) { const c = o.getCenterPoint(); drag = { kind: "rotate", o, c, a0: Math.atan2(p.y - c.y, p.x - c.x), angle0: o.angle }; return; }
    if (tool === "scale" && o) { const c = o.getCenterPoint(); drag = { kind: "scale", o, c, d0: Math.max(1, Math.hypot(p.x - c.x, p.y - c.y)), sx: o.scaleX, sy: o.scaleY }; return; }
    if (tool === "eyedropper") { eyedrop(opt.target); return; }
    if (tool === "gradient") {
      const t = (opt.target && !opt.target.locked) ? opt.target : o;
      if (!t) { toast(tr("Select an object, then drag across it.")); return; }
      if (t !== o) cv.setActiveObject(t);
      drag = { kind: "gradient", o: t, p0: { x: p.x, y: p.y }, stops: gradStops(t.fill), type: isGrad(t.fill) ? t.fill.type : "linear" };
      return;
    }
    if (tool === "artboard") {
      const i = doc.artboards.findIndex(a => p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h);
      if (i > -1) {
        abSelected = i; doc.active = i;
        const a = doc.artboards[i];
        const inside = cv.getObjects().filter(o2 => { const c = o2.getCenterPoint(); return c.x >= a.x && c.x <= a.x + a.w && c.y >= a.y && c.y <= a.y + a.h; });
        drag = { kind: "abmove", i, p0: { x: p.x, y: p.y }, start: { x: a.x, y: a.y }, objs: inside.map(o2 => ({ o: o2, left: o2.left, top: o2.top })) };
      } else drag = { kind: "abnew", p0: { x: p.x, y: p.y }, abNew: null };
      refreshUI();
      cv.requestRenderAll();
    }
  });
  cv.on("mouse:move", opt => {
    const e = opt.e, sp = cv.getPointer(e, true), p = cv.getPointer(e);
    mouseScreen = sp;
    if (view.rulers) drawRulers();
    if (panning) { cv.relativePan(new F.Point(e.clientX - panning.x, e.clientY - panning.y)); panning = { x: e.clientX, y: e.clientY }; pingNav(); afterView(); return; }
    if (guideDrag) {
      if (!guideDrag.ruler) { doc.guides[guideDrag.axis][guideDrag.index] = guideDrag.axis === "h" ? round(p.y) : round(p.x); cv.requestRenderAll(); }
      return;
    }
    if (tool === "pen" && pen) {
      const last = pen.pts[pen.pts.length - 1];
      if (pen.down && last) {
        last.ox = p.x - last.x; last.oy = p.y - last.y;
        if (Math.hypot(last.ox, last.oy) * zoom() < 3) { last.ox = last.oy = 0; }
        last.ix = -last.ox; last.iy = -last.oy;
        if (last.ox || last.oy) showMeasure(e, `${round(Math.hypot(last.ox, last.oy))} px`);
      } else {
        const first = pen.pts[0];
        pen.closeHover = first && pen.pts.length > 2 && Math.hypot(p.x - first.x, p.y - first.y) * zoom() < 9;
        pen.hover = pen.closeHover ? { x: first.x, y: first.y } : snapPoint({ x: p.x, y: p.y });
      }
      topRender();
      return;
    }
    if (TOOLS2[tool]) { if (TOOLS2[tool].move) TOOLS2[tool].move(p, e, opt); return; }
    if (!drag) return;
    if (SHAPE_TOOLS.includes(drag.kind)) {
      const q = snapPoint({ x: p.x, y: p.y });
      const b = shapeBox(drag.p0, q, e);
      if (!drag.obj && b.w + b.h < 3 / zoom()) return;
      if (drag.obj) { hist.busy++; cv.remove(drag.obj); hist.busy--; }
      drag.obj = makeShape(drag.kind, b, drag.p0, q, e);
      applyToolState(drag.obj);
      hist.busy++; cv.add(drag.obj); hist.busy--;
      cv.requestRenderAll();
      showMeasure(e, drag.kind === "line" ? `${round(Math.hypot(q.x - drag.p0.x, q.y - drag.p0.y))} px` : `W  ${round(b.w)}\nH  ${round(b.h)}`);
    } else if (drag.kind === "type") {
      drag.box = shapeBox(drag.p0, p, e); topRender();
    } else if (drag.kind === "rotate") {
      let ang = drag.angle0 + (Math.atan2(p.y - drag.c.y, p.x - drag.c.x) - drag.a0) * 180 / Math.PI;
      if (e.shiftKey) ang = Math.round(ang / 15) * 15;
      drag.o.rotate(((ang % 360) + 360) % 360); drag.o.setPositionByOrigin(drag.c, "center", "center"); drag.o.setCoords();
      cv.requestRenderAll(); showMeasure(e, `${round(drag.o.angle, 1)}°`);
    } else if (drag.kind === "scale") {
      const k = Math.max(.01, Math.hypot(p.x - drag.c.x, p.y - drag.c.y) / drag.d0);
      drag.o.set({ scaleX: drag.sx * k, scaleY: drag.sy * k }); drag.o.setPositionByOrigin(drag.c, "center", "center"); drag.o.setCoords();
      cv.requestRenderAll(); showMeasure(e, `${round(k * 100)}%`);
    } else if (drag.kind === "gradient") {
      if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) * zoom() < 4) return;
      const ang = Math.atan2(p.y - drag.p0.y, p.x - drag.p0.x) * 180 / Math.PI - (drag.o.angle || 0);
      drag.o.set("fill", gradientFor(drag.o, drag.stops, drag.type, round(ang))); drag.o.dirty = true;
      cv.requestRenderAll(); showMeasure(e, `${round(ang)}°`);
    } else if (drag.kind === "abmove") {
      const a = doc.artboards[drag.i], dx = p.x - drag.p0.x, dy = p.y - drag.p0.y;
      a.x = round(drag.start.x + dx); a.y = round(drag.start.y + dy);
      drag.objs.forEach(it => { it.o.set({ left: it.left + (a.x - drag.start.x), top: it.top + (a.y - drag.start.y) }); it.o.setCoords(); });
      cv.requestRenderAll(); showMeasure(e, `X  ${a.x}   Y  ${a.y}`);
    } else if (drag.kind === "abnew") {
      const b = shapeBox(drag.p0, p, e);
      drag.abNew = { x: round(b.x), y: round(b.y), w: round(b.w), h: round(b.h) };
      topRender(); showMeasure(e, `W  ${drag.abNew.w}\nH  ${drag.abNew.h}`);
    }
  });
  cv.on("mouse:up", opt => {
    const e = opt.e;
    hideMeasure();
    if (panning) { panning = null; cv.setCursor(cv.defaultCursor); return; }
    if (guideDrag && !guideDrag.ruler) {
      if (!stagePt(e).inside) doc.guides[guideDrag.axis].splice(guideDrag.index, 1);
      guideDrag = null; cv.selection = tool === "select" || tool === "direct"; note("Guide"); changed(); cv.requestRenderAll(); return;
    }
    if (tool === "pen" && pen) { pen.down = false; topRender(); return; }
    if (TOOLS2[tool]) { if (TOOLS2[tool].up) TOOLS2[tool].up(cv.getPointer(e), e, opt); return; }
    if (smart.length) { smart = []; cv.requestRenderAll(); }
    if (!drag) return;
    const d = drag;
    drag = null;
    if (SHAPE_TOOLS.includes(d.kind)) {
      let o = d.obj;
      note(tr("Draw") + " " + tr((o && o.name) || TOOL_INFO[d.kind].name));
      if (!o) {
        const s = 100;
        o = makeShape(d.kind, { x: d.p0.x - s / 2, y: d.p0.y - s / 2, w: s, h: s }, d.p0, { x: d.p0.x + s, y: d.p0.y }, null);
        applyToolState(o); cv.add(o);
      } else changed();
      o.setCoords();
      cv.setActiveObject(o);
      cv.requestRenderAll();
      refreshUI();
    } else if (d.kind === "type") {
      const b = d.box && d.box.w > 8 / zoom() ? d.box : null;
      // text starts dark unless a colour other than the defaults was picked
      const fill = toHex(paint.fill) && !["#ffffff", DEFAULT_PAINT.fill].includes(toHex(paint.fill)) ? paint.fill : "#0f0f0f";
      const opts = { left: d.p0.x, top: d.p0.y, fontFamily: charState.family, fontWeight: charState.weight, fontSize: charState.size * unit(), fill, name: "Text", kind: "text", charSpacing: -10, lineHeight: 1.1 };
      const t = b ? new F.Textbox(tr("Type here"), Object.assign(opts, { left: b.x, top: b.y, width: b.w })) : new F.IText(tr("Type here"), opts);
      rtlFix(t);
      loadFont(charState.family, charState.weight).then(() => {
        setTool("select");
        addObject(t);
        t.enterEditing(); t.selectAll();
        refreshUI();
      });
      topRender();
    } else if (d.kind === "rotate" || d.kind === "scale" || d.kind === "gradient") {
      cv.fire("object:modified", { target: d.o }); refreshUI();
    } else if (d.kind === "abmove") {
      note("Move Artboard"); changed(); refreshUI();
    } else if (d.kind === "abnew" && d.abNew && d.abNew.w > 10 && d.abNew.h > 10) {
      doc.artboards.push(newArtboard(d.abNew.w, d.abNew.h, d.abNew.x, d.abNew.y));
      doc.active = abSelected = doc.artboards.length - 1;
      note("New Artboard"); changed(); refreshUI(); topRender(); cv.requestRenderAll();
    } else topRender();
  });
  cv.on("mouse:dblclick", opt => {
    if (tool === "pen" && pen) { finishPen(false); return; }
    if (tool === "curvature" && curv) { curv.pts.pop(); finishCurv(false); return; }
    const t = opt.target;
    if (tool === "select" && t && t.type === "group" && t.clipPath) toast(tr("Release the mask to edit what's inside."));
    if (tool === "select" && t && t.kind === "vector") setTool("direct");
  });
  stage.addEventListener("pointerleave", () => { mouseScreen = null; drawRulers(); });
  cv.on("path:created", ({ path }) => {
    path.set({ name: tool === "brush" ? "Brush Stroke" : "Pencil Line", kind: "drawing", fill: null, strokeUniform: !prefs.scaleStrokes });
    applyToolState(path);
    pending = tr("Draw") + " " + tr(path.name); changed();
  });

  function eyedrop(t) {
    if (!t) return;
    const src = t.kind === "icon" ? iconParts(t)[0] : t;
    const style = { fill: t.kind === "icon" ? src.stroke : src.fill, stroke: t.kind === "icon" ? null : src.stroke, strokeWidth: src.strokeWidth };
    const list = active().filter(o => o !== t);
    if (!list.length) { paint.fill = style.fill; paint.stroke = style.stroke; paint.strokeWidth = style.strokeWidth || 2; syncPaint(); toast(tr("Colours picked up")); return; }
    list.forEach(o => {
      if (o.kind === "icon") iconParts(o).forEach(p => p.set("stroke", style.fill));
      else o.set({ fill: isGrad(style.fill) ? gradientFor(o, gradStops(style.fill), style.fill.type, style.fill.angle || 0) : style.fill, stroke: style.stroke, strokeWidth: style.strokeWidth });
      if (isText(o) && isText(t)) o.set({ otf: t.otf || "", fontFamily: t.fontFamily, fontWeight: t.fontWeight, fontSize: t.fontSize, charSpacing: t.charSpacing, lineHeight: t.lineHeight, fontStyle: t.fontStyle });
      if (o.initDimensions) o.initDimensions();
      o.dirty = true;
    });
    cv.requestRenderAll(); note("Eyedropper"); changed(); refreshUI();
  }

  cv.on({
    "selection:created": () => { if (["direct", "distort", "crop-tool"].includes(tool)) setDirectControls(); if (tool === "shapebuilder") sbStart(); refreshUI(); },
    "selection:updated": () => { if (["direct", "distort", "crop-tool"].includes(tool)) setDirectControls(); if (tool === "shapebuilder") sbStart(); refreshUI(); },
    "selection:cleared": () => { anchorSel = -1; setDirectControls(); refreshUI(); }
  });
  cv.on("object:modified", e => {
    const o = e.target;
    if (!o) return;
    if (isText(o) && o.type === "textbox" && (o.scaleX !== 1 || o.scaleY !== 1)) {
      o.set({ fontSize: round(o.fontSize * o.scaleY, 2), width: o.width * o.scaleX, scaleX: 1, scaleY: 1 }); o.initDimensions(); o.setCoords();
    } else if (o.type === "rect" && (o.scaleX !== 1 || o.scaleY !== 1) && !o.angle) {
      o.set({ width: o.width * o.scaleX, height: o.height * o.scaleY, scaleX: 1, scaleY: 1 }); o.setCoords();
    }
    refreshUI();
  });
  const liveTransform = () => {
    const o = cv.getActiveObject();
    if (!o) return;
    const b = o.getBoundingRect(true, true), a = ab();
    const put = (k, v) => $$(`[data-k="${k}"]`, rightP).forEach(el => { if (document.activeElement !== el) el.value = UNIT_KEYS.has(k) && uf() !== 1 ? round(v * uf(), 2) : round(v, 1); });
    put("x", b.left - a.x); put("y", b.top - a.y); put("w", o.getScaledWidth()); put("h", o.getScaledHeight()); put("angle", o.angle);
  };
  cv.on({ "object:moving": liveTransform, "object:scaling": liveTransform, "object:rotating": liveTransform });

  /* =====================================================================
     Property editing (inspector and selection toolbar share these)
     ===================================================================== */
  const PROP_LABEL = { ot: "OpenType", "ot-kern": "Kerning", "ot-caps": "Capitals", "ot-fig": "Figures", "ot-spc": "Figure Spacing", "ot-pos": "Position", x: "Move", y: "Move", w: "Resize", h: "Resize", angle: "Rotate", opacity: "Opacity", blend: "Blend Mode", strokeWidth: "Stroke Weight", rx: "Corner Radius",
    fontSize: "Font Size", fontWeight: "Font Weight", leading: "Leading", charSpacing: "Tracking", textAlign: "Text Alignment", shadow: "Drop Shadow", imgRadius: "Corner Radius" };
  const targetAb = () => doc.artboards[abSelected > -1 && tool === "artboard" ? abSelected : doc.active];
  // a change to a threaded box (type size, frame size, font) reflows its whole story
  function apply(k, v, done) {
    if ((k === "mesh-c" || k === "mesh-smooth") && meshSet(k, v)) { if (k === "mesh-smooth") refreshUI(); return; }
    const r = apply0(k, v, done);
    const seen = new Set();
    active().forEach(o => { if (o.type === "textbox" && o.frameH > 0 && !o.isEditing && !seen.has(o)) { chainOf(o).forEach(b => seen.add(b)); tResize({ target: o }); } });
    return r;
  }
  function apply0(k, v, done = true) {
    if (k.startsWith("ap-") && apSet(k, v)) { if (done) { note("Appearance"); changed(); } return; }
    if (k === "widthProfile") { if (v !== "custom") g4Act("profile", v); return; }
    if (UNIT_KEYS.has(k) && uf() !== 1 && v !== "" && !isNaN(+v)) v = +v / uf();
    const list = active(), o = cv.getActiveObject(), a = ab();
    if (k.startsWith("ab-")) {
      const t = targetAb();
      if (!t) return;
      if (k === "ab-name") t.name = v; else if (k === "ab-bg") t.bg = v; else t[k.slice(3)] = Math.max(k === "ab-x" || k === "ab-y" ? -1e6 : 1, round(+v));
      cv.requestRenderAll(); if (done) { note("Artboard"); changed(); } return;
    }
    if (k.startsWith("ds-")) { setPrint(k, v); return; }
    if (k === "pref-nudge") { prefs.nudge = Math.max(.1, +v); saveView(); return; }
    if (k === "pref-brush") { prefs.brush = clamp(+v, 1, 2000); saveView(); topRender(); return; }
    if (k === "pref-strokes") { prefs.scaleStrokes = !!v; saveView(); cv.getObjects().forEach(x => x.set("strokeUniform", !prefs.scaleStrokes)); cv.requestRenderAll(); return; }
    if (k === "pref-units") { g2Act("units", v); return; }
    if (k === "pref-engine") { prefs.engine = !!v; saveView(); cv.requestRenderAll(); return; }
    if (k === "pref-gpu") { prefs.gpu = !!v; saveView(); cv.requestRenderAll(); return; }
    if (k === "pref-grid") { prefs.gridSize = Math.max(2, +v); saveView(); cv.requestRenderAll(); return; }
    if (!list.length) {
      if (k === "strokeWidth") paint.strokeWidth = +v;
      if (k === "fontFamily") charState.family = v;
      if (k === "fontSize") charState.size = +v;
      if (k === "fontWeight") charState.weight = +v;
      return;
    }
    list.forEach(t => {
      switch (k) {
        case "strokeWidth": if (t.kind === "icon") iconParts(t).forEach(p => p.set("strokeWidth", +v)); else { t.set("strokeWidth", +v); if (+v && !t.stroke) t.set("stroke", "#000000"); } break;
        case "opacity": t.set("opacity", clamp(+v, 0, 100) / 100); break;
        case "blend": t.set("globalCompositeOperation", v); break;
        case "dash": t.set("strokeDashArray", v === "dashed" ? [Math.max(4, t.strokeWidth * 3), Math.max(3, t.strokeWidth * 2)] : v === "dotted" ? [0.01, Math.max(3, t.strokeWidth * 2)] : null); if (v === "dotted") t.set("strokeLineCap", "round"); break;
        case "cap": t.set("strokeLineCap", v); break;
        case "strokeAlign": keepCentre(t, () => t.set("strokeAlign", v === "center" ? null : v)); break;
        case "arrowStart": case "arrowEnd": keepCentre(t, () => t.set(k, v === "none" ? null : v)); break;
        case "dash-len": case "gap-len": { const d = t.strokeDashArray && t.strokeDashArray[0] >= .1 ? t.strokeDashArray.slice() : [8, 6]; d[k === "dash-len" ? 0 : 1] = Math.max(.5, +v); if (d.length < 2) d[1] = d[0]; t.set("strokeDashArray", d); break; }
        case "textWrap": if (!isText(t)) { t.textWrap = !!v; if (v && t.wrapOffset == null) t.wrapOffset = 12; rewrap(); } break;
        case "wrapOffset": t.wrapOffset = Math.max(0, +v); rewrap(); break;
        case "pat-scale": if (isPattern(t.fill)) { const q = clamp(+v, 5, 1000) / 100; t.fill.patternTransform = [q, 0, 0, q, 0, 0]; t.dirty = true; } break;
        case "join": t.set("strokeLineJoin", v); break;
        case "rx": if (t.type === "rect") t.set({ rx: +v, ry: +v }); break;
        case "fontSize": if (isText(t)) t.set("fontSize", +v); break;
        case "leading": if (isText(t)) t.set("lineHeight", Math.max(.5, +v / t.fontSize)); break;
        case "charSpacing": if (isText(t)) t.set("charSpacing", +v); break;
        case "fontWeight": if (isText(t)) { t.set("fontWeight", +v); loadFont(t.fontFamily, +v).then(() => { t.initDimensions(); cv.requestRenderAll(); }); } break;
        case "textAlign": if (isText(t)) t.set("textAlign", v); break;
        case "fontStyle": if (isText(t)) t.set("fontStyle", t.fontStyle === "italic" ? "normal" : "italic"); break;
        case "underline": if (isText(t)) t.set("underline", !t.underline); break;
        case "ot": case "ot-kern": if (isText(t)) {
          const tag = k === "ot-kern" ? "kern" : v, l = otList(t), dflt = OT_DEFAULT_ON.has(tag), want = k === "ot-kern" ? !!v : !otOn(t, tag);
          const next = l.filter(x => x !== tag && x !== "-" + tag);
          if (dflt ? !want : want) next.push(dflt ? "-" + tag : tag);
          t.set("otf", next.join(",")); t.initDimensions(); t.setCoords();
        } break;
        case "ot-caps": case "ot-fig": case "ot-spc": case "ot-pos": if (isText(t)) {
          const drop = new Set(OT_GROUPS[k].flatMap(([x]) => x.split("+")).filter(Boolean));
          const next = otList(t).filter(x => !drop.has(x)).concat(String(v || "").split("+").filter(Boolean));
          t.set("otf", next.join(",")); t.initDimensions(); t.setCoords();
        } break;
        case "shadow": t.set("shadow", v ? new F.Shadow({ color: "rgba(0,0,0,0.3)", blur: 30, offsetX: 0, offsetY: 14 }) : null); break;
        case "sh-x": case "sh-y": case "sh-blur": case "sh-color": {
          if (!t.shadow) break;
          const map = { "sh-x": "offsetX", "sh-y": "offsetY", "sh-blur": "blur", "sh-color": "color" };
          t.shadow[map[k]] = k === "sh-color" ? v : +v; t.dirty = true; break;
        }
        case "imgRadius": {
          if (t.type !== "image") break;
          const r = +v / (t.scaleX || 1);
          t.kindRadius = +v;
          t.set("clipPath", r ? new F.Rect({ width: t.width, height: t.height, rx: r, ry: r, originX: "center", originY: "center" }) : null);
          break;
        }
        case "brightness": case "contrast": case "saturation": {
          if (t.type !== "image") break;
          const T = { brightness: "Brightness", contrast: "Contrast", saturation: "Saturation" }[k];
          t.filters = (t.filters || []).filter(f => f && f.type !== T);
          if (+v) t.filters.push(new F.Image.filters[T]({ [k]: +v / 100 }));
          t.applyFilters(); break;
        }
        case "grad-type": case "grad-angle": case "grad-0": case "grad-1": {
          if (!isGrad(t.fill)) break;
          const stops = gradStops(t.fill), type = k === "grad-type" ? v : t.fill.type, ang = k === "grad-angle" ? +v : (t.fill.angle || 0);
          if (k === "grad-0") stops[0] = v;
          if (k === "grad-1") stops[stops.length - 1] = v;
          t.set("fill", gradientFor(t, stops, type, ang)); break;
        }
        default: break;
      }
      if (t.initDimensions) t.initDimensions();
      t.dirty = true; t.setCoords();
    });
    if (o && list.length === 1) {
      const b = o.getBoundingRect(true, true);
      if (k === "x") o.set("left", o.left + (+v + a.x - b.left));
      if (k === "y") o.set("top", o.top + (+v + a.y - b.top));
      const keep = !isText(o) && ratioLocked(o), r = o.scaleY / o.scaleX;
      if (k === "w" && +v > 0) { if (o.type === "textbox") { o.set("width", +v / o.scaleX); o.initDimensions(); } else { o.set("scaleX", +v / o.width); if (keep) o.set("scaleY", o.scaleX * r); } }
      if (k === "h" && +v > 0 && !isText(o)) { o.set("scaleY", +v / o.height); if (keep) o.set("scaleX", o.scaleY / r); }
      if (k === "angle") { const c = o.getCenterPoint(); o.rotate(+v); o.setPositionByOrigin(c, "center", "center"); }
      o.setCoords();
    } else if (o && (k === "x" || k === "y")) {
      const b = o.getBoundingRect(true, true);
      if (k === "x") o.set("left", o.left + (+v + a.x - b.left)); else o.set("top", o.top + (+v + a.y - b.top));
      o.setCoords();
    }
    cv.requestRenderAll();
    if (done) { note(PROP_LABEL[k] || "Change"); changed(); }
  }
  let recentFonts = [];
  try { recentFonts = (JSON.parse(localStorage.getItem("ds-canvas-fonts")) || []).filter(f => FONTS[f]); } catch (e) { /* private mode */ }
  async function setFont(family) {
    charState.family = family;
    recentFonts = [family, ...recentFonts.filter(f => f !== family)].slice(0, 8);
    try { localStorage.setItem("ds-canvas-fonts", JSON.stringify(recentFonts)); } catch (e) { /* private mode */ }
    const list = flat(active()).filter(isText);
    const weights = FONTS[family] || [400];
    await Promise.all(list.map(o => {
      const w = weights.includes(+o.fontWeight) ? +o.fontWeight : weights.reduce((p, q) => (Math.abs(q - o.fontWeight) < Math.abs(p - o.fontWeight) ? q : p));
      o.set("fontWeight", w);
      return loadFont(family, w);
    }));
    list.forEach(o => { o.set("fontFamily", family); o.initDimensions(); o.setCoords(); });
    cv.requestRenderAll(); note("Font"); changed(); refreshUI();
  }
  function changeCase(how) {
    flat(active()).filter(isText).forEach(o => {
      const s = o.text;
      o.set("text", how === "upper" ? s.toUpperCase() : how === "lower" ? s.toLowerCase()
        : how === "title" ? s.toLowerCase().replace(/(^|\s)(\S)/g, (m, p, c) => p + c.toUpperCase())
          : s.toLowerCase().replace(/(^|[.!?]\s+|\n)(\S)/g, (m, p, c) => p + c.toUpperCase()));
      o.initDimensions();
    });
    cv.requestRenderAll(); note("Change Case"); changed();
  }
  function imageFx(kind) {
    active().filter(o => o.type === "image").forEach(o => {
      const T = { gray: "Grayscale", sepia: "Sepia", invert: "Invert", blur: "Blur" }[kind];
      if (kind === "clear") o.filters = [];
      else { o.filters = (o.filters || []).filter(f => f && f.type !== T); o.filters.push(kind === "blur" ? new F.Image.filters.Blur({ blur: .12 }) : new F.Image.filters[T]()); }
      o.applyFilters();
    });
    cv.requestRenderAll(); note("Image Effect"); changed(); refreshUI();
  }

  /* =====================================================================
     UI builders
     ===================================================================== */
  const ratioBtn = o => { const on = ratioLocked(o), t = on ? "Proportions locked" : "Lock proportions";
    return `<button type="button" class="cx-ib cx-ratio${on ? " is-on" : ""}" data-act="ratio" aria-pressed="${on}" aria-label="${t}" data-tip="${t}">${ui("link")}</button>`; };
  const num = (k, v, o = {}) => { if (UNIT_KEYS.has(k) && uf() !== 1 && v !== "") { v = +v * uf(); o = Object.assign({}, o, { unit: prefs.units, d: 2, step: prefs.units === "in" ? .01 : prefs.units === "cm" ? .1 : 1, min: o.min != null ? .01 : null }); } return `<label class="cx-num${o.wide ? " is-wide" : ""}"${o.tip ? ` data-tip="${o.tip}"` : ""}>${o.label ? `<span>${o.label}</span>` : ""}<input type="number" inputmode="decimal" data-k="${k}" value="${v === "" ? "" : round(+v, o.d ?? 1)}" step="${o.step || 1}"${o.min != null ? ` min="${o.min}"` : ""}${o.max != null ? ` max="${o.max}"` : ""}>${o.unit ? `<em>${o.unit}</em>` : ""}</label>`; };
  const swatchIn = (k, c, big = false) => `<label class="cx-sw${big ? " is-big" : ""}${!c ? " is-none" : ""}" style="--c:${paintCss(c)}"><input type="color" data-k="${k}" value="${toHex(isGrad(c) ? c.colorStops[0].color : c) || "#000000"}" data-alpha="${isGrad(c) ? 1 : alphaOf(c)}" aria-label="Colour"></label>`;
  // A dropdown: the hidden select keeps the value (panels read it and listen for "change"), the button opens a designed list
  const sel = (k, val, opts, label = "") => {
    const cur = opts.find(([v]) => String(v) === String(val)) || opts[0];
    return `<span class="cx-dd"><select class="cx-select" data-k="${k}" aria-label="${label}" tabindex="-1">${opts.map(([v, t]) => `<option value="${v}"${String(v) === String(val) ? " selected" : ""}>${t}</option>`).join("")}</select><button type="button" class="cx-dd-btn" data-act="dd" aria-haspopup="listbox" aria-expanded="false" aria-label="${label}"><span>${cur ? cur[1] : ""}</span>${ui("chev")}</button></span>`;
  };
  function openDropdown(btn) {
    const select = btn.parentNode.querySelector("select");
    const p = openPop(btn, `<div class="cx-ddlist" role="listbox">${[...select.options].map((o, i) => `<button type="button" role="option" data-ddi="${i}" aria-selected="${o.selected}"><i>${o.selected ? ui("check") : ""}</i><span>${esc(o.text)}</span></button>`).join("")}</div>`, "is-dd");
    p.style.minWidth = btn.offsetWidth + "px";
    p.__select = select; p.__btn = btn;
    btn.setAttribute("aria-expanded", "true");
    const on = p.querySelector('[aria-selected="true"]') || p.querySelector("button");
    if (on) { on.focus({ preventScroll: true }); on.scrollIntoView({ block: "nearest" }); }
    p.addEventListener("keydown", e => {
      const list = [...p.querySelectorAll("[data-ddi]")], i = list.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); const n = list[clamp(i + (e.key === "ArrowDown" ? 1 : -1), 0, list.length - 1)]; if (n) n.focus(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(); btn.focus(); }
      else if (e.key === "Tab") { closePop(); }
      else if (e.key === "Enter" || e.key === " ") e.stopPropagation(); // picks the option, not the dialog's main button
    });
  }
  const segBtns = (k, v, opts) => `<div class="cx-seg">${opts.map(([val, ic, label]) => `<button type="button" data-set="${k}" data-v="${val}" class="${String(v) === String(val) ? "is-on" : ""}" aria-label="${label}" data-tip="${label}">${ui(ic)}</button>`).join("")}</div>`;
  const ALIGN6 = [["left", "al-left", "Align Left"], ["center", "al-center", "Align Horizontal Centres"], ["right", "al-right", "Align Right"],
    ["top", "al-top", "Align Top"], ["middle", "al-middle", "Align Vertical Centres"], ["bottom", "al-bottom", "Align Bottom"]];
  const alignRow = () => `<div class="cx-iconrow">${ALIGN6.map(([v, ic, l]) => `<button type="button" class="cx-ib" data-set="align" data-v="${v}" aria-label="${l}" data-tip="${l}">${ui(ic)}</button>`).join("")}</div>`;
  const BOOLS = [["unite", "union", "Union"], ["subtract", "subtract", "Subtract"], ["intersect", "intersect", "Intersect"], ["exclude", "exclude", "Exclude"]];
  const boolRow = () => BOOLS.map(([op, ic, l]) => `<button type="button" class="cx-ib" data-act="bool:${op}" aria-label="${l}" data-tip="${l}">${ui(ic)}</button>`).join("")
    + [["divide", "pf-divide", "Divide"], ["minus-back", "pf-minusback", "Minus Back"]].map(([a, ic, l]) => `<button type="button" class="cx-ib" data-act="${a}" aria-label="${l}" data-tip="${l}">${ui(ic)}</button>`).join("");
  // the OpenType section: only what the font really has, plus kerning
  const OT_TILES = [["liga", "Ligatures", "fi"], ["dlig", "Discretionary", "st"], ["hlig", "Historical ligatures", "ct"], ["calt", "Contextual", "a→"],
    ["swsh", "Swash", "Q"], ["salt", "Stylistic", "a"], ["titl", "Titling", "T"], ["hist", "Historical", "ſ"],
    ["frac", "Fractions", "½"], ["ordn", "Ordinals", "1ˢᵗ"], ["zero", "Slashed zero", "0̸"], ["case", "Case forms", "(H)"], ["unic", "Unicase", "Aa"]];
  const OT_GROUPS = {
    "ot-caps": [["", "Normal"], ["smcp", "Small caps"], ["smcp+c2sc", "All small caps"], ["pcap", "Petite caps"], ["pcap+c2pc", "All petite caps"]],
    "ot-fig": [["", "Default figures"], ["lnum", "Lining"], ["onum", "Old-style"]],
    "ot-spc": [["", "Default spacing"], ["pnum", "Proportional"], ["tnum", "Tabular"]],
    "ot-pos": [["", "Normal position"], ["sups", "Superscript"], ["subs", "Subscript"], ["sinf", "Scientific inferior"]]
  };
  const otGroupVal = (o, g) => { const l = otList(o); const hit = OT_GROUPS[g].slice(1).filter(([v]) => v.split("+").every(t => l.includes(t))); return hit.length ? hit[hit.length - 1][0] : ""; };
  function otHtml(o) {
    if (!otMeta) { otLoadMeta().then(() => refreshUI()).catch(() => {}); return `<p class="cx-otnote">${tr("Reading the font…")}</p>`; }
    const fam = o.fontFamily, f = otFeatsOf(fam), has = t => t in f;
    if (!otMeta.fonts[fam]) return `<p class="cx-otnote">${tr("This font has no OpenType features to switch.")}</p>`;
    const tiles = OT_TILES.filter(([t]) => has(t)).map(([t, l, g]) => `<button type="button" class="cx-ottile${otOn(o, t) ? " is-on" : ""}" data-set="ot" data-v="${t}" aria-pressed="${otOn(o, t)}" data-tip="${tr(l)}"><b>${g}</b><span>${tr(l)}</span></button>`).join("");
    const grp = (g, label) => { const opts = OT_GROUPS[g].filter(([v]) => !v || v.split("+").every(has)); return opts.length > 1 ? sel(g, otGroupVal(o, g), opts.map(([v, t]) => [v, tr(t)]), label) : ""; };
    const sets = Object.keys(f).filter(t => /^ss\d\d$/.test(t)).sort(), cvs = Object.keys(f).filter(t => /^cv\d\d$/.test(t)).sort();
    const row = t => `<button type="button" class="cx-otrow${otOn(o, t) ? " is-on" : ""}" data-set="ot" data-v="${t}" aria-pressed="${otOn(o, t)}"><i>${otOn(o, t) ? ui("check") : ""}</i><em>${t.slice(0, 2) === "ss" ? tr("Set") + " " + +t.slice(2) : "cv" + t.slice(2)}</em><span>${esc(f[t] || "")}</span></button>`;
    const st = otState(o);
    const g1 = [grp("ot-caps", "Capitals"), grp("ot-pos", "Position")].filter(Boolean), g2 = [grp("ot-fig", "Figures"), grp("ot-spc", "Figure spacing")].filter(Boolean);
    return `${st === "loading" ? `<p class="cx-otnote is-busy">${tr("Loading the full font…")}</p>` : st === "failed" ? `<p class="cx-otnote is-bad">${tr("The full font couldn't be loaded. Check your connection.")}</p>` : ""}
      ${tiles ? `<div class="cx-ottiles">${tiles}</div>` : ""}
      ${g1.length ? `<div class="cx-g2">${g1.join("")}</div>` : ""}${g2.length ? `<div class="cx-g2">${g2.join("")}</div>` : ""}
      ${sets.length ? `<span class="cx-lbl">${tr("Stylistic sets")}</span><div class="cx-otrows">${sets.map(row).join("")}</div>` : ""}
      ${cvs.length ? `<span class="cx-lbl">${tr("Character variants")}</span><div class="cx-otrows">${cvs.map(row).join("")}</div>` : ""}
      <label class="cx-switch"><input type="checkbox" data-k="ot-kern"${otOn(o, "kern") ? " checked" : ""}><i></i><span>${tr("Kerning")}</span></label>`;
  }
  const fontBtn = o => `<button type="button" class="cx-fontbtn" data-act="font-menu" style="font-family:'${esc(o.fontFamily)}'"><span>${esc(o.fontFamily)}</span>${ui("chev")}</button>`;
  const paintRow = (label, k, c) => `
    <div class="cx-paintrow">
      ${swatchIn(k, c, true)}
      <div class="cx-paintinfo"><b>${label}</b><span>${!c ? tr("None") : isGrad(c) ? tr("Gradient") : isPattern(c) ? (k === "fill" && meshOn(cv.getActiveObject()) ? tr("Gradient mesh") : tr("Pattern")) : (toHex(c) || "").toUpperCase()}</span></div>
      <button type="button" class="cx-tiny" data-act="swatch-pop:${k}" aria-label="Swatches" data-tip="Swatches">${ui("swatches")}</button>
      ${k === "fill" ? `<button type="button" class="cx-tiny${isGrad(c) ? " is-on" : ""}" data-act="paint-gradient" aria-label="Gradient" data-tip="Gradient"><i class="cx-gsw"></i></button>` : ""}
      <button type="button" class="cx-tiny${!c ? " is-on" : ""}" data-act="paint-none:${k}" aria-label="None" data-tip="None">${ui("none")}</button>
    </div>`;
  const collapsed = new Set((() => { try { return JSON.parse(localStorage.getItem("ds-canvas-collapsed") || "[]"); } catch (e) { return []; } })());
  const sec = (id, title, bodyHtml) => `<section class="cx-sec${collapsed.has(id) ? " is-closed" : ""}" data-sec="${id}"><button type="button" class="cx-sec-head" data-act="sec:${id}" aria-expanded="${!collapsed.has(id)}"><span>${title}</span>${ui("chev")}</button><div class="cx-sec-body">${bodyHtml}</div></section>`;

  /* ---------- Left panel: Layers, Assets, History ---------- */
  let ltab = "layers", assetTab = "brief", leftKey = "";
  const ASSET_TABS = [["brief", "Brief"], ["templates", "Templates"], ["text", "Text"], ["shapes", "Shapes"], ["icons", "Icons"], ["images", "Images"], ["colours", "Colours"]];
  function renderLeft() {
    lTabs.innerHTML = `<div class="cx-seg is-wide">${[["layers", "Layers"], ["assets", "Assets"], ["history", "History"], ...(innerWidth >= 900 ? [["glyphs", "Glyphs"], ["print", "Print"]] : [])].map(([k, l]) => `<button type="button" data-ltab="${k}" class="${ltab === k ? "is-on" : ""}">${l}</button>`).join("")}</div>`
      + `<button type="button" class="cx-ib cx-panel-x" data-act="toggle:ui" aria-label="Hide panels" data-tip="Hide panels · ${keyLabel("mod+\\")}">${ui("sidebar")}</button>`;
    const keep = lBody.scrollTop;
    if ((ltab === "print" || ltab === "glyphs") && innerWidth < 900) ltab = "layers";
    if (ltab === "glyphs") { const q = lBody.querySelector("[data-glgrid]"), gk = q ? q.scrollTop : 0; lBody.innerHTML = glyphsPanel(); const q2 = lBody.querySelector("[data-glgrid]"); if (q2) q2.scrollTop = gk; }
    else lBody.innerHTML = ltab === "layers" ? layersPanel() : ltab === "history" ? historyPanel() : ltab === "print" ? printPanel() : assetsPanel();
    lBody.scrollTop = keep;
    leftKey = ltab + ":" + assetTab;
    if (ltab === "assets" && assetTab === "templates") thumbs();
    if (ltab === "assets" && assetTab === "text") PAIRS.forEach(([x, xw, y, yw]) => { loadFont(x, xw); loadFont(y, yw); });
  }
  /* ---------- Glyphs: every character in the selected text's font, from its full font file, like
     Illustrator's Glyphs panel. Double-click (or Insert) puts a character at the text cursor. */
  const GL_CATS = [["all", "All"], ["letters", "Letters"], ["accented", "Accented"], ["figures", "Figures"], ["punct", "Punctuation"], ["currency", "Currency"], ["maths", "Maths"], ["arrows", "Arrows"], ["symbols", "Symbols"]];
  const glIn = (ch, cat) => {
    switch (cat) {
      case "letters": return /\p{L}/u.test(ch) && ch.normalize("NFD").length === ch.length;
      case "accented": return /\p{L}/u.test(ch) && ch.normalize("NFD").length > ch.length;
      case "figures": return /\p{N}/u.test(ch);
      case "punct": return /\p{P}/u.test(ch);
      case "currency": return /\p{Sc}/u.test(ch);
      case "maths": return /\p{Sm}/u.test(ch);
      case "arrows": { const c = ch.codePointAt(0); return (c >= 0x2190 && c <= 0x21ff) || (c >= 0x27f0 && c <= 0x27ff) || (c >= 0x2900 && c <= 0x297f) || (c >= 0x2b00 && c <= 0x2bff); }
      case "symbols": return /[\p{So}\p{Sk}]/u.test(ch);
      default: return true;
    }
  };
  const gl = { cat: "all", q: "", sel: -1, shown: "", data: {} };
  let glRecent = [];
  try { glRecent = JSON.parse(localStorage.getItem("ds-cx-glyphs") || "[]").filter(x => typeof x === "string").slice(0, 20); } catch (e) { glRecent = []; }
  const glTarget = () => { const o = cv.getActiveObject(); return o && isText(o) ? o : null; };
  const glFont = () => { const o = glTarget(); return o ? { family: o.fontFamily, weight: o.fontWeight, italic: o.fontStyle === "italic" } : { family: charState.family, weight: charState.weight, italic: false }; };
  const glKey = f => f.family + "|" + f.weight + "|" + f.italic;
  const hex = cp => "U+" + cp.toString(16).toUpperCase().padStart(4, "0");
  function glLoad(f) {
    const k = glKey(f);
    if (gl.data[k]) return gl.data[k];
    const d = gl.data[k] = { state: "loading", list: [], face: "", total: 0 };
    (async () => {
      await otLoadMeta();
      if (!window.opentype) await loadScript("js/vendor/opentype.min.js");
      const src = otSource(f.family, f.weight, f.italic);
      if (!src) throw new Error("no full font");
      const buf = await (otBufs[src.path] || (otBufs[src.path] = fetch(otUrl(src.path)).then(r => { if (!r.ok) throw new Error("font file"); return r.arrayBuffer(); })));
      const font = window.opentype.parse(buf.slice(0)), map = font.tables.cmap.glyphIndexMap;
      const list = [];
      Object.keys(map).map(Number).sort((a, b) => a - b).forEach(cp => {
        const ch = String.fromCodePoint(cp);
        if (/[\p{C}\p{Z}\p{M}]/u.test(ch)) return;
        const g = font.glyphs.get(map[cp]);
        list.push([cp, ch, ((g && g.name) || "").replace(/\.\w+$/, "")]);
      });
      const name = "DS Glyphs " + (++otCount);
      document.fonts.add(await new FontFace(name, buf.slice(0), src.desc).load());
      Object.assign(d, { state: "ready", list, face: name, total: font.numGlyphs, desc: src.desc });
    })().catch(() => { d.state = "failed"; delete gl.data[k]; gl.data[k] = d; })
      .finally(() => { if (ltab === "glyphs") { gl.shown = ""; renderLeft(); } });
    return d;
  }
  const glMatch = q => {
    q = q.trim(); if (!q) return () => true;
    const cps = [...q];
    if (cps.length === 1 && !/[a-z0-9]/i.test(q)) return g => g[1] === q;
    const h = q.match(/^(?:u\+|0x)?([0-9a-f]{2,6})$/i), lq = q.toLowerCase();
    return g => (h && g[0] === parseInt(h[1], 16)) || g[2].toLowerCase().includes(lq) || (cps.length === 1 && g[1] === q);
  };
  const glCell = (g, face, fw, it) => `<button type="button" class="cx-glc${gl.sel === g[0] ? " is-on" : ""}" data-glc="${g[0]}" style="font-family:'${face}';font-weight:${fw};font-style:${it ? "italic" : "normal"}" aria-label="${esc((g[2] || "") + " " + hex(g[0]))}">${esc(g[1])}</button>`;
  function glGrid(d) {
    const f = glFont(), fw = d.desc && /\s/.test(d.desc.weight) ? (f.weight === "bold" ? 700 : +f.weight || 400) : (d.desc ? d.desc.weight : 400);
    const m = glMatch(gl.q), list = d.list.filter(g => glIn(g[1], gl.cat) && m(g));
    if (!list.length) return `<p class="cx-gl-none">${tr("No characters match.")}</p>`;
    return list.map(g => glCell(g, d.face, fw, f.italic)).join("");
  }
  function glInfo(d) {
    const g = d.list.find(x => x[0] === gl.sel);
    if (!g) return "";
    const f = glFont(), fw = d.desc && /\s/.test(d.desc.weight) ? (f.weight === "bold" ? 700 : +f.weight || 400) : d.desc.weight;
    return `<b class="cx-gl-big" style="font-family:'${d.face}';font-weight:${fw};font-style:${f.italic ? "italic" : "normal"}">${esc(g[1])}</b>
      <span class="cx-gl-meta"><b>${esc(g[2] || tr("Unnamed"))}</b><em data-no-i18n>${hex(g[0])}</em></span>
      <button type="button" class="cx-btn is-blue" data-glins>${tr("Insert")}</button>`;
  }
  function glyphsPanel() {
    const f = glFont(), d = glLoad(f);
    gl.shown = glKey(f) + ":" + d.state;
    const wn = WEIGHT_NAMES[f.weight === "bold" ? 700 : +f.weight || 400] || "";
    let h = `<div class="cx-gl">
      <div class="cx-gl-font"><b>${esc(f.family)}</b><span>${esc(tr(wn))}${f.italic ? " " + tr("Italic") : ""}${d.state === "ready" ? ` · ${d.list.length.toLocaleString()} ${tr("characters")} · ${d.total.toLocaleString()} ${tr("glyphs")}` : ""}</span></div>
      <label class="cx-searchbox">${ui("search")}<input type="search" data-glq value="${esc(gl.q)}" placeholder="${esc(tr("Name, U+00E9 or a character"))}" aria-label="${esc(tr("Search characters"))}" spellcheck="false"></label>
      <div class="cx-gl-cats">${GL_CATS.map(([k, l]) => `<button type="button" data-glcat="${k}" class="${gl.cat === k ? "is-on" : ""}">${tr(l)}</button>`).join("")}</div>`;
    if (d.state === "loading") h += `<p class="cx-otnote is-busy">${tr("Loading the full character set…")}</p>`;
    else if (d.state === "failed") h += `<p class="cx-otnote is-bad">${tr("Couldn't load this font's full character set. Check your connection.")}</p>`;
    else {
      const fw = d.desc && /\s/.test(d.desc.weight) ? (f.weight === "bold" ? 700 : +f.weight || 400) : d.desc.weight;
      const rec = glRecent.map(ch => d.list.find(g => g[1] === ch)).filter(Boolean);
      if (rec.length) h += `<h4 class="cx-h4">${tr("Recently used")}</h4><div class="cx-gl-grid is-recent">${rec.map(g => glCell(g, d.face, fw, f.italic)).join("")}</div>`;
      h += `<div class="cx-gl-grid" data-glgrid title="${esc(tr("Double-click a character to put it at the text cursor"))}">${glGrid(d)}</div><div class="cx-gl-info" data-glinfo${gl.sel >= 0 && d.list.some(x => x[0] === gl.sel) ? "" : " hidden"}>${glInfo(d)}</div>`;
    }
    return h + `</div>`;
  }
  const glData = () => gl.data[glKey(glFont())];
  function glInsert(cp) {
    const o = glTarget(), ch = String.fromCodePoint(cp);
    if (!o) { toast(tr("Select a text object or click into its text, then insert.")); return; }
    if (o.locked) return;
    if (!o.isEditing) { o.enterEditing(); o.selectionStart = o.selectionEnd = o._text.length; }
    const s = o.selectionStart, e = o.selectionEnd;
    o.insertChars(ch, null, s, e);
    o.selectionStart = o.selectionEnd = s + 1;
    if (o.hiddenTextarea) { o.hiddenTextarea.value = o.text; o._updateTextarea && o._updateTextarea(); o.hiddenTextarea.focus(); }
    o.initDimensions(); o.setCoords(); o.set("dirty", true); o.fire("changed"); cv.fire("text:changed", { target: o });
    cv.requestRenderAll();
    glRecent = [ch, ...glRecent.filter(x => x !== ch)].slice(0, 20);
    try { localStorage.setItem("ds-cx-glyphs", JSON.stringify(glRecent)); } catch (er) { /* private mode */ }
    gl.shown = ""; refreshUI();
  }
  lBody.addEventListener("pointerdown", e => { if (e.target.closest("[data-glc], [data-glins], [data-glcat]")) e.preventDefault(); });
  lBody.addEventListener("click", e => {
    const c = e.target.closest("[data-glc]"), cat = e.target.closest("[data-glcat]"), d = glData();
    if (cat) { gl.cat = cat.dataset.glcat; $$("[data-glcat]", lBody).forEach(b => b.classList.toggle("is-on", b === cat)); const gr = $("[data-glgrid]", lBody); if (gr && d) { gr.innerHTML = glGrid(d); gr.scrollTop = 0; } return; }
    if (e.target.closest("[data-glins]")) { if (gl.sel >= 0) glInsert(gl.sel); return; }
    if (!c || !d) return;
    gl.sel = +c.dataset.glc;
    $$(".cx-glc.is-on", lBody).forEach(b => b.classList.remove("is-on")); $$(`[data-glc="${gl.sel}"]`, lBody).forEach(b => b.classList.add("is-on"));
    const info = $("[data-glinfo]", lBody); if (info) { info.innerHTML = glInfo(d); info.hidden = !info.innerHTML; }
  });
  lBody.addEventListener("dblclick", e => { const c = e.target.closest("[data-glc]"); if (c) { glInsert(+c.dataset.glc); const r = c.closest(".is-recent"); if (!r) { /* keep the grid */ } } });
  let glqT = 0;
  lBody.addEventListener("input", e => {
    if (!e.target.matches("[data-glq]")) return;
    gl.q = e.target.value; clearTimeout(glqT);
    glqT = setTimeout(() => { const gr = $("[data-glgrid]", lBody), d = glData(); if (gr && d && d.state === "ready") { gr.innerHTML = glGrid(d); gr.scrollTop = 0; } }, 120);
  });

  const KIND_ICON = { text: "type", image: "image", icon: "smile", group: "group", masked: "mask", shape: "rect", path: "pen", multi: "group" };
  const SHAPE_ICON = { Rectangle: "rect", Ellipse: "ellipse", Circle: "ellipse", Line: "line", Star: "star", Polygon: "polygon", Badge: "star", "Rounded Rectangle": "rounded", "Brush Stroke": "brush", "Pencil Line": "pencil", "QR Code": "qr" };
  const layerIcon = o => SHAPE_ICON[o.name] || (o.type === "ellipse" || o.type === "circle" ? "ellipse" : o.type === "line" ? "line" : KIND_ICON[kindOf(o)] || "rect");
  // a long list only builds the rows in view (a file can have tens of thousands of layers)
  const LY_WIN = 400;
  let lyPitch = 35, lyRaf = 0;
  const layersWindow = () => {
    if (ltab !== "layers" || cv.getObjects().length <= LY_WIN) return;
    const keep = lBody.scrollTop; lBody.innerHTML = layersPanel(); lBody.scrollTop = keep;
    const lis = lBody.querySelectorAll("[data-ly]");
    if (lis.length > 1) { const p = lis[1].offsetTop - lis[0].offsetTop; if (p > 10 && Math.abs(p - lyPitch) > .5) { lyPitch = p; layersWindow(); } }
  };
  lBody.addEventListener("scroll", () => { if (ltab !== "layers" || cv.getObjects().length <= LY_WIN || lyRaf) return; lyRaf = requestAnimationFrame(() => { lyRaf = 0; layersWindow(); }); }, { passive: true });
  function layersPanel() {
    const objs = cv.getObjects(), selList = active();
    if (!objs.length) return `<div class="cx-empty">${ui("layers")}<b>No layers yet</b><span>Draw with the tools below, or open Assets for templates, text and icons.</span><button type="button" class="cx-btn" data-ltab="assets">Open Assets</button></div>`;
    const sel = new Set(selList), n = objs.length;
    let k0 = 0, k1 = n, padT = 0, padB = 0;
    if (n > LY_WIN) {
      const top = lBody.scrollTop, h = lBody.clientHeight || 700;
      k0 = Math.max(0, Math.floor(top / lyPitch) - 20); k1 = Math.min(n, Math.ceil((top + h) / lyPitch) + 20);
      padT = k0 * lyPitch; padB = (n - k1) * lyPitch;
    }
    const rows = []; for (let k = k0; k < k1; k++) rows.push([objs[n - 1 - k], n - 1 - k]);
    return `<ul class="cx-layers" data-layers${n > LY_WIN ? ` style="padding-top:${padT}px;padding-bottom:${padB}px"` : ""}>${rows.map(([o, i]) => `
      <li draggable="true" data-ly="${i}" class="${sel.has(o) ? "is-on" : ""}${o.visible === false ? " is-hidden" : ""}${o.locked ? " is-locked" : ""}">
        <span class="cx-ly-ic" style="--c:${paintCss(o.kind === "icon" ? iconParts(o)[0].stroke : o.fill || o.stroke)}">${ui(layerIcon(o))}</span>
        <span class="cx-ly-name"${isText(o) ? " data-no-i18n" : ""}>${esc(isText(o) ? (o.text || "").slice(0, 32) || o.name : o.name || typeName(o))}</span>
        <button type="button" data-ly-lock aria-label="${o.locked ? "Unlock" : "Lock"}" class="${o.locked ? "is-on" : ""}">${ui(o.locked ? "lock" : "unlock")}</button>
        <button type="button" data-ly-eye aria-label="${o.visible === false ? "Show" : "Hide"}" class="${o.visible === false ? "is-on" : ""}">${ui(o.visible === false ? "eye-off" : "eye")}</button>
      </li>`).join("")}</ul>
      <p class="cx-foot">${objs.length} ${objs.length === 1 ? tr("layer") : tr("layers")} · ${doc.artboards.length} ${doc.artboards.length === 1 ? tr("artboard") : tr("artboards")}</p>`;
  }
  const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 10 ? tr("just now") : s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)} min` : new Date(t).toTimeString().slice(0, 5); };
  function historyPanel() {
    return `<ol class="cx-history">${hist.meta.map((m, i) => [m, i]).reverse().map(([m, i]) => `<li><button type="button" data-hist="${i}" class="${i === hist.i ? "is-on" : ""}${i > hist.i ? " is-future" : ""}"><i></i><span>${esc(tr(m.label))}</span><em>${ago(m.time)}</em></button></li>`).join("")}</ol>
      <p class="cx-foot">Click a step to go back to it. The last 100 steps are kept.</p>`;
  }
  function assetsPanel() {
    const nav = `<div class="cx-chips">${ASSET_TABS.map(([k, l]) => `<button type="button" data-atab="${k}" class="${assetTab === k ? "is-on" : ""}">${l}</button>`).join("")}</div>`;
    return nav + ({ brief: briefPanel, templates: templatesPanel, text: textPanel, shapes: shapesPanel, icons: iconsPanel, images: imagesPanel, colours: coloursPanel }[assetTab])();
  }
  let briefPick = Math.floor(Math.random() * BRIEFS.length);
  function briefPanel() {
    const b = BRIEFS[briefPick], [sn, sw, sh] = SIZES[b.size], on = brief === b;
    return `<article class="cx-brief${on ? " is-on" : ""}">
        <span class="cx-brief-client">${esc(b.client)}</span>
        <h4>${esc(b.title)}</h4>
        <p>${esc(b.task)}</p>
        <dl><dt>Format</dt><dd>${sn} · ${sw} × ${sh}</dd><dt>Palette</dt><dd><span class="cx-brief-pal">${pal(b.palette).map(c => `<i style="--c:${c}"></i>`).join("")}</span></dd></dl>
        <p class="cx-brief-tip">${icon("lightbulb")}<span>${esc(b.tip)}</span></p>
      </article>
      <div class="cx-g2"><button type="button" class="cx-btn is-blue" data-act="brief-start">${on ? "Restart brief" : "Start this brief"}</button><button type="button" class="cx-btn" data-act="brief-next">${ui("shuffle")}<span>Another</span></button></div>
      <p class="cx-note">Practise like a real designer: take a brief, design it, then download it for your portfolio.</p>`;
  }
  const templatesPanel = () => `<p class="cx-note">Start from a layout, then make it yours.</p><div class="cx-tpls">${TEMPLATES.map((t, i) => `<button type="button" class="cx-tpl" data-tpl="${i}"><span class="cx-tpl-img" style="aspect-ratio:${t.w} / ${t.h}"><img alt="" data-tpl-img="${i}"></span><span>${t.name}</span></button>`).join("")}</div>`;
  function textPanel() {
    return `<button type="button" class="cx-addtext h" data-text="heading">Add a heading</button>
      <button type="button" class="cx-addtext s" data-text="sub">Add a subheading</button>
      <button type="button" class="cx-addtext b" data-text="body">Add body text</button>
      <h4 class="cx-h4">Font pairs</h4>
      ${PAIRS.map(([x, xw, y, yw], i) => `<button type="button" class="cx-fpair" data-pair="${i}"><b style="font-family:'${x}';font-weight:${xw}">${x}</b><span style="font-family:'${y}';font-weight:${yw}">with ${y}</span></button>`).join("")}`;
  }
  const LIB_SHAPES = {
    rect: ["Rectangle", '<rect x="5" y="7" width="30" height="26" rx="2"/>'], rounded: ["Rounded Rectangle", '<rect x="5" y="7" width="30" height="26" rx="8"/>'],
    ellipse: ["Ellipse", '<circle cx="20" cy="20" r="15"/>'], triangle: ["Triangle", '<path d="M20 5 36 34H4z"/>'],
    star: ["Star", '<path d="m20 4 4.4 10.2 11 .9-8.4 7.2 2.6 10.8L20 27.4l-9.6 5.7 2.6-10.8-8.4-7.2 11-.9z"/>'], polygon: ["Polygon", '<path d="m20 4 14 8v16l-14 8-14-8V12z"/>'],
    arrow: ["Arrow", '<path d="M4 16h18V9l14 11-14 11v-7H4z"/>'], heart: ["Heart", '<path d="M20 34C9 26 4 20 4 13.5 4 8.8 7.6 5 12.2 5c3.4 0 6 1.8 7.8 4.6C21.8 6.8 24.4 5 27.8 5 32.4 5 36 8.8 36 13.5 36 20 31 26 20 34z"/>'],
    bubble: ["Speech Bubble", '<path d="M8 6h24a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H18l-8 7v-7H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z"/>'],
    badge: ["Badge", '<path d="m20 3 4 4.4 5.9-.6 1.2 5.8 5 3.2-2.4 5.2 2.4 5.2-5 3.2-1.2 5.8-5.9-.6L20 37l-4-4.4-5.9.6-1.2-5.8-5-3.2L6.3 19 3.9 13.8l5-3.2 1.2-5.8 5.9.6z"/>'],
    blob: ["Blob", '<path d="M24 5c7 1.4 12.6 6.5 13 14 .5 8-4.6 15.4-12 17.2C17.6 38 9 35.6 6 29 2.6 21.6 4.4 12.8 10 8.4 14.2 5 18.8 4 24 5z"/>'],
    line: ["Line", '<path d="M5 20h30" stroke-width="3.5" stroke-linecap="round" stroke="currentColor" fill="none"/>']
  };
  const shapesPanel = () => `<div class="cx-shapes">${Object.entries(LIB_SHAPES).map(([k, [n, svg]]) => `<button type="button" data-libshape="${k}" aria-label="${n}" data-tip="${n}"><svg viewBox="0 0 40 40" fill="currentColor">${svg}</svg></button>`).join("")}</div>
    <p class="cx-note">Tip: select two shapes and use Combine to make new ones.</p>
    <button type="button" class="cx-btn" data-act="qr">${ui("qr")}<span>Insert QR Code…</span></button>`;
  const iconsPanel = () => `<label class="cx-searchbox">${icon("search")}<input type="search" data-icon-q placeholder="Search icons" aria-label="Search icons"></label>
    <div class="cx-iconsgrid">${Object.keys(window.DS_ICONS || {}).map(n => `<button type="button" data-icon="${n}" aria-label="${n}" data-tip="${n}">${libIcon(n)}</button>`).join("")}</div>`;
  const uploads = [];
  const imagesPanel = () => `<button type="button" class="cx-dropzone" data-act="place">${ui("upload")}<b>Place images</b><span>Or drop them on the canvas, or paste one. They stay on your device.</span></button>
    <div class="cx-uploads">${uploads.map((u, i) => `<button type="button" data-up="${i}" aria-label="Place again"><img src="${u}" alt=""></button>`).join("")}</div>`;
  function coloursPanel() {
    const docCols = [...new Set(flat(cv.getObjects()).flatMap(o => [o.fill, o.stroke]).map(c => toHex(c)).filter(Boolean))].slice(0, 24);
    const row = cols => `<div class="cx-swatches">${cols.map(c => `<button type="button" style="--c:${c}" data-swatch="${c}" aria-label="${c}" data-tip="${c}"></button>`).join("")}</div>`;
    return `<div class="cx-seg is-wide"><button type="button" data-focus="fill" class="${paint.focus === "fill" ? "is-on" : ""}">Fill</button><button type="button" data-focus="stroke" class="${paint.focus === "stroke" ? "is-on" : ""}">Stroke</button></div>
      <div class="cx-swatches"><button type="button" class="is-none" data-swatch="none" aria-label="None" data-tip="None"></button>${BASIC.map(c => `<button type="button" style="--c:${c}" data-swatch="${c}" aria-label="${c}" data-tip="${c}"></button>`).join("")}</div>
      <h4 class="cx-h4">Patterns</h4><div class="cx-swatches">${PATTERNS.map(([n], i) => `<button type="button" class="is-pattern" style="--c:url('${patternUrl(i, "#9aa0a6", "#2a2a2a")}') center/12px" data-pattern="${i}" aria-label="${tr(n)}" data-tip="${tr(n)}"></button>`).join("")}</div>
      <h4 class="cx-h4">Gradients</h4><div class="cx-swatches">${GRADIENTS.map((g, i) => `<button type="button" style="--c:linear-gradient(135deg, ${g[0]}, ${g[1]})" data-gradient="${i}" aria-label="Gradient"></button>`).join("")}</div>
      ${brief ? `<h4 class="cx-h4">${esc(brief.title)}</h4>${row(pal(brief.palette))}` : ""}
      <h4 class="cx-h4">Global swatches</h4><div class="cx-swatches">${doc.swatches.map(sw => `<button type="button" class="is-global" style="--c:${sw.c}" data-gsw="${sw.id}" aria-label="${esc(sw.name)}" data-tip="${esc(sw.name)}"></button>`).join("")}<button type="button" class="is-add" data-act="sw-add" aria-label="Save as global swatch" data-tip="Save as global swatch">${ui("plus")}</button></div>
      ${doc.swatches.length ? `<button type="button" class="cx-poplink" data-act="sw-edit">Edit global swatches</button>` : ""}
      ${docCols.length ? `<h4 class="cx-h4">Document colours</h4>${row(docCols)}` : ""}
      ${(DS.palettes || []).map(p => `<h4 class="cx-h4">${esc(p.name)}</h4>${row(p.colors)}`).join("")}`;
  }

  /* ---------- Right panel: the inspector ---------- */
  function renderRight() {
    const o = cv.getActiveObject(), k = kindOf(o);
    iHead.innerHTML = tool === "artboard" ? `<span class="cx-kind">${ui("artboard")}</span><div><b>${esc(targetAb().name)}</b><em>${tr("Artboard")}</em></div>`
      : o ? `<span class="cx-kind">${ui(k === "multi" ? "group" : layerIcon(o))}</span><div><b${isText(o) ? " data-no-i18n" : ""}>${esc(o.type === "activeSelection" ? `${o.getObjects().length} ${tr("selected")}` : isText(o) ? ((o.text || "").slice(0, 24) || tr("Text")) : (o.name || typeName(o)))}</b><em>${typeName(o)}</em></div>`
        : `<span class="cx-kind">${ui("artboard")}</span><div><b>${esc(ab().name)}</b><em>${ab().w} × ${ab().h}</em></div>`;
    const keep = rBody.scrollTop;
    rBody.innerHTML = inspector();
    rBody.scrollTop = keep;
  }
  const presetSel = t => sel("ab-preset", SIZES.findIndex(([, w, h]) => w === t.w && h === t.h), [[-1, "Custom size"], ...SIZES.map(([n, w, h], j) => [j, `${n} · ${w} × ${h}`])], "Preset");
  function inspector() {
    const o = cv.getActiveObject(), k = kindOf(o), a = ab();
    if (tool === "artboard") {
      const t = targetAb();
      return sec("ab", "Artboard", `
        <input class="cx-text" data-k="ab-name" value="${esc(t.name)}" aria-label="Artboard name">
        ${presetSel(t)}
        <div class="cx-g2">${num("ab-w", t.w, { label: "W", min: 1, d: 0 })}${num("ab-h", t.h, { label: "H", min: 1, d: 0 })}</div>
        <div class="cx-g2">${num("ab-x", t.x, { label: "X", d: 0 })}${num("ab-y", t.y, { label: "Y", d: 0 })}</div>
        <div class="cx-row"><span class="cx-lbl">Background</span>${swatchIn("ab-bg", t.bg)}</div>`) +
        sec("abact", "Actions", `<div class="cx-g2"><button type="button" class="cx-btn" data-act="ab-new">${ui("plus")}<span>New</span></button><button type="button" class="cx-btn" data-act="ab-dup">${ui("copy")}<span>Duplicate</span></button></div>
          <div class="cx-g2"><button type="button" class="cx-btn" data-act="ab-fit">${ui("fit")}<span>Fit to Artwork</span></button><button type="button" class="cx-btn is-danger" data-act="ab-delete">${icon("trash")}<span>Delete</span></button></div>
          <button type="button" class="cx-btn is-blue" data-act="tool:select">Done</button>`);
    }
    if (!o) {
      return sec("doc", "Artboard", `
          ${presetSel(a)}
          <div class="cx-g2">${num("ab-w", a.w, { label: "W", min: 1, d: 0 })}${num("ab-h", a.h, { label: "H", min: 1, d: 0 })}</div>
          <div class="cx-row"><span class="cx-lbl">Background</span>${swatchIn("ab-bg", a.bg)}</div>
          <button type="button" class="cx-btn" data-act="tool:artboard">${ui("artboard")}<span>Edit Artboards</span></button>`) +
        sec("canvas", "Canvas", `<div class="cx-toggles">
          ${[["rulers", "rulers", "Rulers"], ["grid", "grid-lines", "Grid"], ["snapGrid", "snapgrid", "Snap to Grid"], ["smart", "smart", "Smart Guides"], ["guides", "guides", "Guides"], ["pixel", "pixel", "Whole Pixels"]]
            .map(([f, ic, l]) => `<button type="button" class="cx-toggle${view[f] ? " is-on" : ""}" data-act="toggle:${f}" aria-pressed="${!!view[f]}">${ui(ic)}<span>${l}</span></button>`).join("")}</div>
          <div class="cx-g2">${num("pref-grid", prefs.gridSize, { label: "Grid", unit: "px", min: 2, d: 0 })}${num("pref-nudge", prefs.nudge, { label: "Nudge", unit: "px", min: .1 })}</div>`);
    }
    const b = o.getBoundingRect(true, true);
    const fill = firstOf("fill"), stroke = firstOf("stroke"), target = o.type === "activeSelection" ? o.getObjects()[0] : o;
    const shapes = combinable();
    let h = "";
    if (k === "multi") h += sec("multi", "Selection", `<span class="cx-lbl">Align to each other</span>${alignRow()}
      <div class="cx-iconrow"><button type="button" class="cx-ib" data-act="dist:h" aria-label="Distribute Horizontally" data-tip="Distribute Horizontally">${ui("dist-h")}</button><button type="button" class="cx-ib" data-act="dist:v" aria-label="Distribute Vertically" data-tip="Distribute Vertically">${ui("dist-v")}</button></div>
      ${shapes.length > 1 ? `<span class="cx-lbl">Combine</span><div class="cx-iconrow is-big">${boolRow()}</div>` : ""}
      <div class="cx-g2"><button type="button" class="cx-btn" data-act="group">${ui("group")}<span>Group</span></button><button type="button" class="cx-btn" data-act="mask">${ui("mask")}<span>Mask</span></button></div>`);
    h += sec("layout", "Layout", `
      <div class="cx-g2">${num("x", b.left - a.x, { label: "X" })}${num("y", b.top - a.y, { label: "Y" })}</div>
      ${k !== "multi" ? `<div class="cx-wh">${num("w", o.getScaledWidth(), { label: "W", min: 1 })}${ratioBtn(o)}${num("h", o.getScaledHeight(), { label: "H", min: 1 })}</div>
      <div class="cx-g2">${num("angle", o.angle, { label: "↻", unit: "°" })}<div class="cx-seg"><button type="button" data-act="flip-h" aria-label="Flip Horizontal" data-tip="Flip Horizontal">${ui("flip-h")}</button><button type="button" data-act="flip-v" aria-label="Flip Vertical" data-tip="Flip Vertical">${ui("flip-v")}</button></div></div>` : ""}
      ${o.type === "rect" ? num("rx", o.rx || 0, { label: "Corner radius", unit: "px", min: 0, wide: true }) : ""}
      ${k !== "multi" ? `<span class="cx-lbl">Align to artboard</span>${alignRow()}` : ""}`);
    if (k === "text") {
      h += sec("text", "Text", `${fontBtn(o)}
        ${!o.path && k !== "multi" ? `<div class="cx-seg is-wide"><button type="button" data-act="point-type" class="${o.type === "i-text" ? "is-on" : ""}" data-tip="Point type: the line grows as you type">Point type</button><button type="button" data-act="area-type" class="${o.type === "textbox" ? "is-on" : ""}" data-tip="Area type: text wraps inside a box">Area type</button></div>` : ""}
        ${o.type === "textbox" && k !== "multi" ? threadRow(o) : ""}
        <div class="cx-g2">${sel("fontWeight", o.fontWeight, (FONTS[o.fontFamily] || [400, 700]).map(w => [w, WEIGHT_NAMES[w]]), "Font style")}${num("fontSize", o.fontSize, { label: "Size", min: 1 })}</div>
        <div class="cx-g2">${num("leading", o.fontSize * o.lineHeight, { label: "Leading", tip: "Line height" })}${num("charSpacing", o.charSpacing, { label: "Tracking", step: 10, d: 0, tip: "Letter spacing" })}</div>
        ${segBtns("textAlign", o.textAlign, [["left", "t-left", "Align Left"], ["center", "t-center", "Align Centre"], ["right", "t-right", "Align Right"], ["justify", "t-justify", "Justify"]])}
        <div class="cx-seg"><button type="button" data-set="fontStyle" data-v="1" class="${o.fontStyle === "italic" ? "is-on" : ""}" aria-label="Italic" data-tip="Italic">${ui("italic")}</button><button type="button" data-set="underline" data-v="1" class="${o.underline ? "is-on" : ""}" aria-label="Underline" data-tip="Underline">${ui("underline")}</button><button type="button" data-act="case:upper" aria-label="UPPERCASE" data-tip="UPPERCASE"><b class="cx-aa">AA</b></button><button type="button" data-act="case:title" aria-label="Title Case" data-tip="Title Case"><b class="cx-aa">Aa</b></button></div>`);
    }
    if (k === "text" && isText(o)) h += sec("opentype", "OpenType", otHtml(o));
    if (k !== "image" && k !== "masked") {
      h += sec("fill", "Fill & Stroke", `
        ${paintRow(tr("Fill"), "fill", fill)}
        ${isGrad(target.fill) ? `<div class="cx-grad"><div class="cx-gradbar" style="--c:${paintCss(target.fill)}">${swatchIn("grad-0", gradStops(target.fill)[0])}${swatchIn("grad-1", gradStops(target.fill).slice(-1)[0])}</div>
          <div class="cx-g2">${sel("grad-type", target.fill.type, [["linear", "Linear"], ["radial", "Radial"]], "Type")}${num("grad-angle", target.fill.angle || 0, { label: "∠", unit: "°", d: 0 })}</div></div>` : ""}
        ${isPattern(target.fill) && !meshOn(target) ? num("pat-scale", round(((target.fill.patternTransform || [1])[0]) * 100), { label: tr("Pattern scale"), unit: "%", min: 5, max: 1000, wide: true, d: 0 }) : ""}
        ${k !== "icon" ? paintRow(tr("Stroke"), "stroke", stroke) : ""}
        ${stroke || k === "icon" ? `<div class="cx-g2">${num("strokeWidth", (target.kind === "icon" ? iconParts(target)[0].strokeWidth : target.strokeWidth) || 0, { label: "Weight", unit: "px", min: 0, step: .5 })}
          ${k !== "icon" ? sel("dash", target.strokeDashArray ? (target.strokeDashArray[0] < .1 ? "dotted" : "dashed") : "solid", [["solid", "Solid"], ["dashed", "Dashed"], ["dotted", "Dotted"]], "Dash") : ""}</div>
          ${k !== "icon" && k !== "multi" ? `<div class="cx-g2">${sel("cap", target.strokeLineCap || "butt", [["butt", "Butt cap"], ["round", "Round cap"], ["square", "Square cap"]], "Cap")}${sel("join", target.strokeLineJoin || "miter", [["miter", "Miter join"], ["round", "Round join"], ["bevel", "Bevel join"]], "Join")}</div>` : ""}
          ${k !== "icon" && k !== "text" && !isOpenPath(target) ? `<div class="cx-row"><span class="cx-lbl">${tr("Align stroke")}</span>${sel("strokeAlign", target.strokeAlign || "center", [["center", "Centre"], ["inside", "Inside"], ["outside", "Outside"]], "Align stroke")}</div>` : ""}
          ${k !== "icon" && target.strokeDashArray && target.strokeDashArray[0] >= .1 ? `<div class="cx-g2">${num("dash-len", target.strokeDashArray[0], { label: "Dash", unit: "px", min: .5 })}${num("gap-len", target.strokeDashArray[1] ?? target.strokeDashArray[0], { label: "Gap", unit: "px", min: .5 })}</div>` : ""}
          ${k !== "multi" && isOpenPath(target) && (target.type === "path" || target.type === "line") ? `<div class="cx-row"><span class="cx-lbl">${tr("Width profile")}</span>${sel("widthProfile", profileOf(target), PROFILE_OPTS, "Width profile")}</div>` : ""}
          ${k !== "multi" && isOpenPath(target) ? `<div class="cx-g2">${sel("arrowStart", target.arrowStart || "none", ARROWS, "Start arrowhead")}${sel("arrowEnd", target.arrowEnd || "none", ARROWS, "End arrowhead")}</div>` : ""}` : ""}`);
    }
    if (k !== "multi" && meshOn(o)) h += sec("mesh", tr("Gradient Mesh"), meshSection(o));
    if (k !== "multi" && !isText(o) && o.type !== "image" && o.type !== "group" && k !== "icon") h += sec("appearance", "Appearance", appearanceHtml(o));
    h += sec("effects", "Effects", `
      <div class="cx-g2">${num("opacity", round((o.opacity ?? 1) * 100), { label: "Opacity", unit: "%", min: 0, max: 100, d: 0 })}${sel("blend", target.globalCompositeOperation || "source-over", BLENDS, "Blend mode")}</div>
      <label class="cx-switch"><input type="checkbox" data-k="shadow"${target.shadow ? " checked" : ""}><i></i><span>Drop shadow</span></label>
      <div class="cx-chips is-fx"><button type="button" data-act="glow:outerGlow"${target.outerGlow ? ' class="is-on"' : ""}>${tr("Outer Glow")}</button><button type="button" data-act="glow:innerGlow"${target.innerGlow ? ' class="is-on"' : ""}>${tr("Inner Glow")}</button><button type="button" data-act="glow:feather"${target.feather ? ' class="is-on"' : ""}>${tr("Feather")}</button>${k === "shape" || k === "path" ? `<button type="button" data-act="warp">${tr("Warp")}</button><button type="button" data-act="fxp:round-corners">${tr("Round Corners")}</button>` : ""}</div>
      ${k !== "text" ? `<label class="cx-switch" data-tip="Area text below this flows around it"><input type="checkbox" data-k="textWrap"${target.textWrap ? " checked" : ""}><i></i><span>Text wrap</span></label>
        ${target.textWrap ? num("wrapOffset", target.wrapOffset ?? 12, { label: "Wrap offset", unit: "px", min: 0, wide: true, d: 0 }) : ""}` : ""}
      ${target.shadow && k !== "multi" ? `<div class="cx-g2">${num("sh-x", target.shadow.offsetX, { label: "X", d: 0 })}${num("sh-y", target.shadow.offsetY, { label: "Y", d: 0 })}</div>
        <div class="cx-g2">${num("sh-blur", target.shadow.blur, { label: "Blur", min: 0, d: 0 })}<div class="cx-row"><span class="cx-lbl">Colour</span>${swatchIn("sh-color", target.shadow.color)}</div></div>` : ""}`);
    if (k === "image") {
      const fl = o.filters || [], val = (T, key) => { const x = fl.find(t => t && t.type === T); return x ? round(x[key] * 100) : 0; };
      const rng = (key, l, v) => `<label class="cx-range"><span>${l}</span><input type="range" data-k="${key}" min="-100" max="100" step="any" value="${v}" style="--p:${(+v + 100) / 2}%"><output>${v}</output></label>`;
      h += sec("image", "Image", `${num("imgRadius", o.kindRadius || 0, { label: "Corner radius", unit: "px", min: 0, wide: true, d: 0 })}
        ${rng("brightness", tr("Brightness"), val("Brightness", "brightness"))}${rng("contrast", tr("Contrast"), val("Contrast", "contrast"))}${rng("saturation", tr("Saturation"), val("Saturation", "saturation"))}
        <div class="cx-chips is-fx">${[["gray", "Black and White"], ["sepia", "Sepia"], ["invert", "Invert"], ["blur", "Blur"]].map(([f, l]) => `<button type="button" data-act="fx:${f}">${l}</button>`).join("")}</div>
        <div class="cx-g2"><button type="button" class="cx-btn" data-act="crop-image">${ui("crop-tool")}<span>Crop</span></button><button type="button" class="cx-btn" data-act="replace-image">${ui("replace")}<span>Replace</span></button></div>
        <button type="button" class="cx-btn" data-act="fx:clear">Reset Adjustments</button>`);
    }
    h += sec("actions", "Actions", `<div class="cx-actgrid">
      ${k === "group" ? `<button type="button" data-act="ungroup">${ui("ungroup")}<span>Ungroup</span></button>` : ""}
      ${k === "masked" ? `<button type="button" data-act="unmask">${ui("mask")}<span>Release Mask</span></button>` : ""}
      ${k === "shape" ? `<button type="button" data-act="expand">${ui("expand")}<span>Expand</span></button>` : ""}
      ${k === "path" || k === "shape" ? `<button type="button" data-act="tool:direct">${ui("direct")}<span>Edit Points</span></button>` : ""}
      ${k !== "multi" ? `<button type="button" data-act="repeat">${ui("repeat")}<span>Repeat Grid</span></button>` : ""}
      <button type="button" data-act="recolor">${ui("recolor")}<span>Recolour</span></button>
      <button type="button" data-act="duplicate">${ui("copy")}<span>Duplicate</span></button>
      <button type="button" data-act="front">${ui("front")}<span>To Front</span></button>
      <button type="button" data-act="back">${ui("back")}<span>To Back</span></button>
      <button type="button" data-act="lock">${ui(o.locked ? "unlock" : "lock")}<span>${o.locked ? "Unlock" : "Lock"}</span></button>
      <button type="button" data-act="delete" class="is-danger">${icon("trash")}<span>Delete</span></button></div>`);
    return h;
  }

  /* ---------- Control bar (under the menu bar): the main settings of what's selected ---------- */
  function renderCtrl() {
    // don't rebuild while someone is typing a value into it
    const f = document.activeElement;
    if (f && ctrl.contains(f) && f.matches("input")) return;
    const o = cv.getActiveObject(), k = kindOf(o), a = ab();
    const head = t => `<span class="cx-ctrl-k"${o && isText(o) ? " data-no-i18n" : ""}>${t}</span>`, sep = `<span class="cx-ctrl-sep"></span>`;
    const ib = (act, ic, label, key = "") => `<button type="button" class="cx-ib" data-act="${act}" aria-label="${label}" data-tip="${label}${key ? ` · ${keyLabel(key)}` : ""}">${ic}</button>`;
    let h;
    if (tool === "eraser" || tool === "blob") {
      ctrl.innerHTML = head(tr(TOOL_INFO[tool].name)) + sep + num("pref-brush", prefs.brush, { label: "Size", unit: "px", min: 1, d: 0 }) +
        (tool === "blob" ? `<span class="cx-ctrl-paint"><span class="cx-lbl">Fill</span>${swatchIn("fill", paint.fill)}</span>` : "") +
        `<span class="cx-ctrl-note">${tr("[ and ] change the size")}</span>`;
      return;
    }
    if ((tool === "crop-tool" || tool === "distort") && o) {
      ctrl.innerHTML = head(tr(TOOL_INFO[tool].name)) + sep + `<span class="cx-ctrl-note">${tr(TOOL_HINT[tool])}</span><button type="button" class="cx-cbtn" data-act="tool:select">Done</button>`;
      return;
    }
    if (tool === "shapebuilder") {
      ctrl.innerHTML = head(tr("Shape Builder")) + sep + `<span class="cx-ctrl-note">${tr(sb ? "Drag across areas to merge them. Hold Alt to remove areas." : "Select two or more overlapping shapes first.")}</span>`;
      return;
    }
    if (tool === "artboard") {
      const t = targetAb();
      h = head(esc(t.name)) + sep + presetSel(t) + sep + num("ab-w", t.w, { label: "W", min: 1, d: 0 }) + num("ab-h", t.h, { label: "H", min: 1, d: 0 }) +
        num("ab-x", t.x, { label: "X", d: 0 }) + num("ab-y", t.y, { label: "Y", d: 0 }) + sep +
        ib("ab-new", ui("plus"), "New Artboard") + ib("ab-dup", ui("copy"), "Duplicate Artboard") + ib("ab-fit", ui("fit"), "Fit to Artwork Bounds") +
        `<button type="button" class="cx-cbtn" data-act="tool:select">Done</button>`;
    } else if (!o) {
      h = head(tr("No Selection")) + sep + `<button type="button" class="cx-cbtn" data-act="doc-setup">Document Setup</button><button type="button" class="cx-cbtn" data-act="prefs">Preferences</button>` +
        sep + presetSel(a) + num("ab-w", a.w, { label: "W", min: 1, d: 0 }) + num("ab-h", a.h, { label: "H", min: 1, d: 0 });
    } else {
      const b = o.getBoundingRect(true, true), fill = firstOf("fill"), stroke = firstOf("stroke"), target = o.type === "activeSelection" ? o.getObjects()[0] : o;
      h = head(esc(o.type === "activeSelection" ? `${o.getObjects().length} ${tr("selected")}` : typeName(o))) + sep;
      if (k !== "image" && k !== "masked") {
        h += `<span class="cx-ctrl-paint"><span class="cx-lbl">Fill</span>${swatchIn("fill", fill)}</span>`;
        if (k !== "text" && k !== "icon") h += `<span class="cx-ctrl-paint"><span class="cx-lbl">Stroke</span>${swatchIn("stroke", stroke)}</span>`;
        if (stroke || k === "icon") h += num("strokeWidth", (target.kind === "icon" ? iconParts(target)[0].strokeWidth : target.strokeWidth) || 0, { unit: "px", min: 0, step: .5, tip: "Stroke weight" });
        h += sep;
      }
      if (k === "text") h += fontBtn(o) + sel("fontWeight", o.fontWeight, (FONTS[o.fontFamily] || [400, 700]).map(w => [w, WEIGHT_NAMES[w]]), "Font style") + num("fontSize", o.fontSize, { unit: "px", min: 1, tip: "Font size" }) + sep;
      h += num("opacity", round((o.opacity ?? 1) * 100), { label: "Opacity", unit: "%", min: 0, max: 100, d: 0 }) + sep;
      h += num("x", b.left - a.x, { label: "X" }) + num("y", b.top - a.y, { label: "Y" });
      if (k !== "multi") h += num("w", o.getScaledWidth(), { label: "W", min: 1 }) + ratioBtn(o) + num("h", o.getScaledHeight(), { label: "H", min: 1 });
      h += sep + alignRow();
      if (k === "multi") h += ib("dist:h", ui("dist-h"), "Distribute Horizontally") + ib("dist:v", ui("dist-v"), "Distribute Vertically");
      h += sep;
      if (k === "multi" && combinable().length > 1) h += boolRow() + sep;
      if (k === "multi") h += ib("group", ui("group"), "Group", "mod+G") + ib("mask", ui("mask"), "Make Clipping Mask", "mod+7");
      if (k === "group") h += ib("ungroup", ui("ungroup"), "Ungroup", "mod+shift+G");
      if (k === "masked") h += ib("unmask", ui("mask"), "Release Clipping Mask", "mod+alt+7");
      h += ib("duplicate", ui("copy"), "Duplicate", "mod+D") + ib("lock", ui(o.locked ? "lock" : "unlock"), o.locked ? "Unlock" : "Lock", "mod+2") +
        ib("delete", icon("trash"), "Delete") + ib("more", ui("more"), "More");
    }
    ctrl.innerHTML = h;
  }

  /* ---------- Minimap ---------- */
  let miniT = 0;
  // the navigator shows a real picture of the artboards, redrawn a moment after each change
  let miniPic = null, miniPicT = 0, miniVer = "";
  const miniSnap = () => {
    clearTimeout(miniPicT);
    miniPicT = setTimeout(() => {
      try {
        const b = allBounds(), v = cv.viewportTransform, z = v[0], s2 = Math.min(1, 420 / Math.max(b.w, b.h));
        // a big file builds its picture a strip at a time, between frames
        if (engMini && engMini(b, s2, el => { miniPic = { el, b }; drawMini(); })) return;
        const el = cv.toCanvasElement(s2 / z, { left: v[4] + b.x * z, top: v[5] + b.y * z, width: b.w * z, height: b.h * z });
        miniPic = { el, b }; drawMini();
      } catch (e) { miniPic = null; }
    }, 350);
  };
  function drawMini() {
    if (!view.mini || present || view.hideUI) return;
    const d = DPR(), Wc = mini.clientWidth, Hc = mini.clientHeight;
    if (!Wc) return;
    if (mini.width !== Math.round(Wc * d)) { mini.width = Math.round(Wc * d); mini.height = Math.round(Hc * d); }
    const x = mini.getContext("2d");
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, Wc, Hc);
    const inv = F.util.invertTransform(cv.viewportTransform);
    const tl = F.util.transformPoint(new F.Point(0, 0), inv), br = F.util.transformPoint(new F.Point(cv.width, cv.height), inv);
    const b = allBounds();
    const L = Math.min(b.x, tl.x), T = Math.min(b.y, tl.y), R = Math.max(b.x + b.w, br.x), B = Math.max(b.y + b.h, br.y);
    const pad = 10, s = Math.min((Wc - pad * 2) / (R - L), (Hc - pad * 2) / (B - T));
    const ox = pad + ((Wc - pad * 2) - (R - L) * s) / 2 - L * s, oy = pad + ((Hc - pad * 2) - (B - T) * s) / 2 - T * s;
    mini.__map = { s, ox, oy };
    const ver = `${hist.i}|${hist.stack.length}|${curId}|${doc.artboards.length}`;
    if (ver !== miniVer) { miniVer = ver; miniSnap(); }
    if (miniPic && innerWidth >= 900) {
      // the artboards themselves, as they look
      const pb = miniPic.b;
      x.save(); x.beginPath(); doc.artboards.forEach(a => x.rect(ox + a.x * s, oy + a.y * s, a.w * s, a.h * s)); x.clip();
      x.imageSmoothingQuality = "high";
      x.drawImage(miniPic.el, ox + pb.x * s, oy + pb.y * s, pb.w * s, pb.h * s);
      x.restore();
      doc.artboards.forEach((a, i) => { if (i !== doc.active) { x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(ox + a.x * s, oy + a.y * s, a.w * s, a.h * s); } });
      x.globalAlpha = 1;
      x.strokeStyle = UIC; x.lineWidth = 1.5;
      x.fillStyle = tint(UIC, .08);
      x.fillRect(ox + tl.x * s, oy + tl.y * s, (br.x - tl.x) * s, (br.y - tl.y) * s);
      x.strokeRect(ox + tl.x * s, oy + tl.y * s, (br.x - tl.x) * s, (br.y - tl.y) * s);
      return;
    }
    doc.artboards.forEach((a, i) => { x.fillStyle = a.bg || "#fff"; x.globalAlpha = i === doc.active ? 1 : .65; x.fillRect(ox + a.x * s, oy + a.y * s, a.w * s, a.h * s); });
    x.globalAlpha = .9;
    cv.getObjects().forEach(o => {
      if (o.visible === false) return;
      const r = o.getBoundingRect(true, true);
      const c = o.kind === "icon" ? iconParts(o)[0].stroke : (isGrad(o.fill) ? o.fill.colorStops[0].color : o.fill) || o.stroke || "#888";
      x.fillStyle = toHex(c) || "#888";
      x.fillRect(ox + r.left * s, oy + r.top * s, Math.max(1, r.width * s), Math.max(1, r.height * s));
    });
    x.globalAlpha = 1;
    x.strokeStyle = UIC; x.lineWidth = 1.5;
    x.fillStyle = tint(UIC, .1);
    x.fillRect(ox + tl.x * s, oy + tl.y * s, (br.x - tl.x) * s, (br.y - tl.y) * s);
    x.strokeRect(ox + tl.x * s, oy + tl.y * s, (br.x - tl.x) * s, (br.y - tl.y) * s);
  }
  const miniGo = e => {
    const m = mini.__map; if (!m) return;
    const r = mini.getBoundingClientRect(), sx = (e.clientX - r.left - m.ox) / m.s, sy = (e.clientY - r.top - m.oy) / m.s, z = zoom();
    cv.setViewportTransform([z, 0, 0, z, cv.width / 2 - sx * z, cv.height / 2 - sy * z]);
    pingNav(); afterView();
  };
  mini.addEventListener("pointerdown", e => {
    e.preventDefault(); mini.setPointerCapture(e.pointerId); miniGo(e);
    const mv = ev => miniGo(ev);
    mini.addEventListener("pointermove", mv);
    mini.addEventListener("pointerup", () => mini.removeEventListener("pointermove", mv), { once: true });
  });
  let overlayRaf = 0;
  function scheduleOverlay() {
    if (overlayRaf) return;
    overlayRaf = requestAnimationFrame(() => {
      overlayRaf = 0;
      const now = performance.now();
      if (now - miniT > 80) { miniT = now; drawMini(); }
    });
  }


  /* =====================================================================
     Pro workspace (desktop): open designs as tabs, workspaces, a split right column
     (inspector over Layers), the navigator card and a detailed status bar
     ===================================================================== */
  const tabsEl = $("[data-doctabs]", root), splitEl = $("[data-split]", root);
  let tabs = [];
  try { tabs = JSON.parse(sessionStorage.getItem("ds-canvas-tabs") || "[]").filter(x => typeof x === "string"); } catch (e) { tabs = []; }
  const saveTabs = () => { try { sessionStorage.setItem("ds-canvas-tabs", JSON.stringify(tabs)); } catch (e) { /* private mode */ } };
  const addTab = id => { if (id && !tabs.includes(id)) { tabs.push(id); saveTabs(); } renderTabs(); };
  let tabsKey = "";
  function renderTabs() {
    if (!tabsEl) return;
    tabs = tabs.filter(id => id === curId || entry(id));
    if (curId && entry(curId) && !tabs.includes(curId) && homeEl && homeEl.hidden) { tabs.push(curId); saveTabs(); }
    const list = tabs.slice(); if (!curId || !list.includes(curId)) list.push(curId || "");
    const meta = `${round(zoom() * 100, 0)}% · ${doc.color === "cmyk" ? "CMYK" : "RGB"}`;
    const key = list.map(id => id + ":" + (id === curId ? doc.name : (entry(id) || {}).name)).join("|") + "|" + curId + "|" + meta;
    if (key === tabsKey) return; tabsKey = key;
    tabsEl.innerHTML = list.map(id => {
      const on = id === (curId || ""), name = on ? doc.name : (entry(id) || {}).name || tr("Untitled design");
      return `<div class="cx-dtab${on ? " is-on" : ""}" role="tab" aria-selected="${on}" data-tabid="${esc(id)}">
        <button type="button" class="cx-dtab-b" ${on ? `data-act="tab-rename" data-tip="${esc(tr("Double-click to rename"))}"` : `data-act="tab-open:${esc(id)}"`}><span class="cx-dtab-n">${esc(name)}</span>${on ? `<em data-no-i18n>${meta}</em>` : ""}</button>
        <button type="button" class="cx-dtab-x" data-act="tab-close:${esc(id)}" aria-label="${esc(tr("Close") + " " + name)}">${ui("close")}</button></div>`;
    }).join("") + `<button type="button" class="cx-dtab-new" data-act="tab-new" aria-label="${esc(tr("New or open a design"))}" data-tip="${esc(tr("New or open a design"))}">${ui("plus")}</button>`;
  }
  // double-click the open tab to rename the design in place
  tabsEl && tabsEl.addEventListener("dblclick", e => {
    const t = e.target.closest(".cx-dtab.is-on"); if (!t) return;
    const n = $(".cx-dtab-n", t); if (!n || $("input", t)) return;
    const input = document.createElement("input"); input.className = "cx-dtab-in"; input.value = doc.name; input.maxLength = 60; input.spellcheck = false;
    n.replaceWith(input); input.focus(); input.select();
    let done = false;
    const end = ok => { if (done) return; done = true; if (ok) { const v = input.value.trim(); if (v && v !== doc.name) { doc.name = v; note("Rename"); changed(); } } tabsKey = ""; renderTabs(); renderTop(); };
    input.addEventListener("keydown", ev => { if (ev.key === "Enter") end(true); if (ev.key === "Escape") end(false); ev.stopPropagation(); });
    input.addEventListener("blur", () => end(true));
  });
  async function closeTab(id) {
    const i = tabs.indexOf(id);
    if (i >= 0) { tabs.splice(i, 1); saveTabs(); }
    if (id === curId || !id) {
      const next = tabs[Math.min(Math.max(i, 0), tabs.length - 1)];
      if (next) await openDesign(next);
      else { await flushSave().catch(() => {}); showHome(); }
    }
    tabsKey = ""; renderTabs();
  }

  // Workspaces arrange the panels for a kind of work, like Illustrator's
  const WORKSPACES = {
    essentials: { name: "Essentials", ltab: "layers", lh: .42, closed: [] },
    typography: { name: "Typography", ltab: "glyphs", atab: "text", lh: .5, closed: ["effects", "actions", "appearance", "image"] },
    illustration: { name: "Illustration", ltab: "layers", lh: .36, closed: ["text", "actions"] },
    print: { name: "Print production", ltab: "print", lh: .5, closed: ["actions", "effects", "appearance"] }
  };
  let wsKey = "essentials";
  try { const w = localStorage.getItem("ds-canvas-ws"); if (WORKSPACES[w]) wsKey = w; } catch (e) { /* private mode */ }
  let lowerH = NaN;
  try { lowerH = +localStorage.getItem("ds-canvas-lh"); } catch (e) { /* private mode */ }
  const setLower = frac => {
    const H = body.clientHeight || 700;
    const px = frac > 1 ? frac : H * frac;
    lowerH = clamp(Math.round(px), 140, Math.max(160, H - 180));
    body.style.setProperty("--lh", lowerH + "px");
  };
  function applyWorkspace(k, fromUser) {
    const w = WORKSPACES[k] || WORKSPACES.essentials; wsKey = WORKSPACES[k] ? k : "essentials";
    const nm = $("[data-wsname]", root); if (nm) nm.textContent = tr(w.name);
    if (!fromUser) { if (lowerH > 0) setLower(lowerH); else setLower(w.lh); return; }
    try { localStorage.setItem("ds-canvas-ws", wsKey); } catch (e) { /* private mode */ }
    setLower(w.lh); try { localStorage.setItem("ds-canvas-lh", lowerH); } catch (e) { /* private mode */ }
    ltab = w.ltab; if (w.atab) assetTab = w.atab;
    collapsed.clear(); w.closed.forEach(c => collapsed.add(c));
    try { localStorage.setItem("ds-canvas-collapsed", JSON.stringify([...collapsed])); } catch (e) { /* private mode */ }
    if (k === "print") { view.bleed = true; if (typeof printOn === "function") printOn(); saveView(); applyViewClasses(); }
    renderLeft(); refreshUI(); cv.requestRenderAll();
  }
  // drag the bar between the inspector and the lower panel
  splitEl && splitEl.addEventListener("pointerdown", e => {
    e.preventDefault(); splitEl.setPointerCapture(e.pointerId); root.classList.add("is-splitting");
    const r = body.getBoundingClientRect(), bottom = r.bottom - (parseFloat(getComputedStyle(body).getPropertyValue("--st")) || 24);
    const mv = ev => setLower(bottom - ev.clientY);
    const up = () => { splitEl.removeEventListener("pointermove", mv); root.classList.remove("is-splitting"); try { localStorage.setItem("ds-canvas-lh", lowerH); } catch (er) { /* private mode */ } };
    splitEl.addEventListener("pointermove", mv); splitEl.addEventListener("pointerup", up, { once: true });
  });
  splitEl && splitEl.addEventListener("dblclick", () => { setLower((WORKSPACES[wsKey] || WORKSPACES.essentials).lh); try { localStorage.setItem("ds-canvas-lh", lowerH); } catch (er) { /* private mode */ } });

  // Status bar: how long the last frame took to draw, and how much is on the canvas
  const stPerf = $("[data-stperf]", root);
  let rT0 = 0, rMs = 0, perfT = 0;
  const countAll = list => list.reduce((n, o) => n + 1 + (o.type === "group" && o._objects ? countAll(o._objects) : 0), 0);
  const updPerf = () => {
    perfT = 0; if (!stPerf) return;
    const n = countAll(cv.getObjects());
    stPerf.textContent = `${n.toLocaleString()} ${n === 1 ? tr("object") : tr("objects")} · ${rMs < 10 ? rMs.toFixed(1) : Math.round(rMs)} ms${engGpu ? " · GPU" : ""}`;
    stPerf.dataset.slow = rMs > 33 ? "1" : "";
  };
  cv.on("before:render", () => { rT0 = performance.now(); });
  cv.on("after:render", ({ ctx }) => { if (ctx !== cv.contextContainer || exporting()) return; rMs = performance.now() - rT0; if (!perfT) perfT = setTimeout(updPerf, 300); });
  const renderStatus = () => {
    const m = $("[data-stmode]", root); if (m) m.innerHTML = `<b>${doc.color === "cmyk" ? "CMYK" : "RGB"}</b>${doc.bleed ? ` · ${tr("Bleed")} ${round(doc.bleed * 25.4 / 72, 1)} mm` : ""}`;
    const pr = $("[data-stproof]", root); if (pr) { pr.textContent = view.proof ? tr("Proof Colors on") : tr("Proof Colors off"); pr.classList.toggle("is-on", !!view.proof); }
    const nz = $("[data-navz]", root); if (nz) nz.textContent = round(zoom() * 100, zoom() < .1 ? 1 : 0) + "%";
  };

  /* ---------- Top bar ---------- */
  const renderTop = () => {
    const a = ab();
    $("[data-abchip]", root).innerHTML = `<b>${esc(a.name)}</b><em>${a.w} × ${a.h}</em>`;
    if (document.activeElement !== nameIn) nameIn.value = doc.name;
    setTitle();
    $("[data-act=undo]", root).disabled = hist.i <= 0;
    $("[data-act=redo]", root).disabled = hist.i >= hist.stack.length - 1;
    $("[data-presentlabel]", root).textContent = `${doc.active + 1} / ${doc.artboards.length} · ${a.name}`;
    renderTabs(); renderStatus();
  };


  /* ---------- Phones: a labelled action bar for what's selected, and a sheet with every tool by name ---------- */
  const actBar = document.createElement("div");
  actBar.className = "cx-actbar"; actBar.hidden = true; actBar.setAttribute("role", "toolbar"); actBar.setAttribute("aria-label", "Actions");
  body.appendChild(actBar);
  const chip = (a, ic, l, on) => `<button type="button" class="cx-chip${on ? " is-on" : ""}" data-act="${a}">${ui(ic)}<span>${tr(l)}</span></button>`;
  function renderActBar() {
    const o = cv.getActiveObject();
    const show = innerWidth < 900 && !!o && !present && !pen && !curv && !o.isEditing && !root.classList.contains("show-right") && !root.classList.contains("show-left");
    actBar.hidden = !show;
    if (!show) return;
    const k = kindOf(o), c = [chip("edit-sheet", "panels", "Edit")];
    if (k === "multi") c.push(chip("group", "group", "Group"), chip("chips:combine", "union", "Combine"), chip("chips:align", "al-left", "Align"), chip("transform-each", "shuffle", "Transform Each"));
    if (k === "group") c.push(o.symbolId ? chip("iso", "edit", "Edit Symbol") : chip("iso", "edit", "Edit Inside"), chip("ungroup", "ungroup", "Ungroup"));
    if ((k === "group" || k === "multi") && !o.symbolId) c.push(chip("sym-new", "layers", "Make Symbol"));
    if (k === "masked") c.push(chip("unmask", "mask", "Release Mask"));
    if (k === "text") { c.push(chip("outline-text", "vector", "Create Outlines")); if (!o.path) c.push(o.type === "textbox" ? chip("point-type", "type", "Point Type") : chip("area-type", "rect", "Area Type")); }
    if (k === "image") c.push(chip("trace", "vector", "Image Trace"), chip("crop-image", "crop", "Crop"), chip("replace-image", "replace", "Replace"), chip("chips:imagefx", "magic", "Effects"));
    if ((k === "path" || k === "shape") && isOpenPath(o) && o.stroke && o.strokeWidth > 0) c.push(chip("chips:profile", "width", "Width Profile"), chip("tool:width", "width", "Width Tool"));
    if (k === "shape" || k === "path") {
      c.push(chip("tool:direct", "direct", "Edit Points"), chip("offset-path", "expand", "Offset Path"));
      if (o.stroke && o.strokeWidth > 0) c.push(chip("outline-stroke", "pen-tool", "Outline Stroke"));
      c.push(chip("chips:fx", "magic", "Effects"));
    }
    c.push(chip("duplicate", "copy", "Duplicate"), chip("flip-h", "flip-h", "Flip"), chip("chips:arrange", "front", "Arrange"));
    if (k !== "multi") c.push(chip("chips:align", "al-center", "Align"));
    if (k !== "text" && cv.getObjects().some(x => x.type === "textbox")) c.push(chip(o.textWrap ? "wrap-release" : "wrap-make", "t-left", o.textWrap ? "Release Wrap" : "Text Wrap", !!o.textWrap));
    if (o.stroke && o.strokeWidth > 0 && (k === "shape" || k === "path")) c.push(chip("edit-sheet", "swatches", isOpenPath(o) ? "Arrowheads" : "Stroke"));
    c.push(chip("ratio", "link", "Keep Proportions", ratioLocked(o)), chip("lock", o.locked ? "unlock" : "lock", o.locked ? "Unlock" : "Lock"), chip("delete", "trash", "Delete"), chip("more-sheet", "more", "More"));
    actBar.innerHTML = c.join("");
    const R = root.getBoundingClientRect(), d = dock.getBoundingClientRect();
    actBar.style.bottom = Math.max(8, R.bottom - d.top + 8) + "px";
  }
  const menuOf = (menu, sub) => { const m = MENUS.find(x => x[0] === menu); const items = m ? m[1] : []; if (!sub) return items; const it = items.find(x => Array.isArray(x) && x[0] === sub); return it ? it[1] : []; };
  function openSheet(html) {
    closeMenus();
    menuPop.innerHTML = html; menuPop.dataset.mode = "sheet"; menuPop.hidden = false;
    menuPop.classList.add("is-sheet"); menuPop.style.left = menuPop.style.top = "";
  }
  const CHIP_MENUS = {
    combine: () => [...BOOLS.map(([op, , l]) => [l, "", "bool:" + op]), "-", ["Divide", "", "divide"], ["Minus Back", "", "minus-back"]],
    align: () => menuOf("Object", "Align"), arrange: () => menuOf("Object", "Arrange"),
    profile: () => PROFILE_OPTS.filter(([v]) => v !== "custom").map(([v, l]) => [l, "", "profile:" + v]),
    fx: () => menuOf("Effect").filter(x => !(Array.isArray(x) && x[0] === "Image")).flatMap(x => (Array.isArray(x) && Array.isArray(x[1]) ? ["-", ...x[1]] : [x])).filter((x, i, a) => !(x === "-" && (i === 0 || a[i - 1] === "-"))),
    imagefx: () => [...menuOf("Effect", "Image"), "-", ["Outer Glow…", "", "glow:outerGlow"], ["Feather…", "", "glow:feather"]]
  };
  const TOOL_HEADS = { select: "Select", artboard: "Artboards", pen: "Pen", rect: "Shapes", line: "Lines", pencil: "Draw", type: "Type", eraser: "Cut and erase", rotate: "Transform", reflect: "Transform", shapebuilder: "Build", eyedropper: "Paint", gradient: "Paint", hand: "View" };
  function allToolsSheet() {
    const groups = TOOL_GROUPS.filter(g => g !== "|");
    let last = "";
    const body2 = groups.map(g => {
      const head = TOOL_HEADS[g[0][0]] || "";
      const h = head && head !== last ? `<h4>${tr(head)}</h4>` : ""; if (head) last = head;
      return h + `<div class="cx-tgrid">${g.map(([id, name]) => `<button type="button" data-fly="${id}"${id === tool ? ' class="is-on"' : ""}>${ui(id)}<span>${tr(name)}</span></button>`).join("")}</div>`;
    }).join("");
    openSheet(`<div class="cx-tsheet"><button type="button" class="cx-tsearch" data-mact="palette">${ui("search")}<span>${tr("Search tools and commands")}</span></button>
      ${body2}<h4>${tr("Menus")}</h4><div class="cx-tmenus">${MENUS.map(([m], i) => `<button type="button" data-mact="msheet:${i}">${tr(m)}${ui("right")}</button>`).join("")}</div></div>`);
  }
  function phoneAct(name, arg) {
    switch (name) {
      case "edit-sheet": root.classList.remove("show-left"); root.classList.add("show-right"); renderActBar(); return true;
      case "more-sheet": openContext({ clientX: 0, clientY: 0 }, null, true); return true;
      case "chips": { const f = CHIP_MENUS[arg]; if (f) openSheet(menuItems(f())); return true; }
      case "all-tools": allToolsSheet(); return true;
      case "msheet": { const m = MENUS[+arg]; if (m) openSheet(`<div class="cx-sheet-title">${tr(m[0])}</div>` + menuItems(m[1])); return true; }
      default: return false;
    }
  }
  addEventListener("resize", () => renderActBar());
  new MutationObserver(() => renderActBar()).observe(root, { attributes: true, attributeFilter: ["class"] });
  if (matchMedia("(max-width: 899.98px)").matches) {
    const ic = $(".cx-search svg", root); if (ic) ic.outerHTML = ui("search");
    try { if (!localStorage.getItem("ds-cx-phone-tip")) { localStorage.setItem("ds-cx-phone-tip", "1"); setTimeout(() => toast(tr("Tip: tap All for every tool. Select something to see what you can do with it.")), 1600); } } catch (e) { /* private mode */ }
  }
  /* ---------- Refresh everything (batched to one frame) ---------- */
  let uiRaf = 0;
  function refreshUI() {
    cancelAnimationFrame(uiRaf);
    uiRaf = requestAnimationFrame(() => {
      renderTop();
      // asset lists don't change with the selection, so they keep their scroll and search
      // the glyph grid only changes with the font
      if (ltab === "glyphs") { const f = glFont(), d = gl.data[glKey(f)]; if (gl.shown !== glKey(f) + ":" + (d ? d.state : "")) renderLeft(); }
      else if (ltab !== "assets" || assetTab === "colours" || leftKey !== ltab + ":" + assetTab) renderLeft();
      renderRight(); renderCtrl(); syncPaint(); renderActBar();
      afterView();
    });
  }

  /* =====================================================================
     Panel and toolbar events
     ===================================================================== */
  let rangeRaf = 0, rangeNext = null;
  const onInput = (e, done) => {
    const el = e.target;
    if (!el.dataset.k) return;
    const k = el.dataset.k;
    if (/^(rc|rp|qr|ex|bl)-/.test(k)) return;
    if (el.type === "number" && el.value === "") return;
    const v = el.type === "checkbox" ? el.checked : el.type === "color" ? pickVal(el) : el.value;
    if (el.type === "color") { const lab = el.closest(".cx-sw"); if (lab) { lab.style.setProperty("--c", v); lab.classList.remove("is-none"); } }
    if (el.type === "range") {
      const out = el.closest(".cx-range") && el.closest(".cx-range").querySelector("output"); if (out) out.textContent = Math.round(v);
      // image filters are heavy: apply the latest slider value once per frame
      if (!done) { rangeNext = [k, +v]; if (!rangeRaf) rangeRaf = requestAnimationFrame(() => { rangeRaf = 0; apply(rangeNext[0], rangeNext[1], false); }); return; }
      cancelAnimationFrame(rangeRaf); rangeRaf = 0;
    }
    if (k === "fill" || k === "stroke") { setPaint(k, v, done); if (done) refreshUI(); return; }
    if (k === "ab-preset") { if (+v > -1) { const [, w, h] = SIZES[+v], t = targetAb(); t.w = w; t.h = h; cv.requestRenderAll(); note("Resize Artboard"); changed(); fitArtboard(); refreshUI(); } return; }
    if (el.type === "checkbox") { apply(k, v, true); refreshUI(); return; }
    apply(k, el.type === "number" ? +v : v, done);
    if (done && (el.tagName === "SELECT" || k.startsWith("ab-") || k === "strokeWidth")) refreshUI();
  };
  const clickHandler = e => {
    const t = e.target.closest("button, li[data-ly]");
    if (!t) return;
    if (t.dataset.set) { if (t.dataset.set === "align") align(t.dataset.v); else { apply(t.dataset.set, t.dataset.v); refreshUI(); } return; }
    if (t.dataset.ltab) { ltab = t.dataset.ltab; renderLeft(); return; }
    if (t.dataset.atab) { assetTab = t.dataset.atab; ltab = "assets"; renderLeft(); return; }
    if (t.dataset.hist != null) { jump(+t.dataset.hist); return; }
    if (t.dataset.swatch) { setPaint(paint.focus, t.dataset.swatch === "none" ? null : t.dataset.swatch); refreshUI(); return; }
    if (t.dataset.gsw) { useSwatch(t.dataset.gsw); return; }
    if (t.dataset.pattern) { usePattern(+t.dataset.pattern); return; }
    if (t.dataset.upat) { useUPattern(t.dataset.upat); return; }
    if (t.dataset.gradient != null) { if (active().length) setGradient(GRADIENTS[+t.dataset.gradient]); else toast(tr("Select an object first.")); return; }
    if (t.dataset.focus) { paint.focus = t.dataset.focus; syncPaint(); renderLeft(); return; }
    if (t.dataset.tpl != null) { useTemplate(+t.dataset.tpl); return; }
    if (t.dataset.text) { addText(t.dataset.text); return; }
    if (t.dataset.pair != null) { addPair(+t.dataset.pair); return; }
    if (t.dataset.icon) { addIcon(t.dataset.icon); return; }
    if (t.dataset.libshape) { addLibShape(t.dataset.libshape); return; }
    if (t.dataset.up != null) { const u = uploads[+t.dataset.up]; if (isSvgUrl(u)) addSvg(svgText(u)); else addImage(u); return; }
    const li = t.closest("li[data-ly]");
    if (li) {
      const o = cv.getObjects()[+li.dataset.ly];
      if (!o) return;
      if (e.target.closest("[data-ly-eye]")) { o.set("visible", o.visible === false); if (!o.visible) cv.discardActiveObject(); cv.requestRenderAll(); note(o.visible ? "Show" : "Hide"); changed(); renderLeft(); return; }
      if (e.target.closest("[data-ly-lock]")) { lockState(o, !o.locked); cv.requestRenderAll(); note(o.locked ? "Lock" : "Unlock"); changed(); renderLeft(); return; }
      if (o.visible !== false) {
        if (tool !== "select" && tool !== "direct") setTool("select");
        if ((e.shiftKey || e.metaKey || e.ctrlKey) && cv.getActiveObject()) reselect([...new Set([...active(), o])]); else cv.setActiveObject(o);
        cv.requestRenderAll(); refreshUI();
      }
      return;
    }
    if (t.dataset.act) { e.cxDone = true; act(t.dataset.act, t, e); }
  };
  [leftP, rightP, ctrl, dialog].forEach(box => {
    box.addEventListener("input", e => onInput(e, false));
    box.addEventListener("change", e => onInput(e, true));
    box.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input")) e.target.blur(); });
    box.addEventListener("click", clickHandler);
  });
  // the top bar, navigator, preview bar and panels button
  [$(".cx-top", root), body].forEach(box => box.addEventListener("click", e => {
    // a panel button that already ran (and maybe redrew its panel) doesn't run twice
    if (e.cxDone || !e.target.isConnected || e.target.closest(".cx-dock, .cx-panel, .cx-ctrl")) return;
    const b = e.target.closest("[data-act]");
    if (b) act(b.dataset.act, b, e);
  }));
  leftP.addEventListener("input", e => {
    if (!e.target.matches("[data-icon-q]")) return;
    const q = e.target.value.trim().toLowerCase();
    $$("[data-icon]", leftP).forEach(b => { b.hidden = !!q && !b.dataset.icon.includes(q); });
  });
  leftP.addEventListener("dblclick", e => {
    const li = e.target.closest("li[data-ly]");
    if (!li) return;
    const o = cv.getObjects()[+li.dataset.ly], nm = li.querySelector(".cx-ly-name");
    if (!o || isText(o) || !nm) return;
    const input = document.createElement("input");
    input.className = "cx-text"; input.value = o.name || "";
    nm.replaceWith(input); input.focus(); input.select();
    const done = () => { o.name = input.value.trim() || o.name; note("Rename Layer"); changed(); renderLeft(); };
    input.addEventListener("blur", done);
    input.addEventListener("keydown", ev => { ev.stopPropagation(); if (ev.key === "Enter") input.blur(); if (ev.key === "Escape") { input.value = o.name; input.blur(); } });
  });
  let dragLy = null;
  leftP.addEventListener("dragstart", e => { const li = e.target.closest("[data-ly]"); if (li) { dragLy = +li.dataset.ly; e.dataTransfer.effectAllowed = "move"; li.classList.add("is-dragging"); } });
  leftP.addEventListener("dragover", e => { const li = e.target.closest("[data-ly]"); if (dragLy != null && li) { e.preventDefault(); $$(".is-over", leftP).forEach(x => x.classList.remove("is-over")); li.classList.add("is-over"); } });
  leftP.addEventListener("drop", e => {
    const li = e.target.closest("[data-ly]");
    if (dragLy == null || !li) return;
    e.preventDefault();
    cv.moveTo(cv.getObjects()[dragLy], +li.dataset.ly);
    dragLy = null; cv.requestRenderAll(); note("Reorder Layers"); changed(); renderLeft();
  });
  leftP.addEventListener("dragend", () => { dragLy = null; $$(".is-over, .is-dragging", leftP).forEach(x => x.classList.remove("is-over", "is-dragging")); });

  /* ---------- Popovers, main menu, context menu ---------- */
  let pop = null;
  function closePop() { if (pop) { if (pop.__btn) pop.__btn.setAttribute("aria-expanded", "false"); pop.remove(); pop = null; } }
  // Font menu: search, a style filter, recently used fonts, then every font A to Z
  function fontMenu(el) {
    const cur = (flat(active()).find(isText) || {}).fontFamily || charState.family;
    let tab = "", q = "";
    const row = f => `<button type="button" data-font="${esc(f)}"${f === cur ? ' class="is-on"' : ""} data-no-i18n><b style="font-family:${esc(fontFace(f))}">${esc(f)}</b>${tab ? "" : `<em>${tr(FONT_TABS.find(t => t[0] === FONT_CAT[f])[1])}</em>`}</button>`;
    const listHtml = () => {
      const words = q.trim().toLowerCase();
      const hits = FONT_NAMES.filter(f => (!tab || FONT_CAT[f] === tab) && (!words || f.toLowerCase().includes(words)));
      const rec = !tab && !words ? recentFonts.slice(0, 5) : [];
      return (rec.length ? `<span class="cx-pop-title">${tr("Recent")}</span>${rec.map(row).join("")}<span class="cx-pop-title">${tr("All fonts")}</span>` : "")
        + (hits.length ? hits.map(row).join("") : `<p class="cx-fnone">${tr("No fonts match that search.")}</p>`);
    };
    const p = openPop(el, `<label class="cx-fsearch">${ui("search")}<input data-fq placeholder="${tr("Search fonts")}" aria-label="${tr("Search fonts")}" spellcheck="false" autocomplete="off"></label>
      <div class="cx-ftabs">${FONT_TABS.map(([k, t]) => `<button type="button" data-ftab="${k}" aria-pressed="${!k}">${tr(t)}</button>`).join("")}</div>
      <div class="cx-poplist is-fonts" data-flist>${listHtml()}</div>`, "is-fonts");
    const list = $("[data-flist]", p), input = $("[data-fq]", p);
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => {
      const seen = es.filter(x => x.isIntersecting).map(x => { io.unobserve(x.target); return x.target.dataset.font; });
      for (let i = 0; i < seen.length; i += 40) previewFonts(seen.slice(i, i + 40));
    }, { root: list, rootMargin: "240px 0px" }) : null;
    const watch = () => $$("[data-font]", list).forEach(b => { if (!previewed.has(b.dataset.font)) io ? io.observe(b) : previewFonts([b.dataset.font]); });
    const draw = () => { list.innerHTML = listHtml(); list.scrollTop = 0; watch(); };
    watch();
    const on = $(".is-on", list);
    if (on) list.scrollTop = on.offsetTop - list.clientHeight / 2;
    input.addEventListener("input", () => { q = input.value; draw(); });
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") { const b = $("[data-font]", list); if (b) { setFont(b.dataset.font); closePop(); } }
      if (e.key === "ArrowDown") { e.preventDefault(); const b = $("[data-font]", list); if (b) b.focus(); }
      if (e.key === "Escape") closePop();
    });
    p.addEventListener("click", e => {
      const t = e.target.closest("[data-ftab]");
      if (!t) return;
      tab = t.dataset.ftab;
      $$("[data-ftab]", p).forEach(b => b.setAttribute("aria-pressed", b === t));
      draw();
    });
    if (matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
  }
  function openPop(anchor, html, cls = "", above = false) {
    closePop();
    const R = root.getBoundingClientRect(), r = anchor.getBoundingClientRect();
    pop = document.createElement("div");
    pop.className = "cx-pop " + cls;
    pop.innerHTML = html;
    root.appendChild(pop);
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let x = cls.includes("is-dd") ? r.left - R.left : r.left - R.left + r.width / 2 - w / 2, y = above ? r.top - R.top - h - 8 : r.bottom - R.top + 8;
    x = clamp(x, 8, R.width - w - 8);
    if (y + h > R.height - 8) y = Math.max(8, r.top - R.top - h - 8);
    if (y < 8) y = r.bottom - R.top + 8;
    pop.style.left = x + "px"; pop.style.top = y + "px";
    pop.addEventListener("input", e => onInput(e, false));
    pop.addEventListener("change", e => onInput(e, true));
    pop.addEventListener("click", e => {
      const t = e.target.closest("button");
      if (!t) return;
      if (t.dataset.ddi != null) {
        const s2 = pop.__select, b2 = pop.__btn, o2 = s2.options[+t.dataset.ddi];
        closePop();
        if (o2 && !o2.selected) { s2.value = o2.value; b2.querySelector("span").textContent = o2.text; s2.dispatchEvent(new Event("change", { bubbles: true })); }
        if (b2.isConnected) b2.focus({ preventScroll: true });
        return;
      }
      if (t.dataset.swatch) { setPaint(paint.focus, t.dataset.swatch === "none" ? null : t.dataset.swatch); refreshUI(); closePop(); }
      if (t.dataset.gsw) { useSwatch(t.dataset.gsw); closePop(); }
      if (t.dataset.upat) { useUPattern(t.dataset.upat); closePop(); }
      if (t.dataset.pattern) { usePattern(+t.dataset.pattern); closePop(); }
      else if (t.dataset.gradient != null) { if (active().length) setGradient(GRADIENTS[+t.dataset.gradient]); closePop(); }
      else if (t.dataset.font) { setFont(t.dataset.font); closePop(); }
      else if (t.dataset.zoom) { if (t.dataset.zoom === "fit") fitArtboard(); else zoomCenter(+t.dataset.zoom); closePop(); }
      else if (t.dataset.abgo != null) { doc.active = +t.dataset.abgo; fitArtboard(); refreshUI(); closePop(); }
      else if (t.dataset.set === "align") { align(t.dataset.v); closePop(); }
      else if (t.dataset.act) { closePop(); act(t.dataset.act, t, e); }
    });
    return pop;
  }
  const swatchPopHtml = () => `<div class="cx-pop-title">${paint.focus === "fill" ? tr("Fill") : tr("Stroke")}</div>
    <div class="cx-swatches"><button type="button" class="is-none" data-swatch="none" aria-label="None"></button>${BASIC.map(c => `<button type="button" style="--c:${c}" data-swatch="${c}" aria-label="${c}"></button>`).join("")}</div>
    ${paint.focus === "fill" ? `<div class="cx-swatches">${GRADIENTS.map((g, i) => `<button type="button" style="--c:linear-gradient(135deg, ${g[0]}, ${g[1]})" data-gradient="${i}" aria-label="Gradient"></button>`).join("")}</div>` : ""}
    ${brief ? `<div class="cx-pop-title">${esc(brief.title)}</div><div class="cx-swatches">${pal(brief.palette).map(c => `<button type="button" style="--c:${c}" data-swatch="${c}" aria-label="${c}"></button>`).join("")}</div>` : ""}
    ${paint.focus === "fill" ? patRow() : ""}
    ${gswRow()}
    <button type="button" class="cx-poplink" data-act="assets:colours">All colours and palettes</button>`;
  const UNIT_OPTS = [["px", "Pixels"], ["pt", "Points"], ["mm", "Millimetres"], ["cm", "Centimetres"], ["in", "Inches"]];
  const ARROWS = [["none", "No arrowhead"], ["arrow", "Arrow"], ["triangle", "Triangle"], ["circle", "Circle"], ["bar", "Bar"]];
  const checked = flag => !!(flag && (flag.startsWith("unit:") ? (prefs.units || "px") === flag.slice(5) : flag.startsWith("ws:") ? wsKey === flag.slice(3) : view[flag]));
  const enabled = a => {
    const o = cv.getActiveObject(), n = active().length;
    if (["cut", "copy", "duplicate", "delete", "lock", "hide", "front", "back", "forward", "backward", "flip-h", "flip-v", "reset-rot", "reset-scale", "fit-sel", "ratio"].includes(a) || a.startsWith("align:")) return n > 0;
    if (a === "paste" || a === "paste-in-place") return !!clip;
    if (a === "undo") return hist.i > 0;
    if (a === "redo") return hist.i < hist.stack.length - 1;
    if (a === "group" || a === "mask") return !!(o && o.type === "activeSelection");
    if (a === "ungroup") return !!(o && o.type === "group" && !o.clipPath);
    if (a === "unmask") return !!(o && o.clipPath && o.type === "group");
    if (a.startsWith("bool:")) return combinable().length > 1;
    if (a.startsWith("dist:")) return n > 2;
    if (a === "expand") return !!(o && kindOf(o) === "shape");
    if (a === "repeat") return !!(o && o.type !== "activeSelection");
    if (a.startsWith("same:")) return n > 0;
    if (a.startsWith("case:") || a.startsWith("talign:") || a === "lorem") return flat(active()).some(isText);
    if (a === "area-type") return active().some(x => x.type === "i-text" && !x.path);
    if (a === "point-type") return active().some(x => x.type === "textbox");
    if (a === "thread-make") return active().filter(x => x.type === "textbox").length > 1;
    if (a === "thread-add") return !!(o && o.type === "textbox");
    if (a === "thread-release" || a === "thread-remove") return active().some(threaded);
    if (a === "wrap-make") return active().some(x => !isText(x));
    if (a === "wrap-release") return active().some(x => x.textWrap);
    if (a.startsWith("warp") || a.startsWith("fxp:")) return active().some(x => editable(x) || isText(x));
    if (a.startsWith("glow:") || a === "fx-clear" || a === "sym-new") return n > 0;
    if (a === "sym-break") return active().some(x => x.symbolId);
    if (a === "trace") return active().some(x => x.type === "image");
    if (a.startsWith("profile:")) return active().some(x => isOpenPath(x));
    if (a === "fx:shadow" || a === "fx:noshadow") return n > 0;
    if (a.startsWith("fx:")) return active().some(x => x.type === "image");
    if (a === "join") return active().some(x => editable(x) && isOpenPath(x));
    if (a === "simplify") return combinable().length > 0;
    if (a === "blend") return n === 2;
    if (a === "crop-image") return !!(o && o.type === "image");
    if (a === "ab-delete") return doc.artboards.length > 1;
    return true;
  };
  const menuItems = items => items.map(it => {
    if (it === "-") return "<hr>";
    const [label, b, c, flag] = it;
    if (Array.isArray(b)) return `<div class="cx-sub"><button type="button" class="cx-subbtn"><i></i><span>${label}</span>${ui("right")}</button><div class="cx-menu cx-submenu">${menuItems(b)}</div></div>`;
    return `<button type="button" data-mact="${c}"${enabled(c) ? "" : " disabled"} class="${checked(flag) ? "is-checked" : ""}"><i>${checked(flag) ? ui("check") : ""}</i><span>${label}</span><kbd>${keyLabel(b)}</kbd></button>`;
  }).join("");
  function openMenuAt(anchor, html, mode) {
    menuPop.classList.remove("is-sheet");
    menuPop.innerHTML = html;
    menuPop.dataset.mode = mode;
    menuPop.hidden = false;
    const R = root.getBoundingClientRect(), r = anchor.getBoundingClientRect();
    menuPop.style.left = clamp(r.left - R.left, 8, R.width - menuPop.offsetWidth - 8) + "px";
    menuPop.style.top = (r.bottom - R.top + 8) + "px";
  }
  function openContext(e, target, touch) {
    if (target && tool === "select" && !active().includes(target)) cv.setActiveObject(target);
    const o = cv.getActiveObject();
    const items = o ? [["Cut", "mod+X", "cut"], ["Copy", "mod+C", "copy"], ["Paste", "mod+V", "paste"], ["Duplicate", "mod+D", "duplicate"], ["Delete", "Del", "delete"], "-",
      ["Bring to Front", "mod+shift+]", "front"], ["Send to Back", "mod+shift+[", "back"], "-",
      o.type === "activeSelection" ? ["Group", "mod+G", "group"] : o.clipPath ? ["Release Clipping Mask", "mod+alt+7", "unmask"] : ["Ungroup", "mod+shift+G", "ungroup"],
      ...(o.type === "activeSelection" ? [["Make Clipping Mask", "mod+7", "mask"], ["Combine Shapes", BOOLS.map(([op, , l]) => [l, "", "bool:" + op])]] : [["Repeat Grid…", "", "repeat"]]), "-",
      [o.locked ? "Unlock" : "Lock", "mod+2", "lock"], ["Hide", "mod+3", "hide"], ["Recolour Artwork…", "", "recolor"], ["Copy as PNG", "mod+shift+C", "copy-png"]]
      : [["Paste", "mod+V", "paste"], ["Select All", "mod+A", "select-all"], "-", ["Zoom to Fit", "shift+1", "fit-all"], ["Rulers", "shift+R", "toggle:rulers", "rulers"], ["Grid", "mod+'", "toggle:grid", "grid"], "-", ["Command Palette", "mod+K", "palette"]];
    menuPop.innerHTML = menuItems(items);
    menuPop.dataset.mode = "ctx"; menuPop.hidden = false;
    // held down on a phone: the menu rises from the bottom as a sheet
    const sheet = !!touch && innerWidth < 900;
    menuPop.classList.toggle("is-sheet", sheet);
    if (sheet) { menuPop.style.left = menuPop.style.top = ""; return; }
    const R = root.getBoundingClientRect();
    menuPop.style.left = clamp(e.clientX - R.left, 6, R.width - menuPop.offsetWidth - 6) + "px";
    menuPop.style.top = clamp(e.clientY - R.top, 6, R.height - menuPop.offsetHeight - 6) + "px";
  }
  const closeMenus = () => { menuPop.hidden = true; closePop(); $$(".cx-brand, .cx-mbar button", root).forEach(b => b.classList.remove("is-open")); };
  // Menu bar: click opens a menu; while one is open, hovering the others switches to them
  function openBarMenu(i, el) {
    if (!menuPop.hidden && menuPop.dataset.mode === "bar" + i) { closeMenus(); return; }
    closeMenus();
    el.classList.add("is-open");
    openMenuAt(el, menuItems(MENUS[i][1]), "bar" + i);
    menuPop.style.top = (el.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 2) + "px";
  }
  mbar.addEventListener("pointerover", e => {
    const b = e.target.closest("[data-act^='menu:']");
    if (b && !menuPop.hidden && /^bar/.test(menuPop.dataset.mode) && menuPop.dataset.mode !== "bar" + b.dataset.act.split(":")[1]) openBarMenu(+b.dataset.act.split(":")[1], b);
  });
  menuPop.addEventListener("click", e => {
    const f = e.target.closest("[data-fly]");
    if (f) { setTool(f.dataset.fly); closeMenus(); return; }
    const b = e.target.closest("[data-mact]");
    if (b && !b.disabled) { closeMenus(); act(b.dataset.mact, b, e); }
  });
  menuPop.addEventListener("contextmenu", e => e.preventDefault());
  document.addEventListener("pointerdown", e => {
    if (e.button === 2 && stage.contains(e.target)) return;
    if (pop && !pop.contains(e.target) && !e.target.closest("[data-act^='swatch-pop'], [data-act='font-menu'], [data-act='zoom-menu'], [data-act='ab-menu'], [data-act='dd']")) closePop();
    if (!menuPop.hidden && !menuPop.contains(e.target) && !e.target.closest("[data-act='main-menu'], [data-act^='menu:'], [data-act='more'], [data-more]")) closeMenus();
  });

  /* =====================================================================
     Command palette
     ===================================================================== */
  let pItems = [], pSel = 0;
  function paletteSource() {
    const out = [];
    const walk = (items, path) => items.forEach(it => {
      if (it === "-") return;
      const [label, b, c] = it;
      if (Array.isArray(b)) walk(b, [...path, label]);
      else out.push({ group: path[0], label: [...path.slice(1), label].map(tr).join(" › "), key: keyLabel(b), run: () => act(c), on: () => enabled(c) });
    });
    MENUS.forEach(([m, items]) => walk(items, [m]));
    Object.entries(TOOL_INFO).forEach(([id, t]) => out.push({ group: "Tools", label: tr(t.name), key: keyLabel(t.key), icon: id, run: () => setTool(id) }));
    TEMPLATES.forEach((t, i) => out.push({ group: "Templates", label: tr(t.name), run: () => useTemplate(i) }));
    BRIEFS.forEach((b, i) => out.push({ group: "Briefs", label: tr(b.title), run: () => { briefPick = i; startBrief(); } }));
    SIZES.forEach(([n, w, h], i) => out.push({ group: "Artboard size", label: `${tr(n)} · ${w} × ${h}`, run: () => act("ab-size:" + i) }));
    Object.keys(FONTS).forEach(f => out.push({ group: "Fonts", label: f, font: f, run: () => setFont(f), on: () => flat(active()).some(isText) }));
    Object.entries(LIB_SHAPES).forEach(([k, [n]]) => out.push({ group: "Insert shape", label: tr(n), icon: UI[k] ? k : null, run: () => addLibShape(k) }));
    [["heading", "Heading"], ["sub", "Subheading"], ["body", "Body text"]].forEach(([k, l]) => out.push({ group: "Insert text", label: tr(l), run: () => addText(k) }));
    Object.keys(window.DS_ICONS || {}).forEach(n => out.push({ group: "Insert icon", label: n.replace(/-/g, " "), icon: n, run: () => addIcon(n) }));
    return out;
  }
  function openPalette(q = "") {
    closeMenus();
    pItems = paletteSource();
    paletteEl.hidden = false;
    pq.value = q;
    filterPalette();
    setTimeout(() => pq.focus(), 20);
  }
  const closePalette = () => { paletteEl.hidden = true; };
  function filterPalette() {
    const words = pq.value.toLowerCase().split(/\s+/).filter(Boolean);
    const list = pItems.filter(it => (!it.on || it.on()) && words.every(w => (it.label + " " + tr(it.group) + " " + it.group).toLowerCase().includes(w)));
    const shown = words.length ? list.slice(0, 60) : list.filter(it => ["Tools", "File", "Object", "Insert shape", "Templates"].includes(it.group)).slice(0, 48);
    pSel = 0;
    let last = "";
    plist.innerHTML = shown.map((it, i) => {
      const head = it.group !== last ? `<div class="cx-pgroup">${tr(it.group)}</div>` : "";
      last = it.group;
      const ic = !it.icon ? ui("command") : it.group === "Insert icon" ? libIcon(it.icon) : ui(it.icon);
      return `${head}<button type="button" class="cx-pitem${i === 0 ? " is-on" : ""}" data-pi="${i}" role="option" data-no-i18n>${ic}<span${it.font ? ` style="font-family:${esc(fontFace(it.font))}"` : ""}>${esc(it.label)}</span>${it.key ? `<kbd>${it.key}</kbd>` : ""}</button>`;
    }).join("") || `<p class="cx-pempty">${tr("No matches.")}</p>`;
    plist.__items = shown;
    previewFonts(shown.filter(it => it.font).map(it => it.font));
  }
  const runPalette = i => { const it = (plist.__items || [])[i]; if (!it) return; closePalette(); it.run(); };
  pq.addEventListener("input", filterPalette);
  pq.addEventListener("keydown", e => {
    const n = (plist.__items || []).length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      pSel = (pSel + (e.key === "ArrowDown" ? 1 : -1) + n) % Math.max(1, n);
      $$(".cx-pitem", plist).forEach((b, i) => b.classList.toggle("is-on", i === pSel));
      const on = $(".cx-pitem.is-on", plist); if (on) on.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") { e.preventDefault(); runPalette(pSel); }
    else if (e.key === "Escape") { e.preventDefault(); closePalette(); }
  });
  plist.addEventListener("click", e => { const b = e.target.closest("[data-pi]"); if (b) runPalette(+b.dataset.pi); });
  plist.addEventListener("pointermove", e => { const b = e.target.closest("[data-pi]"); if (b && +b.dataset.pi !== pSel) { pSel = +b.dataset.pi; $$(".cx-pitem", plist).forEach(x => x.classList.toggle("is-on", x === b)); } });
  paletteEl.addEventListener("pointerdown", e => { if (e.target === paletteEl) closePalette(); });

  /* =====================================================================
     Adding things: text, icons, shapes, images, templates
     ===================================================================== */
  const RTL = /[֐-ࣿ]/;
  const rtlFix = t => { if (RTL.test(t.text || "")) t.set({ charSpacing: 0, direction: "rtl", textAlign: "right" }); return t; };
  const textbox = (str, o = {}) => rtlFix(new F.Textbox(str, Object.assign({
    fontFamily: "Inter", fontSize: 64, fontWeight: 700, fill: "#0f0f0f", width: 700, lineHeight: 1.1, charSpacing: -10, textAlign: "left", name: "Text", kind: "text"
  }, o)));
  function addText(which) {
    const T = {
      heading: [tr("Add a heading"), { fontSize: 110, fontWeight: 700, charSpacing: -20, width: 860, name: "Heading" }],
      sub: [tr("Add a subheading"), { fontSize: 56, fontWeight: 600, charSpacing: -10, width: 760, name: "Subheading" }],
      body: [tr("Add a little bit of body text. Keep lines short so they're easy to read."), { fontSize: 32, fontWeight: 400, charSpacing: 0, lineHeight: 1.45, width: 640, name: "Body text" }]
    }[which];
    setTool("select");
    placeCentre(textbox(T[0], T[1]));
  }
  async function addPair(i) {
    const [x, xw, y, yw] = PAIRS[i];
    await Promise.all([loadFont(x, xw), loadFont(y, yw)]);
    setTool("select");
    note("Font Pair");
    hist.busy++;
    const head = placeCentre(textbox(tr("Big ideas start here"), { fontFamily: x, fontWeight: xw, fontSize: 104, width: 820, lineHeight: 1, charSpacing: x === "Bebas Neue" ? 20 : -20, name: "Heading" }));
    const body2 = placeCentre(textbox(tr("A short line of supporting text that explains the idea."), { fontFamily: y, fontWeight: yw, fontSize: 34, width: 820, lineHeight: 1.4, charSpacing: 0, name: "Body text" }));
    hist.busy--;
    const gap = 28 * unit(), a = ab(), total = head.getScaledHeight() + gap + body2.getScaledHeight();
    head.set({ top: a.y + (a.h - total) / 2 }); body2.set({ top: head.top + head.getScaledHeight() + gap, left: head.left });
    head.setCoords(); body2.setCoords();
    reselect([head, body2]); changed();
  }
  function addIcon(name) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f0f0f" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${window.DS_ICONS[name]}</svg>`;
    F.loadSVGFromString(svg, (objs, opts) => {
      const g = F.util.groupSVGElements(objs, opts);
      g.set({ name: name.replace(/-/g, " ").replace(/^./, c => c.toUpperCase()), kind: "icon", strokeUniform: false });
      g.scaleToWidth(240 * unit());
      setTool("select");
      placeCentre(g, false);
    });
  }
  function addLibShape(k) {
    const s = 360, st = { fill: paint.fill || "#1f7aff", stroke: paint.stroke, strokeWidth: paint.stroke ? paint.strokeWidth : 0 };
    let o;
    const unitPath = (d, n) => { const p = new F.Path(d, Object.assign({ name: n, kind: "shape" }, st)); p.scaleToWidth(s); return p; };
    switch (k) {
      case "rect": o = new F.Rect(Object.assign({ width: s, height: s * .8, name: "Rectangle", kind: "shape" }, st)); break;
      case "rounded": o = new F.Rect(Object.assign({ width: s, height: s * .8, rx: 48, ry: 48, name: "Rounded Rectangle", kind: "shape" }, st)); break;
      case "ellipse": o = new F.Ellipse(Object.assign({ rx: s / 2, ry: s / 2, name: "Ellipse", kind: "shape" }, st)); break;
      case "triangle": o = vector([A(s / 2, 0), A(s, s * .87), A(0, s * .87)], true, Object.assign({ name: "Triangle" }, st)); break;
      case "star": o = vector(STAR(5).map(q => A(q.x * s, q.y * s)), true, Object.assign({ name: "Star" }, st)); break;
      case "polygon": o = vector(POLY(6).map(q => A(q.x * s, q.y * s)), true, Object.assign({ name: "Polygon" }, st)); break;
      case "arrow": o = unitPath("M0 70 H230 V20 L330 110 L230 200 V150 H0 Z", "Arrow"); break;
      case "heart": o = unitPath("M170 300 C 60 220 0 160 0 95 C 0 40 42 0 95 0 C 128 0 155 18 170 45 C 185 18 212 0 245 0 C 298 0 340 40 340 95 C 340 160 280 220 170 300 Z", "Heart"); break;
      case "bubble": o = unitPath("M40 0 H320 A40 40 0 0 1 360 40 V200 A40 40 0 0 1 320 240 H150 L70 310 V240 H40 A40 40 0 0 1 0 200 V40 A40 40 0 0 1 40 0 Z", "Speech Bubble"); break;
      case "badge": o = vector(STAR(12, .84).map(q => A(q.x * s, q.y * s)), true, Object.assign({ name: "Badge" }, st)); break;
      case "blob": o = unitPath("M205 18C268 30 330 80 338 150C346 222 300 300 225 325C150 350 62 322 26 255C-10 188 10 102 66 55C112 16 152 8 205 18Z", "Blob"); break;
      case "line": o = new F.Line([0, 0, s, 0], { stroke: toHex(paint.stroke) || toHex(paint.fill) || "#0f0f0f", strokeWidth: 8, strokeLineCap: "round", name: "Line", kind: "shape" }); break;
      default: return;
    }
    setTool("select");
    placeCentre(o);
  }
  const MAX = 2400;
  const readImage = file => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
        if (k === 1 && file.size < 1.5e6) { res(r.result); return; }
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(/png|gif|webp|svg/.test(file.type) ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", .9));
      };
      img.onerror = rej; img.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
  const addImage = url => F.Image.fromURL(url, img => {
    if (!img || !img.width) return;
    const a = ab(), k = Math.min(a.w * .7 / img.width, a.h * .7 / img.height, 1);
    img.set({ scaleX: k, scaleY: k, name: "Image", kind: "image" });
    setTool("select");
    placeCentre(img, false);
  });
  // SVG files come in as editable vector shapes (a group, ready to ungroup and recolour)
  const isSvgUrl = u => u.startsWith("data:image/svg+xml");
  const readText = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file); });
  const svgUrl = text => "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(text)));
  const svgText = url => decodeURIComponent(escape(atob(url.split(",")[1])));
  const addSvg = (text, name = "Vector") => new Promise(res => F.loadSVGFromString(text, (objs, opts) => {
    objs = (objs || []).filter(Boolean);
    if (!objs.length) { res(false); return; }
    const g = objs.length === 1 ? objs[0] : new F.Group(objs);
    if (objs.length === 1 && opts) g.set({ left: opts.left || 0, top: opts.top || 0 });
    const a = ab(), k = Math.min(a.w * .7 / (g.width || 1), a.h * .7 / (g.height || 1));
    g.set({ scaleX: (g.scaleX || 1) * k, scaleY: (g.scaleY || 1) * k, name });
    setTool("select");
    placeCentre(g, false);
    res(true);
  }));
  const fileName = f => (f.name || "").replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Vector";
  async function addFiles(files) {
    for (const f of [...files].filter(x => /^image\//.test(x.type))) {
      try {
        if (/svg/.test(f.type)) {
          const text = await readText(f);
          uploads.unshift(svgUrl(text));
          // what Fabric can't parse still comes in, as a picture
          if (!(await addSvg(text, fileName(f)))) addImage(await readImage(f));
          continue;
        }
        const url = await readImage(f); uploads.unshift(url); addImage(url);
      } catch (e) { /* unreadable image */ }
    }
    if (ltab === "assets" && assetTab === "images") renderLeft();
  }
  const fileImg = $("[data-file-img]", root), fileJson = $("[data-file-json]", root), fileReplace = $("[data-file-replace]", root);
  fileImg.addEventListener("change", () => { addFiles(fileImg.files); fileImg.value = ""; });
  fileReplace.addEventListener("change", async () => {
    const f = fileReplace.files[0], o = cv.getActiveObject();
    fileReplace.value = "";
    if (!f || !o || o.type !== "image") return;
    const url = await readImage(f), w = o.getScaledWidth(), h = o.getScaledHeight(), c = o.getCenterPoint();
    o.setSrc(url, () => {
      const k = Math.max(w / o.width, h / o.height);
      o.set({ scaleX: k, scaleY: k }); o.setPositionByOrigin(c, "center", "center"); o.applyFilters(); o.setCoords();
      cv.requestRenderAll(); note("Replace Image"); changed(); refreshUI();
    });
  });
  fileJson.addEventListener("change", () => {
    const f = fileJson.files[0];
    fileJson.value = "";
    if (!f) return;
    if (/\.(svg|pdf|ai|eps|ps)$/i.test(f.name || "") || /svg|pdf|postscript/.test(f.type)) { openOther(f).catch(() => toast(tr("Couldn't open that file."))); return; }
    // a project file opens as a design of its own; the one you were on stays in Your designs
    f.text().then(async s => {
      JSON.parse(s);
      await flushSave();
      curId = newId();
      await restore(s, { keepHistory: false, refit: true });
      persist(snapshot());
      hideHome(); toast(tr("Project opened"));
    }).catch(() => toast(tr("That file isn't a Drafty Labs design.")));
  });
  /* ---------- Opening other files: SVG, PDF and PDF-compatible Illustrator files come in as editable vectors ---------- */
  let pdfjsP = null;
  const getPdfjs = () => pdfjsP || (pdfjsP = import(new URL("js/vendor/pdfjs/pdf.min.mjs", location.href).href).then(m => {
    m.GlobalWorkerOptions.workerSrc = new URL("js/vendor/pdfjs/pdf.worker.min.mjs", location.href).href;
    return m;
  }));
  const extOf = f => ((f.name || "").match(/\.([a-z0-9]+)$/i) || ["", ""])[1].toLowerCase();
  const baseName = f => (f.name || "").replace(/\.[^.]+$/, "").trim() || tr("Untitled design");
  // a PDF font name like "ABCDEF+Helvetica-BoldOblique" to the closest Playground font, weight and style
  function pdfFontOf(font) {
    const raw = String((font && (font.name || font.fallbackName || font.loadedName)) || "").replace(/^[A-Z]{6}\+/, "");
    const low = raw.toLowerCase(), weight = /black|heavy/.test(low) ? 900 : /extrabold|ultrabold/.test(low) ? 800 : /bold/.test(low) ? 700 : /semibold|demi/.test(low) ? 600 : /medium/.test(low) ? 500 : /light/.test(low) ? 300 : /thin|hairline/.test(low) ? 100 : (font && font.bold) ? 700 : 400;
    const style = /italic|oblique/.test(low) || (font && font.italic) ? "italic" : "normal";
    const fam = raw.split(/[-,]/)[0].replace(/(MT|PS|Std|Pro|LT)$/g, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim();
    let family = FONT_NAMES.find(n => n.toLowerCase() === fam.toLowerCase()) || FONT_NAMES.find(n => n.replace(/\s/g, "").toLowerCase() === fam.replace(/\s/g, "").toLowerCase());
    if (!family) family = /times|serif|garamond|georgia|minion|caslon|baskerville/.test(low) && !/sans/.test(low) ? "Lora" : /courier|mono|consol/.test(low) ? "JetBrains Mono" : "Inter";
    if (!FONTS[family]) family = "Inter";
    return { family, weight, style };
  }
  const mulM = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const fmt = n => Math.round(n * 100) / 100;
  // one page of a PDF to Playground objects, read from pdf.js's list of drawing operations
  async function pdfPage(pdfjs, page, ox, oy) {
    const vp = page.getViewport({ scale: 1 }), O = pdfjs.OPS, ops = await page.getOperatorList();
    const DOPS = { move: 0, line: 1, curve: 2, quad: 3, close: 4 };
    const out = [], gs0 = { m: mulM([1, 0, 0, 1, ox, oy], vp.transform), fill: "#000000", stroke: null, lw: 1, cap: "butt", join: "miter", miter: 10, dash: null, fa: 1, sa: 1, clip: null,
      font: null, size: 12, cs: 0, ws: 0, hs: 1, lead: 0, rise: 0, mode: 0, tm: [1, 0, 0, 1, 0, 0], tlm: [1, 0, 0, 1, 0, 0] };
    let gs = Object.assign({}, gs0), pendClip = null, skip = 0;
    const groups = [];
    const stack = [];
    let masked = 0, lastT = null;
    // which groups are soft-mask drawings: their closing operation carries the mask
    const maskBegins = new Set(), open = [];
    ops.fnArray.forEach((fn, i) => { if (fn === O.beginGroup) open.push(i); else if (fn === O.endGroup) { const b = open.pop(); const g = (ops.argsArray[i] || [])[0]; if (b != null && g && g.smask) maskBegins.add(b); } });
    const pathD = (data, m) => {
      let d = "", i = 0; const P = (x, y) => `${fmt(m[0] * x + m[2] * y + m[4])} ${fmt(m[1] * x + m[3] * y + m[5])}`;
      while (i < data.length) {
        const op = data[i++];
        if (op === DOPS.move) { d += "M " + P(data[i++], data[i++]) + " "; }
        else if (op === DOPS.line) { d += "L " + P(data[i++], data[i++]) + " "; }
        else if (op === DOPS.curve) { d += "C " + P(data[i++], data[i++]) + " " + P(data[i++], data[i++]) + " " + P(data[i++], data[i++]) + " "; }
        else if (op === DOPS.quad) { d += "Q " + P(data[i++], data[i++]) + " " + P(data[i++], data[i++]) + " "; }
        else if (op === DOPS.close) d += "Z ";
        else break;
      }
      return d.trim();
    };
    const scaleOf = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    const paintOf = (c, a) => typeof c === "string" ? (a < 1 ? `rgba(${rgbOf(c).join(",")},${fmt(a)})` : c) : c;
    const gradOf = (ir, m) => {
      // pdf.js pattern IR: ["RadialAxial", "axial" | "radial", bbox, stops, p0, p1, r0, r1]
      if (!Array.isArray(ir) || ir[0] !== "RadialAxial") return null;
      const [, kind, , stops, p0, p1, r0, r1] = ir, P = q => ({ x: m[0] * q[0] + m[2] * q[1] + m[4], y: m[1] * q[0] + m[3] * q[1] + m[5] }), a = P(p0), b = P(p1), k = scaleOf(m);
      return { kind, coords: kind === "radial" ? { x1: a.x, y1: a.y, r1: r0 * k, x2: b.x, y2: b.y, r2: r1 * k } : { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, stops: Array.from(stops).map(([o, c]) => ({ offset: o, color: c })) };
    };
    const asGrad = (o, g) => {
      const c = g.coords, L = o.left, T = o.top, sh = v => ({ x1: c.x1 - L, y1: c.y1 - T, x2: c.x2 - L, y2: c.y2 - T });
      return new F.Gradient({ type: g.kind === "radial" ? "radial" : "linear", gradientUnits: "pixels", coords: Object.assign(sh(), g.kind === "radial" ? { r1: c.r1, r2: c.r2 } : {}), colorStops: g.stops });
    };
    const irOf = id => { try { return id.startsWith("g_") ? page.commonObjs.get(id) : page.objs.get(id); } catch (e) { return null; } };
    const clipCache = new Map();
    const clipInfo = d => {
      let c = clipCache.get(d); if (c) return c;
      const nums = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number), xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
      const rect = /^[MLZ\d\s.eE-]+$/.test(d) && new Set(xs.map(v => Math.round(v * 10))).size <= 2 && new Set(ys.map(v => Math.round(v * 10))).size <= 2;
      c = { rect, l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }; clipCache.set(d, c); return c;
    };
    // the clip goes on only where it cuts the object; anything wholly outside it is left out
    const clipFor = o => {
      if (!gs.clip) return true;
      const c = clipInfo(gs.clip), w = (o.width || 0) * Math.abs(o.scaleX || 1), h = (o.height || 0) * Math.abs(o.scaleY || 1), l = o.left, tp = o.top, e = 1;
      if (!o.angle && (l > c.r + e || l + w < c.l - e || tp > c.b + e || tp + h < c.t - e)) return false;
      if (c.rect && !o.angle && l >= c.l - e && l + w <= c.r + e && tp >= c.t - e && tp + h <= c.b + e) return true;
      o.clipPath = new F.Path(gs.clip, { absolutePositioned: true, fill: "#000" });
      return true;
    };
    const push = o => { if (skip) return; if (gs.smask && !isText(o)) { masked++; return; } if (clipFor(o)) out.push(o); };
    const addPath = (d, opn) => {
      if (!d) return;
      const fillOp = [O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke].includes(opn);
      const strokeOp = [O.stroke, O.closeStroke, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke].includes(opn);
      if (!fillOp && !strokeOp) return;
      if ([O.closeStroke, O.closeFillStroke, O.closeEOFillStroke].includes(opn) && !/Z\s*$/.test(d)) d += " Z";
      const k = scaleOf(gs.m), even = [O.eoFill, O.eoFillStroke, O.closeEOFillStroke].includes(opn);
      const o = new F.Path(d, { fill: null, stroke: null, strokeWidth: Math.max(.1, gs.lw * k), strokeLineCap: gs.cap, strokeLineJoin: gs.join, strokeMiterLimit: gs.miter, strokeUniform: true, fillRule: even ? "evenodd" : "nonzero", name: tr("Path") });
      if (fillOp) o.set("fill", gs.fillGrad ? asGrad(o, gs.fillGrad) : paintOf(gs.fill, gs.fa));
      if (strokeOp && gs.stroke) { o.set("stroke", paintOf(gs.stroke, gs.sa)); if (gs.dash && gs.dash[0] && gs.dash[0].length) o.set("strokeDashArray", gs.dash[0].map(v => v * k)); }
      if (strokeOp && !gs.stroke && !fillOp) return;
      if (!fillOp || gs.noFill) o.set("fill", "");
      if (!fillOp && !strokeOp) return;
      if ((!fillOp || gs.noFill) && !(strokeOp && gs.stroke)) return;
      push(o);
    };
    const showText = glyphs => {
      if (!gs.font || gs.mode === 3 || gs.mode === 7) { advance(glyphs); return; }
      const f = pdfFontOf(gs.font), size = gs.size, vert = gs.font.vertical, fw = ((gs.font.fontMatrix || [.001])[0] || .001) * size;
      let str = "", startTm = gs.tm.slice(), x = 0;
      for (const g of glyphs) {
        if (typeof g === "number") { x -= g * size / 1000 * gs.hs; if (g < -250) str += " "; continue; }
        if (!g) continue;
        str += g.unicode || "";
        x += ((g.width || 0) * fw + gs.cs + (g.isSpace ? gs.ws : 0)) * gs.hs;
      }
      gs.tm = mulM(gs.tm, [1, 0, 0, 1, x, 0]);
      str = str.replace(/\s+$/, "");
      if (!str.trim() || vert) return;
      const m = mulM(gs.m, mulM(startTm, [1, 0, 0, 1, 0, gs.rise])), k = Math.hypot(m[2], m[3]) || 1, endX = mulM(gs.m, gs.tm)[4];
      const ang = Math.atan2(m[1], m[0]) * 180 / Math.PI, sx = Math.hypot(m[0], m[1]) / k;
      const t = new F.Text(str, { fontFamily: f.family, fontWeight: f.weight, fontStyle: f.style, fontSize: size * k, fill: gs.mode === 1 ? "" : paintOf(gs.fill, gs.fa), stroke: gs.mode === 1 || gs.mode === 2 ? paintOf(gs.stroke || gs.fill, gs.sa) : null,
        originX: "left", originY: "top", left: 0, top: 0, angle: Math.abs(ang) > .05 ? ang : 0, scaleX: Math.abs(sx - 1) > .01 ? sx : 1, charSpacing: gs.cs ? gs.cs / size * 1000 : 0, name: str.slice(0, 32) });
      // Fabric places text by the top of its box; PDF places it by the baseline
      const base = size * k * t._fontSizeMult * (1 - t._fontSizeFraction), r = (t.angle || 0) * Math.PI / 180;
      t.set({ left: m[4] + base * Math.sin(r), top: m[5] - base * Math.cos(r) });
      // pieces of one line, set one after the other in the same style, join into one editable text
      const L = lastT;
      if (L && !t.angle && !L.angle && L.__clipD === gs.clip && out[out.length - 1] === L && L.fontFamily === t.fontFamily && L.fontWeight === t.fontWeight && L.fontStyle === t.fontStyle
        && Math.abs(L.fontSize - t.fontSize) < .01 && L.fill === t.fill && L.stroke === t.stroke && Math.abs(L.top - t.top) < t.fontSize * .05 && (L.scaleX || 1) === (t.scaleX || 1)) {
        // measured on the page's own glyph advances, not on the stand-in font
        const gap = m[4] - L.__endX;
        if (gap > -t.fontSize * .2 && gap < t.fontSize * .6) {
          L.set("text", L.text + (gap > t.fontSize * .15 && !/\s$/.test(L.text) && !/^\s/.test(t.text) ? " " : "") + t.text);
          L.__endX = endX; L.name = L.text.slice(0, 32);
          return;
        }
      }
      t.__clipD = gs.clip; t.__endX = endX; push(t); if (out[out.length - 1] === t) lastT = t;
    };
    const advance = glyphs => { let x = 0; const fw = ((gs.font && gs.font.fontMatrix || [.001])[0] || .001) * gs.size; for (const g of glyphs) { if (typeof g === "number") x -= g * gs.size / 1000 * gs.hs; else if (g) x += ((g.width || 0) * fw + gs.cs + (g.isSpace ? gs.ws : 0)) * gs.hs; } gs.tm = mulM(gs.tm, [1, 0, 0, 1, x, 0]); };
    const imgEl = async id => {
      const get = () => new Promise(res => { try { (page.objs.has(id) ? res(page.objs.get(id)) : page.objs.get(id, res)); } catch (e) { try { page.commonObjs.get(id, res); } catch (er) { res(null); } } });
      const d = await Promise.race([get(), new Promise(r => setTimeout(() => r(null), 4000))]);
      if (!d) return null;
      const c = document.createElement("canvas"); c.width = d.width; c.height = d.height;
      const x = c.getContext("2d");
      if (d.bitmap) x.drawImage(d.bitmap, 0, 0);
      else if (d.data) {
        const img = x.createImageData(d.width, d.height), n = d.width * d.height, src = d.data;
        if (src.length === n * 4) img.data.set(src);
        else if (src.length === n * 3) for (let i = 0, j = 0; i < n; i++) { img.data[i * 4] = src[j++]; img.data[i * 4 + 1] = src[j++]; img.data[i * 4 + 2] = src[j++]; img.data[i * 4 + 3] = 255; }
        else if (src.length >= n) for (let i = 0; i < n; i++) { const v = src[i]; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
        x.putImageData(img, 0, 0);
      } else return null;
      return c;
    };
    const addImage = async (id, inline) => {
      const c = inline ? await (async () => { const d = inline; const cc = document.createElement("canvas"); cc.width = d.width; cc.height = d.height; const xx = cc.getContext("2d"); if (d.bitmap) xx.drawImage(d.bitmap, 0, 0); else if (d.data && d.data.length === d.width * d.height * 4) { const im = xx.createImageData(d.width, d.height); im.data.set(d.data); xx.putImageData(im, 0, 0); } else return null; return cc; })() : await imgEl(id);
      if (!c) return;
      // images fill the unit square, upside down in PDF space
      const m = mulM(gs.m, [1 / c.width, 0, 0, -1 / c.height, 0, 1]);
      const o = new F.Image(c, { originX: "left", originY: "top", name: tr("Image") });
      const dec = F.util.qrDecompose(m);
      o.set({ left: dec.translateX, top: dec.translateY, scaleX: dec.scaleX, scaleY: dec.scaleY, angle: dec.angle, skewX: dec.skewX, flipX: false, flipY: false });
      if (gs.fa < 1) o.set("opacity", gs.fa);
      push(o);
    };
    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i], a = ops.argsArray[i] || [];
      switch (fn) {
        case O.save: stack.push(Object.assign({}, gs)); break;
        case O.restore: if (stack.length) gs = stack.pop(); break;
        case O.transform: gs.m = mulM(gs.m, ArrayBuffer.isView(a[0]) || Array.isArray(a[0]) ? a[0] : a); break;
        case O.setLineWidth: gs.lw = a[0]; break;
        case O.setLineCap: gs.cap = ["butt", "round", "square"][a[0]] || "butt"; break;
        case O.setLineJoin: gs.join = ["miter", "round", "bevel"][a[0]] || "miter"; break;
        case O.setMiterLimit: gs.miter = a[0]; break;
        case O.setDash: gs.dash = a; break;
        case O.setGState: (a[0] || []).forEach(([k, v]) => { if (k === "CA") gs.sa = v; else if (k === "ca") gs.fa = v; else if (k === "LW") gs.lw = v; else if (k === "Font") { gs.font = v[0] && typeof v[0] === "object" ? v[0] : gs.font; gs.size = v[1] || gs.size; } }); break;
        case O.setFillRGBColor: gs.noFill = false; gs.fill = typeof a[0] === "string" ? a[0] : "#" + [a[0], a[1], a[2]].map(v => (v | 0).toString(16).padStart(2, "0")).join(""); gs.fillGrad = null; break;
        case O.setStrokeRGBColor: gs.stroke = typeof a[0] === "string" ? a[0] : "#" + [a[0], a[1], a[2]].map(v => (v | 0).toString(16).padStart(2, "0")).join(""); break;
        case O.setFillTransparent: gs.noFill = true; gs.fillGrad = null; break;
        case O.setStrokeTransparent: gs.stroke = null; break;
        case O.setFillColorN: {
          // shading patterns live in the page's own space, not the current one
          const ir = a[0] === "Shading" ? irOf(a[1]) : null, mtx = a[0] === "Shading" && a[2] && a[2].length === 6 ? Array.from(a[2]) : [1, 0, 0, 1, 0, 0];
          const g = ir && gradOf(ir, mulM(gs0.m, mtx));
          // tiling patterns aren't brought in; their shapes are left unfilled rather than painted a wrong colour
          gs.fillGrad = g || null; gs.noFill = !g;
          break;
        }
        case O.setStrokeColorN: gs.stroke = null; break;
        case O.shadingFill: {
          const g = gradOf(typeof a[0] === "string" ? irOf(a[0]) : a[0], gs.m);
          if (g) {
            // a shading fills its clip; with no clip it fills the page
            const c = gs.clip ? clipInfo(gs.clip) : { l: ox, t: oy, r: ox + vp.width, b: oy + vp.height };
            const r = new F.Rect({ left: c.l, top: c.t, width: c.r - c.l, height: c.b - c.t, strokeWidth: 0, name: tr("Gradient") }); r.set("fill", asGrad(r, g)); push(r);
          }
          break;
        }
        case O.constructPath: {
          const [opn, data] = a, d = pathD((data && data[0]) || [], gs.m);
          if (pendClip) { if (d) gs.clip = d; pendClip = null; }
          addPath(d, opn);
          break;
        }
        case O.clip: case O.eoClip: pendClip = fn; break;
        case O.endPath: pendClip = null; break;
        case O.beginText: gs.tm = [1, 0, 0, 1, 0, 0]; gs.tlm = [1, 0, 0, 1, 0, 0]; break;
        case O.setFont: { let f = null; try { f = page.commonObjs.get(a[0]); } catch (e) { f = null; } gs.font = f || { name: "Helvetica" }; gs.size = a[1]; if (gs.size < 0) gs.size = -gs.size; break; }
        case O.setCharSpacing: gs.cs = a[0]; break;
        case O.setWordSpacing: gs.ws = a[0]; break;
        case O.setHScale: gs.hs = a[0] / 100; break;
        case O.setLeading: gs.lead = -a[0]; break;
        case O.setTextRise: gs.rise = a[0]; break;
        case O.setTextRenderingMode: gs.mode = a[0]; break;
        case O.setTextMatrix: { const v = ArrayBuffer.isView(a[0]) || Array.isArray(a[0]) ? a[0] : a; gs.tm = Array.from(v).slice(0, 6); gs.tlm = gs.tm.slice(); break; }
        case O.moveText: gs.tlm = mulM(gs.tlm, [1, 0, 0, 1, a[0], a[1]]); gs.tm = gs.tlm.slice(); break;
        case O.setLeadingMoveText: gs.lead = a[1]; gs.tlm = mulM(gs.tlm, [1, 0, 0, 1, a[0], a[1]]); gs.tm = gs.tlm.slice(); break;
        case O.nextLine: gs.tlm = mulM(gs.tlm, [1, 0, 0, 1, 0, gs.lead]); gs.tm = gs.tlm.slice(); break;
        case O.showText: case O.showSpacedText: showText(a[0] || []); break;
        case O.nextLineShowText: gs.tlm = mulM(gs.tlm, [1, 0, 0, 1, 0, gs.lead]); gs.tm = gs.tlm.slice(); showText(a[0] || []); break;
        case O.nextLineSetSpacingShowText: gs.ws = a[0]; gs.cs = a[1]; gs.tlm = mulM(gs.tlm, [1, 0, 0, 1, 0, gs.lead]); gs.tm = gs.tlm.slice(); showText(a[2] || []); break;
        case O.paintFormXObjectBegin: stack.push(Object.assign({}, gs)); if (Array.isArray(a[0]) && a[0].length === 6) gs.m = mulM(gs.m, a[0]); break;
        case O.paintFormXObjectEnd: if (stack.length) gs = stack.pop(); break;
        // a group that ends with a soft mask is the mask's drawing, never seen itself; what it masks loses its see-through edge,
        // so pictures under an active mask (blurs and glows) are left out and vectors come in solid
        case O.beginGroup: { const g = a[0] || {}; stack.push(Object.assign({}, gs)); const isMask = maskBegins.has(i); groups.push(isMask); if (isMask) skip++; if (g.matrix && g.matrix.length === 6) gs.m = mulM(gs.m, Array.from(g.matrix)); break; }
        case O.endGroup: { const was = groups.pop(); if (was) skip--; if (stack.length) gs = stack.pop(); if (was) gs.smask = true; break; }
        case O.paintImageXObject: if (skip) break; if (gs.smask) { masked++; break; } await addImage(a[0]); break;
        case O.paintInlineImageXObject: if (skip) break; if (gs.smask) { masked++; break; } await addImage(null, a[0]); break;
        default: break;
      }
    }
    return { w: vp.width, h: vp.height, objs: out, masked };
  }
  // Open a whole file as a design of its own; the one you were on stays in Your designs
  async function openOther(f) {
    const ext = extOf(f);
    if (ext === "eps" || ext === "ps") { openDialog(tr("EPS files can't be opened"), `<p class="cx-ask">${tr("EPS is PostScript, a programming language that needs a full PostScript interpreter to read. Save the file as PDF or SVG in the app that made it, then open that here.")}</p>`); return; }
    if (ext === "svg") {
      const text = await readText(f);
      const done = await new Promise(res => F.loadSVGFromString(text, async (objs, opts) => {
        objs = (objs || []).filter(Boolean);
        if (!objs.length) { res(false); return; }
        const w = Math.round(opts.width || opts.viewBoxWidth || 1080), h = Math.round(opts.height || opts.viewBoxHeight || 1080);
        await newDesign(w, h);
        doc.name = baseName(f);
        hist.busy++;
        objs.forEach(o => { o.strokeUniform = true; cv.add(o); });
        hist.busy--;
        cv.requestRenderAll(); freshHistory(tr("Open")); persist(snapshot()); refreshUI(); act("fit");
        res(true);
      }));
      if (!done) toast(tr("That SVG has nothing the Playground can draw."));
      else toast(tr("SVG opened as editable vectors"));
      return;
    }
    // PDF, and Illustrator files saved with PDF compatibility (the default in Illustrator)
    const buf = new Uint8Array(await f.arrayBuffer());
    const head = new TextDecoder("latin1").decode(buf.slice(0, 1024));
    if (head.indexOf("%PDF") < 0) {
      openDialog(tr("This file can't be opened"), `<p class="cx-ask">${ext === "ai" ? tr("This Illustrator file was saved without PDF compatibility. In Illustrator, choose Save As, tick Create PDF Compatible File, and open it here again. Or save it as PDF or SVG.") : tr("That file isn't a PDF the Playground can read.")}</p>`);
      return;
    }
    toast(tr("Opening ") + f.name + "…");
    let pdf;
    try { const pdfjs = await getPdfjs(); pdf = await pdfjs.getDocument({ data: buf, isEvalSupported: false, fontExtraProperties: true, cMapUrl: new URL("js/vendor/pdfjs/cmaps/", location.href).href, cMapPacked: true, standardFontDataUrl: new URL("js/vendor/pdfjs/standard_fonts/", location.href).href }).promise; }
    catch (e) { toast(e && e.name === "PasswordException" ? tr("That PDF is password protected.") : tr("Couldn't read that PDF.")); return; }
    const pdfjs = await getPdfjs(), n = Math.min(pdf.numPages, 50), pages = [];
    let x = 0;
    for (let p = 1; p <= n; p++) {
      const page = await pdf.getPage(p);
      try { const r = await pdfPage(pdfjs, page, x, 0); pages.push(Object.assign(r, { x })); x += r.w + 100; } catch (e) { /* a page we can't read is skipped */ }
      page.cleanup();
    }
    if (!pages.length) { toast(tr("Couldn't read that PDF.")); return; }
    await newDesign(Math.round(pages[0].w), Math.round(pages[0].h));
    doc.name = baseName(f);
    pages.slice(1).forEach(pg => doc.artboards.push(newArtboard(Math.round(pg.w), Math.round(pg.h), Math.round(pg.x), 0)));
    doc.artboards.forEach((a, i) => { a.name = pages.length > 1 ? `${tr("Page")} ${i + 1}` : a.name; });
    const fams = new Set();
    pages.forEach(pg => pg.objs.forEach(o => { if (isText(o)) fams.add(o.fontFamily + "|" + o.fontWeight); }));
    await Promise.all([...fams].map(k => { const [fm, wt] = k.split("|"); return Promise.resolve(loadFont(fm, +wt)).catch(() => {}); }));
    hist.busy++;
    const prev = cv.renderOnAddRemove; cv.renderOnAddRemove = false;
    pages.forEach(pg => pg.objs.forEach(o => { o.setCoords(); cv.add(o); }));
    cv.renderOnAddRemove = prev;
    hist.busy--;
    refreshText(); cv.requestRenderAll();
    freshHistory(tr("Open")); persist(snapshot()); refreshUI(); act(pages.length > 1 ? "fit-all" : "fit");
    const cnt = pages.reduce((s, pg) => s + pg.objs.length, 0), masked = pages.reduce((s, pg) => s + (pg.masked || 0), 0);
    toast(`${pages.length} ${pages.length === 1 ? tr("page") : tr("pages")} · ${cnt} ${tr("objects")}${pdf.numPages > n ? " · " + tr("first 50 pages") : ""}${masked ? " · " + masked + " " + tr("blur and mask effects left out") : ""}`);
  }
  let dragDepth = 0;
  body.addEventListener("dragenter", e => { if ([...(e.dataTransfer.types || [])].includes("Files")) { dragDepth++; root.classList.add("is-dropping"); } });
  body.addEventListener("dragleave", () => { if (--dragDepth <= 0) { dragDepth = 0; root.classList.remove("is-dropping"); } });
  body.addEventListener("dragover", e => { if ([...(e.dataTransfer.types || [])].includes("Files")) e.preventDefault(); });
  body.addEventListener("drop", e => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault(); dragDepth = 0; root.classList.remove("is-dropping");
    // a PDF, Illustrator or Drafty Labs file opens as a design of its own; pictures and SVGs are placed
    const doc1 = [...e.dataTransfer.files].find(f => /\.(pdf|ai|eps|ps|dlabs)$/i.test(f.name || ""));
    if (doc1) { if (/\.dlabs$/i.test(doc1.name)) { const dt = new DataTransfer(); dt.items.add(doc1); fileJson.files = dt.files; fileJson.dispatchEvent(new Event("change")); } else openOther(doc1).catch(() => toast(tr("Couldn't open that file."))); return; }
    addFiles(e.dataTransfer.files);
  });
  document.addEventListener("paste", e => {
    if (isTyping(e.target)) return;
    const o = cv.getActiveObject();
    if (o && o.isEditing) return;
    const files = [...(e.clipboardData && e.clipboardData.files || [])];
    if (files.length) { e.preventDefault(); addFiles(files); } else if (clip) { e.preventDefault(); paste(); }
  });

  /* ---------- Templates ---------- */
  const T = (str, o) => textbox(str, Object.assign({ charSpacing: 0 }, o));
  /* shape helpers for the templates: everything stays an ordinary, editable layer */
  const tR = (x, y, w, h, fill, o = {}) => new F.Rect(Object.assign({ left: x, top: y, width: w, height: h, fill, name: "Rectangle", kind: "shape" }, o));
  const tC = (cx, cy, r, fill, o = {}) => new F.Circle(Object.assign({ radius: r, left: cx - r, top: cy - r, fill, name: "Circle", kind: "shape" }, o));
  const tP = (d, o = {}) => new F.Path(d, Object.assign({ name: "Shape", kind: "shape" }, o));
  const tL = (x1, y1, x2, y2, stroke, o = {}) => new F.Line([x1, y1, x2, y2], Object.assign({ stroke, strokeWidth: 2, name: "Line", kind: "shape" }, o));
  const lg = (x1, y1, x2, y2, stops) => new F.Gradient({ type: "linear", coords: { x1, y1, x2, y2 }, colorStops: stops.map(([offset, color, opacity = 1]) => ({ offset, color, opacity })) });
  const glow = (cx, cy, r, c, a = .6, name = "Glow") => tC(cx, cy, r, new F.Gradient({ type: "radial", coords: { x1: r, y1: r, r1: 0, x2: r, y2: r, r2: r },
    colorStops: [{ offset: 0, color: c, opacity: a }, { offset: .55, color: c, opacity: a * .35 }, { offset: 1, color: c, opacity: 0 }] }), { name });
  const shadow = (color, blur, x = 0, y = 0) => new F.Shadow({ color, blur, offsetX: x, offsetY: y });
  const bars = (x, y, h, n, fill, seed = 7) => { let d = "", cx = x, r = seed; for (let i = 0; i < n; i++) { r = (r * 9301 + 49297) % 233280; const w = 2 + (r % 4) * 2; d += `M${cx} ${y}h${w}v${h}h-${w}z`; cx += w + 3 + (r % 3) * 2; } return tP(d, { fill, name: "Barcode" }); };
  const TEMPLATES = [
    { name: "After Dark poster", w: 1080, h: 1350, bg: "#07060b", make: () => [
      glow(860, 260, 560, "#ff2bd6", .7), glow(160, 1080, 620, "#3b5bff", .75), glow(640, 760, 380, "#00e5ff", .35),
      tP(Array.from({ length: 15 }, (_, i) => `M0 ${i * 90 + 45}H1080`).join("") + Array.from({ length: 12 }, (_, i) => `M${i * 90 + 45} 0V1350`).join(""), { fill: "", stroke: "rgba(255,255,255,0.07)", strokeWidth: 1, name: "Grid" }),
      T("VOL.07", { fontFamily: "Space Mono", fontWeight: 700, fontSize: 26, charSpacing: 120, fill: "rgba(255,255,255,0.75)", left: 64, top: 64, width: 300, name: "Volume" }),
      T("12·12·26", { fontFamily: "Space Mono", fontWeight: 700, fontSize: 26, charSpacing: 120, fill: "rgba(255,255,255,0.75)", left: 716, top: 64, width: 300, textAlign: "right", name: "Date" }),
      T("AFTER", { fontFamily: "Unbounded", fontWeight: 900, fontSize: 228, lineHeight: .9, charSpacing: -50, fill: "#ffffff", left: 52, top: 560, width: 1000, name: "Headline" }),
      T("DARK", { fontFamily: "Unbounded", fontWeight: 900, fontSize: 228, lineHeight: .9, charSpacing: -50, fill: lg(0, 0, 900, 0, [[0, "#ff2bd6"], [.55, "#8f6bff"], [1, "#00e5ff"]]), left: 52, top: 776, width: 1000, name: "Headline 2" }),
      tC(880, 470, 112, "#ff2bd6", { name: "Sticker", shadow: shadow("rgba(255,43,214,0.6)", 60) }),
      T("LIVE\nTILL 4AM", { fontFamily: "Unbounded", fontWeight: 800, fontSize: 30, lineHeight: 1.05, charSpacing: -20, fill: "#07060b", left: 880, top: 470, width: 200, textAlign: "center", originX: "center", originY: "center", angle: 12, name: "Sticker text" }),
      tR(64, 1170, 952, 2, "rgba(255,255,255,0.35)", { name: "Rule" }),
      T("THE WAREHOUSE — CAPE TOWN", { fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 30, charSpacing: 40, fill: "#ffffff", left: 64, top: 1200, width: 700, name: "Venue" }),
      T("DOORS 22:00", { fontFamily: "Space Mono", fontWeight: 400, fontSize: 24, charSpacing: 80, fill: "rgba(255,255,255,0.65)", left: 716, top: 1206, width: 300, textAlign: "right", name: "Time" })] },

    { name: "Editorial cover", w: 1080, h: 1350, bg: "#eee8dd", make: () => [
      tC(720, 690, 330, "#ff4b1f", { name: "Sun" }),
      T("FORM", { fontFamily: "Bodoni Moda", fontWeight: 900, fontSize: 316, lineHeight: .86, charSpacing: -50, fill: "#111111", left: 44, top: 54, width: 1000, name: "Masthead" }),
      T("№ 14 — WINTER 2026", { fontFamily: "Inter", fontWeight: 600, fontSize: 21, charSpacing: 160, fill: "#111111", left: 56, top: 374, width: 500, name: "Issue" }),
      T("R95", { fontFamily: "Inter", fontWeight: 600, fontSize: 21, charSpacing: 160, fill: "#111111", left: 824, top: 374, width: 200, textAlign: "right", name: "Price" }),
      tR(56, 412, 968, 2, "#111111", { name: "Rule" }),
      T("01  The new minimalism\n02  Studio visit: Lagos\n03  Colour of the year\n04  Chairs worth keeping", { fontFamily: "Inter", fontWeight: 500, fontSize: 25, lineHeight: 1.7, fill: "#111111", left: 56, top: 452, width: 420, name: "Cover lines" }),
      T("Objects\nof desire.", { fontFamily: "Instrument Serif", fontWeight: 400, fontSize: 150, lineHeight: .9, charSpacing: -20, fill: "#111111", left: 52, top: 930, width: 800, name: "Cover story" }),
      tR(56, 1258, 968, 2, "#111111", { name: "Rule" }),
      T("DESIGN · ARCHITECTURE · OBJECTS", { fontFamily: "Inter", fontWeight: 600, fontSize: 19, charSpacing: 220, fill: "#111111", left: 56, top: 1282, width: 700, name: "Section" }),
      bars(872, 1176, 62, 22, "#111111"),
      tR(700, 520, 230, 64, "#111111", { name: "Tag", originX: "center", originY: "center", angle: -8 }),
      T("NEW ISSUE", { fontFamily: "Inter", fontWeight: 800, fontSize: 26, charSpacing: 160, fill: "#eee8dd", left: 700, top: 520, width: 230, textAlign: "center", originX: "center", originY: "center", angle: -8, name: "Tag text" })] },

    { name: "Swiss poster", w: 1080, h: 1350, bg: "#ec3b1c", make: () => [
      tC(540, 600, 372, "#111111", { name: "Circle" }),
      tC(770, 352, 118, "#f2ede4", { name: "Dot" }),
      tR(540, 640, 1080, 64, "#f2ede4", { originX: "center", originY: "center", angle: -28, name: "Bar" }),
      tR(56, 56, 968, 2, "#111111", { name: "Rule" }),
      T("Museum of Design\nCape Town", { fontFamily: "Inter", fontWeight: 600, fontSize: 24, lineHeight: 1.25, fill: "#111111", left: 56, top: 78, width: 400, name: "Venue" }),
      T("04.03 —\n28.06.2026", { fontFamily: "Inter", fontWeight: 600, fontSize: 24, lineHeight: 1.25, fill: "#111111", left: 600, top: 78, width: 300, name: "Dates" }),
      T("Bauhaus\nforever", { fontFamily: "Archivo", fontWeight: 900, fontSize: 178, lineHeight: .84, charSpacing: -70, fill: "#111111", left: 48, top: 948, width: 1000, name: "Headline" }),
      T("EXHIBITION", { fontFamily: "Inter", fontWeight: 800, fontSize: 24, charSpacing: 420, fill: "#f2ede4", left: 1040, top: 900, width: 420, angle: -90, name: "Side text" })] },

    { name: "Product launch", w: 1080, h: 1080, bg: "#09090c", make: () => [
      glow(540, 640, 560, "#6a5cff", .6), glow(540, 690, 300, "#00d4ff", .4),
      tC(540, 640, 212, "", { stroke: lg(0, 0, 424, 424, [[0, "#ffffff"], [.5, "#9d8cff"], [1, "#00d4ff"]]), strokeWidth: 34, name: "Halo", shadow: shadow("rgba(122,108,255,0.85)", 90) }),
      tC(540, 640, 160, lg(0, 0, 0, 320, [[0, "#ffffff", .22], [1, "#ffffff", 0]]), { stroke: "rgba(255,255,255,0.25)", strokeWidth: 1.5, name: "Glass" }),
      T("Meet Halo.", { fontFamily: "Geist", fontWeight: 600, fontSize: 104, charSpacing: -40, fill: "#ffffff", left: 0, top: 104, width: 1080, textAlign: "center", name: "Headline" }),
      T("Sound you can see.", { fontFamily: "Geist", fontWeight: 400, fontSize: 36, fill: "rgba(255,255,255,0.62)", left: 0, top: 240, width: 1080, textAlign: "center", name: "Subhead" }),
      T("40h battery   ·   Spatial audio   ·   USB-C", { fontFamily: "Geist", fontWeight: 400, fontSize: 24, fill: "rgba(255,255,255,0.5)", left: 0, top: 902, width: 1080, textAlign: "center", name: "Specs" }),
      tR(540, 990, 330, 74, "#ffffff", { rx: 37, ry: 37, originX: "center", originY: "center", name: "Button" }),
      T("Pre-order · R2,999", { fontFamily: "Geist", fontWeight: 600, fontSize: 27, fill: "#09090c", left: 540, top: 990, width: 330, textAlign: "center", originX: "center", originY: "center", name: "Button text" })] },

    { name: "Festival story", w: 1080, h: 1920, bg: "#12062b", make: () => [
      tR(0, 0, 1080, 1310, lg(0, 0, 0, 1310, [[0, "#14082f"], [.42, "#5b1a73"], [.74, "#e8456b"], [1, "#ff9a3c"]]), { name: "Sky" }),
      tC(540, 990, 340, lg(0, 0, 0, 680, [[0, "#ffe66d"], [.6, "#ff7a59"], [1, "#ff3d71"]]), { name: "Sun", shadow: shadow("rgba(255,110,90,0.7)", 120) }),
      ...[0, 1, 2, 3, 4, 5].map(i => tR(180, 1000 + i * 30 + i * i * 2, 720, 5 + i * 3, "#e8456b", { name: "Sun stripe" })),
      tP("M0 1310 L0 1180 L150 1090 L260 1160 L400 1040 L560 1170 L700 1080 L860 1190 L960 1120 L1080 1180 L1080 1310 Z", { fill: "#3a1158", name: "Hills back" }),
      tP("M0 1310 L0 1240 L210 1170 L380 1250 L520 1200 L700 1260 L880 1190 L1080 1250 L1080 1310 Z", { fill: "#22093f", name: "Hills front" }),
      tR(0, 1310, 1080, 610, "#12062b", { name: "Ground" }),
      tP(Array.from({ length: 17 }, (_, i) => `M540 1310L${(i - 8) * 260 + 540} 1920`).join("") + [0, 40, 100, 190, 320, 500].map(y => `M0 ${1330 + y}H1080`).join(""), { fill: "", stroke: "#ff3d71", strokeWidth: 2.5, opacity: .7, name: "Grid" }),
      T("SUNSET\nSOUNDS", { fontFamily: "Monoton", fontWeight: 400, fontSize: 176, lineHeight: 1, fill: "#ffe9f2", left: 0, top: 170, width: 1080, textAlign: "center", name: "Headline", shadow: shadow("rgba(255,61,113,0.9)", 40) }),
      T("FESTIVAL · 14–16 MARCH", { fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 40, charSpacing: 180, fill: "#ffd2a8", left: 0, top: 590, width: 1080, textAlign: "center", name: "Dates" }),
      T("NOVA KAI · LUNA RAE\nTHE MIDNIGHT CLUB\nDJ ORBIT · SAFARI SOUND", { fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 54, lineHeight: 1.4, charSpacing: 20, fill: "#ffffff", left: 0, top: 1480, width: 1080, textAlign: "center", name: "Line-up" }),
      T("Tickets at sunsetsounds.co.za", { fontFamily: "Space Mono", fontWeight: 400, fontSize: 30, fill: "rgba(255,255,255,0.7)", left: 0, top: 1790, width: 1080, textAlign: "center", name: "Tickets" })] },

    { name: "Brutalist single", w: 1080, h: 1350, bg: "#d6ff2e", make: () => [
      ...Array.from({ length: 10 }, (_, i) => T("NO RULES NO RULES NO RULES", { fontFamily: "Anton", fontWeight: 400, fontSize: 140, lineHeight: 1, fill: "", stroke: "#111111", strokeWidth: 2, opacity: .28, left: i % 2 ? -260 : -60, top: -20 + i * 140, width: 2400, name: "Pattern" })),
      tR(540, 690, 1500, 380, "#111111", { originX: "center", originY: "center", angle: -7, name: "Band" }),
      T("LOUD", { fontFamily: "Anton", fontWeight: 400, fontSize: 430, lineHeight: .9, charSpacing: -10, fill: "#d6ff2e", left: 540, top: 690, width: 1100, textAlign: "center", originX: "center", originY: "center", angle: -7, name: "Headline" }),
      tC(870, 230, 128, "#ff3da5", { name: "Sticker", stroke: "#111111", strokeWidth: 5 }),
      T("NEW\nSINGLE", { fontFamily: "Archivo Black", fontWeight: 400, fontSize: 46, lineHeight: .95, fill: "#111111", left: 870, top: 230, width: 240, textAlign: "center", originX: "center", originY: "center", angle: 14, name: "Sticker text" }),
      tR(56, 1150, 600, 126, "#111111", { name: "Panel" }),
      T("Out Friday —\nstream everywhere", { fontFamily: "Inter", fontWeight: 800, fontSize: 40, lineHeight: 1.05, charSpacing: -20, fill: "#d6ff2e", left: 84, top: 1170, width: 560, name: "Details" }),
      T("©2026", { fontFamily: "Space Mono", fontWeight: 700, fontSize: 24, fill: "#111111", left: 864, top: 1240, width: 160, textAlign: "right", name: "Year" })] },

    { name: "Café menu", w: 1080, h: 1350, bg: "#f3ead8", make: () => [
      tP("M640 640 V300 A180 180 0 0 1 1000 300 V640 Z", { fill: "#c9542b", name: "Arch" }),
      tC(820, 330, 92, "#f3c26b", { name: "Sun" }),
      tP("M640 640 V520 A180 180 0 0 1 1000 520 V640 Z", { fill: "#a8401d", name: "Hill" }),
      T("Slow\nmornings", { fontFamily: "Instrument Serif", fontWeight: 400, fontSize: 168, lineHeight: .86, charSpacing: -20, fill: "#2b1d14", left: 66, top: 96, width: 560, name: "Headline" }),
      T("COFFEE & PASTRIES SINCE 2019", { fontFamily: "Inter", fontWeight: 600, fontSize: 21, charSpacing: 200, fill: "#8a6a55", left: 72, top: 450, width: 560, name: "Tagline" }),
      ...[["Flat white", "38"], ["Cortado", "34"], ["Oat latte", "42"], ["Almond croissant", "36"], ["Banana bread", "32"]].flatMap(([n, pr], i) => {
        const y = 760 + i * 92;
        return [T(n, { fontFamily: "Fraunces", fontWeight: 500, fontSize: 42, charSpacing: -10, fill: "#2b1d14", left: 72, top: y, width: 520, name: "Item" }),
          tL(n.length * 21 + 96, y + 38, 900, y + 38, "#2b1d14", { strokeDashArray: [2, 9], strokeWidth: 2.5, strokeLineCap: "round", opacity: .45, name: "Leader" }),
          T("R" + pr, { fontFamily: "Inter", fontWeight: 600, fontSize: 34, fill: "#2b1d14", left: 808, top: y + 6, width: 200, textAlign: "right", name: "Price" })];
      }),
      tR(72, 1250, 936, 2, "#2b1d14", { opacity: .25, name: "Rule" }),
      T("Open daily 7–15  ·  12 Kloof Street", { fontFamily: "Inter", fontWeight: 500, fontSize: 24, fill: "#6b5242", left: 72, top: 1272, width: 936, name: "Footer" })] },

    { name: "Luxe business card", w: 1050, h: 600, bg: "#0c0c0c", make: () => {
      const gold = (w, h) => lg(0, 0, w, h, [[0, "#f7e7a1"], [.45, "#c8963e"], [.7, "#f2d57e"], [1, "#a8772a"]]);
      return [
        tR(28, 28, 994, 544, "", { stroke: gold(994, 544), strokeWidth: 2, name: "Frame" }),
        T("VR", { fontFamily: "Bodoni Moda", fontWeight: 400, fontSize: 230, charSpacing: -60, fill: gold(300, 230), left: 76, top: 150, width: 340, textAlign: "center", name: "Monogram", shadow: shadow("rgba(200,150,62,0.35)", 30) }),
        tR(440, 150, 2, 300, gold(2, 300), { name: "Divider" }),
        T("VALENTINA ROSSI", { fontFamily: "Cinzel", fontWeight: 600, fontSize: 40, charSpacing: 160, fill: gold(560, 50), left: 494, top: 172, width: 560, name: "Name" }),
        T("CREATIVE DIRECTOR", { fontFamily: "Inter", fontWeight: 500, fontSize: 19, charSpacing: 380, fill: "#9a8f7a", left: 496, top: 236, width: 520, name: "Role" }),
        T("valentina@rossi.studio\n+27 82 000 0000\nrossi.studio", { fontFamily: "Inter", fontWeight: 400, fontSize: 23, lineHeight: 1.75, fill: "#d8cfbd", left: 496, top: 316, width: 500, name: "Contact" })];
    } },

    { name: "YouTube thumbnail", w: 1280, h: 720, bg: "#0b0b10", make: () => [
      tR(0, 0, 1280, 720, lg(0, 0, 1280, 720, [[0, "#0b0b10"], [1, "#22104a"]]), { name: "Background" }),
      glow(1000, 380, 460, "#ff2e63", .75),
      T("10", { fontFamily: "Anton", fontWeight: 400, fontSize: 560, lineHeight: .9, charSpacing: -30, fill: lg(0, 0, 0, 500, [[0, "#fff36b"], [1, "#ff7a00"]]), left: 800, top: 70, width: 460, textAlign: "center", name: "Number", shadow: shadow("rgba(0,0,0,0.55)", 40, 0, 24) }),
      tR(52, 226, 470, 128, "#ff2e63", { angle: -2, name: "Highlight" }),
      T("I TRIED\nEVERY\nDESIGN TOOL", { fontFamily: "Anton", fontWeight: 400, fontSize: 124, lineHeight: .95, charSpacing: 10, fill: "#ffffff", left: 66, top: 96, width: 720, name: "Headline", shadow: shadow("rgba(0,0,0,0.5)", 20, 0, 8) }),
      tP("M560 610 C 660 640, 740 600, 790 520", { fill: "", stroke: "#fff36b", strokeWidth: 16, strokeLineCap: "round", name: "Arrow" }),
      tP("M752 516 L800 500 L806 552", { fill: "", stroke: "#fff36b", strokeWidth: 16, strokeLineCap: "round", strokeLineJoin: "round", name: "Arrow head" }),
      tR(66, 560, 440, 86, "#fff36b", { rx: 16, ry: 16, name: "Badge" }),
      T("HONEST REVIEW", { fontFamily: "Archivo Black", fontWeight: 400, fontSize: 40, fill: "#0b0b10", left: 66, top: 580, width: 440, textAlign: "center", name: "Badge text" })] },

    { name: "Aurora quote", w: 1080, h: 1080, bg: "#0a0f1f", make: () => [
      glow(240, 240, 560, "#00e0b0", .7), glow(880, 300, 520, "#7a5cff", .75), glow(620, 920, 560, "#ff5c8a", .6),
      T("DAILY QUOTE — 027", { fontFamily: "Space Mono", fontWeight: 700, fontSize: 22, charSpacing: 160, fill: "rgba(255,255,255,0.7)", left: 120, top: 150, width: 600, name: "Label" }),
      tR(120, 236, 840, 612, "rgba(255,255,255,0.10)", { rx: 48, ry: 48, stroke: "rgba(255,255,255,0.38)", strokeWidth: 2, name: "Glass card", shadow: shadow("rgba(0,0,0,0.35)", 70, 0, 30) }),
      T("“", { fontFamily: "Fraunces", fontWeight: 700, fontSize: 200, lineHeight: 1, fill: "#ffffff", left: 176, top: 262, width: 200, name: "Quote mark" }),
      T("Good design is as little design as possible.", { fontFamily: "Fraunces", fontWeight: 400, fontSize: 78, lineHeight: 1.06, charSpacing: -20, fill: "#ffffff", left: 180, top: 420, width: 720, name: "Quote" }),
      T("— Dieter Rams", { fontFamily: "Inter", fontWeight: 600, fontSize: 28, fill: "rgba(255,255,255,0.78)", left: 182, top: 744, width: 500, name: "Author" })] }
  ];
  const tplFonts = t => Promise.all(t.make().filter(isText).map(o => loadFont(o.fontFamily, o.fontWeight)));
  const thumbCache = {};
  async function thumbs() {
    for (let i = 0; i < TEMPLATES.length; i++) {
      if (!$(`[data-tpl-img="${i}"]`, root)) continue;
      if (!thumbCache[i]) {
        const t = TEMPLATES[i];
        await tplFonts(t);
        const sc = new F.StaticCanvas(null, { width: t.w, height: t.h, backgroundColor: t.bg, enableRetinaScaling: false });
        t.make().forEach(o => sc.add(o));
        sc.renderAll();
        thumbCache[i] = sc.toDataURL({ format: "jpeg", quality: .85, multiplier: 360 / Math.max(t.w, t.h) });
        sc.dispose();
      }
      $$(`[data-tpl-img="${i}"]`, root).forEach(el => { el.src = thumbCache[i]; });
    }
  }
  const isEmpty = () => !cv.getObjects().length;
  function freshDoc(w, h, bg, name) {
    hist.busy++;
    cv.clear(); cv.backgroundColor = null;
    doc.name = name || tr("Untitled design");
    doc.artboards = [{ name: `${tr("Artboard")} 1`, x: 0, y: 0, w, h, bg: bg || "#ffffff" }];
    doc.active = 0; doc.guides = { v: [], h: [] };
    printDefaults();
    hist.busy--;
    fitArtboard();
  }
  async function useTemplate(i) {
    if (!isEmpty() && !(await ask("Replace your design?", "This template will replace what's on the canvas. You can undo it.", "Use template"))) return;
    const t = TEMPLATES[i];
    await tplFonts(t);
    freshDoc(t.w, t.h, t.bg, tr(t.name));
    hist.busy++;
    t.make().forEach(o => { applyToolState(o); o.strokeUniform = true; cv.add(o); });
    hist.busy--;
    refreshText(); setTool("select"); note(tr("Template") + ": " + tr(t.name)); changed(); refreshUI();
    if (innerWidth < 900) root.classList.remove("show-left", "show-right");
  }
  async function startBrief() {
    const b = BRIEFS[briefPick];
    if (!isEmpty() && !(await ask("Start this brief?", "Your current design will be replaced with a new one for this brief. You can undo it.", "Start brief"))) return;
    const [, w, h] = SIZES[b.size], cols = pal(b.palette);
    freshDoc(w, h, cols[cols.length - 1], tr(b.title));
    brief = b;
    note(tr("Brief") + ": " + tr(b.title)); changed(); refreshUI();
    if (ltab === "assets") renderLeft();
    if (innerWidth < 900) root.classList.remove("show-left", "show-right");
  }

  /* =====================================================================
     Recolour, repeat grid, QR code
     ===================================================================== */
  function recolorDialog() {
    const targets = active().length ? flat(active()) : flat(cv.getObjects());
    const counts = {};
    targets.forEach(o => [o.fill, o.stroke].forEach(c => {
      if (isGrad(c)) c.colorStops.forEach(s => { const h = toHex(s.color); if (h) counts[h] = (counts[h] || 0) + 1; });
      else { const h = toHex(c); if (h) counts[h] = (counts[h] || 0) + 1; }
    }));
    if (!active().length) doc.artboards.forEach(a => { const h = toHex(a.bg); if (h) counts[h] = (counts[h] || 0) + 1; });
    const cols = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c]) => c).slice(0, 12);
    if (!cols.length) { toast(tr("No colours to recolour.")); return; }
    openDialog("Recolour Artwork", `
      <p class="cx-note">${active().length ? tr("Recolours the selection.") : tr("Recolours the whole design.")} ${tr("Pick a new colour for each, or apply a palette.")}</p>
      <div class="cx-recolor">${cols.map((c, i) => `<div class="cx-rc-row"><span class="cx-sw is-static" style="--c:${c}"></span>${ui("right")}${swatchIn("rc-" + i, c)}<code data-rc-hex="${i}">${c.toUpperCase()}</code></div>`).join("")}</div>
      <label class="cx-field"><span>Apply a palette</span>${sel("rc-pal", "", [["", "—"], ...(DS.palettes || []).map(p => [p.name, p.name])], "Palette")}</label>`,
      [["Cancel", "close-dialog"], ["Recolour", "do-recolor", true]]);
    dialog.__cols = cols;
  }
  dialog.addEventListener("change", e => {
    if (e.target.dataset.k !== "rc-pal" || !e.target.value) return;
    const p = pal(e.target.value);
    dialog.__cols.forEach((c, i) => {
      const inp = $(`[data-k="rc-${i}"]`, dialog), v = p[i % p.length];
      inp.value = v; inp.closest(".cx-sw").style.setProperty("--c", v);
      $(`[data-rc-hex="${i}"]`, dialog).textContent = v.toUpperCase();
    });
  });
  dialog.addEventListener("input", e => {
    const m = /^rc-(\d+)$/.exec(e.target.dataset.k || "");
    if (!m) return;
    $(`[data-rc-hex="${m[1]}"]`, dialog).textContent = e.target.value.toUpperCase();
    e.target.closest(".cx-sw").style.setProperty("--c", e.target.value);
  });
  function doRecolor() {
    const map = {};
    dialog.__cols.forEach((c, i) => { const v = $(`[data-k="rc-${i}"]`, dialog).value.toLowerCase(); if (v !== c) map[c] = v; });
    closeDialog();
    const targets = active().length ? flat(active()) : flat(cv.getObjects());
    if (!active().length) doc.artboards.forEach(a => { const h = toHex(a.bg); if (map[h]) a.bg = map[h]; });
    targets.forEach(o => {
      ["fill", "stroke"].forEach(k => {
        const c = o[k];
        if (isGrad(c)) c.colorStops.forEach(s => { const h = toHex(s.color); if (map[h]) s.color = map[h]; });
        else { const h = toHex(c); if (h && map[h]) o.set(k, map[h]); }
      });
      o.dirty = true;
    });
    cv.getObjects().forEach(o => { o.dirty = true; });
    cv.requestRenderAll(); note("Recolour Artwork"); changed(); refreshUI();
  }
  function repeatDialog() {
    const o = cv.getActiveObject();
    if (!o || o.type === "activeSelection") { toast(tr("Select one object to repeat.")); return; }
    openDialog("Repeat Grid", `<div class="cx-form">
      <div class="cx-g2">${num("rp-cols", 3, { label: "Columns", min: 1, max: 30, d: 0 })}${num("rp-rows", 2, { label: "Rows", min: 1, max: 30, d: 0 })}</div>
      <div class="cx-g2">${num("rp-gx", 24, { label: "Gap X", unit: "px", d: 0 })}${num("rp-gy", 24, { label: "Gap Y", unit: "px", d: 0 })}</div>
      <p class="cx-note">Copies the selection into a grid, starting from where it is now.</p></div>`, [["Cancel", "close-dialog"], ["Repeat", "do-repeat", true]]);
  }
  function doRepeat() {
    const v = k => +$(`[data-k="${k}"]`, dialog).value || 0;
    const cols = clamp(v("rp-cols"), 1, 30), rows = clamp(v("rp-rows"), 1, 30), gx = v("rp-gx"), gy = v("rp-gy");
    closeDialog();
    const o = cv.getActiveObject();
    if (!o) return;
    const b = o.getBoundingRect(true, true), made = [o];
    let left = cols * rows - 1;
    if (!left) return;
    hist.busy++;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!r && !c) continue;
      o.clone(cl => {
        cl.set({ left: o.left + c * (b.width + gx), top: o.top + r * (b.height + gy) });
        applyToolState(cl); cv.add(cl); made.push(cl);
        if (--left === 0) { hist.busy--; note("Repeat Grid"); reselect(made); changed(); refreshUI(); }
      }, PROPS);
    }
  }
  function qrDialog() {
    openDialog("Insert QR Code", `<div class="cx-form">
      <label class="cx-field"><span>Link or text</span><input class="cx-text" data-qr-text value="https://" spellcheck="false"></label>
      <div class="cx-row"><span class="cx-lbl">Colour</span>${swatchIn("qr-colour", "#0f0f0f")}</div>
      <p class="cx-note">Makes a crisp vector QR code you can recolour and resize. For styled codes, try QR Code Studio.</p></div>`, [["Cancel", "close-dialog"], ["Insert", "do-qr", true]]);
  }
  async function doQr() {
    const text = $("[data-qr-text]", dialog).value.trim(), colour = $("[data-k=qr-colour]", dialog).value;
    closeDialog();
    if (!text) return;
    try { if (!window.qrcode) await loadScript("js/vendor/qrcode.min.js"); } catch (e) { toast(tr("Couldn't load the QR maker. Check your connection.")); return; }
    const q = window.qrcode(0, "M"); q.addData(text); q.make();
    const n = q.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!q.isDark(r, c)) { c++; continue; }
        const s = c;
        while (c < n && q.isDark(r, c)) c++;
        d += `M${s} ${r}h${c - s}v1h${s - c}z`;
      }
    }
    const p = new F.Path(d, { fill: colour, name: "QR Code", kind: "shape", strokeWidth: 0 });
    p.scaleToWidth(360 * unit());
    setTool("select");
    placeCentre(p, false);
  }

  /* =====================================================================
     Export
     ===================================================================== */
  const slug = s => (s || "design").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "design";
  const saveBlob = (blob, file) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = file;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 120000);
  };
  async function renderArtboard(i, fmt, scale = 1, transparent = false, bleed = 0) {
    const a0 = doc.artboards[i], a = bleed ? { x: a0.x - bleed, y: a0.y - bleed, w: a0.w + 2 * bleed, h: a0.h + 2 * bleed, bg: a0.bg } : a0;
    const keep = cv.getActiveObject();
    cv.discardActiveObject(); smart = [];
    await loadFontsOf(cv.getObjects());
    let out;
    if (fmt === "svg") {
      const svg = cv.toSVG({ width: a.w, height: a.h, viewBox: { x: a.x, y: a.y, width: a.w, height: a.h } });
      const fonts = [...new Set(flat(cv.getObjects()).filter(isText).map(o => o.fontFamily).filter(f => f !== "Georgia"))];
      const gf = fonts.filter(f => FONTS[f] && f !== "Georgia");
      const css = gf.length ? `<style>@import url("https://fonts.googleapis.com/css2?${gf.map(f => "family=" + fontQ(f) + ":wght@" + FONTS[f].join(";")).join("&amp;")}&amp;display=swap");</style>` : "";
      const bg = transparent ? "" : `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="${a.bg}"/>`;
      out = svg.replace(/(<svg[^>]*>)/, `$1${css}`).replace(/(<\/defs>)/, `$1${bg}`);
    } else {
      exportBg = !(transparent && fmt === "png"); exportBleed = bleed;
      const wasPresent = present; present = false;
      const v = cv.viewportTransform, z = v[0];
      const url = cv.toDataURL({ format: fmt === "jpg" ? "jpeg" : "png", quality: .92, multiplier: scale / z, left: v[4] + a.x * z, top: v[5] + a.y * z, width: a.w * z, height: a.h * z });
      present = wasPresent;
      exportBg = true; exportBleed = 0;
      out = await (await fetch(url)).blob();
    }
    if (keep && cv.getObjects().includes(keep)) cv.setActiveObject(keep);
    else if (keep && keep.type === "activeSelection") reselect(keep.getObjects());
    cv.requestRenderAll();
    return out;
  }
  async function exportArtboard(i, fmt, scale, transparent) {
    const a = doc.artboards[i], out = await renderArtboard(i, fmt, scale, transparent);
    const name = slug(doc.name) + (doc.artboards.length > 1 ? "-" + slug(a.name) : "");
    saveBlob(fmt === "svg" ? new Blob([out], { type: "image/svg+xml" }) : out, `${name}.${fmt}`);
  }
  async function copyPng() {
    try {
      const blob = await renderArtboard(doc.active, "png", 1);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast(tr("Copied as PNG"));
    } catch (e) { toast(tr("Your browser blocked copying images. Use Export instead.")); }
  }
  async function copySvg() {
    try { await navigator.clipboard.writeText(await renderArtboard(doc.active, "svg")); toast(tr("SVG code copied")); }
    catch (e) { toast(tr("Your browser blocked the clipboard. Use Export instead.")); }
  }
  let exFmt = "png";
  function exportDialog(fmt = exFmt) {
    exFmt = fmt;
    const a = ab();
    openDialog("Export", `
      <div class="cx-export">
        <div class="cx-exprev"><span style="aspect-ratio:${a.w} / ${a.h};--ar:${round(a.w / a.h, 4)};background:${a.bg}"><img data-exprev alt=""></span></div>
        <div class="cx-form">
          <div class="cx-seg is-wide" data-exfmt>${["png", "jpg", "svg", "pdf"].map(f => `<button type="button" data-v="${f}" class="${f === fmt ? "is-on" : ""}">${f.toUpperCase()}</button>`).join("")}</div>
          <label class="cx-field"><span>Scale</span>${sel("ex-scale", 1, [[0.5, "0.5×"], [1, "1×"], [2, "2×"], [3, "3×"], [4, "4×"]], "Scale")}</label>
          <label class="cx-field"><span>Artboards</span>${sel("ex-which", "current", [["current", `${tr("Current")} · ${esc(a.name)}`], ["all", `${tr("All")} (${doc.artboards.length})`]], "Artboards")}</label>
          <label class="cx-switch" data-ex-tp><input type="checkbox" data-ex-transp><i></i><span>Transparent background</span></label>
          <div class="cx-exprint" data-ex-print>
            <label class="cx-switch"><input type="checkbox" data-ex-bleed${doc.bleed > 0 ? " checked" : " disabled"}><i></i><span>${doc.bleed > 0 ? `${tr("Use document bleed")} · ${round(pt2mm(doc.bleed), 1)} mm` : tr("Use document bleed (none set)")}</span></label>
            <label class="cx-switch"><input type="checkbox" data-ex-crop${doc.color === "cmyk" ? " checked" : ""}><i></i><span>${tr("Crop marks")}</span></label>
            <label class="cx-switch"><input type="checkbox" data-ex-reg><i></i><span>${tr("Registration marks")}</span></label>
            <label class="cx-switch"><input type="checkbox" data-ex-info${doc.color === "cmyk" ? " checked" : ""}><i></i><span>${tr("Page information")}</span></label>
          </div>
          <p class="cx-exsize" data-exsize></p>
        </div>
      </div>`, [["Copy PNG", "copy-png"], ["Cancel", "close-dialog"], ["Export", "do-export", true]], "is-wide");
    const upd = () => { const s = +$("[data-k=ex-scale]", dialog).value; $("[data-ex-print]", dialog).hidden = exFmt !== "pdf"; $("[data-ex-tp]", dialog).hidden = exFmt === "pdf"; $("[data-exsize]", dialog).textContent = exFmt === "pdf" ? tr("Artwork at 300 ppi, one page per artboard. Trim and bleed boxes and the marks are exact vectors.") : exFmt === "svg" ? tr("Vector file, any size.") : `${round(a.w * s)} × ${round(a.h * s)} px`; };
    upd();
    $("[data-k=ex-scale]", dialog).addEventListener("change", upd);
    $("[data-exfmt]", dialog).addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; exFmt = b.dataset.v; $$("[data-exfmt] button", dialog).forEach(x => x.classList.toggle("is-on", x === b)); upd(); });
    renderArtboard(doc.active, "png", Math.min(1, 520 / Math.max(a.w, a.h))).then(blob => { const im = $("[data-exprev]", dialog); if (im) im.src = URL.createObjectURL(blob); });
  }
  async function doExport() {
    const scale = +$("[data-k=ex-scale]", dialog).value, which = $("[data-k=ex-which]", dialog).value, tp = $("[data-ex-transp]", dialog).checked;
    const chk = k => { const el = $(`[data-ex-${k}]`, dialog); return !!(el && el.checked && !el.disabled); };
    const popts = { bleed: chk("bleed"), crop: chk("crop"), reg: chk("reg"), info: chk("info") };
    closeDialog();
    const list = which === "all" ? doc.artboards.map((_, i) => i) : [doc.active];
    if (exFmt === "pdf") { await exportPdf(list, popts); return; }
    for (const i of list) await exportArtboard(i, exFmt, scale, tp);
    toast(tr("Exported"));
  }

  /* =====================================================================
     Dialogs
     ===================================================================== */
  let asking = null;                      // the answer callback of an open ask()
  const answer = v => { const r = asking; asking = null; if (r) r(v); };
  function openDialog(title, bodyHtml, buttons = [["OK", "close-dialog", true]], cls = "") {
    answer(false);
    closeMenus();
    dialog.className = "cx-dialog " + cls;
    dialog.innerHTML = `<header><strong>${title}</strong><button type="button" class="cx-ib" data-act="close-dialog" aria-label="Close">${ui("close")}</button></header>
      <div class="cx-dialog-body">${bodyHtml}</div>
      <footer>${buttons.map(([l, a, primary]) => `<button type="button" class="cx-btn${primary ? " is-blue" : ""}" data-act="${a}">${l}</button>`).join("")}</footer>`;
    modal.hidden = false;
    const f = $(".cx-dialog-body input:not([type=color]):not([type=checkbox]), footer .is-blue", dialog);
    if (f) setTimeout(() => f.focus(), 30);
  }
  const closeDialog = () => { if (traceLive) { traceEnd(false); return; } if (fxLive) fxCancel(); if (fxGlow) { glowEnd("cancel"); return; } modal.hidden = true; dialog.innerHTML = ""; answer(false); };
  // The site's own yes/no dialog, in place of the browser's confirm(); resolves true or false
  const ask = (title, text, yes) => new Promise(res => {
    openDialog(title, `<p class="cx-ask">${text}</p>`, [["Cancel", "close-dialog"], [yes, "ask-yes", true]], "is-ask");
    asking = res;
  });
  modal.addEventListener("pointerdown", e => { if (e.target === modal) closeDialog(); });
  function docSetup() {
    const a = ab();
    openDialog("Document Setup", `<div class="cx-form">
      <label class="cx-field"><span>Artboard</span>${presetSel(a)}</label>
      <div class="cx-g2">${num("ab-w", a.w, { label: "W", unit: "px", min: 1, d: 0 })}${num("ab-h", a.h, { label: "H", unit: "px", min: 1, d: 0 })}</div>
      <div class="cx-row"><span class="cx-lbl">Background</span>${swatchIn("ab-bg", a.bg)}</div>
      <h4 class="cx-h4">${tr("Print")}</h4>
      <div class="cx-row"><span class="cx-lbl">${tr("Colour mode")}</span><div class="cx-seg" data-dscolor>${[["rgb", "RGB"], ["cmyk", "CMYK"]].map(([k, l]) => `<button type="button" data-act="ds-color:${k}" class="${(doc.color || "rgb") === k ? "is-on" : ""}">${l}</button>`).join("")}</div></div>
      <label class="cx-field"><span>${tr("Paper")}</span>${sel("ds-paper", doc.paper || "coated", Object.entries(PAPERS).map(([k, q]) => [k, tr(q.name)]), "Paper")}</label>
      <div class="cx-g2">${num("ds-tac", doc.tac || 300, { label: tr("Ink limit"), unit: "%", min: 180, max: 400, d: 0, step: 5 })}${num("ds-bleed", round(pt2mm(doc.bleed || 0), 2), { label: tr("Bleed"), unit: "mm", min: 0, max: 50, d: 1, step: .5 })}</div>
      <div class="cx-g2">${num("ds-slug", round(pt2mm(doc.slug || 0), 2), { label: tr("Slug"), unit: "mm", min: 0, max: 100, d: 1, step: 1 })}<span></span></div>
      <p class="cx-pp-note">${tr("Bleed is the artwork past the trim that's cut away. 3 mm is standard. The slug is space outside it for notes and marks.")}</p></div>`, [["Edit Artboards", "edit-artboards"], ["Done", "close-dialog", true]]);
  }
  function prefsDialog() {
    openDialog("Preferences", `<div class="cx-form">
      <div class="cx-g2">${num("pref-nudge", prefs.nudge, { label: "Nudge", unit: "px", min: .1 })}${num("pref-grid", prefs.gridSize, { label: "Grid", unit: "px", min: 2, d: 0 })}</div>
      <div class="cx-row"><span class="cx-lbl">Units</span>${sel("pref-units", prefs.units || "px", UNIT_OPTS, "Units")}</div>
      <label class="cx-switch"><input type="checkbox" data-k="pref-strokes"${prefs.scaleStrokes ? " checked" : ""}><i></i><span>Scale strokes with objects</span></label>
      ${innerWidth >= 900 ? `<label class="cx-switch"><input type="checkbox" data-k="pref-engine"${prefs.engine !== false ? " checked" : ""}><i></i><span>${tr("Tiled rendering (keeps big files fast)")}</span></label>
      <label class="cx-switch"><input type="checkbox" data-k="pref-gpu"${prefs.gpu !== false ? " checked" : ""}><i></i><span>${tr("Draw shapes on the graphics chip")}</span></label>` : ""}
      ${[["smart", "Smart guides"], ["pixel", "Snap to whole pixels"], ["names", "Show artboard names"], ["mini", "Show minimap"], ["light", "Light interface"]]
        .map(([f, l]) => `<label class="cx-switch"><input type="checkbox" data-pref-view="${f}"${view[f] ? " checked" : ""}><i></i><span>${l}</span></label>`).join("")}</div>`, [["Done", "close-dialog", true]]);
  }
  dialog.addEventListener("change", e => { const v = e.target.dataset.prefView; if (v) { view[v] = e.target.checked; saveView(); applyViewClasses(); cv.requestRenderAll(); refreshUI(); } });
  // a theme change made elsewhere (site Settings, another tab, the device switching at night) repaints the editor
  const followSite = () => { const l = siteLight(); if (l === !!view.light) return; view.light = l; applyViewClasses(); cv.requestRenderAll(); refreshUI(); };
  document.addEventListener("ds-pref", e => { if (e.detail && e.detail.name === "theme") followSite(); });
  window.addEventListener("storage", e => { if (!e.key || e.key === "ds-theme") setTimeout(followSite, 0); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", followSite);
  const SHORTCUTS = [
    ["Tools", [["Move", "V"], ["Edit Points", "A"], ["Pen", "P"], ["Pencil", "N"], ["Brush", "B"], ["Text", "T"], ["Line", "\\"], ["Rectangle", "M"], ["Ellipse", "L"],
      ["Rotate", "R"], ["Scale", "S"], ["Eyedropper", "I"], ["Gradient", "G"], ["Artboard", "shift+O"], ["Hand", "H / Space"], ["Zoom", "Z"]]],
    ["Edit", [["Command palette", "mod+K"], ["Undo / Redo", "mod+Z / mod+shift+Z"], ["Copy / Cut / Paste", "mod+C / X / V"], ["Paste in Place", "mod+shift+V"], ["Paste in Front / Back", "mod+F / mod+B"], ["Duplicate, or Transform Again", "mod+D"], ["Transform Each", "mod+alt+shift+D"], ["Create Outlines", "mod+shift+O"], ["Delete", "Del"], ["Nudge", "Arrows (Shift ×10)"], ["Copy while dragging", "Alt + drag"]]],
    ["Object", [["Group / Ungroup", "mod+G / mod+shift+G"], ["Clipping mask / Release", "mod+7 / mod+alt+7"], ["Bring Forward / Back", "mod+] / mod+["], ["To Front / Back", "mod+shift+] / ["], ["Lock / Unlock All", "mod+2 / mod+alt+2"], ["Hide / Show All", "mod+3 / mod+alt+3"], ["Flip", "shift+H / shift+V"]]],
    ["Paint", [["Default fill and stroke", "D"], ["Switch fill and stroke", "X"], ["Swap fill and stroke", "shift+X"], ["None", "/"]]],
    ["View", [["Zoom In / Out", "mod+= / mod+-"], ["Zoom to Fit / Artboard / Selection", "shift+1 / 2 / 3"], ["Actual Size", "mod+1"], ["Preview", "mod+enter"], ["Hide Interface", "mod+\\"], ["Rulers", "shift+R"], ["Smart Guides", "mod+U"], ["Grid", "mod+'"]]]
  ];
  function shortcutsDialog() {
    openDialog("Keyboard Shortcuts", `<div class="cx-keys">${SHORTCUTS.map(([g, rows]) => `<section><h4>${g}</h4>${rows.map(([l, k]) => `<div><span>${l}</span><kbd>${keyLabel(k)}</kbd></div>`).join("")}</section>`).join("")}</div>`, [["Done", "close-dialog", true]], "is-wide");
  }

  /* =====================================================================
     Stroke and type: stroke alignment, arrowheads, point and area text, text wrap,
     global swatches and units
     ===================================================================== */
  // --- Stroke alignment: inside and outside are drawn by clipping to the shape (Fabric only strokes the centre line)
  const STROKE_KEYS = ["strokeAlign", "arrowStart", "arrowEnd"];
  [F.Object, F.Rect, F.Ellipse, F.Circle, F.Triangle, F.Polygon, F.Polyline, F.Path, F.Line].forEach(C => {
    if (C && C.prototype.cacheProperties) C.prototype.cacheProperties = C.prototype.cacheProperties.concat(STROKE_KEYS);
  });
  const hasArrows = o => (o.arrowStart && o.arrowStart !== "none") || (o.arrowEnd && o.arrowEnd !== "none");
  const arrowSize = o => Math.max(o.strokeWidth * 4, 10);
  {
    const rs = F.Object.prototype._renderStroke;
    F.Object.prototype._renderStroke = function (ctx) {
      const al = this.strokeAlign;
      if (!al || al === "center" || !this.stroke || !this.strokeWidth || isText(this) || isOpenPath(this)) return rs.call(this, ctx);
      ctx.save();
      if (al === "outside") { ctx.rect(-1e6, -1e6, 2e6, 2e6); ctx.clip("evenodd"); } else ctx.clip();
      const w = this.strokeWidth; this.strokeWidth = w * 2; rs.call(this, ctx); this.strokeWidth = w;
      ctx.restore();
    };
    // the box (and the cache canvas) grows to hold an outside stroke or arrowheads
    const fd = F.Object.prototype._finalizeDimensions;
    F.Object.prototype._finalizeDimensions = function (x, y) {
      const d = fd.call(this, x, y);
      let pad = 0;
      if (this.strokeAlign && this.strokeAlign !== "center" && this.stroke && this.strokeWidth && !isText(this) && !isOpenPath(this)) pad = this.strokeAlign === "outside" ? this.strokeWidth : -this.strokeWidth;
      else if (this.stroke && this.strokeWidth && hasArrows(this) && isOpenPath(this)) pad = arrowSize(this) * 1.4;
      if (!pad) return d;
      return this.strokeUniform ? { x: d.x + pad, y: d.y + pad } : { x: d.x + pad * Math.abs(this.scaleX), y: d.y + pad * Math.abs(this.scaleY) };
    };
  }
  // --- Arrowheads on open paths and lines
  const unit2 = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
  function arrowEnds(o) {
    if (o.type === "line") {
      const p = o.calcLinePoints();
      return { s: { x: p.x1, y: p.y1, u: unit2(p.x1 - p.x2, p.y1 - p.y2) }, e: { x: p.x2, y: p.y2, u: unit2(p.x2 - p.x1, p.y2 - p.y1) } };
    }
    if (o.type !== "path") return null;
    const ox = o.pathOffset.x, oy = o.pathOffset.y;
    if (o.anchors && o.anchors.length > 1) {
      const an = o.anchors, a = an[0], b = an[1], z = an[an.length - 1], y = an[an.length - 2];
      const us = a.ox || a.oy ? unit2(-a.ox, -a.oy) : unit2(a.x - b.x, a.y - b.y), ue = z.ix || z.iy ? unit2(-z.ix, -z.iy) : unit2(z.x - y.x, z.y - y.y);
      return { s: { x: a.x - ox, y: a.y - oy, u: us }, e: { x: z.x - ox, y: z.y - oy, u: ue } };
    }
    const cmds = o.path; if (!cmds || cmds.length < 2) return null;
    const endOf = c => [c[c.length - 2], c[c.length - 1]];
    const [sx, sy] = endOf(cmds[0]), n1 = cmds[1], [nx, ny] = n1.length > 3 ? [n1[1], n1[2]] : endOf(n1);
    const last = cmds[cmds.length - 1][0] === "Z" ? cmds[cmds.length - 2] : cmds[cmds.length - 1];
    const [ex, ey] = endOf(last), prevEnd = endOf(cmds[cmds.indexOf(last) - 1] || cmds[0]);
    const [px, py] = last[0] === "C" ? [last[3], last[4]] : last[0] === "Q" ? [last[1], last[2]] : prevEnd;
    return { s: { x: sx - ox, y: sy - oy, u: unit2(sx - nx, sy - ny) }, e: { x: ex - ox, y: ey - oy, u: unit2(ex - px, ey - py) } };
  }
  function drawArrow(ctx, kind, p, u, w, col) {
    const L = Math.max(w * 4, 10), n = { x: -u.y, y: u.x };
    ctx.beginPath();
    if (kind === "arrow") {
      ctx.moveTo(p.x - u.x * L + n.x * L * .62, p.y - u.y * L + n.y * L * .62); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x - u.x * L - n.x * L * .62, p.y - u.y * L - n.y * L * .62);
      ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = col; ctx.setLineDash([]); ctx.stroke(); return;
    }
    if (kind === "triangle") { const t = { x: p.x + u.x * w * .5, y: p.y + u.y * w * .5 }; ctx.moveTo(t.x, t.y); ctx.lineTo(t.x - u.x * L + n.x * L * .5, t.y - u.y * L + n.y * L * .5); ctx.lineTo(t.x - u.x * L - n.x * L * .5, t.y - u.y * L - n.y * L * .5); ctx.closePath(); }
    else if (kind === "circle") ctx.arc(p.x, p.y, Math.max(w * 1.6, 4), 0, Math.PI * 2);
    else if (kind === "bar") { const h = Math.max(w * 2.4, 6), t = w * .5; ctx.moveTo(p.x + n.x * h - u.x * t, p.y + n.y * h - u.y * t); ctx.lineTo(p.x - n.x * h - u.x * t, p.y - n.y * h - u.y * t); ctx.lineTo(p.x - n.x * h + u.x * t, p.y - n.y * h + u.y * t); ctx.lineTo(p.x + n.x * h + u.x * t, p.y + n.y * h + u.y * t); ctx.closePath(); }
    else return;
    ctx.fillStyle = col; ctx.fill();
  }
  [F.Path, F.Line].forEach(C => {
    const r = C.prototype._render;
    C.prototype._render = function (ctx) {
      r.call(this, ctx);
      if (!this.stroke || !this.strokeWidth || !hasArrows(this) || !isOpenPath(this)) return;
      const ends = arrowEnds(this); if (!ends) return;
      const col = typeof this.stroke === "string" ? this.stroke : (this.stroke.colorStops && this.stroke.colorStops[0] ? this.stroke.colorStops[0].color : "#000");
      ctx.save();
      let k = { x: 1, y: 1 };
      if (this.strokeUniform) { k = { x: this.scaleX, y: this.scaleY }; ctx.scale(1 / this.scaleX, 1 / this.scaleY); }
      const at = q => ({ x: q.x * k.x, y: q.y * k.y }), dir = q => unit2(q.u.x * k.x, q.u.y * k.y);
      if (this.arrowStart && this.arrowStart !== "none") drawArrow(ctx, this.arrowStart, at(ends.s), dir(ends.s), this.strokeWidth, col);
      if (this.arrowEnd && this.arrowEnd !== "none") drawArrow(ctx, this.arrowEnd, at(ends.e), dir(ends.e), this.strokeWidth, col);
      ctx.restore();
    };
  });
  // keep a shape where it is when its box grows or shrinks (outside stroke, arrowheads)
  const keepCentre = (o, fn) => { const c = o.getCenterPoint(); fn(); o.setPositionByOrigin(c, "center", "center"); o.dirty = true; o.setCoords(); };

  // --- Point text and area text
  function convertText(toArea) {
    const list = cv.getObjects().filter(o => active().includes(o) && isText(o) && !o.path && (toArea ? o.type === "i-text" : o.type === "textbox"));
    if (!list.length) { toast(tr(toArea ? "Select point text to turn into area text." : "Select area text to turn into point text.")); return; }
    if (!toArea && list.some(threaded)) threadRemove(list);
    cv.discardActiveObject();
    const made = [];
    hist.busy++;
    list.forEach(o => {
      if (o.isEditing) o.exitEditing();
      const props = o.toObject(PROPS);
      ["type", "version", "width", "height", "minWidth", "splitByGrapheme", "dynamicMinWidth", "tid", "tnext", "frameH", "tsep", "tover"].forEach(x => delete props[x]);
      const fs = o.fontSize * o.scaleY, b = o.getBoundingRect(true, true);
      Object.assign(props, { fontSize: fs, scaleX: 1, scaleY: 1 });
      const n = toArea ? new F.Textbox(o.text, Object.assign(props, { width: Math.ceil(o.getScaledWidth()) + 2 })) : new F.IText(o.text, props);
      n.setPositionByOrigin(o.getCenterPoint(), "center", "center");
      const i = cv.getObjects().indexOf(o);
      cv.remove(o); applyToolState(n); cv.insertAt(n, i); made.push(n);
      if (!b) return;
    });
    hist.busy--;
    reselect(made); note(toArea ? "Area Type" : "Point Type"); changed(); refreshUI();
  }

  // --- Text wrap: area text flows around objects above it that have Text Wrap on
  const wrapObstacles = t => {
    if (!t.canvas || t.angle) return [];
    const all = t.canvas.getObjects(), i = all.indexOf(t);
    return i < 0 ? [] : all.slice(i + 1).filter(o => o.textWrap && o.visible !== false);
  };
  {
    const wrapText = F.Textbox.prototype._wrapText, lineLeft = F.Textbox.prototype._getLineLeftOffset;
    F.Textbox.prototype._wrapText = function (lines, desiredWidth) {
      const obs = wrapObstacles(this);
      this.__bands = null;
      if (!obs.length) return wrapText.call(this, lines, desiredWidth);
      const lh = this.fontSize * this.lineHeight * this._fontSizeMult, x0 = this.left, y0 = this.top;
      const rects = obs.map(o => { const r = o.getBoundingRect(true, true), g = o.wrapOffset ?? 12; return { l: r.left - g - x0, r: r.left + r.width + g - x0, t: r.top - g - y0, b: r.top + r.height + g - y0 }; });
      const minW = this.fontSize * 1.5;
      this.__bands = vl => {
        const top = vl * lh, bot = top + lh;
        let free = [[0, desiredWidth]];
        rects.forEach(r => {
          if (r.b <= top || r.t >= bot) return;
          free = free.flatMap(([a, b]) => { const out = []; if (r.l > a) out.push([a, Math.min(b, r.l)]); if (r.r < b) out.push([Math.max(a, r.r), b]); return out.filter(([p, q]) => q - p > 0); });
        });
        const best = free.reduce((m, s) => (s[1] - s[0] > m[1] - m[0] ? s : m), [0, 0]);
        return best[1] - best[0] < minW ? null : { x: best[0], w: best[1] - best[0] };
      };
      this.__vl = 0; this.__indent = []; this.__bandW = [];
      this.isWrapping = true;
      let out = [];
      for (let i = 0; i < lines.length; i++) out = out.concat(this._wrapLineAround(lines[i], i));
      this.isWrapping = false;
      return out;
    };
    F.Textbox.prototype._wrapLineAround = function (_line, lineIndex) {
      const gs = F.util.string.graphemeSplit, out = [], words = this.splitByGrapheme ? gs(_line) : _line.split(this._wordJoiners), infix = this.splitByGrapheme ? "" : " ", add = this._getWidthOfCharSpacing();
      const next = () => { let b = this.__bands(this.__vl), guard = 0; while (!b && guard++ < 400) { out.push([]); this.__indent[this.__vl] = 0; this.__bandW[this.__vl] = this.width; this.__vl++; b = this.__bands(this.__vl); } return b || { x: 0, w: this.width }; };
      let band = next(), line = [], lw = 0, offset = 0, infixW = 0, started = true;
      if (!words.length) words.push([]);
      const push = () => { out.push(line); this.__indent[this.__vl] = band.x; this.__bandW[this.__vl] = band.w; this.__vl++; };
      for (let i = 0; i < words.length; i++) {
        const word = this.splitByGrapheme ? words[i] : gs(words[i]);
        const ww = this._measureWord(word, lineIndex, offset);
        if (ww - add > this.dynamicMinWidth) this.dynamicMinWidth = ww - add;
        offset += word.length;
        lw += infixW + ww - add;
        if (lw > band.w && !started) { push(); line = []; band = next(); lw = ww; started = true; } else lw += add;
        if (!started && !this.splitByGrapheme) line.push(infix);
        line = line.concat(word);
        infixW = this.splitByGrapheme ? 0 : this._measureWord([infix], lineIndex, offset);
        offset++; started = false;
      }
      push();
      return out;
    };
    F.Textbox.prototype._getLineLeftOffset = function (i) {
      if (!this.__bands || this.__indent[i] == null) return lineLeft.call(this, i);
      const x = this.__indent[i], w = this.__bandW[i], lw = this.getLineWidth(i), al = this.textAlign;
      return al === "center" || al === "justify-center" ? x + (w - lw) / 2 : al === "right" || al === "justify-right" ? x + w - lw : x;
    };
  }
  let wrapRaf = 0;
  const rewrap = () => {
    cancelAnimationFrame(wrapRaf);
    wrapRaf = requestAnimationFrame(() => {
      const anyWrap = cv.getObjects().some(o => o.textWrap);
      cv.getObjects().forEach(t => { if (t.type === "textbox" && (anyWrap || t.__bands)) { t.initDimensions(); t.setCoords(); t.dirty = true; } });
      cv.requestRenderAll();
    });
  };
  cv.on({ "object:moving": rewrap, "object:scaling": rewrap, "object:modified": rewrap, "object:removed": rewrap, "object:added": e => { if (e.target && e.target.textWrap) rewrap(); } });
  function setWrap(on) {
    const list = active().filter(o => !isText(o));
    if (!list.length) { toast(tr("Select a shape or picture to wrap text around.")); return; }
    list.forEach(o => { o.textWrap = on; if (on && o.wrapOffset == null) o.wrapOffset = 12; });
    rewrap(); note(on ? "Make Text Wrap" : "Release Text Wrap"); changed(); refreshUI();
    if (on && !cv.getObjects().some(o => o.type === "textbox" && cv.getObjects().indexOf(o) < cv.getObjects().indexOf(list[0]))) toast(tr("Text wrap is on. Area text below this object flows around it."));
  }

  // --- Global swatches: change the swatch and everything painted with it changes too
  doc.swatches = doc.swatches || [];
  const swatchById = id => doc.swatches.find(s => s.id === id);
  function addSwatch() {
    const c = active().length ? firstOf(paint.focus) : paint[paint.focus];
    if (!c || isGrad(c)) { toast(tr("Pick a solid colour first.")); return; }
    const sw = { id: "s" + Date.now().toString(36), name: tr("Swatch") + " " + (doc.swatches.length + 1), c: toHex(c) || c };
    doc.swatches.push(sw);
    active().forEach(o => { if (!isGrad(o[paint.focus])) o[paint.focus + "Sw"] = sw.id; });
    note("New Swatch"); changed(); refreshUI();
    toast(tr("Saved as a global swatch. Edit it and everything using it changes."));
  }
  function useSwatch(id) {
    const sw = swatchById(id); if (!sw) return;
    swLink = id; setPaint(paint.focus, sw.c); swLink = null;
    refreshUI();
  }
  function swatchesDialog() {
    openDialog("Global Swatches", doc.swatches.length ? `<div class="cx-form cx-gsws">${doc.swatches.map(s => `<div class="cx-gsw-row">${swatchIn("gsw-" + s.id, s.c)}<input class="cx-text" data-gswname="${s.id}" value="${esc(s.name)}" aria-label="Swatch name" spellcheck="false"><button type="button" class="cx-ib" data-act="gsw-del:${s.id}" aria-label="Delete swatch" data-tip="Delete">${ui("trash")}</button></div>`).join("")}
      <p class="cx-note">Change a colour here and every shape painted with that swatch changes with it.</p></div>`
      : `<p class="cx-note">No global swatches yet. Select something, open its fill or stroke swatches and tap +.</p>`, [["Done", "close-dialog", true]]);
  }
  function setSwatchColour(id, c) {
    const sw = swatchById(id); if (!sw) return;
    sw.c = c;
    flat(cv.getObjects()).forEach(o => { if (o.fillSw === id) o.set("fill", c); if (o.strokeSw === id) o.set("stroke", c); o.dirty = true; });
    cv.getObjects().forEach(o => { o.dirty = true; });
    cv.requestRenderAll();
  }
  dialog.addEventListener("input", e => {
    const k = e.target.dataset.k;
    if (k && k.startsWith("gsw-")) { setSwatchColour(k.slice(4), e.target.value); }
    if (e.target.dataset.gswname) { const sw = swatchById(e.target.dataset.gswname); if (sw) sw.name = e.target.value; }
  });
  dialog.addEventListener("change", e => { if ((e.target.dataset.k || "").startsWith("gsw-") || e.target.dataset.gswname) { note("Edit Swatch"); changed(); } });
  const gswRow = () => `<div class="cx-pop-title">${tr("Global swatches")}</div><div class="cx-swatches">${doc.swatches.map(s => `<button type="button" class="is-global" style="--c:${s.c}" data-gsw="${s.id}" aria-label="${esc(s.name)}" data-tip="${esc(s.name)}"></button>`).join("")}<button type="button" class="is-add" data-act="sw-add" aria-label="Save as global swatch" data-tip="Save as global swatch">${ui("plus")}</button></div>
    ${doc.swatches.length ? `<button type="button" class="cx-poplink" data-act="sw-edit">${tr("Edit global swatches")}</button>` : ""}`;

  // --- Units: show sizes in px, pt, mm, cm or inches (72 per inch, like Illustrator)

  function g2Act(name, arg) {
    switch (name) {
      case "thread-make": threadMake(); return true;
      case "thread-add": threadAdd(); return true;
      case "thread-release": threadRelease(); return true;
      case "thread-remove": threadRemove(); return true;
      case "area-type": convertText(true); return true;
      case "point-type": convertText(false); return true;
      case "wrap-make": setWrap(true); return true;
      case "wrap-release": setWrap(false); return true;
      case "sw-add": closePop(); addSwatch(); return true;
      case "sw-edit": closePop(); swatchesDialog(); return true;
      case "gsw-del": {
        doc.swatches = doc.swatches.filter(s => s.id !== arg);
        flat(cv.getObjects()).forEach(o => { if (o.fillSw === arg) o.fillSw = null; if (o.strokeSw === arg) o.strokeSw = null; });
        note("Delete Swatch"); changed(); swatchesDialog(); return true;
      }
      case "units": prefs.units = arg; saveView(); drawRulers(); refreshUI(); return true;
      default: return false;
    }
  }

  /* =====================================================================
     Effects: warp, distort, round corners, glows, feather, pattern fills and symbols
     ===================================================================== */
  // --- Path effects run on paper.js copies; the dialog previews live and Cancel puts the originals back
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pathsOf = item => (item.children ? item.children.slice() : [item]).filter(c => c.segments && c.segments.length > 1);
  const fxEach = (item, fn) => {
    const out = pathsOf(item).map(p => { const q = fn(p); return q; }).filter(Boolean);
    return out.length === 1 ? out[0] : new window.paper.CompoundPath({ children: out, insert: false });
  };
  const fxP = (x, y) => new window.paper.Point(x, y);
  const newPath = (segs, closed) => new window.paper.Path({ segments: segs, closed, insert: false });
  // points spaced along a path, with their normals
  function along(p, n) {
    const L = p.length, out = [], cnt = Math.max(2, Math.round(n));
    for (let i = 0; i < (p.closed ? cnt : cnt + 1); i++) {
      const off = Math.min(L, (L * i) / cnt), loc = p.getLocationAt(off) || p.getLocationAt(Math.max(0, off - .01));
      if (loc) out.push({ pt: loc.point, n: loc.normal });
    }
    return out;
  }
  const FX = {
    "round-corners": {
      title: "Round Corners", fields: [["r", "Radius", 20, { unit: "px", min: 0 }]],
      run: (item, v) => fxEach(item, p => {
        const segs = p.segments, n = segs.length, out = [];
        segs.forEach((s, i) => {
          const edge = !p.closed && (i === 0 || i === n - 1);
          if (edge || !s.handleIn.isZero() || !s.handleOut.isZero()) { out.push(new window.paper.Segment(s.point, s.handleIn, s.handleOut)); return; }
          const a = segs[(i - 1 + n) % n].point.subtract(s.point), b = segs[(i + 1) % n].point.subtract(s.point);
          const la = a.length, lb = b.length; if (!la || !lb) { out.push(new window.paper.Segment(s.point)); return; }
          const th = Math.acos(Math.max(-1, Math.min(1, a.normalize().dot(b.normalize()))));
          if (th > Math.PI - .01 || th < .01) { out.push(new window.paper.Segment(s.point)); return; }
          const t = Math.min(v.r / Math.tan(th / 2), la / 2, lb / 2), rr = t * Math.tan(th / 2), h = (4 / 3) * Math.tan((Math.PI - th) / 4) * rr;
          out.push(new window.paper.Segment(s.point.add(a.normalize(t)), null, a.normalize(-h)));
          out.push(new window.paper.Segment(s.point.add(b.normalize(t)), b.normalize(-h), null));
        });
        return newPath(out, p.closed);
      })
    },
    "pucker": {
      title: "Pucker & Bloat", fields: [["amt", "Amount (pucker − / bloat +)", 40, { unit: "%", min: -200, max: 200, d: 0 }]],
      run: (item, v) => {
        const c = item.bounds.center, k = -v.amt / 100;
        return fxEach(item, p => {
          const segs = p.segments.map(s => s.point), n = segs.length, out = segs.map(pt => new window.paper.Segment(pt));
          for (let i = 0; i < (p.closed ? n : n - 1); i++) {
            const A = segs[i], B = segs[(i + 1) % n];
            out[i].handleOut = c.subtract(A).multiply(k);
            out[(i + 1) % n].handleIn = c.subtract(B).multiply(k);
          }
          return newPath(out, p.closed);
        });
      }
    },
    "zigzag": {
      title: "Zig Zag", fields: [["size", "Size", 10, { unit: "px", min: 0 }], ["ridges", "Ridges per segment", 6, { min: 0, max: 100, d: 0 }], ["smooth", "Points", "corner", [["corner", "Corner"], ["smooth", "Smooth"]]]],
      run: (item, v) => fxEach(item, p => {
        const pts = [];
        p.curves.forEach(cu => {
          const r = Math.max(1, Math.round(v.ridges) + 1);
          for (let i = 0; i < r; i++) { const loc = cu.getLocationAt(cu.length * i / r); if (loc) pts.push({ pt: loc.point, n: loc.normal }); }
        });
        if (!p.closed) { const e = p.getLocationAt(p.length); if (e) pts.push({ pt: e.point, n: e.normal }); }
        const q = newPath(pts.map((x, i) => x.pt.add(x.n.multiply(i % 2 ? v.size : -v.size))), p.closed);
        if (v.smooth === "smooth") q.smooth({ type: "catmull-rom" });
        return q;
      })
    },
    "roughen": {
      title: "Roughen", fields: [["size", "Size", 6, { unit: "px", min: 0 }], ["detail", "Detail (per 100 px)", 12, { min: 1, max: 100, d: 0 }], ["smooth", "Points", "corner", [["corner", "Corner"], ["smooth", "Smooth"]]], ["seed", "Variation", 1, { min: 1, max: 999, d: 0 }]],
      run: (item, v) => {
        const r = rng(Math.round(v.seed) * 7919);
        return fxEach(item, p => {
          const pts = along(p, p.length / 100 * v.detail);
          const q = newPath(pts.map(x => x.pt.add(x.n.multiply((r() * 2 - 1) * v.size)).add(fxP((r() * 2 - 1) * v.size * .35, (r() * 2 - 1) * v.size * .35))), p.closed);
          if (v.smooth === "smooth") q.smooth({ type: "catmull-rom" });
          return q;
        });
      }
    },
    "warp": {
      title: "Warp", fields: [["style", "Style", "arc", [["arc", "Arc"], ["arc-lower", "Arc Lower"], ["arc-upper", "Arc Upper"], ["bulge", "Bulge"], ["flag", "Flag"], ["wave", "Wave"], ["rise", "Rise"], ["squeeze", "Squeeze"], ["inflate", "Inflate"], ["twist", "Twist"]]],
        ["bend", "Bend", 50, { unit: "%", min: -100, max: 100, d: 0 }], ["dir", "Direction", "h", [["h", "Horizontal"], ["v", "Vertical"]]]],
      run: (item, v) => {
        const b = item.bounds, cx = b.center.x, cy = b.center.y, vert = v.dir === "v";
        const W = vert ? b.height : b.width, H = vert ? b.width : b.height, k = v.bend / 100;
        const map = pt => {
          let x = (vert ? pt.y - cy : pt.x - cx), y = (vert ? -(pt.x - cx) : pt.y - cy);
          const u = W ? x / (W / 2) : 0, w = H ? y / (H / 2) : 0, uu = 1 - Math.min(1, u * u);
          switch (v.style) {
            case "arc": y -= k * uu * H * .5; break;
            case "arc-lower": y -= k * uu * H * .5 * (w + 1) / 2; break;
            case "arc-upper": y -= k * uu * H * .5 * (1 - w) / 2; break;
            case "bulge": y += k * uu * w * H * .5; break;
            case "flag": y += k * Math.sin(u * Math.PI) * H * .25; break;
            case "wave": y += k * Math.sin(u * Math.PI) * H * .25 * w; break;
            case "rise": y -= k * ((u + 1) / 2) ** 2 * H * .5 - k * H * .25; break;
            case "squeeze": x -= k * u * W * .25 * (1 - Math.min(1, w * w)); break;
            case "inflate": x += k * u * (1 - Math.min(1, w * w)) * W * .2; y += k * w * uu * H * .2; break;
            case "twist": { const r = Math.min(1, Math.hypot(u, w) / 1.414), a = k * Math.PI * .75 * (1 - r), c = Math.cos(a), s = Math.sin(a); const nx = x * c - y * s, ny = x * s + y * c; x = nx; y = ny; break; }
          }
          return vert ? fxP(cx - y, cy + x) : fxP(cx + x, cy + y);
        };
        const tol = Math.max(b.width, b.height) / 600, step = Math.max(b.width, b.height) / 90;
        return fxEach(item, p => {
          // points all along every edge (straight edges too), so the whole outline bends
          const pts = [];
          p.curves.forEach(cu => { const n = Math.max(2, Math.ceil(cu.length / step)); for (let i = 0; i < n; i++) { const loc = cu.getLocationAt(cu.length * i / n); if (loc) pts.push(loc.point); } });
          if (!p.closed) pts.push(p.lastSegment.point);
          const r = newPath(pts.map(map), p.closed);
          r.simplify(tol);
          return r;
        });
      }
    }
  };
  const fxField = (key, [k, label, def, o]) => {
    const val = (fxPrefs[key] || {})[k] ?? def;
    return Array.isArray(o) ? `<div class="cx-row"><span class="cx-lbl">${tr(label)}</span>${sel("fx-" + k, val, o, label)}</div>`
      : num("fx-" + k, val, Object.assign({ label: tr(label), wide: true }, o));
  };
  const fxPrefs = {};
  const fxVals = key => {
    const v = {};
    FX[key].fields.forEach(([k, , def, o]) => { const el = $(`[data-k="fx-${k}"]`, dialog); v[k] = el ? (Array.isArray(o) ? el.value : +el.value) : def; if (!Array.isArray(o) && isNaN(v[k])) v[k] = def; });
    return v;
  };
  async function fxOpen(key, preset) {
    let list = cv.getObjects().filter(o => active().includes(o));
    if (list.some(isText)) {
      if (!(await ask(tr("Create outlines?"), tr("The text becomes shapes first, so the words can't be edited after this."), tr("Create Outlines")))) return;
      await createOutlines(); list = cv.getObjects().filter(o => active().includes(o));
    }
    list = list.filter(editable);
    if (!list.length) { toast(tr("Select a shape or path. Groups need ungrouping first.")); return; }
    try { await ensurePaper(); } catch (e) { toast(tr("Couldn't load the shape tools. Check your connection.")); return; }
    if (preset) fxPrefs[key] = Object.assign({}, fxPrefs[key], preset);
    fxLive = { key, orig: list.map(o => ({ o, i: cv.getObjects().indexOf(o) })), made: [] };
    openDialog(tr(FX[key].title), `<div class="cx-form">${FX[key].fields.map(f => fxField(key, f)).join("")}<p class="cx-note">${tr("The preview updates as you change the numbers.")}</p></div>`, [["Cancel", "fx-cancel"], ["OK", "fx-ok", true]], "is-fx");
    fxPreview();
  }
  function fxPreview() {
    if (!fxLive) return;
    const { key, orig } = fxLive, v = fxVals(key);
    fxPrefs[key] = v;
    hist.busy++;
    fxLive.made.forEach(x => cv.remove(x)); fxLive.made = [];
    orig.forEach(({ o, i }) => {
      if (cv.getObjects().includes(o)) cv.remove(o);
      let res = null;
      try { const item = paperOf(o); res = item && FX[key].run(item, v, o); } catch (e) { res = null; }
      const objs = res ? fromPaper(res, styleOf(o), o.name || typeName(o)) : [];
      if (!objs.length) { cv.insertAt(o, Math.min(i, cv.getObjects().length)); fxLive.made.push(o); return; }
      objs.forEach((x, k) => { ["strokeAlign", "innerGlow", "outerGlow", "feather", "textWrap", "wrapOffset", "fillSw", "strokeSw", "shadow", "globalCompositeOperation"].forEach(p => { if (o[p] != null) x[p] = o[p]; }); applyToolState(x); cv.insertAt(x, Math.min(i + k, cv.getObjects().length)); fxLive.made.push(x); });
    });
    window.paper.project.clear();
    hist.busy--;
    cv.requestRenderAll();
  }
  function fxCancel() {
    if (!fxLive) return;
    const st = fxLive; fxLive = null;
    hist.busy++;
    st.made.forEach(x => cv.remove(x));
    st.orig.forEach(({ o, i }) => { if (!cv.getObjects().includes(o)) cv.insertAt(o, Math.min(i, cv.getObjects().length)); });
    hist.busy--;
    reselect(st.orig.map(x => x.o)); cv.requestRenderAll();
  }
  function fxOk() {
    if (!fxLive) return;
    fxPreview();
    const st = fxLive; fxLive = null;
    closeDialog();
    reselect(st.made); note(FX[st.key].title); changed(); refreshUI();
  }
  dialog.addEventListener("input", e => { if (fxLive && (e.target.dataset.k || "").startsWith("fx-")) fxPreview(); });
  dialog.addEventListener("change", e => { if (fxLive && (e.target.dataset.k || "").startsWith("fx-")) fxPreview(); });

  // --- Glows and feather are drawn live, so they stay editable
  ["innerGlow", "outerGlow", "feather"].forEach(k => { [F.Object, F.Rect, F.Ellipse, F.Circle, F.Triangle, F.Polygon, F.Polyline, F.Path, F.Group, F.Image, F.Text, F.IText, F.Textbox].forEach(C => { if (C && C.prototype.cacheProperties && !C.prototype.cacheProperties.includes(k)) C.prototype.cacheProperties = C.prototype.cacheProperties.concat(k); }); });
  const devScale = ctx => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) || 1; };
  const canFilter = (() => { try { return "filter" in document.createElement("canvas").getContext("2d"); } catch (e) { return false; } })();
  {
    const paintOrder = F.Object.prototype._renderPaintInOrder;
    F.Object.prototype._renderPaintInOrder = function (ctx) {
      paintOrder.call(this, ctx);
      const g = this.innerGlow; if (!g || !g.b) return;
      ctx.save();
      ctx.clip(this.fillRule === "evenodd" ? "evenodd" : "nonzero");
      const s = devScale(ctx);
      ctx.strokeStyle = g.c || "#ffffff"; ctx.globalAlpha *= g.a ?? .8; ctx.lineJoin = "round"; ctx.setLineDash([]);
      if (canFilter) { ctx.filter = `blur(${(g.b * s) / 2.2}px)`; ctx.lineWidth = g.b * 1.6; ctx.stroke(); }
      else { ctx.shadowColor = g.c || "#ffffff"; ctx.shadowBlur = g.b * s; ctx.lineWidth = Math.max(1, g.b * .25); ctx.stroke(); }
      ctx.restore();
    };
    const drawObj = F.Object.prototype.drawObject, drawCache = F.Object.prototype.drawCacheOnCanvas;
    const withFx = function (orig, ctx, forClipping, extra) {
      if (forClipping) return orig.call(this, ctx, forClipping, extra);
      const og = this.outerGlow, f = this.feather;
      if (og && og.b) {
        ctx.save();
        const s = devScale(ctx) / (this.canvas && this.canvas.getRetinaScaling ? 1 : 1);
        ctx.shadowColor = new F.Color(og.c || "#ffd400").setAlpha(og.a ?? .9).toRgba(); ctx.shadowBlur = og.b * s; ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
        if (f && canFilter) ctx.filter = `blur(${(f * s) / 2}px)`;
        orig.call(this, ctx, forClipping, extra);
        ctx.restore();
      }
      if (f && canFilter) { ctx.save(); ctx.filter = `blur(${(f * devScale(ctx)) / 2}px)`; orig.call(this, ctx, forClipping, extra); ctx.restore(); return; }
      return orig.call(this, ctx, forClipping, extra);
    };
    F.Object.prototype.drawObject = function (ctx, forClipping) { return withFx.call(this, drawObj, ctx, forClipping); };
    F.Object.prototype.drawCacheOnCanvas = function (ctx) { return withFx.call(this, drawCache, ctx, false); };
    // a soft edge needs room around the cached picture
    const cacheDims = F.Object.prototype._getCacheCanvasDimensions;
    F.Object.prototype._getCacheCanvasDimensions = function () {
      const d = cacheDims.call(this);
      if (!this.feather) return d;
      const pad = this.feather * 3;
      return Object.assign({}, d, { width: d.width + pad * d.zoomX, height: d.height + pad * d.zoomY });
    };
  }
  function glowDialog(kind) {
    const list = active(); if (!list.length) { toast(tr("Select something first.")); return; }
    const o = list[0], g = kind === "feather" ? null : o[kind] || { c: kind === "innerGlow" ? "#ffffff" : "#ffd400", b: kind === "innerGlow" ? 16 : 24, a: kind === "innerGlow" ? .65 : .9 };
    const title = kind === "innerGlow" ? "Inner Glow" : kind === "outerGlow" ? "Outer Glow" : "Feather";
    fxGlow = { kind, list, before: list.map(x => x[kind] ? Object.assign({}, x[kind]) : x[kind]) };
    openDialog(tr(title), kind === "feather"
      ? `<div class="cx-form">${num("gl-b", o.feather || 12, { label: tr("Feather radius"), unit: "px", min: 0, wide: true, d: 0 })}<p class="cx-note">${tr("Softens the edges. Shows on screen and in PNG and JPG exports.")}</p></div>`
      : `<div class="cx-form"><div class="cx-row"><span class="cx-lbl">${tr("Colour")}</span>${swatchIn("gl-c", g.c)}</div>${num("gl-b", g.b, { label: tr("Blur"), unit: "px", min: 0, wide: true, d: 0 })}${num("gl-a", round((g.a ?? .9) * 100), { label: tr("Opacity"), unit: "%", min: 0, max: 100, wide: true, d: 0 })}<p class="cx-note">${tr("Shows on screen and in PNG and JPG exports.")}</p></div>`,
      [["Remove", "glow-remove"], ["Cancel", "glow-cancel"], ["OK", "glow-ok", true]], "is-fx");
    glowPreview();
  }
  function glowPreview() {
    if (!fxGlow) return;
    const val = k => { const el = $(`[data-k="gl-${k}"]`, dialog); return el ? (el.type === "color" ? pickVal(el) : +el.value) : null; };
    fxGlow.list.forEach(x => {
      if (fxGlow.kind === "feather") x.feather = Math.max(0, val("b") || 0) || null;
      else x[fxGlow.kind] = { c: val("c") || "#ffffff", b: Math.max(0, val("b") || 0), a: clamp((val("a") ?? 90) / 100, 0, 1) };
      x.dirty = true;
    });
    cv.requestRenderAll();
  }
  function glowEnd(how) {
    if (!fxGlow) return;
    const st = fxGlow; fxGlow = null;
    if (how === "cancel") st.list.forEach((x, i) => { x[st.kind] = st.before[i]; x.dirty = true; });
    if (how === "remove") st.list.forEach(x => { x[st.kind] = null; x.dirty = true; });
    closeDialog(); cv.requestRenderAll();
    if (how !== "cancel") { note(st.kind === "feather" ? "Feather" : st.kind === "innerGlow" ? "Inner Glow" : "Outer Glow"); changed(); }
    refreshUI();
  }
  dialog.addEventListener("input", e => { if (fxGlow && (e.target.dataset.k || "").startsWith("gl-")) glowPreview(); });

  // --- Pattern fills: tiles drawn in the fill colour, saved with the design
  const PATTERNS = [
    ["Stripes", (x, s, c) => { x.fillStyle = c; x.fillRect(0, 0, s, s / 2); }],
    ["Diagonal", (x, s, c) => { x.strokeStyle = c; x.lineWidth = s / 5; x.beginPath(); for (let i = -1; i <= 1; i++) { x.moveTo(i * s, s); x.lineTo(i * s + s, 0); } x.stroke(); }],
    ["Dots", (x, s, c) => { x.fillStyle = c; x.beginPath(); x.arc(s / 2, s / 2, s / 5, 0, Math.PI * 2); x.fill(); }],
    ["Grid", (x, s, c) => { x.fillStyle = c; x.fillRect(0, 0, s, s / 10); x.fillRect(0, 0, s / 10, s); }],
    ["Checker", (x, s, c) => { x.fillStyle = c; x.fillRect(0, 0, s / 2, s / 2); x.fillRect(s / 2, s / 2, s / 2, s / 2); }],
    ["Cross-hatch", (x, s, c) => { x.strokeStyle = c; x.lineWidth = s / 9; x.beginPath(); x.moveTo(0, 0); x.lineTo(s, s); x.moveTo(s, 0); x.lineTo(0, s); x.stroke(); }],
    ["Waves", (x, s, c) => { x.strokeStyle = c; x.lineWidth = s / 8; x.beginPath(); x.moveTo(0, s / 2); x.bezierCurveTo(s / 4, s * .15, s / 4, s * .15, s / 2, s / 2); x.bezierCurveTo(s * .75, s * .85, s * .75, s * .85, s, s / 2); x.stroke(); }],
    ["Triangles", (x, s, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(s / 2, s * .15); x.lineTo(s * .88, s * .85); x.lineTo(s * .12, s * .85); x.closePath(); x.fill(); }]
  ];
  const isPattern = c => !!(c && typeof c === "object" && c.source && !c.colorStops);
  const patternUrl = (i, col, bg) => {
    const s = 48, cnv = document.createElement("canvas"); cnv.width = cnv.height = s;
    const x = cnv.getContext("2d"); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, s, s); }
    PATTERNS[i][1](x, s, col); return cnv.toDataURL("image/png");
  };
  function usePattern(i) {
    const cur = firstOf("fill"), col = toHex(isGrad(cur) ? cur.colorStops[0].color : cur) || "#111111";
    F.util.loadImage(patternUrl(i, col === "#ffffff" ? "#111111" : col), img => {
      if (!img) return;
      const pat = new F.Pattern({ source: img, repeat: "repeat", patternTransform: [.5, 0, 0, .5, 0, 0] });
      const was = paint.focus; paint.focus = "fill"; setPaint("fill", pat); paint.focus = was; refreshUI();
    });
  }
  const patRow = () => `<div class="cx-pop-title">${tr("Patterns")}</div><div class="cx-swatches">${upatBtns()}${PATTERNS.map(([n], i) => `<button type="button" class="is-pattern" style="--c:url('${patternUrl(i, "#9aa0a6", "#2a2a2a")}') center/12px" data-pattern="${i}" aria-label="${tr(n)}" data-tip="${tr(n)}"></button>`).join("")}</div>`;


  /* =====================================================================
     Pro drawing: gradient mesh, perspective grid and pattern maker
     ===================================================================== */
  // --- Gradient mesh (freeform): colour points anywhere in a shape, blended smoothly between them
  const MESH_N = 96;
  const rgbOf = h => { h = toHex(h) || "#000000"; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const toLin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
  const fromLin = v => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
  const hexOf = c => "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
  // the blended colour at a point, in linear light so blends don't go muddy
  function meshAt(m, u, v, P) {
    P = P || m.pts.map(p => ({ x: p.x, y: p.y, c: rgbOf(p.c).map(toLin) }));
    const pw = m.smooth || 2.5; let wS = 0, r = 0, g = 0, b = 0;
    for (const p of P) { const d2 = (u - p.x) ** 2 + (v - p.y) ** 2; if (d2 < 1e-10) return p.c; const w = 1 / d2 ** (pw / 2); wS += w; r += w * p.c[0]; g += w * p.c[1]; b += w * p.c[2]; }
    return [r / wS, g / wS, b / wS];
  }
  function meshCanvas(m) {
    const n = MESH_N, cnv = document.createElement("canvas"); cnv.width = cnv.height = n;
    const x = cnv.getContext("2d"), img = x.createImageData(n, n), P = m.pts.map(p => ({ x: p.x, y: p.y, c: rgbOf(p.c).map(toLin) }));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const c = meshAt(m, (i + .5) / n, (j + .5) / n, P), k = (j * n + i) * 4;
      img.data[k] = fromLin(c[0]); img.data[k + 1] = fromLin(c[1]); img.data[k + 2] = fromLin(c[2]); img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0); return cnv;
  }
  const meshOn = o => !!(o && o.mesh && o.mesh.pts && isPattern(o.fill));
  function meshApply(o) {
    o.set("fill", new F.Pattern({ source: meshCanvas(o.mesh), repeat: "no-repeat", patternTransform: [o.width / MESH_N, 0, 0, o.height / MESH_N, 0, 0] }));
    o.set("dirty", true); cv.requestRenderAll();
  }
  const meshable = o => o && !isText(o) && o.type !== "image" && o.type !== "group" && o.type !== "activeSelection" && o.type !== "line";
  var meshEd = null;
  function meshMake() {
    const o = cv.getActiveObject();
    if (!meshable(o)) { toast(tr("Select one shape or path to give it a gradient mesh.")); return; }
    const cur = isGrad(o.fill) ? o.fill.colorStops[0].color : isPattern(o.fill) ? "#4f7cff" : o.fill || "#4f7cff";
    const c = rgbOf(cur), mix = (t, w) => hexOf(c.map(v => Math.round(v + (w - v) * t)));
    o.mesh = { smooth: 2.5, pts: [{ x: .12, y: .12, c: mix(.55, 255) }, { x: .88, y: .14, c: hexOf(c) }, { x: .5, y: .52, c: mix(.2, 255) }, { x: .14, y: .88, c: hexOf(c) }, { x: .88, y: .88, c: mix(.45, 0) }] };
    meshApply(o); meshEd = { o, sel: 2 };
    note("Gradient Mesh"); changed(); refreshUI();
    toast(tr("Drag the points to shape the blend. Click inside the shape to add one."));
  }
  function meshRelease() {
    const o = cv.getActiveObject(); if (!o || !o.mesh) return;
    const first = o.mesh.pts[0]; o.mesh = null; meshEd = null;
    o.set("fill", first ? first.c : "#000000"); o.set("dirty", true);
    cv.requestRenderAll(); note("Release Mesh"); changed(); refreshUI();
  }
  function meshPt(o, p) { return F.util.transformPoint(new F.Point((p.x - .5) * o.width, (p.y - .5) * o.height), o.calcTransformMatrix()); }
  const meshPt0 = (o, p) => F.util.transformPoint(new F.Point((p.x - .5) * o.width, (p.y - .5) * o.height), o.calcTransformMatrix());
  const meshLocal = (o, sp) => { const q = F.util.transformPoint(sp, F.util.invertTransform(o.calcTransformMatrix())); return { x: q.x / o.width + .5, y: q.y / o.height + .5 }; };
  function meshSection(o) {
    const ed = meshEd && meshEd.o === o, m = o.mesh, p = ed ? m.pts[meshEd.sel] : null;
    if (!ed) return `<div class="cx-g2"><button type="button" class="cx-btn" data-act="mesh-edit">${tr("Edit points")}</button><button type="button" class="cx-btn" data-act="mesh-release">${tr("Release")}</button></div>
      <p class="cx-pp-note">${m.pts.length} ${tr("colour points")}</p>`;
    return `<div class="cx-row"><span class="cx-lbl">${tr("Point")} ${p ? meshEd.sel + 1 : "–"} ${tr("of")} ${m.pts.length}</span>${p ? swatchIn("mesh-c", p.c) : ""}</div>
      ${num("mesh-smooth", m.smooth || 2.5, { label: tr("Blend"), min: 1, max: 6, d: 1, step: .5, wide: true })}
      <div class="cx-g2"><button type="button" class="cx-btn" data-act="mesh-del"${p && m.pts.length > 2 ? "" : " disabled"}>${tr("Delete point")}</button><button type="button" class="cx-btn is-blue" data-act="mesh-done">${tr("Done")}</button></div>
      <p class="cx-pp-note">${tr("Click inside the shape to add a point. Drag points to move them.")}</p>`;
  }
  function meshSet(k, v) {
    const o = meshEd && meshEd.o; if (!o) return false;
    if (k === "mesh-c") { const p = o.mesh.pts[meshEd.sel]; if (p) { p.c = toHex(v) || p.c; meshApply(o); } }
    else if (k === "mesh-smooth") { o.mesh.smooth = clamp(+v || 2.5, 1, 6); meshApply(o); }
    else return false;
    note("Gradient Mesh"); changed(); return true;
  }
  var meshDrag = null;
  cv.upperCanvasEl.addEventListener("pointerdown", e => {
    if (!meshEd || e.button !== 0) return;
    const o = meshEd.o;
    if (!cv.getObjects().includes(o) || cv.getActiveObject() !== o) { meshEd = null; return; }
    const r = cv.upperCanvasEl.getBoundingClientRect(), v = cv.viewportTransform;
    const sp = F.util.transformPoint(new F.Point(e.clientX - r.left, e.clientY - r.top), F.util.invertTransform(v)), tol = 9 / v[0];
    let hit = -1;
    o.mesh.pts.forEach((p, i) => { const q = meshPt(o, p); if (Math.abs(q.x - sp.x) < tol && Math.abs(q.y - sp.y) < tol) hit = i; });
    if (hit < 0) {
      const l = meshLocal(o, sp);
      if (l.x < 0 || l.x > 1 || l.y < 0 || l.y > 1 || !o.containsPoint(F.util.transformPoint(sp, v))) { meshEd = null; refreshUI(); cv.requestRenderAll(); return; }
      const c = meshAt(o.mesh, l.x, l.y).map(fromLin);
      o.mesh.pts.push({ x: l.x, y: l.y, c: hexOf(c) }); hit = o.mesh.pts.length - 1; meshApply(o); note("Add Mesh Point"); changed();
    }
    meshEd.sel = hit; meshDrag = { id: e.pointerId };
    e.preventDefault(); e.stopImmediatePropagation();
    try { cv.upperCanvasEl.setPointerCapture(e.pointerId); } catch (er) { /* not capturable */ }
    refreshUI(); cv.requestRenderAll();
  }, true);
  cv.upperCanvasEl.addEventListener("pointermove", e => {
    if (!meshDrag || !meshEd) return;
    e.stopImmediatePropagation();
    const o = meshEd.o, r = cv.upperCanvasEl.getBoundingClientRect(), v = cv.viewportTransform;
    const l = meshLocal(o, F.util.transformPoint(new F.Point(e.clientX - r.left, e.clientY - r.top), F.util.invertTransform(v)));
    const p = o.mesh.pts[meshEd.sel]; p.x = clamp(l.x, 0, 1); p.y = clamp(l.y, 0, 1); meshApply(o);
  }, true);
  const meshUp = e => { if (!meshDrag) return; meshDrag = null; e.stopImmediatePropagation(); note("Move Mesh Point"); changed(); refreshUI(); };
  cv.upperCanvasEl.addEventListener("pointerup", meshUp, true);
  cv.upperCanvasEl.addEventListener("pointercancel", meshUp, true);
  document.addEventListener("keydown", e => {
    if (!meshEd || e.target.closest && e.target.closest("input, textarea, [contenteditable]")) return;
    if (e.key === "Escape") { meshEd = null; refreshUI(); cv.requestRenderAll(); e.stopImmediatePropagation(); e.preventDefault(); }
    else if ((e.key === "Delete" || e.key === "Backspace") && meshEd.o.mesh.pts.length > 2) { meshEd.o.mesh.pts.splice(meshEd.sel, 1); meshEd.sel = Math.max(0, meshEd.sel - 1); meshApply(meshEd.o); note("Delete Mesh Point"); changed(); refreshUI(); e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  cv.on("selection:cleared", () => { meshEd = null; });
  // a path edit changes the shape's box, so the blend is redrawn to fit it again
  cv.on("object:modified", e => { const o = e.target; if (meshOn(o)) { const m = o.fill.patternTransform || []; if (Math.abs((m[0] || 0) - o.width / MESH_N) > 1e-6 || Math.abs((m[3] || 0) - o.height / MESH_N) > 1e-6) meshApply(o); } });
  cv.on("selection:updated", () => { if (meshEd && cv.getActiveObject() !== meshEd.o) meshEd = null; });

  // --- Perspective grid: a two-point grid on the artboard; artwork can be attached to its left or right plane
  function persp() { doc.persp = doc.persp || { h: .42, l: -.4, r: 1.4 }; return doc.persp; }
  function perspGeo() {
    const a = ab(), p = persp(), Y = a.y + p.h * a.h;
    return { a, Y, L: { x: a.x + p.l * a.w, y: Y }, R: { x: a.x + p.r * a.w, y: Y } };
  }
  function drawPersp(c, z) {
    if (!view.persp || exporting()) return;
    const { a, Y, L, R } = perspGeo();
    c.save();
    c.beginPath(); c.rect(a.x, a.y, a.w, a.h); c.clip();
    c.lineWidth = 1 / z;
    const rays = (V, x, col) => {
      c.strokeStyle = col; c.beginPath();
      for (let k = -12; k <= 24; k++) { const ty = a.y + a.h * (k / 12); c.moveTo(V.x, V.y); c.lineTo(x, Y + (ty - Y) * ((x - V.x) / ((a.x + a.w / 2) - V.x || 1)) ); }
      c.stroke();
    };
    rays(L, a.x + a.w * 3, "rgba(46, 116, 255, .32)");
    rays(R, a.x - a.w * 2, "rgba(255, 122, 26, .32)");
    c.strokeStyle = "rgba(120, 120, 120, .25)"; c.beginPath();
    for (let k = 1; k < 12; k++) { const x = a.x + a.w * k / 12; c.moveTo(x, a.y); c.lineTo(x, a.y + a.h); }
    c.stroke();
    c.restore();
    c.save(); c.lineWidth = 1.5 / z;
    c.strokeStyle = UIC; c.beginPath(); c.moveTo(Math.min(L.x, a.x), Y); c.lineTo(Math.max(R.x, a.x + a.w), Y); c.stroke();
    [[L, "rgb(46, 116, 255)"], [R, "rgb(255, 122, 26)"]].forEach(([V, col]) => { c.fillStyle = "#fff"; c.strokeStyle = col; c.beginPath(); c.arc(V.x, V.y, 6 / z, 0, Math.PI * 2); c.fill(); c.stroke(); });
    const hx = a.x + a.w / 2, s = 8 / z; c.fillStyle = "#fff"; c.strokeStyle = UIC;
    c.beginPath(); c.moveTo(hx, Y - s); c.lineTo(hx + s, Y); c.lineTo(hx, Y + s); c.lineTo(hx - s, Y); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  var perspDrag = null;
  cv.upperCanvasEl.addEventListener("pointerdown", e => {
    if (!view.persp || e.button !== 0 || meshEd) return;
    const r = cv.upperCanvasEl.getBoundingClientRect(), v = cv.viewportTransform;
    const sp = F.util.transformPoint(new F.Point(e.clientX - r.left, e.clientY - r.top), F.util.invertTransform(v)), tol = 10 / v[0];
    const { a, Y, L, R } = perspGeo(), near = (x, y) => Math.abs(sp.x - x) < tol && Math.abs(sp.y - y) < tol;
    const what = near(L.x, L.y) ? "l" : near(R.x, R.y) ? "r" : near(a.x + a.w / 2, Y) ? "h" : "";
    if (!what) return;
    perspDrag = { what }; e.preventDefault(); e.stopImmediatePropagation();
    try { cv.upperCanvasEl.setPointerCapture(e.pointerId); } catch (er) { /* not capturable */ }
  }, true);
  cv.upperCanvasEl.addEventListener("pointermove", e => {
    if (!perspDrag) return;
    e.stopImmediatePropagation();
    const r = cv.upperCanvasEl.getBoundingClientRect(), v = cv.viewportTransform, a = ab(), p = persp();
    const sp = F.util.transformPoint(new F.Point(e.clientX - r.left, e.clientY - r.top), F.util.invertTransform(v));
    p.h = clamp((sp.y - a.y) / a.h, -1, 2);
    if (perspDrag.what === "l") p.l = Math.min((sp.x - a.x) / a.w, p.r - .05);
    if (perspDrag.what === "r") p.r = Math.max((sp.x - a.x) / a.w, p.l + .05);
    cv.requestRenderAll();
  }, true);
  const perspUp = e => { if (!perspDrag) return; perspDrag = null; e.stopImmediatePropagation(); note("Perspective Grid"); changed(); };
  cv.upperCanvasEl.addEventListener("pointerup", perspUp, true);
  cv.upperCanvasEl.addEventListener("pointercancel", perspUp, true);
  // the projective map that takes four points to four others
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (let c = 0; c < 8; c++) {
      let m = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
      [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
      for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
    }
    const h = b.map((x, i) => x / A[i][i]);
    return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
  }
  FX.perspective = {
    title: "Attach to Perspective", fields: [["plane", "Plane", "r", [["l", "Left plane"], ["r", "Right plane"]]], ["depth", "Depth", 100, { unit: "%", min: 10, max: 300, d: 0 }]],
    run: (item, v) => {
      const b = item.bounds, { L, R } = perspGeo(), V = v.plane === "l" ? L : R;
      const toward = V.x >= b.center.x, xa = toward ? b.left : b.right, xf0 = toward ? b.right : b.left;
      const span = V.x - xa; if (Math.abs(span) < 1) return item.clone({ insert: false });
      // the far edge, pulled toward the vanishing point by the depth
      let t = Math.min(.92, ((xf0 - xa) / span) * (v.depth / 100));
      const A = [xa, b.top], B = [xa, b.bottom], C = [xa + t * (V.x - xa), b.top + t * (V.y - b.top)], D = [xa + t * (V.x - xa), b.bottom + t * (V.y - b.bottom)];
      const H = homography([[xa, b.top], [xf0, b.top], [xf0, b.bottom], [xa, b.bottom]], [A, C, D, B]);
      const step = Math.max(b.width, b.height) / 90, tol = Math.max(b.width, b.height) / 700;
      return fxEach(item, p => {
        const pts = [];
        p.curves.forEach(cu => { const n = Math.max(2, Math.ceil(cu.length / step)); for (let i = 0; i < n; i++) { const loc = cu.getLocationAt(cu.length * i / n); if (loc) pts.push(loc.point); } });
        if (!p.closed) pts.push(p.lastSegment.point);
        const r = newPath(pts.map(q => { const [x, y] = H(q.x, q.y); return fxP(x, y); }), p.closed);
        r.simplify(tol); return r;
      });
    }
  };

  // overlays: the perspective grid and the mesh points being edited
  function drawPro(c, z) {
    drawPersp(c, z);
    if (!meshEd || !meshEd.o.mesh || cv.getActiveObject() !== meshEd.o) return;
    const o = meshEd.o, r = 5.5 / z;
    c.save(); c.lineWidth = 1.5 / z;
    o.mesh.pts.forEach((p, i) => {
      const q = meshPt(o, p), on = i === meshEd.sel;
      c.beginPath(); c.arc(q.x, q.y, on ? r * 1.35 : r, 0, Math.PI * 2);
      c.fillStyle = p.c; c.fill();
      c.strokeStyle = "#fff"; c.lineWidth = (on ? 3 : 2) / z; c.stroke();
      c.strokeStyle = on ? UIC : "rgba(0, 0, 0, .55)"; c.lineWidth = 1 / z;
      c.beginPath(); c.arc(q.x, q.y, (on ? r * 1.35 : r) + 1.5 / z, 0, Math.PI * 2); c.stroke();
    });
    c.restore();
  }
  // --- Make Pattern: selected artwork tiles into a reusable pattern swatch, saved with the design
  doc.patterns = doc.patterns || [];
  const PAT_TILES = [["grid", "Grid"], ["brick-row", "Brick by row"], ["brick-col", "Brick by column"]];
  var patLive = null;
  function patTile(v) {
    const { parts, B } = patLive, sh = Math.max(0, +v.sh || 0), sv = Math.max(0, +v.sv || 0);
    const W = B.width + sh, H = B.height + sv, s = Math.min(3, 900 / Math.max(W, H) / (v.type === "grid" ? 1 : 2));
    const tw = Math.max(1, Math.round(W * s * (v.type === "brick-col" ? 2 : 1))), th = Math.max(1, Math.round(H * s * (v.type === "brick-row" ? 2 : 1)));
    const cnv = document.createElement("canvas"); cnv.width = tw; cnv.height = th;
    const x = cnv.getContext("2d");
    if (v.bg && v.bg !== "none") { x.fillStyle = v.bg; x.fillRect(0, 0, tw, th); }
    const put = (ox, oy) => parts.forEach(q => x.drawImage(q.el, (ox + sh / 2 + q.dx) * s, (oy + sv / 2 + q.dy) * s, q.w * s, q.h * s));
    put(0, 0);
    if (v.type === "brick-row") { put(W / 2, H); put(-W / 2, H); }
    if (v.type === "brick-col") { put(W, H / 2); put(W, -H / 2); }
    return { cnv, s };
  }
  function patPreview() {
    if (!patLive) return;
    const v = patVals(), { cnv, s } = patTile(v), pv = $("[data-patpv]", dialog); if (!pv) return;
    const x = pv.getContext("2d"), k = (v.scale / 100) / s * (pv.width / 300);
    x.clearRect(0, 0, pv.width, pv.height);
    const pat = x.createPattern(cnv, "repeat"); pat.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
    x.fillStyle = pat; x.fillRect(0, 0, pv.width, pv.height);
  }
  const patVals = () => {
    const g = k => { const el = $(`[data-k="${k}"]`, dialog); return el ? el.value : ""; };
    return { type: g("pm-type") || "grid", sh: +g("pm-sh") || 0, sv: +g("pm-sv") || 0, scale: clamp(+g("pm-scale") || 100, 5, 1000), bg: $("[data-k=\"pm-bgon\"]", dialog) && $("[data-k=\"pm-bgon\"]", dialog).checked ? g("pm-bg") || "#ffffff" : "none", name: g("pm-name").trim() };
  };
  async function patternMake() {
    const list = cv.getObjects().filter(o => active().includes(o));
    if (!list.length) { toast(tr("Select the artwork to make into a pattern.")); return; }
    const rects = list.map(o => o.getBoundingRect(true, true));
    const B = { left: Math.min(...rects.map(r => r.left)), top: Math.min(...rects.map(r => r.top)) };
    B.width = Math.max(...rects.map(r => r.left + r.width)) - B.left; B.height = Math.max(...rects.map(r => r.top + r.height)) - B.top;
    if (B.width < 1 || B.height < 1) return;
    const mult = Math.min(3, 1200 / Math.max(B.width, B.height));
    const parts = list.map((o, i) => ({ el: o.toCanvasElement({ multiplier: mult }), dx: rects[i].left - B.left, dy: rects[i].top - B.top, w: rects[i].width, h: rects[i].height }));
    patLive = { parts, B };
    openDialog(tr("Make Pattern"), `<div class="cx-form">
      <canvas class="cx-patpv" data-patpv width="600" height="300"></canvas>
      <label class="cx-field"><span>${tr("Name")}</span><input type="text" class="cx-text" data-k="pm-name" value="${esc(tr("Pattern") + " " + (doc.patterns.length + 1))}" maxlength="40" spellcheck="false"></label>
      <div class="cx-row"><span class="cx-lbl">${tr("Tile type")}</span>${sel("pm-type", "grid", PAT_TILES.map(([k, l]) => [k, tr(l)]), "Tile type")}</div>
      <div class="cx-g2">${num("pm-sh", Math.round(B.width * .25), { label: tr("H spacing"), unit: "px", min: 0, d: 0 })}${num("pm-sv", Math.round(B.height * .25), { label: tr("V spacing"), unit: "px", min: 0, d: 0 })}</div>
      <div class="cx-g2">${num("pm-scale", 100, { label: tr("Scale"), unit: "%", min: 5, max: 1000, d: 0 })}<span></span></div>
      <div class="cx-row"><label class="cx-switch"><input type="checkbox" data-k="pm-bgon"><i></i><span>${tr("Background colour")}</span></label><label class="cx-sw" style="--c:#ffffff"><input type="color" data-k="pm-bg" value="#ffffff" aria-label="${esc(tr("Background colour"))}"></label></div>
      <p class="cx-pp-note">${tr("The pattern is added to the fill swatches. Selected artwork with a fill uses it straight away.")}</p></div>`,
      [["Cancel", "pm-cancel"], ["Add Pattern", "pm-ok", true]], "is-wide");
    patPreview();
  }
  dialog.addEventListener("input", e => { if (patLive && (e.target.dataset.k || "").startsWith("pm-")) { if (e.target.dataset.k === "pm-bg") e.target.closest(".cx-sw").style.setProperty("--c", e.target.value); patPreview(); } });
  dialog.addEventListener("change", e => { if (patLive && (e.target.dataset.k || "").startsWith("pm-")) patPreview(); });
  function patternOk() {
    if (!patLive) return;
    const v = patVals(), { cnv, s } = patTile(v);
    const p = { id: "p" + Date.now().toString(36), name: v.name || tr("Pattern"), src: cnv.toDataURL("image/png"), k: (v.scale / 100) / s };
    doc.patterns.push(p); patLive = null; closeDialog();
    note("Make Pattern"); changed(); refreshUI();
    toast(tr("Pattern added. Find it under Patterns in the fill swatches."));
  }
  function useUPattern(id) {
    const p = doc.patterns.find(x => x.id === id); if (!p) return;
    F.util.loadImage(p.src, img => {
      if (!img) return;
      const pat = new F.Pattern({ source: img, repeat: "repeat", patternTransform: [p.k, 0, 0, p.k, 0, 0] });
      const was = paint.focus; paint.focus = "fill"; setPaint("fill", pat); paint.focus = was; refreshUI();
    });
  }
  const upatBtns = () => (doc.patterns || []).map(p => `<button type="button" class="is-pattern" style="--c:url('${p.src}') center/18px" data-upat="${esc(p.id)}" aria-label="${esc(p.name)}" data-tip="${esc(p.name)}"></button>`).join("");

  // --- Symbols: save artwork once, place it many times, edit one and the rest follow
  doc.symbols = doc.symbols || [];
  const symbolById = id => doc.symbols.find(s => s.id === id);
  const baseJson = o => { const j = o.toObject(PROPS); Object.assign(j, { scaleX: 1, scaleY: 1, angle: 0, flipX: false, flipY: false, skewX: 0, skewY: 0, left: 0, top: 0, symbolId: undefined }); delete j.symbolId; return j; };
  const enliven = j => new Promise(res => F.util.enlivenObjects([j], objs => res(objs[0])));
  async function newSymbol() {
    const list = cv.getObjects().filter(o => active().includes(o));
    if (!list.length) { toast(tr("Select the artwork to make into a symbol.")); return; }
    hist.busy++;
    cv.discardActiveObject();
    const at = lowIndex(list);
    let g = list.length === 1 && list[0].type === "group" && !list[0].clipPath ? list[0] : new F.ActiveSelection(list, { canvas: cv }).toGroup();
    if (list.length > 1) cv.moveTo(g, at);
    const sym = { id: "y" + Date.now().toString(36), name: tr("Symbol") + " " + (doc.symbols.length + 1), json: null };
    g.symbolId = sym.id; g.name = sym.name; sym.json = baseJson(g); sym.thumb = symThumb(g); doc.symbols.push(sym);
    applyToolState(g);
    hist.busy--;
    cv.setActiveObject(g); note("New Symbol"); changed(); refreshUI();
    toast(tr("Saved as a symbol. Double-click it to edit; every copy updates."));
  }
  async function placeSymbol(id) {
    const sym = symbolById(id); if (!sym) return;
    const o = await enliven(sym.json); if (!o) return;
    o.symbolId = sym.id; o.name = sym.name;
    const a = ab(); o.setPositionByOrigin(new F.Point(a.x + a.w / 2, a.y + a.h / 2), "center", "center");
    applyToolState(o); cv.add(o); cv.setActiveObject(o); closeDialog(); refreshUI();
  }
  async function redefineSymbol(g) {
    const sym = symbolById(g.symbolId); if (!sym) return;
    sym.json = baseJson(g); sym.thumb = symThumb(g);
    const others = cv.getObjects().filter(o => o !== g && o.symbolId === sym.id);
    hist.busy++;
    for (const old of others) {
      const n = await enliven(sym.json); if (!n) continue;
      n.set({ scaleX: old.scaleX, scaleY: old.scaleY, angle: old.angle, flipX: old.flipX, flipY: old.flipY, opacity: old.opacity });
      n.symbolId = sym.id; n.name = old.name || sym.name;
      n.setPositionByOrigin(old.getCenterPoint(), "center", "center");
      const i = cv.getObjects().indexOf(old); cv.remove(old); applyToolState(n); cv.insertAt(n, i);
    }
    hist.busy--;
    cv.requestRenderAll(); note("Edit Symbol"); changed();
    if (others.length) toast(tr("Updated every copy of the symbol."));
  }
  function symbolsDialog() {
    const sel1 = cv.getActiveObject();
    openDialog(tr("Symbols"), `<div class="cx-form">
      ${doc.symbols.length ? `<div class="cx-symgrid">${doc.symbols.map(s => `<div class="cx-sym"><button type="button" class="cx-symthumb" data-act="sym-place:${s.id}" aria-label="${tr("Place")}">${s.thumb ? `<img src="${s.thumb}" alt="">` : ui("layers")}</button><input class="cx-text" data-symname="${s.id}" value="${esc(s.name)}" aria-label="${tr("Symbol name")}" spellcheck="false"><div class="cx-symacts"><button type="button" class="cx-btn" data-act="sym-place:${s.id}">${tr("Place")}</button><button type="button" class="cx-ib" data-act="sym-del:${s.id}" aria-label="${tr("Delete")}" data-tip="${tr("Delete")}">${ui("trash")}</button></div></div>`).join("")}</div>`
        : `<p class="cx-note">${tr("No symbols yet. Select some artwork and choose New Symbol.")}</p>`}
      <button type="button" class="cx-btn" data-act="sym-new"${sel1 ? "" : " disabled"}>${ui("plus")}<span>${tr("New Symbol from Selection")}</span></button>
      <p class="cx-note">${tr("Double-click a placed symbol to edit it. When you finish, every copy updates.")}</p></div>`, [["Done", "close-dialog", true]]);
  }
  dialog.addEventListener("input", e => { if (e.target.dataset.symname) { const s = symbolById(e.target.dataset.symname); if (s) s.name = e.target.value; } });
  dialog.addEventListener("change", e => { if (e.target.dataset.symname) { note("Rename Symbol"); changed(); } });
  const symThumb = o => { try { return o.toDataURL({ format: "png", multiplier: Math.min(2, 96 / Math.max(o.getScaledWidth(), o.getScaledHeight(), 1)) }); } catch (e) { return ""; } };

  function g3Act(name, arg) {
    switch (name) {
      case "fxp": fxOpen(arg); return true;
      case "persp-attach": if (!view.persp) { view.persp = true; saveView(); cv.requestRenderAll(); } fxOpen("perspective", { plane: arg === "l" ? "l" : "r" }); return true;
      case "mesh-make": meshMake(); return true;
      case "mesh-edit": { const o = cv.getActiveObject(); if (meshOn(o)) { meshEd = { o, sel: 0 }; refreshUI(); cv.requestRenderAll(); } else meshMake(); return true; }
      case "mesh-done": meshEd = null; refreshUI(); cv.requestRenderAll(); return true;
      case "mesh-del": if (meshEd && meshEd.o.mesh.pts.length > 2) { meshEd.o.mesh.pts.splice(meshEd.sel, 1); meshEd.sel = Math.max(0, meshEd.sel - 1); meshApply(meshEd.o); note("Delete Mesh Point"); changed(); refreshUI(); } return true;
      case "mesh-release": meshRelease(); return true;
      case "pattern-make": patternMake(); return true;
      case "pm-ok": patternOk(); return true;
      case "pm-cancel": patLive = null; closeDialog(); return true;
      case "warp": fxOpen("warp", arg ? { style: arg } : null); return true;
      case "fx-cancel": fxCancel(); closeDialog(); return true;
      case "fx-ok": fxOk(); return true;
      case "glow": glowDialog(arg); return true;
      case "glow-ok": glowEnd("ok"); return true;
      case "glow-cancel": glowEnd("cancel"); return true;
      case "glow-remove": glowEnd("remove"); return true;
      case "fx-clear": active().forEach(x => { x.innerGlow = x.outerGlow = x.feather = null; x.dirty = true; }); cv.requestRenderAll(); note("Clear Appearance"); changed(); return true;
      case "pattern": closePop(); usePattern(+arg); return true;
      case "pattern-scale": return true;
      case "sym-new": closeDialog(); newSymbol(); return true;
      case "sym-place": placeSymbol(arg); return true;
      case "sym-del": {
        doc.symbols = doc.symbols.filter(s => s.id !== arg);
        cv.getObjects().forEach(o => { if (o.symbolId === arg) o.symbolId = null; });
        note("Delete Symbol"); changed(); symbolsDialog(); return true;
      }
      case "symbols": doc.symbols.forEach(s => { if (!s.thumb) { const inst = cv.getObjects().find(o => o.symbolId === s.id); if (inst) s.thumb = symThumb(inst); } }); symbolsDialog(); return true;
      case "sym-break": active().forEach(o => { o.symbolId = null; }); note("Break Link to Symbol"); changed(); refreshUI(); return true;
      default: return false;
    }
  }

  /* =====================================================================
     Image Trace, PDF export, the Width tool and Appearance (extra fills and strokes)
     ===================================================================== */
  // --- Width: a stroke can swell and taper along its length (width points are a share of the stroke weight)
  const WIDTH_PROFILES = {
    uniform: null,
    "taper-end": [{ t: 0, w: 1 }, { t: 1, w: 0 }],
    "taper-start": [{ t: 0, w: 0 }, { t: 1, w: 1 }],
    "taper-both": [{ t: 0, w: 0 }, { t: .5, w: 1 }, { t: 1, w: 0 }],
    bulge: [{ t: 0, w: .3 }, { t: .5, w: 1.7 }, { t: 1, w: .3 }],
    pinch: [{ t: 0, w: 1.4 }, { t: .5, w: .25 }, { t: 1, w: 1.4 }],
    brush: [{ t: 0, w: 0 }, { t: .12, w: 1.1 }, { t: .55, w: .75 }, { t: 1, w: 0 }]
  };
  const PROFILE_OPTS = [["uniform", "Uniform"], ["taper-end", "Taper End"], ["taper-start", "Taper Start"], ["taper-both", "Taper Both Ends"], ["bulge", "Bulge"], ["pinch", "Pinch"], ["brush", "Brush"], ["custom", "Custom"]];
  const profileOf = o => { if (!o.widthPts) return "uniform"; const k = JSON.stringify(o.widthPts); return Object.keys(WIDTH_PROFILES).find(n => JSON.stringify(WIDTH_PROFILES[n]) === k) || "custom"; };
  const widthAt = (pts, t) => {
    if (t <= pts[0].t) return pts[0].w;
    for (let i = 1; i < pts.length; i++) if (t <= pts[i].t) { const a = pts[i - 1], b = pts[i], u = (t - a.t) / ((b.t - a.t) || 1), s = (1 - Math.cos(u * Math.PI)) / 2; return a.w + (b.w - a.w) * s; }
    return pts[pts.length - 1].w;
  };
  const localData = o => o.type === "line" ? (() => { const p = o.calcLinePoints(); return `M ${p.x1} ${p.y1} L ${p.x2} ${p.y2}`; })()
    : o.path ? o.path.map(c => c.join(" ")).join(" ") : null;
  function widthOutline(o) {
    const P = window.paper, d = localData(o); if (!P || !d) return null;
    const sx = o.strokeUniform ? Math.abs(o.scaleX) || 1 : 1, sy = o.strokeUniform ? Math.abs(o.scaleY) || 1 : 1;
    const key = [d, o.strokeWidth, sx, sy, JSON.stringify(o.widthPts)].join("|");
    if (o.__wpKey === key) return o.__wpOut;
    const ox = o.type === "line" ? 0 : o.pathOffset.x, oy = o.type === "line" ? 0 : o.pathOffset.y;
    const pth = new P.Path({ pathData: d, insert: false }); pth.scale(sx, sy, new P.Point(0, 0));
    const L = pth.length; if (!L) return null;
    const n = Math.max(40, Math.min(700, Math.round(L / 2.5))), left = [], right = [];
    for (let i = 0; i <= n; i++) {
      const loc = pth.getLocationAt(L * i / n); if (!loc) continue;
      const hw = widthAt(o.widthPts, i / n) * o.strokeWidth / 2, nrm = loc.normal;
      left.push([(loc.point.x + nrm.x * hw) / sx - ox, (loc.point.y + nrm.y * hw) / sy - oy]);
      right.push([(loc.point.x - nrm.x * hw) / sx - ox, (loc.point.y - nrm.y * hw) / sy - oy]);
    }
    o.__wpKey = key; o.__wpOut = left.concat(right.reverse());
    return o.__wpOut;
  }
  {
    const rs = F.Object.prototype._renderStroke;
    F.Object.prototype._renderStroke = function (ctx) {
      if (!this.widthPts || !this.stroke || !this.strokeWidth || !isOpenPath(this) || (this.type !== "path" && this.type !== "line")) return rs.call(this, ctx);
      if (!window.paper) { ensurePaper().then(() => { this.dirty = true; cv.requestRenderAll(); }); return rs.call(this, ctx); }
      const pts = widthOutline(this); if (!pts) return rs.call(this, ctx);
      ctx.save();
      this._setStrokeStyles(ctx, this);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fill("nonzero");
      ctx.restore();
    };
    const fd = F.Object.prototype._finalizeDimensions;
    F.Object.prototype._finalizeDimensions = function (x, y) {
      const d = fd.call(this, x, y);
      let pad = 0;
      if (this.widthPts && this.stroke && this.strokeWidth) pad = Math.max(0, Math.max(...this.widthPts.map(p => p.w)) - 1) * this.strokeWidth;
      if (this.paints && this.paints.length) pad = Math.max(pad, ...this.paints.filter(q => q.k === "stroke").map(q => Math.max(0, (q.w || 0) - (this.stroke ? this.strokeWidth : 0))));
      if (!pad) return d;
      return this.strokeUniform ? { x: d.x + pad, y: d.y + pad } : { x: d.x + pad * Math.abs(this.scaleX), y: d.y + pad * Math.abs(this.scaleY) };
    };
  }
  // the Width tool: drag on a stroke to make it wider or thinner at that point
  TOOLS2.width = {
    down: p => {
      const h = segmentAt(p, 10 / zoom());
      const o = h && h.o;
      if (!o || !isOpenPath(o) || !o.stroke || !o.strokeWidth || (o.type !== "path" && o.type !== "line")) { t2 = null; toast(tr("Drag on an open path's stroke to change its width.")); return; }
      ensurePaper().then(() => {
        const P = window.paper, item = paperOf(o); if (!item) return;
        const pth = item.children ? item.children[0] : item, loc = pth.getNearestLocation(new P.Point(p.x, p.y)), t = loc.offset / (pth.length || 1);
        const pts = (o.widthPts || [{ t: 0, w: 1 }, { t: 1, w: 1 }]).map(q => Object.assign({}, q));
        let idx = pts.findIndex(q => Math.abs(q.t - t) < .035);
        if (idx < 0) { pts.push({ t, w: widthAt(pts, t) }); pts.sort((a, b) => a.t - b.t); idx = pts.findIndex(q => q.t === t); }
        o.widthPts = pts; o.dirty = true;
        const scale = o.strokeUniform ? 1 : (Math.abs(o.scaleX) + Math.abs(o.scaleY)) / 2;
        t2 = { o, idx, at: loc.point, sw: o.strokeWidth * scale, normal: loc.normal };
        cv.setActiveObject(o); cv.requestRenderAll();
      });
    },
    move: p => {
      if (!t2 || !t2.o) return;
      const d = Math.abs((p.x - t2.at.x) * t2.normal.x + (p.y - t2.at.y) * t2.normal.y);
      t2.o.widthPts[t2.idx].w = clamp((2 * d) / (t2.sw || 1), 0, 30);
      t2.o.dirty = true; t2.o.setCoords(); cv.requestRenderAll();
      hintEl.innerHTML = `<b>${tr("Width")}</b><span data-no-i18n>${round(t2.o.widthPts[t2.idx].w * t2.sw, 1)} px</span>`;
    },
    up: () => { if (t2 && t2.o) { t2.o.setCoords(); note("Width"); changed(); refreshUI(); } t2 = null; }
  };

  // --- Appearance: extra fills and strokes drawn below or above the main ones
  {
    const paintOrder = F.Object.prototype._renderPaintInOrder;
    const extra = (o, ctx, pos) => {
      (o.paints || []).forEach(q => {
        if ((q.pos || "below") !== pos || q.hidden) return;
        ctx.save();
        ctx.globalAlpha *= q.a ?? 1;
        if (q.k === "fill") { ctx.fillStyle = q.c; ctx.fill(o.fillRule === "evenodd" ? "evenodd" : "nonzero"); }
        else if (q.w) {
          if (o.strokeUniform) { const s = o.getObjectScaling(); ctx.scale(1 / s.scaleX, 1 / s.scaleY); }
          ctx.lineWidth = q.w; ctx.strokeStyle = q.c; ctx.lineJoin = o.strokeLineJoin || "miter"; ctx.lineCap = o.strokeLineCap || "butt"; ctx.miterLimit = o.strokeMiterLimit || 4; ctx.setLineDash([]);
          ctx.stroke();
        }
        ctx.restore();
      });
    };
    F.Object.prototype._renderPaintInOrder = function (ctx) {
      if (this.paints && this.paints.length) extra(this, ctx, "below");
      paintOrder.call(this, ctx);
      if (this.paints && this.paints.length) extra(this, ctx, "above");
    };
  }
  ["widthPts", "paints"].forEach(k => { [F.Object, F.Rect, F.Ellipse, F.Circle, F.Triangle, F.Polygon, F.Polyline, F.Path, F.Line].forEach(C => { if (C && C.prototype.cacheProperties && !C.prototype.cacheProperties.includes(k)) C.prototype.cacheProperties = C.prototype.cacheProperties.concat(k); }); });
  const appearanceHtml = o => {
    const rows = (o.paints || []).map((q, i) => `<div class="cx-aprow">
        ${swatchIn("ap-c-" + i, q.c)}
        ${q.k === "stroke" ? num("ap-w-" + i, q.w, { tip: tr("Stroke weight"), unit: "px", min: 0, step: .5 }) : num("ap-a-" + i, round((q.a ?? 1) * 100), { tip: tr("Fill opacity"), unit: "%", min: 0, max: 100, d: 0 })}
        ${sel("ap-p-" + i, q.pos || "below", [["below", "Below"], ["above", "Above"]], "Position")}
        <button type="button" class="cx-ib" data-act="ap-del:${i}" aria-label="${tr("Remove")}" data-tip="${tr("Remove")}">${ui("trash")}</button></div>`).join("");
    return `<p class="cx-note">${tr("Stack more fills and strokes on one shape, below or above the main ones.")}</p>${rows}
      <div class="cx-g2"><button type="button" class="cx-btn" data-act="ap-add:stroke">${ui("plus")}<span>${tr("Add Stroke")}</span></button><button type="button" class="cx-btn" data-act="ap-add:fill">${ui("plus")}<span>${tr("Add Fill")}</span></button></div>`;
  };
  function apSet(k, v) {
    const m = k.match(/^ap-([cwap])-(\d+)$/); if (!m) return false;
    active().forEach(o => {
      const q = o.paints && o.paints[+m[2]]; if (!q) return;
      if (m[1] === "c") q.c = v; else if (m[1] === "w") q.w = Math.max(0, +v); else if (m[1] === "a") q.a = clamp(+v, 0, 100) / 100; else q.pos = v;
      o.paints = o.paints.slice(); o.dirty = true; o.setCoords();
    });
    cv.requestRenderAll();
    return true;
  }

  // --- Image Trace: turn a picture into editable vector shapes
  const ensureTracer = () => (window.ImageTracer ? Promise.resolve() : loadScript("js/vendor/imagetracer.min.js"));
  const TRACE_MODES = [["bw", "Black and White"], ["c3", "3 Colours"], ["c6", "6 Colours"], ["c16", "16 Colours"], ["gray", "Shades of Grey"], ["photo", "High Fidelity Photo"]];
  async function traceOpen() {
    const o = active().find(x => x.type === "image");
    if (!o) { toast(tr("Select a picture to trace.")); return; }
    try { await ensureTracer(); } catch (e) { toast(tr("Couldn't load Image Trace. Check your connection.")); return; }
    traceLive = { o, i: cv.getObjects().indexOf(o), made: null, t: 0 };
    const v = fxPrefs.trace || { mode: "c6", detail: 60, noise: 8, white: true, th: 50 };
    openDialog(tr("Image Trace"), `<div class="cx-form">
      <div class="cx-row"><span class="cx-lbl">${tr("Preset")}</span>${sel("tr-mode", v.mode, TRACE_MODES, "Preset")}</div>
      ${num("tr-detail", v.detail, { label: tr("Detail"), unit: "%", min: 1, max: 100, wide: true, d: 0 })}
      ${num("tr-noise", v.noise, { label: tr("Ignore specks under"), unit: "px", min: 0, max: 200, wide: true, d: 0 })}
      ${num("tr-th", v.th, { label: tr("Threshold (black and white)"), unit: "%", min: 1, max: 99, wide: true, d: 0 })}
      <label class="cx-switch"><input type="checkbox" data-k="tr-white"${v.white ? " checked" : ""}><i></i><span>${tr("Ignore white")}</span></label>
      <p class="cx-note" data-trnote>${tr("Tracing…")}</p></div>`, [["Cancel", "trace-cancel"], ["Trace", "trace-ok", true]], "is-fx");
    tracePreview();
  }
  const traceVals = () => {
    const g = k => $(`[data-k="tr-${k}"]`, dialog);
    return { mode: g("mode") ? g("mode").value : "c6", detail: clamp(+(g("detail") || {}).value || 60, 1, 100), noise: clamp(+(g("noise") || {}).value || 0, 0, 200), th: clamp(+(g("th") || {}).value || 50, 1, 99), white: !!(g("white") && g("white").checked) };
  };
  function traceRun(o, v) {
    const el = o.getElement(), sw = o.width, sh = o.height, max = v.mode === "photo" ? 900 : 700, k = Math.min(1, max / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    const cnv = document.createElement("canvas"); cnv.width = w; cnv.height = h;
    const x = cnv.getContext("2d"); x.drawImage(el, o.cropX || 0, o.cropY || 0, sw, sh, 0, 0, w, h);
    const id = x.getImageData(0, 0, w, h), d = id.data;
    if (v.mode === "bw" || v.mode === "gray") for (let i = 0; i < d.length; i += 4) {
      let l = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
      if (d[i + 3] < 128) l = 255;
      if (v.mode === "bw") l = l < v.th * 2.55 ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = l; d[i + 3] = 255;
    }
    const q = 1.5 - (v.detail / 100) * 1.4;
    const opts = { ltres: q, qtres: q, pathomit: Math.round(v.noise * k), rightangleenhance: true, colorsampling: v.mode === "bw" ? 0 : 2, numberofcolors: v.mode === "bw" ? 2 : v.mode === "c3" ? 3 : v.mode === "c6" ? 6 : v.mode === "gray" ? 6 : v.mode === "photo" ? 32 : 16, mincolorratio: 0, colorquantcycles: v.mode === "photo" ? 3 : 2, blurradius: v.mode === "photo" ? 1 : 0, strokewidth: 0, linefilter: true, scale: 1, roundcoords: 2, viewbox: true, desc: false };
    if (v.mode === "bw") opts.pal = [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }];
    const svg = window.ImageTracer.imagedataToSVG(id, opts);
    return new Promise(res => F.loadSVGFromString(svg, objs => {
      let list = (objs || []).filter(Boolean);
      if (v.white) list = list.filter(p => { const c = toHex(p.fill); return !(c && parseInt(c.slice(1, 3), 16) > 240 && parseInt(c.slice(3, 5), 16) > 240 && parseInt(c.slice(5, 7), 16) > 240); });
      list.forEach(p => { p.set({ stroke: null, strokeWidth: 0 }); p.name = tr("Traced shape"); });
      if (!list.length) { res(null); return; }
      const g = new F.Group(list, { name: tr("Image Trace") });
      // where the traced shapes sit inside the picture, as a share of its size
      const cx = (g.left + g.width / 2) / w - .5, cy = (g.top + g.height / 2) / h - .5;
      g.set({ scaleX: o.getScaledWidth() / w, scaleY: o.getScaledHeight() / h, angle: o.angle });
      const c = o.getCenterPoint(), rad = (o.angle || 0) * Math.PI / 180, dx = cx * o.getScaledWidth(), dy = cy * o.getScaledHeight();
      g.setPositionByOrigin(new F.Point(c.x + dx * Math.cos(rad) - dy * Math.sin(rad), c.y + dx * Math.sin(rad) + dy * Math.cos(rad)), "center", "center");
      res({ g, n: list.length });
    }));
  }
  function tracePreview() {
    if (!traceLive) return;
    clearTimeout(traceLive.t);
    const note1 = $("[data-trnote]", dialog); if (note1) note1.textContent = tr("Tracing…");
    traceLive.t = setTimeout(async () => {
      const st = traceLive; if (!st) return;
      const v = traceVals(); fxPrefs.trace = v;
      let r = null; try { r = await traceRun(st.o, v); } catch (e) { r = null; }
      if (traceLive !== st) return;
      hist.busy++;
      if (st.made) cv.remove(st.made);
      st.made = r ? r.g : null;
      if (st.made) { applyToolState(st.made); cv.insertAt(st.made, st.i + 1); st.o.visible = false; } else st.o.visible = true;
      hist.busy--;
      cv.requestRenderAll();
      const n2 = $("[data-trnote]", dialog); if (n2) n2.textContent = r ? `${r.n} ${tr("shapes")}` : tr("Nothing to trace with these settings.");
    }, 250);
  }
  function traceEnd(ok) {
    const st = traceLive; if (!st) return;
    traceLive = null; clearTimeout(st.t);
    hist.busy++;
    st.o.visible = true;
    if (ok && st.made) cv.remove(st.o); else if (st.made) cv.remove(st.made);
    hist.busy--;
    closeDialog();
    if (ok && st.made) { cv.setActiveObject(st.made); note("Image Trace"); changed(); toast(tr("Traced. Double-click the result to edit its shapes.")); }
    else reselect([st.o]);
    cv.requestRenderAll(); refreshUI();
  }
  dialog.addEventListener("input", e => { if (traceLive && (e.target.dataset.k || "").startsWith("tr-")) tracePreview(); });
  dialog.addEventListener("change", e => { if (traceLive && (e.target.dataset.k || "").startsWith("tr-")) tracePreview(); });

  // --- PDF export: one page per artboard, sized in points like Illustrator (1 px = 1 pt)
  const ensurePdf = () => (window.PDFLib ? Promise.resolve() : loadScript("js/vendor/pdf-lib.min.js"));
  async function exportPdf(list, o = {}) {
    try { await ensurePdf(); } catch (e) { toast(tr("Couldn't load the PDF tools. Check your connection.")); return; }
    toast(tr("Making your PDF…"));
    const L = window.PDFLib, pdf = await L.PDFDocument.create();
    pdf.setTitle(doc.name); pdf.setCreator("Drafty Labs Playground"); pdf.setProducer("Drafty Labs Playground");
    const b = o.bleed ? doc.bleed || 0 : 0, marks = o.crop || o.reg || o.info;
    // crop marks start just outside the bleed and run 18 pt, like Illustrator's
    const off = Math.max(b, 6), ML = 18, m = marks ? off + ML + 8 : b;
    const font = o.info ? await pdf.embedFont(L.StandardFonts.Helvetica) : null;
    const black = L.rgb(0, 0, 0), thin = .25;
    const ascii = t => String(t).replace(/[^\x20-\x7e]/g, "?");
    for (const i of list) {
      const a = doc.artboards[i], s = Math.min(300 / 72, 9000 / Math.max(a.w + 2 * b, a.h + 2 * b));
      const blob = await renderArtboard(i, "png", s, false, b);
      const img = await pdf.embedPng(await blob.arrayBuffer());
      const W = a.w + 2 * m, H = a.h + 2 * m;
      const page = pdf.addPage([W, H]);
      page.drawImage(img, { x: m - b, y: m - b, width: a.w + 2 * b, height: a.h + 2 * b });
      page.setTrimBox(m, m, a.w, a.h); page.setBleedBox(m - b, m - b, a.w + 2 * b, a.h + 2 * b); page.setArtBox(m, m, a.w, a.h);
      const line = (x1, y1, x2, y2) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: thin, color: black });
      if (o.crop) {
        [m, m + a.h].forEach(y => { line(m - off - ML, y, m - off, y); line(m + a.w + off, y, m + a.w + off + ML, y); });
        [m, m + a.w].forEach(x => { line(x, m - off - ML, x, m - off); line(x, m + a.h + off, x, m + a.h + off + ML); });
      }
      if (o.reg) {
        const t = (cx, cy) => { page.drawCircle({ x: cx, y: cy, size: 4, borderColor: black, borderWidth: thin }); page.drawCircle({ x: cx, y: cy, size: 2, color: black }); line(cx - 7, cy, cx + 7, cy); line(cx, cy - 7, cx, cy + 7); };
        const d = off + ML / 2;
        t(m + a.w / 2, m - d); t(m + a.w / 2, m + a.h + d); t(m - d, m + a.h / 2); t(m + a.w + d, m + a.h / 2);
      }
      if (o.info) page.drawText(ascii(`${doc.name}   |   ${a.name}   |   ${round(pt2mm(a.w), 1)} x ${round(pt2mm(a.h), 1)} mm   |   ${b ? `bleed ${round(pt2mm(b), 1)} mm   |   ` : ""}${new Date().toISOString().slice(0, 16).replace("T", " ")}`), { x: m, y: Math.max(4, m - off - ML - 2), size: 6, font, color: black });
    }
    const bytes = await pdf.save();
    saveBlob(new Blob([bytes], { type: "application/pdf" }), `${slug(doc.name)}.pdf`);
    toast(tr("Exported"));
  }

  /* =====================================================================
     Print production: the document's colour mode, paper and bleed, Proof Colors,
     Overprint Preview, Separations with an ink readout, Preflight, and PDF marks.
     The press is simulated from the paper settings (solid inks and their overprints
     mixed in linear light, with dot gain); it is not an ICC colour conversion.
     ===================================================================== */
  const PAPERS = {
    coated: { name: "Coated paper", paper: [252, 252, 250], tac: 300, gain: .14 },
    uncoated: { name: "Uncoated paper", paper: [246, 244, 237], tac: 260, gain: .2 },
    news: { name: "Newsprint", paper: [235, 231, 218], tac: 240, gain: .26 }
  };
  const PRIM = { c: [0, 158, 224], m: [226, 0, 122], y: [255, 237, 0], cm: [46, 49, 146], cy: [0, 150, 64], my: [230, 31, 36], cmy: [52, 47, 44], k: [35, 31, 32] };
  const INK_NAMES = { c: "Cyan", m: "Magenta", y: "Yellow", k: "Black" };
  const s2l = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const l2s = v => { if (v <= 0) return 0; if (v >= 1) return 255; v = v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055; return Math.round(v * 255); };
  const mm2pt = v => v * 72 / 25.4, pt2mm = v => v * 25.4 / 72;
  const printDefaults = () => { doc.color = "rgb"; doc.paper = "coated"; doc.tac = 300; doc.bleed = 0; doc.slug = 0; };
  printDefaults();
  const pv = { plates: { c: true, m: true, y: true, k: true }, tacHi: false, sub: "sep" };
  let pm = null;
  function printModel() {
    const P = PAPERS[doc.paper] || PAPERS.coated, tacL = (doc.tac || P.tac) / 100;
    const key = `${doc.paper}|${tacL}`;
    if (pm && pm.key === key) return pm;
    const W = P.paper.map(s2l), pr = {};
    // solids are measured on white stock: the paper's tint carries through them
    Object.keys(PRIM).forEach(k => { pr[k] = PRIM[k].map(s2l).map((v, i) => v * W[i]); });
    const g = P.gain;
    const gain = c => c + 4 * g * c * (1 - c);
    const ungain = e => (e <= 0 ? 0 : e >= 1 ? 1 : ((1 + 4 * g) - Math.sqrt((1 + 4 * g) ** 2 - 16 * g * e)) / (8 * g));
    const Kt = pr.k.map((v, i) => v / W[i]);
    const model = (c, m, y, k, out) => {
      c = gain(c); m = gain(m); y = gain(y); k = gain(k);
      const C = 1 - c, M = 1 - m, Y = 1 - y;
      const w0 = C * M * Y, wc = c * M * Y, wm = C * m * Y, wy = C * M * y, wcm = c * m * Y, wcy = c * M * y, wmy = C * m * y, wcmy = c * m * y;
      for (let i = 0; i < 3; i++) out[i] = (w0 * W[i] + wc * pr.c[i] + wm * pr.m[i] + wy * pr.y[i] + wcm * pr.cm[i] + wcy * pr.cy[i] + wmy * pr.my[i] + wcmy * pr.cmy[i]) * (1 - k + k * Kt[i]);
      return out;
    };
    const L = v => .2126 * v[0] + .7152 * v[1] + .0722 * v[2], Lw = L(W), Lk = L(pr.k);
    const enc = v => Math.pow(Math.max(0, v), 1 / 2.2);
    const o0 = [0, 0, 0], o1 = [0, 0, 0];
    // separate one sRGB colour into C, M, Y, K (0..1): black from lightness (most for greys,
    // none in highlights), then C, M and Y solved so the printed colour matches as closely as the inks allow
    const sep = (r, gg, b) => {
      const t = [s2l(r), s2l(gg), s2l(b)], te = t.map(enc);
      const chroma = (Math.max(r, gg, b) - Math.min(r, gg, b)) / 255;
      let ke = (Lw - L(t)) / (Lw - Lk); ke = ke < 0 ? 0 : ke > 1 ? 1 : ke;
      const amt = Math.max(.3, 1 - chroma * 1.25), hi = ke < .22 ? 0 : ke < .5 ? (ke - .22) / .28 : 1;
      const k = ungain(ke) * amt * hi;
      let x = [Math.max(0, 1 - r / 255 - k), Math.max(0, 1 - gg / 255 - k), Math.max(0, 1 - b / 255 - k)];
      for (let it = 0; it < 12; it++) {
        model(x[0], x[1], x[2], k, o0);
        const f = [enc(o0[0]) - te[0], enc(o0[1]) - te[1], enc(o0[2]) - te[2]];
        if (Math.abs(f[0]) + Math.abs(f[1]) + Math.abs(f[2]) < 1e-3) break;
        const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], h = 1e-3;
        for (let j = 0; j < 3; j++) {
          const xs = x.slice(); xs[j] = Math.min(1, xs[j] + h); const hh = xs[j] - x[j] || -h; if (!(xs[j] - x[j])) xs[j] = x[j] - h;
          model(xs[0], xs[1], xs[2], k, o1);
          for (let i = 0; i < 3; i++) J[i][j] = (enc(o1[i]) - enc(o0[i])) / hh;
        }
        // solve J·d = -f (Cramer), damped
        const det = J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) - J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) + J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0]);
        if (Math.abs(det) < 1e-9) break;
        const col = (j, v) => J.map((row, i) => row.map((q, jj) => (jj === j ? v[i] : q)));
        const d3 = Mx => Mx[0][0] * (Mx[1][1] * Mx[2][2] - Mx[1][2] * Mx[2][1]) - Mx[0][1] * (Mx[1][0] * Mx[2][2] - Mx[1][2] * Mx[2][0]) + Mx[0][2] * (Mx[1][0] * Mx[2][1] - Mx[1][1] * Mx[2][0]);
        const nf = f.map(v => -v);
        for (let j = 0; j < 3; j++) x[j] = Math.min(1, Math.max(0, x[j] + .8 * d3(col(j, nf)) / det));
      }
      let [c, m, y] = x;
      const tot = c + m + y + k;
      if (tot > tacL) { const s = Math.max(0, tacL - k) / Math.max(1e-6, c + m + y); c *= s; m *= s; y *= s; }
      return [c, m, y, k];
    };
    // a 17³ grid of separations, spread to a 64³ table (6 bits a channel) for the pixel pass
    const N = 17, grid = new Float32Array(N * N * N * 4), step = 255 / (N - 1);
    for (let ri = 0; ri < N; ri++) for (let gi = 0; gi < N; gi++) for (let bi = 0; bi < N; bi++) {
      const v = sep(ri * step, gi * step, bi * step), q = ((ri * N + gi) * N + bi) * 4;
      grid[q] = v[0]; grid[q + 1] = v[1]; grid[q + 2] = v[2]; grid[q + 3] = v[3];
    }
    const lerpGrid = (r, gg, b, out) => {
      const fr = r / step, fg = gg / step, fb = b / step;
      const r0 = Math.min(N - 2, fr | 0), g0 = Math.min(N - 2, fg | 0), b0 = Math.min(N - 2, fb | 0), dr = fr - r0, dg = fg - g0, db = fb - b0;
      for (let ch = 0; ch < 4; ch++) {
        const at = (a, bb, cc) => grid[((a * N + bb) * N + cc) * 4 + ch];
        const c00 = at(r0, g0, b0) * (1 - db) + at(r0, g0, b0 + 1) * db, c01 = at(r0, g0 + 1, b0) * (1 - db) + at(r0, g0 + 1, b0 + 1) * db;
        const c10 = at(r0 + 1, g0, b0) * (1 - db) + at(r0 + 1, g0, b0 + 1) * db, c11 = at(r0 + 1, g0 + 1, b0) * (1 - db) + at(r0 + 1, g0 + 1, b0 + 1) * db;
        out[ch] = (c00 * (1 - dg) + c01 * dg) * (1 - dr) + (c10 * (1 - dg) + c11 * dg) * dr;
      }
      return out;
    };
    const CT = new Uint8Array(262144 * 4), tmp = [0, 0, 0, 0];
    for (let i = 0; i < 262144; i++) {
      lerpGrid(((i >> 12) << 2) + 2, (((i >> 6) & 63) << 2) + 2, ((i & 63) << 2) + 2, tmp);
      const q = i * 4; CT[q] = tmp[0] * 255 + .5; CT[q + 1] = tmp[1] * 255 + .5; CT[q + 2] = tmp[2] * 255 + .5; CT[q + 3] = tmp[3] * 255 + .5;
    }
    pm = { key, model, sep, lerpGrid, CT, PT: null, ptKey: "", tac: tacL, paper: P };
    return pm;
  }
  // the printed look of every table entry, for the plates that are switched on
  function proofTable() {
    const m = printModel(), pl = pv.plates, key = `${pl.c}${pl.m}${pl.y}${pl.k}`;
    if (m.PT && m.ptKey === key) return m.PT;
    const PT = new Uint8Array(262144 * 3), o = [0, 0, 0], CT = m.CT;
    for (let i = 0; i < 262144; i++) {
      const q = i * 4;
      m.model(pl.c ? CT[q] / 255 : 0, pl.m ? CT[q + 1] / 255 : 0, pl.y ? CT[q + 2] / 255 : 0, pl.k ? CT[q + 3] / 255 : 0, o);
      PT[i * 3] = l2s(o[0]); PT[i * 3 + 1] = l2s(o[1]); PT[i * 3 + 2] = l2s(o[2]);
    }
    m.PT = PT; m.ptKey = key;
    return PT;
  }
  const allPlates = () => pv.plates.c && pv.plates.m && pv.plates.y && pv.plates.k;
  const printViewOn = () => !present && (!!view.proof || !allPlates() || pv.tacHi);
  // the proof is painted over the artwork, under the selection handles
  const proofCv = document.createElement("canvas");
  proofCv.className = "cx-proofcv"; proofCv.setAttribute("aria-hidden", "true"); proofCv.hidden = true;
  if (cv.upperCanvasEl && cv.upperCanvasEl.parentNode) cv.upperCanvasEl.parentNode.insertBefore(proofCv, cv.upperCanvasEl);
  let proofRaf = 0;
  function proofPass() {
    proofRaf = 0;
    if (!printViewOn()) { proofCv.hidden = true; return; }
    const src = cv.lowerCanvasEl, W = src.width, H = src.height;
    if (!W || !H) return;
    if (proofCv.width !== W || proofCv.height !== H) { proofCv.width = W; proofCv.height = H; }
    proofCv.style.width = src.style.width; proofCv.style.height = src.style.height;
    const im = cv.contextContainer.getImageData(0, 0, W, H), d = im.data, n = d.length;
    const PT = proofTable(), CT = pm.CT, lim = Math.round(pm.tac * 255), hi = pv.tacHi;
    // a 4×4 ordered dither before the 6-bit lookup keeps smooth gradients from banding
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let p = 0, px = 0; p < n; p += 4, px++) {
      const xx = px % W, t = B4[((((px - xx) / W) & 3) << 2) | (xx & 3)] >> 2;
      const r = Math.min(255, d[p] + t), g = Math.min(255, d[p + 1] + t), bb = Math.min(255, d[p + 2] + t);
      const i = ((r >> 2) << 12) | ((g >> 2) << 6) | (bb >> 2), q = i * 3;
      if (hi) { const c4 = i * 4; if (CT[c4] + CT[c4 + 1] + CT[c4 + 2] + CT[c4 + 3] > lim - 3) { d[p] = 0; d[p + 1] = 214; d[p + 2] = 120; continue; } }
      d[p] = PT[q]; d[p + 1] = PT[q + 1]; d[p + 2] = PT[q + 2];
    }
    proofCv.getContext("2d").putImageData(im, 0, 0);
    proofCv.hidden = false;
  }
  cv.on("after:render", ({ ctx }) => {
    if (ctx !== cv.contextContainer || exporting()) return;
    if (printViewOn()) { if (!proofRaf) proofRaf = requestAnimationFrame(proofPass); }
    else if (!proofCv.hidden) proofCv.hidden = true;
  });
  // Overprint Preview: inks marked to overprint mix with what's under them instead of knocking it out
  const baseRender = F.Object.prototype.render;
  F.Object.prototype.render = function (ctx) {
    if (view.overprint && (this.opFill || this.opStroke) && !exporting() && (!this.globalCompositeOperation || this.globalCompositeOperation === "source-over")) {
      this.globalCompositeOperation = "multiply"; baseRender.call(this, ctx); this.globalCompositeOperation = "source-over"; return;
    }
    return baseRender.call(this, ctx);
  };
  // the ink under the pointer, in the Separations panel
  let inkRaf = 0, inkEv = null;
  stage.addEventListener("pointermove", e => {
    if (ltab !== "print" || pv.sub !== "sep" || innerWidth < 900) return;
    inkEv = e; if (inkRaf) return;
    inkRaf = requestAnimationFrame(() => {
      inkRaf = 0; const box = $("[data-inks]", leftP); if (!box || !inkEv) return;
      const r = cv.lowerCanvasEl.getBoundingClientRect(), d = cv.lowerCanvasEl.width / r.width;
      const x = Math.floor((inkEv.clientX - r.left) * d), y = Math.floor((inkEv.clientY - r.top) * d);
      if (x < 0 || y < 0 || x >= cv.lowerCanvasEl.width || y >= cv.lowerCanvasEl.height) return;
      const px = cv.contextContainer.getImageData(x, y, 1, 1).data, v = printModel().sep(px[0], px[1], px[2]);
      ["c", "m", "y", "k"].forEach((k, i) => { const el = $(`[data-ink="${k}"]`, box); if (el) el.textContent = Math.round(v[i] * 100) + "%"; });
      const tot = Math.round((v[0] + v[1] + v[2] + v[3]) * 100), t = $("[data-ink=total]", box);
      if (t) { t.textContent = tot + "%"; t.classList.toggle("is-over", tot > (doc.tac || 300)); }
    });
  });
  stage.addEventListener("pointerleave", () => { const box = $("[data-inks]", leftP); if (box) $$("[data-ink]", box).forEach(el => { el.textContent = "–"; el.classList.remove("is-over"); }); });

  /* ---------- Preflight ---------- */
  const SEV = { error: 0, warn: 1, info: 2 };
  let pfCache = null, pfKey = "";
  const abOf = o => { const b = o.getBoundingRect(true, true), cx2 = b.left + b.width / 2, cy2 = b.top + b.height / 2; return doc.artboards.find(a => cx2 >= a.x && cx2 <= a.x + a.w && cy2 >= a.y && cy2 <= a.y + a.h) || null; };
  const fontOk = o => { const f = o.fontFamily; try { return !f || /^(Georgia|Arial|Helvetica|Times New Roman|Courier New|system-ui|sans-serif|serif|monospace)$/i.test(f) || document.fonts.check(`${o.fontStyle === "italic" ? "italic " : ""}${o.fontWeight || 400} 16px "${f}"`) || document.fonts.check(`16px "${f}"`); } catch (e) { return true; } };
  const solidOf = c => { const h = toHex(typeof c === "string" ? c : null); return h ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : null; };
  function preflight() {
    const key = `${hist.i}|${hist.stack.length}|${curId}|${doc.bleed}|${doc.tac}|${doc.paper}|${doc.color}`;
    if (pfCache && key === pfKey) return pfCache;
    const out = [], add = (sev, title, detail, o, fix) => out.push({ sev, title, detail, o, fix });
    const tops = cv.getObjects(), all = flat(tops), b = doc.bleed || 0, safe = mm2pt(3), lbl = o => o.name || (isText(o) ? `"${String(o.text || "").slice(0, 24)}"` : o.type);
    let edgeNoBleed = false;
    tops.forEach(o => {
      if (o.visible === false) { add("info", "Hidden object", `${lbl(o)} won't print.`, o); return; }
      const r = o.getBoundingRect(true, true), a = abOf(o);
      const onAny = doc.artboards.some(q => r.left < q.x + q.w && r.left + r.width > q.x && r.top < q.y + q.h && r.top + r.height > q.y);
      if (!onAny) { add("info", "Outside every artboard", `${lbl(o)} sits on the pasteboard and won't print.`, o); return; }
      if (!a) return;
      const e = .5, touches = [r.left <= a.x + e, r.top <= a.y + e, r.left + r.width >= a.x + a.w - e, r.top + r.height >= a.y + a.h - e];
      if (touches.some(Boolean) && !isText(o)) {
        if (!b) edgeNoBleed = true;
        else {
          const short = [touches[0] && r.left > a.x - b + e, touches[1] && r.top > a.y - b + e, touches[2] && r.left + r.width < a.x + a.w + b - e, touches[3] && r.top + r.height < a.y + a.h + b - e];
          if (short.some(Boolean)) add("warn", "Doesn't reach the bleed", `${lbl(o)} stops at the trim. Extend it ${round(pt2mm(b), 1)} mm past the edge so no white shows after cutting.`, o);
        }
      }
      if (isText(o)) {
        const near = r.left < a.x + safe || r.top < a.y + safe || r.left + r.width > a.x + a.w - safe || r.top + r.height > a.y + a.h - safe;
        if (near) add("warn", "Text near the trim", `${lbl(o)} is within 3 mm of the edge and could be cut.`, o);
      }
    });
    all.forEach(o => {
      if (o.visible === false) return;
      const sc = Math.max(Math.abs(o.scaleX || 1), Math.abs(o.scaleY || 1));
      if (o.type === "image") {
        const w = o.width || 0, sw = o.getScaledWidth(), ppi = sw ? Math.round(w * 72 / sw) : 0;
        if (ppi && ppi < 150) add("error", `Low resolution image · ${ppi} ppi`, `${lbl(o)} will print soft. Use an image at least ${Math.ceil(sw * 300 / 72)} px wide at this size, or make it smaller.`, o);
        else if (ppi && ppi < 300) add("warn", `Image below 300 ppi · ${ppi} ppi`, `${lbl(o)} may look soft in print.`, o);
      }
      if (o.stroke && o.strokeWidth && !isText(o)) {
        const sw = o.strokeWidth * (o.strokeUniform ? 1 : sc);
        if (sw < .25) add("warn", `Hairline stroke · ${round(sw, 2)} pt`, `${lbl(o)} is thinner than 0.25 pt and may break up or vanish.`, o, "pf-stroke");
      }
      if (isText(o)) {
        const size = (o.fontSize || 0) * Math.abs(o.scaleY || 1);
        if (size < 6) add("warn", `Very small text · ${round(size, 1)} pt`, `${lbl(o)} is under 6 pt.`, o);
        if (!fontOk(o)) add("error", "Font not loaded", `${o.fontFamily} isn't available, so ${lbl(o)} would print in a fallback font.`, o);
        const rgb = solidOf(o.fill);
        if (rgb && size < 14) {
          const v = printModel().sep(...rgb);
          if (v[3] > .8 && v[0] + v[1] + v[2] > .2) add("warn", "Rich black on small text", `${lbl(o)} prints in four inks (C${Math.round(v[0] * 100)} M${Math.round(v[1] * 100)} Y${Math.round(v[2] * 100)} K${Math.round(v[3] * 100)}). A slight misregister would blur it.`, o, "pf-kblack");
        }
      }
      if (o.opFill) { const rgb = solidOf(o.fill); if (rgb && rgb[0] > 248 && rgb[1] > 248 && rgb[2] > 248) add("error", "White set to overprint", `${lbl(o)} would disappear on press.`, o, "pf-noop"); }
    });
    if (edgeNoBleed) out.push({ sev: "warn", title: "Artwork touches the edge, no bleed", detail: "Printers trim with a small tolerance. Add 3 mm of bleed and extend edge artwork into it.", o: null, fix: "pf-bleed" });
    out.sort((p, q) => SEV[p.sev] - SEV[q.sev]);
    pfCache = out; pfKey = key;
    return out;
  }
  const pfCounts = list => ({ error: list.filter(x => x.sev === "error").length, warn: list.filter(x => x.sev === "warn").length, info: list.filter(x => x.sev === "info").length });

  /* ---------- The Print panel (lower dock) ---------- */
  const tg = (act2, on, label, icon) => `<button type="button" class="cx-toggle${on ? " is-on" : ""}" data-act="${act2}" aria-pressed="${!!on}">${icon ? ui(icon) : ""}<span>${label}</span></button>`;
  function printPanel() {
    const P = PAPERS[doc.paper] || PAPERS.coated, o = cv.getActiveObject(), objs = o ? active() : [];
    const head = `<div class="cx-pp-doc"><div><b>${doc.color === "cmyk" ? "CMYK" : "RGB"}</b> · <span>${tr(P.name)}</span> · <span>${tr("Ink limit")} ${doc.tac || P.tac}%</span> · <span>${tr("Bleed")} ${round(pt2mm(doc.bleed || 0), 1)} mm</span></div><button type="button" class="cx-btn" data-act="doc-setup">${tr("Setup…")}</button></div>
      <div class="cx-seg is-wide cx-pp-sub">${[["sep", "Separations"], ["pre", "Preflight"]].map(([k, l]) => `<button type="button" data-act="pp-sub:${k}" class="${pv.sub === k ? "is-on" : ""}">${tr(l)}${k === "pre" ? pfBadge() : ""}</button>`).join("")}</div>`;
    if (pv.sub === "pre") {
      const list = preflight(), n = pfCounts(list);
      return head + `<div class="cx-pf-sum"><span class="is-error"><i></i>${n.error} ${n.error === 1 ? tr("error") : tr("errors")}</span><span class="is-warn"><i></i>${n.warn} ${n.warn === 1 ? tr("warning") : tr("warnings")}</span><span class="is-info"><i></i>${n.info} ${tr("info")}</span></div>
        ${list.length ? `<ul class="cx-pf">${list.map((x, i) => `<li class="is-${x.sev}"><button type="button" class="cx-pf-go" data-act="pf-go:${i}"${x.o ? "" : " disabled"}><i></i><span><b>${esc(tr(x.title))}</b><em>${esc(x.detail)}</em></span></button>${x.fix ? `<button type="button" class="cx-btn" data-act="${x.fix}:${i}">${tr("Fix")}</button>` : ""}</li>`).join("")}</ul>`
          : `<div class="cx-empty">${ui("check")}<b>${tr("Ready for print")}</b><span>${tr("No problems found in resolution, strokes, text, fonts, bleed or overprint.")}</span></div>`}`;
    }
    const plate = (k, label, sw) => `<li><button type="button" class="cx-pl-eye${k === "all" ? (allPlates() ? " is-on" : "") : pv.plates[k] ? " is-on" : ""}" data-act="plate:${k}" aria-label="${esc(tr("Show") + " " + label)}">${ui(k === "all" ? "eye" : (pv.plates[k] ? "eye" : "eye-off"))}</button><span class="cx-pl-sw" style="background:${sw}"></span><span class="cx-pl-n">${tr(label)}</span><output data-ink="${k === "all" ? "total" : k}">–</output></li>`;
    return head + `<div class="cx-pp-tg">${tg("toggle:proof", view.proof, "Proof Colors")}${tg("toggle:overprint", view.overprint, "Overprint Preview")}</div>
      <ul class="cx-plates" data-inks>
        ${plate("all", "CMYK", "conic-gradient(#00a0e0 0 25%, #e2007a 0 50%, #ffed00 0 75%, #231f20 0)")}
        ${plate("c", "Cyan", "#00a0e0")}${plate("m", "Magenta", "#e2007a")}${plate("y", "Yellow", "#ffed00")}${plate("k", "Black", "#231f20")}
      </ul>
      <p class="cx-pp-hint">${tr("Point at the artwork to read its inks. The last row is the total.")}</p>
      <div class="cx-pp-tg">${tg("pp-tac", pv.tacHi, `${tr("Highlight ink over")} ${doc.tac || P.tac}%`)}</div>
      ${objs.length ? `<h4 class="cx-h4">${tr("Attributes")}</h4><div class="cx-pp-tg">${tg("op:fill", objs.every(x => x.opFill), "Overprint Fill")}${tg("op:stroke", objs.every(x => x.opStroke), "Overprint Stroke")}</div>` : ""}
      <p class="cx-pp-note">${tr("Simulated from the paper settings in Document Setup: solid inks and their overprints with dot gain. It's a close preview, not an ICC conversion.")}</p>`;
  }
  const pfBadge = () => { const n = pfCounts(preflight()); return n.error ? `<em class="cx-pf-badge is-error">${n.error}</em>` : n.warn ? `<em class="cx-pf-badge is-warn">${n.warn}</em>` : ""; };
  function printOn() { pv.sub = pv.sub || "sep"; }
  function setPrint(k, v) {
    if (k === "ds-color") doc.color = v === "cmyk" ? "cmyk" : "rgb";
    else if (k === "ds-paper") { doc.paper = PAPERS[v] ? v : "coated"; doc.tac = PAPERS[doc.paper].tac; }
    else if (k === "ds-tac") doc.tac = clamp(Math.round(+v) || 300, 180, 400);
    else if (k === "ds-bleed") doc.bleed = mm2pt(clamp(+v || 0, 0, 50));
    else if (k === "ds-slug") doc.slug = mm2pt(clamp(+v || 0, 0, 100));
    pm = pm && pm.key === `${doc.paper}|${(doc.tac || 300) / 100}` ? pm : null;
    note("Document Setup"); changed(); cv.requestRenderAll(); refreshUI();
  }
  function printAct(name, arg) {
    switch (name) {
      case "pp-sub": pv.sub = arg; renderLeft(); return true;
      case "plate":
        if (arg === "all") { const on = !allPlates(); Object.keys(pv.plates).forEach(k => { pv.plates[k] = on; }); }
        else pv.plates[arg] = !pv.plates[arg];
        renderLeft(); cv.requestRenderAll(); return true;
      case "pp-tac": pv.tacHi = !pv.tacHi; renderLeft(); cv.requestRenderAll(); return true;
      case "glyphs": if (innerWidth < 900) { toast(tr("Glyphs is on bigger screens.")); return true; } ltab = "glyphs"; if (view.hideUI) { view.hideUI = false; applyViewClasses(); } renderLeft(); return true;
      case "print-panel": pv.sub = arg || "sep"; ltab = "print"; if (view.hideUI) { view.hideUI = false; applyViewClasses(); } renderLeft(); return true;
      case "op": active().forEach(o => { const k2 = arg === "stroke" ? "opStroke" : "opFill"; o[k2] = !active().every(x => x[k2]); if (!o[k2]) delete o[k2]; o.dirty = true; }); if (!view.overprint && active().some(o => o.opFill || o.opStroke)) toast(tr("Turn on Overprint Preview to see it.")); note("Overprint"); changed(); cv.requestRenderAll(); renderLeft(); return true;
      case "ds-color": setPrint("ds-color", arg); if (dialog.querySelector("[data-dscolor]")) $$("[data-dscolor] button", dialog).forEach(b => b.classList.toggle("is-on", b.dataset.act === "ds-color:" + arg)); return true;
      case "pf-go": { const x = (pfCache || [])[+arg]; if (x && x.o) { if (x.o.visible === false) { x.o.set("visible", true); } if (tool !== "select") setTool("select"); cv.setActiveObject(x.o); act("fit-sel"); cv.requestRenderAll(); refreshUI(); } return true; }
      case "pf-stroke": { const x = (pfCache || [])[+arg]; if (x && x.o) { x.o.set({ strokeWidth: .25, strokeUniform: true }); x.o.dirty = true; note("Stroke Weight"); changed(); cv.requestRenderAll(); refreshUI(); } return true; }
      case "pf-noop": { const x = (pfCache || [])[+arg]; if (x && x.o) { delete x.o.opFill; note("Overprint"); changed(); cv.requestRenderAll(); refreshUI(); } return true; }
      case "pf-kblack": { const x = (pfCache || [])[+arg]; if (x && x.o) { x.o.set("fill", "#231f20"); note("Black Ink Only"); changed(); cv.requestRenderAll(); refreshUI(); } return true; }
      case "pf-bleed": doc.bleed = mm2pt(3); note("Document Setup"); changed(); cv.requestRenderAll(); refreshUI(); return true;
      default: return false;
    }
  }

  function proAct(name, arg, el) {
    switch (name) {
      case "tab-open": openDesign(arg); return true;
      case "tab-close": closeTab(arg); return true;
      case "tab-new": flushSave().catch(() => {}).then(showHome); return true;
      case "tab-rename": return true;
      case "ws-menu": openMenuAt(el, menuItems([...Object.entries(WORKSPACES).map(([k, w]) => [w.name, "", "ws:" + k, "ws:" + k]), "-", ["Reset Workspace", "", "ws:" + wsKey]])); return true;
      case "ws": applyWorkspace(arg, true); return true;
      default: return printAct(name, arg);
    }
  }
  function g4Act(name, arg) {
    switch (name) {
      case "trace": traceOpen(); return true;
      case "trace-ok": traceEnd(true); return true;
      case "trace-cancel": traceEnd(false); return true;
      case "profile": active().forEach(o => { if (isOpenPath(o)) { o.widthPts = WIDTH_PROFILES[arg] ? WIDTH_PROFILES[arg].map(q => Object.assign({}, q)) : null; o.dirty = true; o.setCoords(); } }); cv.requestRenderAll(); note("Width Profile"); changed(); refreshUI(); return true;
      case "ap-add": active().forEach(o => { if (isText(o) || o.type === "image" || o.type === "group") return; const q = arg === "fill" ? { k: "fill", c: "#1f7aff", a: .5, pos: "below" } : { k: "stroke", c: "#111111", w: Math.max(4, (o.strokeWidth || 0) + 6), pos: "below" }; o.paints = (o.paints || []).concat(q); o.dirty = true; o.setCoords(); }); cv.requestRenderAll(); note("Appearance"); changed(); refreshUI(); return true;
      case "ap-del": active().forEach(o => { if (o.paints) { o.paints = o.paints.filter((_, i) => i !== +arg); if (!o.paints.length) o.paints = null; o.dirty = true; o.setCoords(); } }); cv.requestRenderAll(); note("Appearance"); changed(); refreshUI(); return true;
      default: return false;
    }
  }

  /* =====================================================================
     Illustrator commands: Transform Again and Each, Paste in Front and Back, Offset Path,
     Outline Stroke, Create Outlines, Divide, Minus Back, Align to a key object, editing inside groups
     ===================================================================== */
  const cloneOf = o => new Promise(r => o.clone(r, PROPS));
  const topIndex = list => Math.max(...list.map(o => cv.getObjects().indexOf(o)));
  const lowIndex = list => Math.min(...list.map(o => cv.getObjects().indexOf(o)));

  // --- Transform Again: Ctrl D repeats the last move, scale or turn. After an Alt-drag copy it repeats the copy too.
  let lastTx = null, txStart = null, altCopy = false;
  cv.on("mouse:down:before", e => { altCopy = tool === "select" && !!(e.e && e.e.altKey); });
  cv.on("before:transform", e => {
    const o = e.transform && e.transform.target;
    txStart = o ? { o, w: o.getScaledWidth(), h: o.getScaledHeight(), c: o.getCenterPoint(), a: o.angle } : null;
  });
  cv.on("object:modified", e => {
    const s = txStart; txStart = null;
    if (!s || !e.transform || e.target !== s.o) return;
    const o = e.target, c = o.getCenterPoint();
    lastTx = { dx: c.x - s.c.x, dy: c.y - s.c.y, sx: o.getScaledWidth() / (s.w || 1), sy: o.getScaledHeight() / (s.h || 1), da: o.angle - s.a, copy: altCopy && e.transform.action === "drag", sel: o };
  });
  function applyTx(o, tx) {
    const c = o.getCenterPoint();
    if (Math.abs(tx.sx - 1) > 1e-4 || Math.abs(tx.sy - 1) > 1e-4) o.set({ scaleX: o.scaleX * tx.sx, scaleY: o.scaleY * tx.sy });
    if (tx.da) o.rotate((((o.angle + tx.da) % 360) + 360) % 360);
    o.setPositionByOrigin(new F.Point(c.x + tx.dx, c.y + tx.dy), "center", "center");
    o.setCoords();
  }
  // paste a clone on the canvas, keeping its place in a multi-selection
  function addClone(c, index = null) {
    if (c.type === "activeSelection") { c.canvas = cv; c.forEachObject((x, k) => { applyToolState(x); if (index == null) cv.add(x); else cv.insertAt(x, index + k); }); c.setCoords(); }
    else { applyToolState(c); if (index == null) cv.add(c); else cv.insertAt(c, index); }
    return c;
  }
  function transformAgain() {
    const o = cv.getActiveObject();
    if (!lastTx || !o) return false;
    if (lastTx.each) { doEach(lastTx.each); return true; }
    if (!lastTx.copy && o !== lastTx.sel) return false;
    const tx = lastTx;
    if (tx.copy) {
      cloneOf(o).then(c => {
        cv.discardActiveObject();
        hist.busy++; addClone(c); hist.busy--;
        applyTx(c, tx);
        tx.sel = c;
        cv.setActiveObject(c); if (c.type !== "activeSelection") cv.fire("object:modified", { target: c });
        cv.requestRenderAll(); note("Transform Again"); changed(); refreshUI();
      });
    } else {
      applyTx(o, tx); if (o.type !== "activeSelection") cv.fire("object:modified", { target: o });
      cv.requestRenderAll(); note("Transform Again"); changed(); refreshUI();
    }
    return true;
  }

  // --- Transform Each: scale, move and turn every selected object about its own centre
  function eachDialog() {
    if (!active().length) { toast(tr("Select one or more objects first.")); return; }
    openDialog("Transform Each", `<div class="cx-form">
      <span class="cx-lbl">Scale</span><div class="cx-g2">${num("te-sx", 100, { label: "H", unit: "%" })}${num("te-sy", 100, { label: "V", unit: "%" })}</div>
      <span class="cx-lbl">Move</span><div class="cx-g2">${num("te-dx", 0, { label: "H", unit: "px" })}${num("te-dy", 0, { label: "V", unit: "px" })}</div>
      ${num("te-a", 0, { label: "Rotate", unit: "°", wide: true })}
      <label class="cx-switch"><input type="checkbox" data-te-copy><i></i><span>Make copies</span></label>
      <label class="cx-switch"><input type="checkbox" data-te-rand><i></i><span>Random amounts for each object</span></label>
      <p class="cx-note">Each object changes about its own centre. Ctrl D repeats it.</p></div>`, [["Cancel", "close-dialog"], ["Apply", "do-each", true]]);
  }
  async function doEach(p) {
    if (!p) {
      const v = k => +($(`[data-k="${k}"]`, dialog) || {}).value || 0;
      p = { sx: v("te-sx") / 100 || 1, sy: v("te-sy") / 100 || 1, dx: v("te-dx"), dy: v("te-dy"), da: v("te-a"), copy: $("[data-te-copy]", dialog).checked, rand: $("[data-te-rand]", dialog).checked };
      closeDialog();
    }
    const list = active().slice();
    if (!list.length) return;
    cv.discardActiveObject();
    const out = [];
    hist.busy++;
    for (const o of list) {
      const r = () => (p.rand ? Math.random() : 1);
      const tx = { sx: 1 + (p.sx - 1) * r(), sy: 1 + (p.sy - 1) * r(), dx: p.dx * r(), dy: p.dy * r(), da: p.da * r() };
      let t = o;
      if (p.copy) { t = await cloneOf(o); applyToolState(t); cv.insertAt(t, cv.getObjects().indexOf(o) + 1); }
      applyTx(t, tx); cv.fire("object:modified", { target: t }); out.push(t);
    }
    hist.busy--;
    lastTx = { each: p };
    reselect(out); note("Transform Each"); changed(); refreshUI();
  }

  // --- Paste in Front / Back: in place, straight above or below what's selected
  function pasteRel(front) {
    if (!clip) { toast(tr("Copy something first.")); return; }
    const sel = active(), n = cv.getObjects().length;
    const index = sel.length ? (front ? topIndex(sel) + 1 : lowIndex(sel)) : (front ? n : 0);
    clip.clone(c => {
      cv.discardActiveObject();
      note(front ? "Paste in Front" : "Paste in Back");
      addClone(c, index);
      cv.setActiveObject(c); cv.requestRenderAll(); changed(); refreshUI();
    }, PROPS);
  }

  // --- Offset Path and Outline Stroke (paper.js with the paperjs-offset helper)
  const ensureOffset = () => ensurePaper().then(() => (window.paperjsOffset ? null : loadScript("js/vendor/paperjs-offset.min.js")));
  const visStroke = o => (o.strokeUniform ? o.strokeWidth : o.strokeWidth * (Math.abs(o.scaleX) + Math.abs(o.scaleY)) / 2);
  function offsetDialog() {
    if (!active().some(editable)) { toast(tr("Select a shape or path to offset.")); return; }
    openDialog("Offset Path", `<div class="cx-form">${num("op-d", 10, { label: "Offset", unit: "px", wide: true })}
      <label class="cx-field"><span>Joins</span>${sel("op-join", "miter", [["miter", "Miter"], ["round", "Round"], ["bevel", "Bevel"]], "Joins")}</label>
      ${num("op-lim", 4, { label: "Miter limit", min: 1, max: 50, wide: true })}
      <p class="cx-note">Makes a new outline this far outside the shape. Use a minus number to go inside.</p></div>`, [["Cancel", "close-dialog"], ["Offset", "do-offset", true]]);
  }
  async function doOffset() {
    const d = +($('[data-k="op-d"]', dialog) || {}).value || 0, join = ($('[data-k="op-join"]', dialog) || {}).value || "miter", limit = +($('[data-k="op-lim"]', dialog) || {}).value || 4;
    closeDialog();
    const list = cv.getObjects().filter(o => active().includes(o) && editable(o));
    if (!list.length || !d) return;
    try { await ensureOffset(); } catch (e) { toast(tr("Couldn't load the shape tools. Check your connection.")); return; }
    const PO = window.paperjsOffset.PaperOffset, made = [];
    cv.discardActiveObject();
    hist.busy++;
    list.forEach(o => {
      const item = paperOf(o); if (!item) return;
      const res = isOpenPath(o) ? PO.offsetStroke(item, Math.abs(d), { join, cap: o.strokeLineCap || "butt", limit, insert: false }) : PO.offset(item, d, { join, limit, insert: false });
      const look = isOpenPath(o) ? { fill: o.stroke || "#1f7aff", stroke: null, strokeWidth: 0, opacity: o.opacity } : styleOf(o);
      const objs = fromPaper(res, look, "Offset Path");
      const i = cv.getObjects().indexOf(o) + (d < 0 || isOpenPath(o) ? 1 : 0);
      objs.forEach((x, k) => { applyToolState(x); cv.insertAt(x, i + k); made.push(x); });
    });
    window.paper.project.clear();
    hist.busy--;
    if (!made.length) { toast(tr("Nothing left after offsetting. Try a smaller number.")); refreshUI(); return; }
    reselect(made); note("Offset Path"); changed(); refreshUI();
  }
  async function outlineStroke() {
    const list = cv.getObjects().filter(o => active().includes(o) && editable(o) && o.stroke && o.strokeWidth > 0);
    if (!list.length) { toast(tr("Select a shape or path with a stroke.")); return; }
    try { await ensureOffset(); } catch (e) { toast(tr("Couldn't load the shape tools. Check your connection.")); return; }
    const PO = window.paperjsOffset.PaperOffset, made = [];
    cv.discardActiveObject();
    hist.busy++;
    list.forEach(o => {
      const item = paperOf(o); if (!item) return;
      const w = visStroke(o) / 2, opts = { join: o.strokeLineJoin || "miter", cap: o.strokeLineCap || "butt", limit: o.strokeMiterLimit || 4, insert: false };
      const ring = isOpenPath(o) ? PO.offsetStroke(item, w, opts) : PO.offset(item, w, opts).subtract(PO.offset(item, -w, opts), { insert: false });
      const objs = fromPaper(ring, { fill: o.stroke, stroke: null, strokeWidth: 0, opacity: o.opacity, shadow: o.shadow }, "Outlined Stroke");
      if (!objs.length) return;
      const i = cv.getObjects().indexOf(o);
      if (o.fill && !isOpenPath(o)) {
        o.set({ stroke: null, strokeWidth: 0 });
        objs.forEach((x, k) => { applyToolState(x); cv.insertAt(x, i + 1 + k); });
        const g = new F.ActiveSelection([o, ...objs], { canvas: cv }).toGroup(); g.set({ name: "Outlined Stroke" }); cv.moveTo(g, i); applyToolState(g); made.push(g);
      } else {
        cv.remove(o);
        objs.forEach((x, k) => { applyToolState(x); cv.insertAt(x, i + k); made.push(x); });
      }
    });
    window.paper.project.clear();
    hist.busy--;
    reselect(made); note("Outline Stroke"); changed(); refreshUI();
  }

  // --- Create Outlines: text into shapes, with the real letter outlines of its font
  const fontFiles = {};
  const fontSlug = f => f.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const nearWeight = (family, w) => {
    const want = w === "bold" ? 700 : w === "normal" || !w ? 400 : +w || 400, have = FONTS[family] || [400, 700];
    return have.reduce((b, x) => (Math.abs(x - want) < Math.abs(b - want) ? x : b), have[0]);
  };
  function fontFile(family, weight, italic, subset = "latin") {
    const key = [family, weight, italic, subset].join("|");
    if (!fontFiles[key]) {
      fontFiles[key] = (window.opentype ? Promise.resolve() : loadScript("js/vendor/opentype.min.js"))
        .then(() => fetch(`https://cdn.jsdelivr.net/fontsource/fonts/${fontSlug(family)}@latest/${subset}-${weight}-${italic ? "italic" : "normal"}.woff`))
        .then(r => { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); })
        .then(b => window.opentype.parse(b))
        .catch(e => { delete fontFiles[key]; if (italic) return fontFile(family, weight, false, subset); throw e; });
    }
    return fontFiles[key];
  }
  async function textPathData(o) {
    const w = nearWeight(o.fontFamily, o.fontWeight), it = o.fontStyle === "italic";
    const font = await fontFile(o.fontFamily, w, it);
    let ext = null;
    const m = o.calcTransformMatrix(), P = (x, y) => F.util.transformPoint(new F.Point(x, y), m);
    const parts = [];
    let top = o._getTopOffset();
    for (let i = 0; i < o._textLines.length; i++) {
      const hl = o.getHeightOfLine(i), maxH = hl / o.lineHeight, base = top + maxH * (1 - o._fontSizeFraction);
      const left = o._getLeftOffset() + o._getLineLeftOffset(i);
      for (let j = 0; j < o._textLines[i].length; j++) {
        const ch = o._textLines[i][j], b = o.__charBounds[i] && o.__charBounds[i][j];
        if (!b || /\s/.test(ch)) continue;
        let f = font;
        if (!font.charToGlyphIndex(ch)) { if (!ext) ext = await fontFile(o.fontFamily, w, it, "latin-ext").catch(() => font); f = ext; }
        const size = o.getValueOfPropertyAt(i, j, "fontSize") || o.fontSize;
        const path = f.getPath(ch, left + b.left, base, size, { kerning: false });
        let d = "";
        path.commands.forEach(c => {
          const p = c.x != null ? P(c.x, c.y) : null;
          if (c.type === "M" || c.type === "L") d += `${c.type}${f2(p.x)} ${f2(p.y)}`;
          else if (c.type === "C") { const a = P(c.x1, c.y1), q = P(c.x2, c.y2); d += `C${f2(a.x)} ${f2(a.y)} ${f2(q.x)} ${f2(q.y)} ${f2(p.x)} ${f2(p.y)}`; }
          else if (c.type === "Q") { const a = P(c.x1, c.y1); d += `Q${f2(a.x)} ${f2(a.y)} ${f2(p.x)} ${f2(p.y)}`; }
          else if (c.type === "Z") d += "Z";
        });
        if (d) parts.push(d);
      }
      top += hl;
    }
    return parts.join(" ");
  }
  async function createOutlines() {
    const list = cv.getObjects().filter(o => active().includes(o) && isText(o) && !o.path && o.visible !== false && !o.locked);
    if (!list.length) { toast(tr("Select some text to turn into shapes.")); return; }
    if (list.some(o => o.isEditing)) list.forEach(o => o.isEditing && o.exitEditing());
    toast(tr("Getting the letter shapes…"));
    const made = [], done = [];
    for (const o of list) {
      let d = "";
      try { d = await textPathData(o); } catch (e) { toast(tr("Couldn't get this font's letter shapes. Check your connection.")); continue; }
      if (!d) continue;
      const p = new F.Path(d, { fill: o.fill, stroke: o.stroke, strokeWidth: o.strokeWidth, strokeUniform: o.strokeUniform, opacity: o.opacity, shadow: o.shadow,
        globalCompositeOperation: o.globalCompositeOperation, name: (o.text || "Text").trim().slice(0, 24) || "Outlined Text", kind: "shape" });
      made.push(p); done.push(o);
    }
    if (!made.length) return;
    cv.discardActiveObject();
    hist.busy++;
    done.forEach((o, k) => { const i = cv.getObjects().indexOf(o); cv.remove(o); applyToolState(made[k]); cv.insertAt(made[k], i); });
    hist.busy--;
    reselect(made); note("Create Outlines"); changed(); refreshUI();
    toast(tr("Text turned into shapes. You can edit the letters with Edit Points."));
  }

  // --- Divide and Minus Back (Combine Shapes)
  async function divideShapes() {
    const list = combinable();
    if (list.length < 2) { toast(tr("Select two or more shapes to divide.")); return; }
    try { await ensurePaper(); } catch (e) { paperReady = null; toast(tr("Couldn't load the shape tools. Check your connection.")); return; }
    cv.discardActiveObject();
    let pieces = [];                                   // [{ item, o }] from the bottom shape up
    list.forEach(o => {
      const s = paperOf(o); if (!s) return;
      const next = [];
      pieces.forEach(pc => {
        const inside = pc.item.intersect(s, { insert: false }), outside = pc.item.subtract(s, { insert: false });
        if (inside && Math.abs(inside.area) > .5) next.push({ item: inside, o });
        if (outside && Math.abs(outside.area) > .5) next.push({ item: outside, o: pc.o });
      });
      let rest = s;
      pieces.forEach(pc => { rest = rest.subtract(pc.item, { insert: false }); });
      if (rest && Math.abs(rest.area) > .5) next.push({ item: rest, o });
      pieces = next;
    });
    const base = cv.getObjects().indexOf(list[0]), made = [];
    pieces.forEach(pc => fromPaper(pc.item, Object.assign(styleOf(pc.o), { fill: pc.o.fill || "#1f7aff" }), "Divided Piece").forEach(x => made.push(x)));
    window.paper.project.clear();
    if (!made.length) { reselect(list); toast(tr("Nothing to divide. The shapes need to overlap.")); return; }
    hist.busy++;
    list.forEach(o => cv.remove(o));
    made.forEach((x, k) => { applyToolState(x); cv.insertAt(x, base + k); });
    hist.busy--;
    reselect(made); group();
    const g = cv.getActiveObject(); if (g && g.type === "group") g.set({ name: "Divide" });
    note("Divide"); changed(); refreshUI();
  }
  async function minusBack() {
    const list = combinable();
    if (list.length < 2) { toast(tr("Select two or more shapes. The front one stays.")); return; }
    try { await ensurePaper(); } catch (e) { paperReady = null; toast(tr("Couldn't load the shape tools. Check your connection.")); return; }
    cv.discardActiveObject();
    const front = list[list.length - 1];
    let res = paperOf(front);
    list.slice(0, -1).forEach(o => { const b = paperOf(o); if (b) res = res.subtract(b, { insert: false }); });
    const objs = res && Math.abs(res.area) > .5 ? fromPaper(res, Object.assign(styleOf(front), { fill: front.fill || "#1f7aff" }), "Minus Back") : [];
    window.paper.project.clear();
    if (!objs.length) { reselect(list); toast(tr("Nothing left after combining.")); return; }
    const i = lowIndex(list);
    hist.busy++;
    list.forEach(o => cv.remove(o));
    objs.forEach((x, k) => { applyToolState(x); cv.insertAt(x, i + k); });
    hist.busy--;
    reselect(objs); note("Minus Back"); changed(); refreshUI();
  }

  // --- Key object: with several things selected, click one of them again and the others align to it
  let keyObj = null, keyDown = null;
  cv.on("mouse:down", opt => {
    const s = cv.getActiveObject();
    keyDown = tool === "select" && s && s.type === "activeSelection" && opt.target === s && !(opt.e.shiftKey || opt.e.metaKey || opt.e.ctrlKey || opt.e.altKey)
      ? { x: opt.e.clientX ?? (opt.e.touches && opt.e.touches[0] ? opt.e.touches[0].clientX : 0), y: opt.e.clientY ?? (opt.e.touches && opt.e.touches[0] ? opt.e.touches[0].clientY : 0), p: cv.getPointer(opt.e, true) } : null;
  });
  cv.on("mouse:up", opt => {
    const k = keyDown; keyDown = null;
    const s = cv.getActiveObject();
    if (!k || !s || s.type !== "activeSelection") return;
    const ex = opt.e.clientX ?? (opt.e.changedTouches && opt.e.changedTouches[0] ? opt.e.changedTouches[0].clientX : k.x), ey = opt.e.clientY ?? (opt.e.changedTouches && opt.e.changedTouches[0] ? opt.e.changedTouches[0].clientY : k.y);
    if (Math.hypot(ex - k.x, ey - k.y) > 3) return;
    const hit = cv._searchPossibleTargets(s.getObjects(), k.p);
    if (!hit) return;
    keyObj = keyObj === hit ? null : hit;
    cv.requestRenderAll();
    if (keyObj) toast(tr("Key object set. The others align to it."));
  });
  cv.on("selection:cleared", () => { keyObj = null; });
  cv.on("selection:updated", () => { if (keyObj && !active().includes(keyObj)) keyObj = null; });
  cv.on("selection:created", () => { if (keyObj && !active().includes(keyObj)) keyObj = null; });
  cv.on("after:render", () => {
    if (!keyObj || exporting() || !active().includes(keyObj) || active().length < 2) return;
    const c = cv.contextTop; if (!c) return;
    const pts = keyObj.getCoords(true, true).map(p => F.util.transformPoint(p, cv.viewportTransform));
    c.save(); c.strokeStyle = UIC; c.lineWidth = 2.5; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.stroke(); c.restore();
  });

  // --- Isolation mode: double-click a group to edit what's inside; everything else fades back
  let iso = null;
  {
    const setOp = F.Object.prototype._setOpacity;
    F.Object.prototype._setOpacity = function (ctx) { setOp.call(this, ctx); if (iso && this.canvas === cv && !this.group && !iso.set.has(this) && cv.interactive) ctx.globalAlpha *= .28; };
  }
  const isoBar = document.createElement("div");
  isoBar.className = "cx-isobar"; isoBar.hidden = true;
  body.appendChild(isoBar);
  function enterIso(g) {
    if (!g || g.type !== "group" || g.clipPath || g.locked || iso) return;
    const index = cv.getObjects().indexOf(g);
    const props = { name: g.name, opacity: g.opacity, shadow: g.shadow, globalCompositeOperation: g.globalCompositeOperation, kind: g.kind, symbolId: g.symbolId, innerGlow: g.innerGlow, outerGlow: g.outerGlow, feather: g.feather };
    hist.busy++;
    cv.setActiveObject(g);
    const s = g.toActiveSelection(), members = s.getObjects().slice();
    cv.discardActiveObject();
    members.forEach((m, k) => { cv.moveTo(m, index + k); applyToolState(m); });
    const others = cv.getObjects().filter(o => !members.includes(o));
    others.forEach(o => { o.__iso = [o.selectable, o.evented]; o.selectable = false; o.evented = false; });
    hist.busy--;
    iso = { set: new Set(members), props, others, edited: false };
    root.classList.add("is-iso");
    isoBar.innerHTML = `<button type="button" data-act="iso-exit" aria-label="Leave group">${ui("left")}</button><span>${tr("Editing inside")} <b data-no-i18n>${esc(props.name || tr("Group"))}</b></span><button type="button" class="is-done" data-act="iso-exit">${tr("Done")}</button>`;
    isoBar.hidden = false;
    cv.requestRenderAll(); refreshUI();
  }
  function exitIso(silent = false) {
    if (!iso) return;
    const st = iso; iso = null;
    root.classList.remove("is-iso"); isoBar.hidden = true;
    st.others.forEach(o => { if (o.__iso) { [o.selectable, o.evented] = o.__iso; delete o.__iso; } });
    if (silent) return;
    const list = cv.getObjects().filter(o => st.set.has(o));
    hist.busy++;
    cv.discardActiveObject();
    let g = null;
    if (list.length) {
      const at = lowIndex(list);
      g = new F.ActiveSelection(list, { canvas: cv }).toGroup();
      g.set(st.props); cv.moveTo(g, at); applyToolState(g);
    }
    hist.busy--;
    if (g) cv.setActiveObject(g);
    cv.requestRenderAll();
    if (st.edited && g && g.symbolId) redefineSymbol(g);
    else if (st.edited) { note("Edit Group"); changed(); }
    refreshUI();
  }
  cv.on("object:added", e => { if (iso && e.target && !e.target.group) { iso.set.add(e.target); if (!hist.busy) iso.edited = true; } });
  cv.on("object:modified", () => { if (iso) iso.edited = true; });
  cv.on("object:removed", () => { if (iso && !hist.busy) iso.edited = true; });
  cv.on("mouse:dblclick", opt => {
    if (tool !== "select") return;
    if (iso && !opt.target) { exitIso(); return; }
    const t = opt.target;
    if (!iso && t && t.type === "group" && !t.clipPath) enterIso(t);
  });

  // --- Illustrator commands reach act() through here
  function illoAct(name, arg) {
    switch (name) {
      case "transform-again": if (!transformAgain()) toast(tr("Move, scale or turn something first, then repeat it.")); return true;
      case "transform-each": eachDialog(); return true;
      case "do-each": doEach(); return true;
      case "paste-front": pasteRel(true); return true;
      case "paste-back": pasteRel(false); return true;
      case "offset-path": offsetDialog(); return true;
      case "do-offset": doOffset(); return true;
      case "outline-stroke": outlineStroke(); return true;
      case "outline-text": createOutlines(); return true;
      case "divide": divideShapes(); return true;
      case "minus-back": minusBack(); return true;
      case "iso": { const o = cv.getActiveObject(); if (o && o.type === "group" && !o.clipPath) enterIso(o); else toast(tr("Select a group to edit inside it.")); return true; }
      case "iso-exit": exitIso(); return true;
      case "key-clear": keyObj = null; cv.requestRenderAll(); return true;
      default: return false;
    }
  }

  /* =====================================================================
     Actions
     ===================================================================== */
  function toggle(flag) {
    if (flag === "ui") { view.hideUI = !view.hideUI; applyViewClasses(); requestAnimationFrame(refreshUI); return; }
    view[flag] = !view[flag];
    saveView(); applyViewClasses();
    if (flag === "rulers") requestAnimationFrame(() => { sizeRulers(); refreshUI(); });
    cv.requestRenderAll(); refreshUI();
  }
  function setPresent(on) {
    present = on;
    try {
      if (on && root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    } catch (e) { /* full screen isn't available */ }
    if (on) cv.discardActiveObject();
    closeMenus();
    applyViewClasses();
    requestAnimationFrame(() => { resize(); fitArtboard(); refreshUI(); });
  }
  const selectWhere = fn => { setTool("select"); reselect(cv.getObjects().filter(o => o.visible !== false && !o.locked && fn(o))); refreshUI(); };
  function act(a, el) {
    if (!a) return;
    const [name, arg] = a.split(":");
    switch (name) {
      case "menu": openBarMenu(+arg, el); break;
      case "main-menu": {
        if (!menuPop.hidden && menuPop.dataset.mode === "main") { closeMenus(); break; }
        $(".cx-brand", root).classList.add("is-open");
        openMenuAt(el, menuItems([["Your Designs", "", "home"]]) + "<hr>" + menuItems(MENUS) + `<hr>${menuItems([["Command Palette", "mod+K", "palette"], ["Keyboard Shortcuts", "mod+/", "shortcuts"]])}<hr><a class="cx-menu-home" href="index.html">${icon("arrow-left") || ""}<span>Back to Drafty Labs</span></a>`, "main");
        break;
      }
      case "new": newDesign(1080, 1350).then(() => toast(tr("New design. Your others are in Your designs."))); break;
      case "home": showHome(); break;
      case "home-close": hideHome(); break;
      case "home-open": openDesign(arg); break;
      case "home-new": { const z = HOME_SIZES[+arg]; if (z) newDesign(z[1], z[2]); break; }
      case "home-tpl": newDesign(0, 0, +arg); break;
      case "home-custom": customSizeDialog(); break;
      case "do-home-custom": {
        const w = clamp(Math.round(+$("[data-cw]", dialog).value || 0), 1, 10000), h = clamp(Math.round(+$("[data-ch]", dialog).value || 0), 1, 10000);
        closeDialog(); newDesign(w, h); break;
      }
      case "home-more": openMenuAt(el, menuItems([["Open", "", "home-open:" + arg], ["Rename…", "", "home-rename:" + arg], ["Duplicate", "", "home-dup:" + arg], "-", ["Delete", "", "home-del:" + arg]]), "home"); break;
      case "home-rename": renameDialog(arg); break;
      case "do-home-rename": renameDesign(arg, $("[data-rn]", dialog).value); break;
      case "home-dup": dupDesign(arg); break;
      case "home-del": delDesign(arg); break;
      case "open": fileJson.click(); break;
      case "save": clearTimeout(commitT); commit(); clearTimeout(saveT); saveFn = null; saveDesign(snapshot()).then(() => { setSaved("ok", "Saved"); toast(tr("Saved on this device")); }).catch(() => toast(tr("Not saved: download a project file"))); break;
      case "save-file": saveBlob(new Blob([snapshot()], { type: "application/vnd.draftylabs+json" }), slug(doc.name) + ".dlabs"); break;
      case "place": fileImg.click(); break;
      case "replace-image": fileReplace.click(); break;
      case "export": exportDialog(arg || exFmt); break;
      case "export-all": (async () => { for (let i = 0; i < doc.artboards.length; i++) await exportArtboard(i, "png", 1); })(); break;
      case "do-export": doExport(); break;
      case "copy-png": closeDialog(); copyPng(); break;
      case "copy-svg": copySvg(); break;
      case "qr": qrDialog(); break;
      case "do-qr": doQr(); break;
      case "recolor": recolorDialog(); break;
      case "do-recolor": doRecolor(); break;
      case "repeat": repeatDialog(); break;
      case "join": joinPaths(); break;
      case "simplify": simplifyPaths(); break;
      case "blend": blendDialog(); break;
      case "do-blend": doBlend(); break;
      case "crop-image": setTool("crop-tool"); break;
      case "do-repeat": doRepeat(); break;
      case "doc-setup": docSetup(); break;
      case "edit-artboards": closeDialog(); setTool("artboard"); break;
      case "prefs": prefsDialog(); break;
      case "shortcuts": shortcutsDialog(); break;
      case "palette": openPalette(); break;
      case "about": openDialog("About Playground", `<div class="cx-about">${MARK_SVG}<p>Playground is Drafty Labs's free design studio. It runs entirely in your browser: nothing is uploaded, and your work autosaves on this device.</p><p class="cx-note">Built with Fabric.js and paper.js (MIT licence).</p></div>`); break;
      case "learn": location.href = "learn.html"; break;
      case "close-dialog": closeDialog(); break;
      case "ask-yes": { const r = asking; asking = null; closeDialog(); if (r) r(true); break; }
      case "undo": step(-1); break;
      case "redo": step(1); break;
      case "cut": cut(); break;
      case "copy": copy(); break;
      case "paste": paste(); break;
      case "paste-in-place": paste(true); break;
      case "duplicate": duplicate(); break;
      case "delete": removeSel(); break;
      case "ratio": { const list = active(), on = !list.every(o => o.lockRatio); list.forEach(o => { o.lockRatio = on; }); note(on ? "Lock Proportions" : "Unlock Proportions"); changed(); refreshUI(); break; }
      case "flip-h": case "flip-v": { const k = name === "flip-h" ? "flipX" : "flipY"; active().forEach(o => o.set(k, !o[k])); cv.requestRenderAll(); note("Flip"); changed(); break; }
      case "reset-rot": active().forEach(o => { const c = o.getCenterPoint(); o.rotate(0); o.setPositionByOrigin(c, "center", "center"); o.setCoords(); }); cv.requestRenderAll(); note("Reset Rotation"); changed(); refreshUI(); break;
      case "reset-scale": active().forEach(o => { const c = o.getCenterPoint(); o.set({ scaleX: 1, scaleY: 1 }); o.setPositionByOrigin(c, "center", "center"); o.setCoords(); }); cv.requestRenderAll(); note("Reset Size"); changed(); refreshUI(); break;
      case "front": case "back": case "forward": case "backward": arrange(name); break;
      case "align": align(arg); break;
      case "more": { const r = el.getBoundingClientRect(); openContext({ clientX: r.left, clientY: r.bottom + 8 }, null); break; }
      case "dist": distribute(arg); break;
      case "bool": combine(arg); break;
      case "group": group(); break;
      case "ungroup": ungroup(); break;
      case "mask": mask(); break;
      case "unmask": unmask(); break;
      case "lock": { const list = active(); const lock = !list.every(o => o.locked); list.forEach(o => lockState(o, lock)); cv.requestRenderAll(); note(lock ? "Lock" : "Unlock"); changed(); refreshUI(); break; }
      case "unlock-all": cv.getObjects().forEach(o => lockState(o, false)); cv.requestRenderAll(); note("Unlock All"); changed(); refreshUI(); break;
      case "hide": active().forEach(o => o.set("visible", false)); cv.discardActiveObject(); cv.requestRenderAll(); note("Hide"); changed(); break;
      case "show-all": cv.getObjects().forEach(o => o.set("visible", true)); cv.requestRenderAll(); note("Show All"); changed(); break;
      case "expand": { const o = cv.getActiveObject(); if (o) { note("Expand"); const p = expand(o); cv.setActiveObject(p); changed(); refreshUI(); } break; }
      case "ab-menu": openPop(el, `<div class="cx-pop-title">Artboards</div><div class="cx-poplist">${doc.artboards.map((x, i) => `<button type="button" data-abgo="${i}" class="${i === doc.active ? "is-on" : ""}"><b>${esc(x.name)}</b><em>${x.w} × ${x.h}</em></button>`).join("")}</div>
        <div class="cx-pop-title">Resize this artboard</div><div class="cx-poplist">${SIZES.map(([n, w, h], i) => `<button type="button" data-act="ab-size:${i}"><b>${n}</b><em>${w} × ${h}</em></button>`).join("")}</div>
        <button type="button" class="cx-poplink" data-act="ab-new">+ ${tr("New Artboard")}</button>`, "is-wide"); break;
      case "ab-size": { const [, w, h] = SIZES[+arg], t = ab(); t.w = w; t.h = h; note("Resize Artboard"); changed(); fitArtboard(); refreshUI(); break; }
      case "ab-new": {
        const last = doc.artboards[doc.artboards.length - 1], c = ab();
        doc.artboards.push(newArtboard(c.w, c.h, last.x + last.w + 100, last.y));
        doc.active = abSelected = doc.artboards.length - 1; fitArtboard(); note("New Artboard"); changed(); refreshUI(); break;
      }
      case "ab-dup": {
        const c = ab(), last = doc.artboards[doc.artboards.length - 1], dx = last.x + last.w + 100 - c.x, dy = last.y - c.y;
        const copyAb = Object.assign({}, c, { name: c.name + " " + tr("copy"), x: c.x + dx, y: c.y + dy });
        const inside = cv.getObjects().filter(o => { const p = o.getCenterPoint(); return p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h; });
        doc.artboards.push(copyAb); doc.active = abSelected = doc.artboards.length - 1;
        let left = inside.length;
        const done = () => { if (--left <= 0) { fitArtboard(); note("Duplicate Artboard"); changed(); refreshUI(); } };
        if (!left) done();
        inside.forEach(o => o.clone(cl => { cl.set({ left: cl.left + dx, top: cl.top + dy }); applyToolState(cl); hist.busy++; cv.add(cl); hist.busy--; done(); }, PROPS));
        break;
      }
      case "ab-fit": {
        const c = targetAb(), inside = cv.getObjects().filter(o => o.visible !== false);
        if (!inside.length) break;
        const bs = inside.map(o => o.getBoundingRect(true, true));
        const l = Math.min(...bs.map(b => b.left)), t = Math.min(...bs.map(b => b.top));
        c.x = round(l); c.y = round(t); c.w = round(Math.max(...bs.map(b => b.left + b.width)) - l); c.h = round(Math.max(...bs.map(b => b.top + b.height)) - t);
        cv.requestRenderAll(); note("Fit Artboard"); changed(); refreshUI(); break;
      }
      case "ab-delete": {
        if (doc.artboards.length < 2) { toast(tr("A document needs at least one artboard.")); break; }
        const i = abSelected > -1 && tool === "artboard" ? abSelected : doc.active;
        doc.artboards.splice(i, 1); doc.active = abSelected = clamp(i - 1, 0, doc.artboards.length - 1);
        cv.requestRenderAll(); note("Delete Artboard"); changed(); refreshUI(); break;
      }
      case "ab-prev": case "ab-next": {
        const n = doc.artboards.length;
        doc.active = (doc.active + (name === "ab-next" ? 1 : -1) + n) % n;
        fitArtboard(); refreshUI(); break;
      }
      case "case": changeCase(arg); break;
      case "talign": apply("textAlign", arg); refreshUI(); break;
      case "lorem": flat(active()).filter(isText).forEach(o => { o.set("text", "Good design is as little design as possible. Less, but better, because it concentrates on the essential."); o.initDimensions(); }); cv.requestRenderAll(); note("Placeholder Text"); changed(); break;
      case "select-all": selectWhere(() => true); break;
      case "deselect": cv.discardActiveObject(); cv.requestRenderAll(); break;
      case "select-inverse": { const now = active(); selectWhere(o => !now.includes(o)); break; }
      case "same": {
        const o = cv.getActiveObject(); if (!o) break;
        const t = o.type === "activeSelection" ? o.getObjects()[0] : o;
        if (arg === "font") selectWhere(x => isText(x) && x.fontFamily === t.fontFamily);
        else if (arg === "strokeWidth" || arg === "opacity") selectWhere(x => Math.abs((x[arg] ?? 1) - (t[arg] ?? 1)) < .01);
        else if (arg === "look") selectWhere(x => toHex(x.fill) === toHex(t.fill) && toHex(x.stroke) === toHex(t.stroke) && Math.abs((x.strokeWidth || 0) - (t.strokeWidth || 0)) < .01);
        else if (arg === "type") selectWhere(x => kindOf(x) === kindOf(t));
        else { const v = toHex(t[arg]); selectWhere(x => v && toHex(x[arg]) === v); }
        break;
      }
      case "fx": {
        if (arg === "shadow") { apply("shadow", true); refreshUI(); }
        else if (arg === "noshadow") { apply("shadow", false); refreshUI(); }
        else imageFx(arg);
        break;
      }
      case "zoom-in": zoomCenter(zoom() * 1.25); break;
      case "zoom-out": zoomCenter(zoom() / 1.25); break;
      case "fit": fitArtboard(); break;
      case "fit-all": fitRect(allBounds()); break;
      case "fit-sel": { const o = cv.getActiveObject(); if (o) { const b = o.getBoundingRect(true, true); fitRect({ x: b.left - b.width * .15, y: b.top - b.height * .15, w: b.width * 1.3, h: b.height * 1.3 }); } break; }
      case "actual": zoomCenter(1); break;
      case "zoom-menu": openPop(el, `<div class="cx-poplist">${[["fit", "Zoom to artboard"], [.25, "25%"], [.5, "50%"], [1, "100%"], [2, "200%"], [4, "400%"], [8, "800%"]].map(([v, l]) => `<button type="button" data-zoom="${v}"><b>${l}</b></button>`).join("")}</div>`, "is-narrow", true); break;
      case "toggle": toggle(arg); break;
      case "present": setPresent(!present); break;
      case "clear-guides": doc.guides = { v: [], h: [] }; cv.requestRenderAll(); note("Clear Guides"); changed(); break;
      case "assets":
        ltab = "assets"; if (arg) assetTab = arg;
        if (view.hideUI) { view.hideUI = false; applyViewClasses(); }
        renderLeft();
        if (innerWidth < 900) { root.classList.remove("show-right"); root.classList.add("show-left"); }
        break;
      case "toggle-sheet":
        if (view.hideUI && innerWidth >= 900) { toggle("ui"); break; }
        if (root.classList.contains("show-left") || root.classList.contains("show-right")) root.classList.remove("show-left", "show-right");
        else root.classList.add(cv.getActiveObject() ? "show-right" : "show-left");
        break;
      case "tool": setTool(arg); break;
      case "sec":
        if (collapsed.has(arg)) collapsed.delete(arg); else collapsed.add(arg);
        try { localStorage.setItem("ds-canvas-collapsed", JSON.stringify([...collapsed])); } catch (er) { /* private mode */ }
        renderRight(); break;
      case "dd": if (pop && pop.__btn === el) closePop(); else openDropdown(el); break;
      case "swatch-pop": paint.focus = arg; syncPaint(); openPop(el, swatchPopHtml(), "is-swatches"); break;
      case "font-menu": fontMenu(el); break;
      case "paint-none": setPaint(arg || paint.focus, null); refreshUI(); break;
      case "paint-gradient": if (active().length) setGradient(gradStops(firstOf("fill"))); else toast(tr("Select an object first.")); break;
      case "swap-paint": swapPaint(); break;
      case "default-paint": defaultPaint(); break;
      case "brief-start": startBrief(); break;
      case "brief-next": briefPick = (briefPick + 1 + Math.floor(Math.random() * (BRIEFS.length - 1))) % BRIEFS.length; renderLeft(); break;
      default: if (!illoAct(name, arg) && !g2Act(name, arg) && !g3Act(name, arg) && !g4Act(name, arg) && !proAct(name, arg, el)) phoneAct(name, arg); break;
    }
  }
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("is-on");
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove("is-on"), 2200);
  }

  /* =====================================================================
     Keyboard
     ===================================================================== */
  const TOOL_KEYS = { v: "select", a: "direct", q: "lasso", y: "magic-wand", p: "pen", "=": "add-anchor", "+": "add-anchor", "-": "del-anchor", n: "pencil", b: "brush", t: "type", "\\": "line", m: "rect", l: "ellipse",
    c: "scissors", r: "rotate", o: "reflect", s: "scale", i: "eyedropper", g: "gradient", h: "hand", z: "zoom" };
  document.addEventListener("keydown", e => {
    if (!paletteEl.hidden) return;
    if (!modal.hidden) { if (e.key === "Escape") closeDialog(); if (e.key === "Enter" && (!isTyping(e.target) || e.target.matches("[data-rn], [data-cw], [data-ch]"))) { const p = $("footer .is-blue", dialog); if (p) { e.preventDefault(); p.click(); } } return; }
    if (homeEl && !homeEl.hidden) {
      if (e.key === "Escape" && hasDesign()) hideHome();
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "o") { e.preventDefault(); act("open"); }
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") { e.preventDefault(); act("new"); }
      return;
    }
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (mod && k === "k") { e.preventDefault(); openPalette(); return; }
    if (isTyping(e.target)) return;
    const o = cv.getActiveObject();
    if (o && o.isEditing) { if (e.key === "Escape") { o.exitEditing(); cv.requestRenderAll(); refreshUI(); } return; }
    if (present) {
      if (e.key === "Escape" || (mod && k === "enter")) setPresent(false);
      if (k === "arrowright" || k === " ") act("ab-next");
      if (k === "arrowleft") act("ab-prev");
      e.preventDefault(); return;
    }
    if (e.key === " " && !spaceHeld) { spaceHeld = true; toolBeforeSpace = tool; e.preventDefault(); cv.selection = false; cv.skipTargetFind = true; cv.isDrawingMode = false; cv.defaultCursor = "grab"; cv.setCursor("grab"); return; }
    if (e.key === " ") { e.preventDefault(); return; }
    if (e.key === "Escape") {
      if (pen) { finishPen(false); return; }
      if (iso && menuPop.hidden && !pop) { exitIso(); return; }
      if (curv) { finishCurv(false); return; }
      if (tool === "crop-tool" || tool === "distort") { setTool("select"); return; }
      if (!menuPop.hidden || pop) { closeMenus(); return; }
      if (view.hideUI) { toggle("ui"); return; }
      if (tool !== "select") { setTool("select"); return; }
      cv.discardActiveObject(); cv.requestRenderAll(); return;
    }
    if (e.key === "Enter" && pen) { finishPen(false); return; }
    if (e.key === "Enter" && curv) { finishCurv(false); return; }
    if (e.key === "Enter" && (tool === "crop-tool" || tool === "distort")) { setTool("select"); return; }
    const combos = {
      "z": () => (e.shiftKey ? step(1) : step(-1)), "y": () => step(1), "x": cut, "c": () => (e.shiftKey ? copyPng() : copy()), "v": () => paste(e.shiftKey), "d": () => (e.altKey && e.shiftKey ? eachDialog() : transformAgain() || duplicate()), "f": () => pasteRel(true),
      "a": () => act(e.shiftKey ? "deselect" : "select-all"), "g": () => (e.shiftKey ? ungroup() : group()),
      "]": () => arrange("forward"), "[": () => arrange("backward"), "}": () => arrange("front"), "{": () => arrange("back"),
      "2": () => act(e.altKey ? "unlock-all" : "lock"), "3": () => act(e.altKey ? "show-all" : "hide"), "7": () => act(e.altKey ? "unmask" : "mask"),
      "s": () => act(e.shiftKey ? "save-file" : "save"), "o": () => act(e.shiftKey ? "outline-text" : "open"), "n": () => act("new"), "e": () => (e.shiftKey ? act("export") : null),
      "p": () => (e.shiftKey ? act("place") : e.altKey ? act("doc-setup") : null), ",": () => act("prefs"), "/": () => act("shortcuts"),
      "=": () => act("zoom-in"), "+": () => act("zoom-in"), "-": () => act("zoom-out"), "1": () => act("actual"),
      "enter": () => act("present"), "\\": () => toggle("ui"),
      "u": () => toggle("smart"), "j": () => act("join"), "b": () => (e.altKey ? act("blend") : pasteRel(false)), ";": () => toggle(e.altKey ? "lockGuides" : "guides"), "'": () => toggle(e.shiftKey ? "snapGrid" : "grid")
    };
    if (mod) {
      const codeMap = { BracketRight: e.shiftKey ? "}" : "]", BracketLeft: e.shiftKey ? "{" : "[", Digit1: "1", Digit2: "2", Digit3: "3", Digit7: "7", Backslash: "\\", Slash: "/", Comma: ",", Semicolon: ";", Quote: "'", Equal: "=", Minus: "-" };
      const fn = combos[codeMap[e.code] || k];
      if (fn) { e.preventDefault(); fn(); }
      return;
    }
    if ((k === "delete" || k === "backspace") && o) {
      e.preventDefault();
      if (tool === "direct" && o.kind === "vector" && anchorSel > -1 && o.anchors.length > 2) { o.anchors.splice(anchorSel, 1); anchorSel = -1; rebuild(o); o.controls = vectorControls(o); cv.requestRenderAll(); note("Delete Point"); changed(); }
      else removeSel();
      return;
    }
    if (k.startsWith("arrow") && o && !o.locked) {
      e.preventDefault();
      const d = prefs.nudge * (e.shiftKey ? 10 : 1);
      o.set({ left: o.left + (k === "arrowleft" ? -d : k === "arrowright" ? d : 0), top: o.top + (k === "arrowup" ? -d : k === "arrowdown" ? d : 0) });
      o.setCoords(); cv.requestRenderAll(); liveTransform(); note("Nudge"); changed();
      return;
    }
    if (e.altKey) return;
    if (e.shiftKey) {
      if (e.code === "Digit1") { act("fit-all"); return; }
      if (e.code === "Digit2") { act("fit"); return; }
      if (e.code === "Digit3") { act("fit-sel"); return; }
      if (k === "o") { setTool("artboard"); return; }
      if (k === "e") { setTool("eraser"); return; }
      if (k === "m") { setTool("shapebuilder"); return; }
      if (k === "c") { setTool("anchor"); return; }
      if (k === "b") { setTool("blob"); return; }
      if (k === "x") { swapPaint(); return; }
      if (k === "r") { toggle("rulers"); return; }
      if (k === "h") { act("flip-h"); return; }
      if (k === "v") { act("flip-v"); return; }
      return;
    }
    if (k === "x") { paint.focus = paint.focus === "fill" ? "stroke" : "fill"; syncPaint(); return; }
    if (k === "d") { defaultPaint(); return; }
    if (k === "/") { setPaint(paint.focus, null); refreshUI(); return; }
    if ((k === "[" || k === "]") && (tool === "eraser" || tool === "blob")) { prefs.brush = clamp(prefs.brush + (k === "]" ? 1 : -1) * Math.max(2, Math.round(prefs.brush * .2)), 1, 2000); saveView(); topRender(); renderCtrl(); return; }
    if (TOOL_KEYS[k]) setTool(TOOL_KEYS[k]);
  });
  document.addEventListener("keyup", e => {
    if (e.key === " " && spaceHeld) { spaceHeld = false; panning = null; setTool(toolBeforeSpace || "select", true); toolBeforeSpace = null; }
  });
  document.addEventListener("fullscreenchange", () => { if (present && document.fullscreenElement !== root) setPresent(false); });
  addEventListener("resize", () => { if (innerWidth >= 900) root.classList.remove("show-left", "show-right"); refreshUI(); });

  /* =====================================================================
     Your designs: the start screen. New designs by size or template,
     and every design saved on this device, newest first.
     ===================================================================== */
  const escH = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const HOME_SIZES = ["Instagram post", "Instagram portrait", "Story", "Poster", "Presentation", "YouTube thumbnail", "Logo"].map(n => SIZES.find(z => z[0] === n)).filter(Boolean);
  const hasDesign = () => !!(curId && entry(curId)) || !isEmpty();
  // the browser tab shows the design you are on, the way an app names its window
  function setTitle() { try { document.title = `${homeEl && !homeEl.hidden ? tr("Your designs") : doc.name} · ${tr("Playground")}`; } catch (e) { /* before startup */ } }
  const editedAgo = t => {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return tr("Edited just now");
    if (m < 60) return tr("Edited") + ` ${m} min ` + tr("ago");
    const h = Math.round(m / 60);
    if (h < 24) return tr("Edited") + ` ${h} h ` + tr("ago");
    const d = Math.round(h / 24);
    if (d === 1) return tr("Edited yesterday");
    if (d < 7) return tr("Edited") + ` ${d} ` + tr("days ago");
    return tr("Edited") + " " + new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: d > 300 ? "numeric" : undefined });
  };
  homeEl = document.createElement("section");
  homeEl.className = "cx-home"; homeEl.hidden = true;
  homeEl.setAttribute("aria-label", tr("Your designs"));
  root.appendChild(homeEl);
  homeEl.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b) act(b.dataset.act, b, e); });
  const shape = (w, h) => `<span class="cxh-shape"><i style="aspect-ratio:${w} / ${h};${w / h >= 1.5 ? "width:100%" : "height:100%"}"></i></span>`;  // the box is about 3:2
  const card = e => `<div class="cxh-card${e.id === curId ? " is-cur" : ""}">
      <button type="button" class="cxh-thumb" data-act="home-open:${e.id}" aria-label="${escH(tr("Open") + " " + e.name)}">${e.thumb
        ? `<img src="${e.thumb}" alt="" style="aspect-ratio:${e.w || 1} / ${e.h || 1}">` : `<i style="aspect-ratio:${e.w || 1} / ${e.h || 1}"></i>`}</button>
      <div class="cxh-meta"><span><b>${escH(e.name)}</b><small>${editedAgo(e.updated)}${e.w ? ` · ${e.w} × ${e.h}` : ""}</small></span>
        <button type="button" class="cxh-more" data-act="home-more:${e.id}" aria-label="${escH(tr("More options for") + " " + e.name)}">${ui("more")}</button></div>
    </div>`;
  function renderHome() {
    homeEl.innerHTML = `
      <header class="cxh-top">
        <a class="cxh-brand" href="index.html" aria-label="${tr("Back to Drafty Labs")}" data-tip="${tr("Back to Drafty Labs")}">${MARK_SVG}</a>
        <strong class="cxh-title">${tr("Your designs")}</strong>
        <span class="cxh-sp"></span>
        <button type="button" class="cxh-btn" data-act="open">${ui("upload")}<span>${tr("Open file")}</span></button>
        ${hasDesign() ? `<button type="button" class="cxh-btn is-blue" data-act="home-close"><span>${tr("Back to design")}</span></button>` : ""}
      </header>
      <div class="cxh-scroll"><div class="cxh-in">
        <h2 class="cxh-h">${tr("Start something new")}</h2>
        <div class="cxh-row cxh-sizes">${HOME_SIZES.map(([n, w, h], i) => `<button type="button" class="cxh-size" data-act="home-new:${i}">${shape(w, h)}<b>${tr(n)}</b><small>${w} × ${h}</small></button>`).join("")}
          <button type="button" class="cxh-size is-custom" data-act="home-custom"><span class="cxh-shape">${ui("plus")}</span><b>${tr("Custom size")}</b><small>${tr("Any width and height")}</small></button></div>
        <h2 class="cxh-h">${tr("Start from a template")}</h2>
        <div class="cxh-row cxh-tpls">${TEMPLATES.map((t, i) => `<button type="button" class="cxh-tpl" data-act="home-tpl:${i}"><span class="cxh-tpl-img" style="aspect-ratio:${t.w} / ${t.h}"><img data-tpl-img="${i}" alt=""></span><b>${tr(t.name)}</b><small>${t.w} × ${t.h}</small></button>`).join("")}</div>
        <div class="cxh-hrow"><h2 class="cxh-h">${tr("Recent designs")}</h2>${index.length ? `<span>${index.length}</span>` : ""}</div>
        ${index.length ? `<div class="cxh-grid">${index.map(card).join("")}</div>`
          : `<div class="cxh-empty">${shape(4, 5)}<p>${tr("Designs you make are saved on this device and show up here.")}</p></div>`}
        <p class="cxh-note">${tr("Saved in this browser only. Use File › Save As Drafty Labs File to keep a copy or move it to another device.")}</p>
      </div></div>`;
    thumbs();
  }
  async function showHome() {
    closeMenus();
    if (hasDesign()) await flushSave().catch(() => {});
    renderHome();
    homeEl.hidden = false;
    root.classList.add("is-home");
    setTitle();
    const f = $(".cxh-thumb, .cxh-size", homeEl); if (f && matchMedia("(hover: hover)").matches) f.focus({ preventScroll: true });
  }
  function hideHome() {
    if (homeEl.hidden) return;
    homeEl.hidden = true;
    root.classList.remove("is-home");
    addTab(curId);
    setTitle();
    requestAnimationFrame(() => { resize(); refreshUI(); });
  }
  function freshHistory(label) { const e = snapParts(); e.own = sizeOf(e); hist.stack = [e]; hist.meta = [{ label, time: Date.now() }]; hist.i = 0; }
  async function openDesign(id) {
    if (id === curId && entry(id)) { hideHome(); return; }
    await flushSave().catch(() => {});
    const s = await store.get("doc:" + id).catch(() => null);
    if (!s) { toast(tr("That design couldn't be opened.")); return; }
    curId = id; remember();
    await restore(s, { keepHistory: false, refit: true });
    setSaved("ok", "Saved");
    hideHome();
  }
  // a new design gets its own id; it joins Your designs with its first change (a template straight away)
  async function newDesign(w, h, tpl) {
    await flushSave().catch(() => {});
    curId = newId(); brief = null;
    if (tpl != null && TEMPLATES[tpl]) {
      const t = TEMPLATES[tpl];
      await tplFonts(t);
      freshDoc(t.w, t.h, t.bg, tr(t.name));
      hist.busy++;
      t.make().forEach(o => { applyToolState(o); o.strokeUniform = true; cv.add(o); });
      hist.busy--;
      refreshText();
    } else freshDoc(w, h);
    setTool("select");
    freshHistory(tpl != null ? tr("Template") : "New Design");
    if (tpl != null) persist(joinParts(hist.stack[0]));
    setSaved("ok", "Saved");
    refreshUI();
    hideHome();
    if (innerWidth < 900) root.classList.remove("show-left", "show-right");
  }
  function customSizeDialog() {
    openDialog("Custom size", `<div class="cx-form"><div class="cx-g2">
      <label class="cx-field"><span>${tr("Width")}</span><span class="cx-num"><input type="number" inputmode="numeric" data-cw value="1080" min="1" max="10000" step="1"><em>px</em></span></label>
      <label class="cx-field"><span>${tr("Height")}</span><span class="cx-num"><input type="number" inputmode="numeric" data-ch value="1080" min="1" max="10000" step="1"><em>px</em></span></label></div></div>`,
      [["Cancel", "close-dialog"], ["Create", "do-home-custom", true]]);
    setTimeout(() => { const i = $("[data-cw]", dialog); if (i) { i.focus(); i.select(); } }, 40);
  }
  function renameDialog(id) {
    const e = entry(id); if (!e) return;
    openDialog("Rename design", `<div class="cx-form"><label class="cx-field"><span>${tr("Name")}</span><input class="cx-text" data-rn value="${escH(e.name)}" maxlength="60" spellcheck="false"></label></div>`,
      [["Cancel", "close-dialog"], ["Rename", "do-home-rename:" + id, true]]);
    setTimeout(() => { const i = $("[data-rn]", dialog); if (i) i.select(); }, 40);
  }
  async function renameDesign(id, name) {
    const e = entry(id); closeDialog(); if (!e) return;
    name = String(name || "").trim() || tr("Untitled design");
    e.name = name;
    if (id === curId) { doc.name = name; nameIn.value = name; }
    try { const s = await store.get("doc:" + id); if (s) { const d = JSON.parse(s); d.name = name; await store.set("doc:" + id, JSON.stringify(d)); } } catch (er) { /* keep the index name */ }
    await saveIndex().catch(() => {});
    renderHome();
  }
  async function dupDesign(id) {
    if (id === curId) await flushSave().catch(() => {});
    const e = entry(id), s = await store.get("doc:" + id).catch(() => null);
    if (!e || !s) return;
    const d = JSON.parse(s), nid = newId();
    d.name = `${e.name} ${tr("copy")}`;
    await store.set("doc:" + nid, JSON.stringify(d));
    index.unshift(Object.assign({}, e, { id: nid, name: d.name, updated: Date.now() }));
    await saveIndex().catch(() => {});
    renderHome();
    toast(tr("Duplicated"));
  }
  async function delDesign(id) {
    const e = entry(id); if (!e) return;
    if (!(await ask("Delete this design?", `${tr("“")}${escH(e.name)}${tr("”")} ${tr("will be removed from this device. This can't be undone.")}`, "Delete"))) return;
    await store.del("doc:" + id).catch(() => {});
    index = index.filter(x => x.id !== id);
    await saveIndex().catch(() => {});
    if (id === curId) {
      // the open design is gone: the editor starts over with a blank one
      clearTimeout(saveT); saveFn = null;
      curId = null; brief = null;
      freshDoc(1080, 1350); freshHistory("New Design"); refreshUI();
      try { localStorage.removeItem("ds-canvas-cur"); } catch (er) { /* private mode */ }
    }
    renderHome();
  }

  /* =====================================================================
     Start: reopen the last design, or begin with a brief
     ===================================================================== */
  doc.artboards = [newArtboard(1080, 1350)];
  nameIn.value = doc.name;
  setSaved("ok", "Saved");
  setTool("select");
  resize();
  applyWorkspace(wsKey, false);
  if (innerWidth >= 900 && document.fonts) document.fonts.load('500 12px "Encode Sans Condensed"').then(() => { drawRulers(); cv.requestRenderAll(); }).catch(() => {});
  const qBrief = new URLSearchParams(location.search).get("brief");
  if (qBrief != null && BRIEFS[+qBrief]) { briefPick = +qBrief; ltab = "assets"; assetTab = "brief"; }
  const blank = () => { fitArtboard(); freshHistory("New Design"); refreshUI(); };
  (async () => {
    index = await store.get("index").catch(() => null);
    if (!Array.isArray(index)) {
      index = [];
      // designs saved before Your designs existed lived under "current": it becomes the first entry
      const old = await store.get("current").catch(() => null);
      if (old) {
        let d = {}; try { d = JSON.parse(old); } catch (e) { /* unreadable */ }
        if (d && d.canvas) {
          const id = newId(), a = (d.artboards && d.artboards[0]) || {};
          await store.set("doc:" + id, old);
          index.push({ id, name: d.name || tr("Untitled design"), updated: Date.now(), w: a.w || d.W || 1080, h: a.h || d.H || 1080, n: (d.artboards || []).length || 1 });
          try { localStorage.setItem("ds-canvas-cur", id); } catch (e) { /* private mode */ }
        }
      }
      await saveIndex().catch(() => {});
    }
    let want = null; try { want = localStorage.getItem("ds-canvas-cur"); } catch (e) { /* private mode */ }
    const id = entry(want) ? want : index[0] && index[0].id;
    const s = id ? await store.get("doc:" + id).catch(() => null) : null;
    if (s) {
      curId = id;
      try { await restore(s, { keepHistory: false, refit: true }); setSaved("ok", "Saved"); }
      catch (e) { curId = null; blank(); }
      // the first time it's opened here, the design gets its thumbnail
      if (curId && entry(curId) && !entry(curId).thumb) setTimeout(() => { const t = thumbNow(), e = entry(curId); if (t && e) { e.thumb = t; saveIndex().catch(() => {}); if (!homeEl.hidden) renderHome(); } }, 900);
    } else blank();
    // the editor opens on Your designs, except when a brief was asked for
    if (qBrief == null) showHome();
  })().catch(blank);

  /* =====================================================================
     Engine: tiled rendering for big documents (desktop)
     The scene is drawn into 512px tiles at the current zoom and kept.
     Panning only moves tiles, an edit redraws just the tiles it touches,
     and each tile draws only the objects that overlap it (a spatial grid).
     While zooming, the last tiles are stretched until the new ones are ready.
     ===================================================================== */
  {
    const qEng = (location.search.match(/[?&]engine=(on|off)\b/) || [])[1];
    const engWanted = () => qEng ? qEng === "on" : prefs.engine !== false && innerWidth >= 900;
    const TS = 512, MAXT = 120, CELL = 256;
    const tiles = new Map(), pool = [];
    let frame = 0, curLvl = "", fbLvl = "", bgSig = "", zoomAt = 0, settleT = 0, engStats = { tiles: 0, drawn: 0, ms: 0 };
    // per-object records live on the object itself; the grid maps world cells to records
    const grid = new Map(), big = new Set();
    let recs = [], lifted = null;
    const NUM = ["left", "top", "width", "height", "scaleX", "scaleY", "angle", "skewX", "skewY", "opacity", "strokeWidth", "fontSize", "charSpacing", "lineHeight", "cropX", "cropY", "rx", "ry", "radius"];
    const REF = ["fill", "stroke", "path", "points", "shadow", "clipPath", "text", "globalCompositeOperation", "innerGlow", "outerGlow", "feather", "paints", "flipX", "flipY", "visible", "group", "opFill", "opStroke", "fontFamily", "fontWeight", "fontStyle", "textAlign", "underline", "linethrough", "strokeDashArray", "strokeLineJoin", "strokeLineCap", "_element", "filters", "styles", "textBackgroundColor", "fillRule", "strokeUniform", "maskShape"];
    const cellKey = (x, y) => x * 1048576 + y;
    // how far an object draws past its box: strokes, shadows, glows, feather, extra strokes, text overhang
    const padOf = (o, depth = 0) => {
      let p = 1;
      if (o.stroke && o.strokeWidth) p += o.strokeWidth * (o.strokeLineJoin === "miter" || !o.strokeLineJoin ? 3 : 1.2);
      const sh = o.shadow; if (sh) p += (sh.blur || 0) * 1.5 + Math.max(Math.abs(sh.offsetX || 0), Math.abs(sh.offsetY || 0));
      if (o.outerGlow && o.outerGlow.b) p += o.outerGlow.b * 2.2;
      if (o.feather) p += o.feather * 3;
      if (Array.isArray(o.paints)) o.paints.forEach(q => { if (q && q.k === "stroke") p += (q.w || 0); });
      if (o.fontSize) p += o.fontSize * .4;
      if (o._objects && depth < 4) { let m = 0; for (const c of o._objects) m = Math.max(m, padOf(c, depth + 1) * Math.max(Math.abs(c.scaleX || 1), Math.abs(c.scaleY || 1))); p += m; }
      return p;
    };
    const boundsOf = o => {
      let r; try { r = o.getBoundingRect(true, true); } catch (e) { r = { left: -1e6, top: -1e6, width: 2e6, height: 2e6 }; }
      const g = o.group, sc = Math.max(Math.abs(o.scaleX || 1), Math.abs(o.scaleY || 1)) * (g ? Math.max(Math.abs(g.scaleX || 1), Math.abs(g.scaleY || 1)) : 1);
      const p = padOf(o) * sc;
      const b = [r.left - p, r.top - p, r.left + r.width + p, r.top + r.height + p];
      b.raw = [r.left, r.top, r.left + r.width, r.top + r.height];
      return b;
    };
    const cellsOf = b => { const x0 = Math.floor(b[0] / CELL), y0 = Math.floor(b[1] / CELL), x1 = Math.floor(b[2] / CELL), y1 = Math.floor(b[3] / CELL); return [x0, y0, x1, y1]; };
    const unplace = r => {
      if (r.big) { big.delete(r); r.big = false; return; }
      const c = r.cells; if (!c) return;
      for (let x = c[0]; x <= c[2]; x++) for (let y = c[1]; y <= c[3]; y++) { const s = grid.get(cellKey(x, y)); if (s) { s.delete(r); if (!s.size) grid.delete(cellKey(x, y)); } }
      r.cells = null;
    };
    const place = r => {
      const c = cellsOf(r.b);
      if (!isFinite(c[0]) || !isFinite(c[3]) || (c[2] - c[0] + 1) * (c[3] - c[1] + 1) > 400) { r.big = true; big.add(r); return; }
      r.cells = c;
      for (let x = c[0]; x <= c[2]; x++) for (let y = c[1]; y <= c[3]; y++) { const k = cellKey(x, y); let s = grid.get(k); if (!s) grid.set(k, (s = new Set())); s.add(r); }
    };
    const sigOf = (r, o, gk) => {
      const n = r.n || (r.n = new Array(NUM.length)), f = r.r || (r.r = new Array(REF.length));
      for (let k = 0; k < NUM.length; k++) n[k] = +o[NUM[k]] || 0;
      for (let k = 0; k < REF.length; k++) f[k] = o[REF[k]];
      r.pd = o.dirty === true; r.gk = gk; r.gl = o._objects ? o._objects.length : -1;
    };
    // tiles
    const tileRect = t => { const s = TS / (t.z * t.d); return [t.i * s, t.j * s, (t.i + 1) * s, (t.j + 1) * s]; };
    const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const drop = (k, t) => { tiles.delete(k); pool.push(t.c); };
    const dropAll = () => { tiles.forEach((t, k) => drop(k, t)); };
    const staleAll = () => { tiles.forEach(t => { t.stale = true; }); };
    const invalidate = (b, hard) => { tiles.forEach((t, k) => { if (hit(tileRect(t), b)) { if (hard) drop(k, t); else t.stale = true; } }); };
    const touch = (r, nb) => { invalidate(r.b, true); if (nb) invalidate(nb, true); };
    // every Fabric property write bumps a version on the object and on its top-level parent,
    // so the per-frame check is one number per object; a full compare runs after each edit
    const set0 = F.Object.prototype._set;
    F.Object.prototype._set = function (k, v) {
      this.__v = (this.__v || 0) + 1;
      let t = this; while (t.group && t.group.type !== "activeSelection") t = t.group;
      if (t !== this) t.__v = (t.__v || 0) + 1;
      return set0.call(this, k, v);
    };
    let fullDue = true;
    const differs = (o, r, ag, agk) => {
      const v = r.n; for (let k = 0; k < NUM.length; k++) if (v[k] !== (+o[NUM[k]] || 0)) return true;
      const w = r.r; for (let k = 0; k < REF.length; k++) if (w[k] !== o[REF[k]]) return true;
      if (o.group && o.group === ag && r.gk !== agk) return true;
      return !!o._objects && r.gl !== o._objects.length;
    };
    const sync = () => {
      const objs = cv._objects, n = objs.length;
      const ag = cv._activeObject && cv._activeObject.type === "activeSelection" ? cv._activeObject : null;
      const agk = ag ? `${ag.left},${ag.top},${ag.scaleX},${ag.scaleY},${ag.angle},${ag.skewX},${ag.skewY},${ag.flipX},${ag.flipY}` : "";
      let order = n === recs.length;
      if (order) for (let i = 0; i < n; i++) if (objs[i].__eng !== recs[i]) { order = false; break; }
      if (!order) {
        // something was added, removed or reordered
        const keep = new Set(), next = new Array(n);
        let last = -1, mono = true;
        for (let i = 0; i < n; i++) {
          const o = objs[i]; let r = o.__eng;
          if (r && r.o === o && recs[r.idx] === r) { if (r.idx < last) mono = false; last = r.idx; keep.add(r); }
          else { r = o.__eng = { o, idx: i, b: boundsOf(o), v: o.__v, gen: 0 }; sigOf(r, o, o.group === ag ? agk : ""); place(r); invalidate(r.b, true); }
          next[i] = r;
        }
        recs.forEach(r => { if (!keep.has(r)) { invalidate(r.b, true); unplace(r); if (r.o.__eng === r) delete r.o.__eng; gpuForget(r.o); } });
        if (!mono) dropAll();
        next.forEach((r, i) => { r.idx = i; });
        recs = next;
      }
      // what's selected is always compared in full; the rest by version, or in full after an edit
      const hot = new Set();
      const act = cv.getActiveObjects();
      if (act.length <= 400) act.forEach(o => { let t = o; while (t.group && t.group.type !== "activeSelection") t = t.group; if (t.__eng) hot.add(t.__eng); });
      const full = fullDue; fullDue = false;
      for (let i = 0; i < n; i++) {
        const o = objs[i], r = recs[i];
        const ch = o.__v !== r.v || ((full || hot.has(r) || o.group === ag && ag) && differs(o, r, ag, agk));
        if (!ch) continue;
        r.v = o.__v; r.gen++;
        const nb = boundsOf(o); if (!r.lift) touch(r, nb); unplace(r); r.b = nb; place(r); sigOf(r, o, o.group === ag ? agk : "");
      }
    };
    // which objects overlap a tile, in canvas order
    let stamp = 0;
    const query = b => {
      const out = [], s = ++stamp;
      const x0 = Math.floor(b[0] / CELL), y0 = Math.floor(b[1] / CELL), x1 = Math.floor(b[2] / CELL), y1 = Math.floor(b[3] / CELL);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const set = grid.get(cellKey(x, y)); if (set) set.forEach(r => { if (r.st !== s) { r.st = s; if (hit(r.b, b)) out.push(r); } }); }
      big.forEach(r => { if (r.st !== s) { r.st = s; if (hit(r.b, b)) out.push(r); } });
      return out.sort((a, c) => a.idx - c.idx);
    };
    /* ---- Stage 2: shapes are drawn on the graphics chip (WebGL2)
       Plain shapes (rectangles, ellipses, polygons, paths and lines with flat colours, also inside groups)
       are turned into triangles once per zoom range and kept. A tile then draws a whole run of them in
       one call, at twice the size with multisampling, and scales it down, so edges stay as smooth as the
       normal drawing. Anything else (text, images, gradients, effects, clipping, see-through strokes)
       is drawn as before, in its place in the stacking order. ---- */
    const qGpu = (location.search.match(/[?&]gpu=(on|off)\b/) || [])[1], gAll = /[?&]gpuall\b/.test(location.search);
    const GPU = { ok: false, tried: false };
    let gpuMem = 0, tessLeft = 0, tessPending = false, warmT = 0;
    const gpuObjs = new Set();
    const gpuOn = () => {
      if (!(qGpu ? qGpu === "on" : prefs.gpu !== false) || iso) return false;
      if (!GPU.tried) gpuInit();
      return GPU.ok;
    };
    const gpuInit = () => {
      GPU.tried = true;
      if (!window.Tess2) { loadScript("js/vendor/tess2.min.js").then(() => { GPU.tried = false; cv.requestRenderAll(); }).catch(() => {}); return; }
      const c = document.createElement("canvas"); c.width = c.height = TS;
      let gl = null;
      try { gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, depth: false, stencil: false, powerPreference: "high-performance" }); } catch (e) { gl = null; }
      if (!gl) return;
      try {
        const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
        const p = gl.createProgram();
        gl.attachShader(p, sh(gl.VERTEX_SHADER, `#version 300 es
in vec2 p; in vec4 c; in vec2 q; in float g; uniform vec2 k; out vec4 v; out vec2 gq; flat out int gi;
void main() { v = c; gq = q; gi = int(g); gl_Position = vec4(p.x * k.x - 1.0, 1.0 - p.y * k.y, 0.0, 1.0); }`));
        // gradients: linear, and the canvas's two-circle radial, worked out per pixel from the colour ramp
        gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec4 v; in vec2 gq; flat in int gi; uniform sampler2D ramp; uniform highp sampler2D par; uniform float rows; out vec4 o;
void main() {
  if (gi < 0) { o = v; return; }
  vec4 A = texelFetch(par, ivec2(0, gi), 0), B = texelFetch(par, ivec2(1, gi), 0);
  float t;
  if (A.x < 0.5) { vec2 d = B.xy - A.yz; float L = dot(d, d); if (L <= 0.0) { o = vec4(0.0); return; } t = dot(gq - A.yz, d) / L; }
  else {
    vec2 cd = B.xy - A.yz, pd = gq - A.yz; float r0 = A.w, dr = B.z - r0;
    float a = dot(cd, cd) - dr * dr, b = dot(pd, cd) + r0 * dr, c = dot(pd, pd) - r0 * r0;
    if (abs(a) < 1e-6) { if (abs(b) < 1e-9) { o = vec4(0.0); return; } t = c / (2.0 * b); if (r0 + t * dr < 0.0) { o = vec4(0.0); return; } }
    else { float D = b * b - a * c; if (D < 0.0) { o = vec4(0.0); return; } float s = sqrt(D), w1 = (b + s) / a, w2 = (b - s) / a, hi = max(w1, w2), lo = min(w1, w2);
      if (r0 + hi * dr >= 0.0) t = hi; else if (r0 + lo * dr >= 0.0) t = lo; else { o = vec4(0.0); return; } }
  }
  t = clamp(t, 0.0, 1.0);
  vec4 col = texture(ramp, vec2((t * 511.0 + 0.5) / 512.0, (float(gi) + 0.5) / rows));
  float al = col.a * B.w; o = vec4(col.rgb * al, al);
}`));
        gl.bindAttribLocation(p, 0, "p"); gl.bindAttribLocation(p, 1, "c"); gl.bindAttribLocation(p, 2, "q"); gl.bindAttribLocation(p, 3, "g");
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link");
        const S2 = TS * 2, ns = Math.max(1, Math.min(8, gl.getParameter(gl.MAX_SAMPLES) || 1));
        const fb = ms => {
          const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
          if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ns, gl.RGBA8, S2, S2); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, S2, S2);
          const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("framebuffer");
          return f;
        };
        const fMs = fb(true), fRes = fb(false);
        gl.bindVertexArray(gl.createVertexArray());
        const bP = gl.createBuffer(), bC = gl.createBuffer(), bQ = gl.createBuffer(), bG = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bC); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bQ); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bG); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
        gl.vertexAttrib2f(2, 0, 0); gl.vertexAttrib1f(3, -1);
        gl.useProgram(p); gl.uniform2f(gl.getUniformLocation(p, "k"), 2 / TS, 2 / TS);
        const tex = (unit, filter) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
        const tRamp = tex(0, gl.LINEAR), tPar = tex(1, gl.NEAREST);
        gl.uniform1i(gl.getUniformLocation(p, "ramp"), 0); gl.uniform1i(gl.getUniformLocation(p, "par"), 1);
        const uRows = gl.getUniformLocation(p, "rows");
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DITHER);
        Object.assign(GPU, { ok: true, gl, c, fMs, fRes, bP, bC, bQ, bG, tRamp, tPar, uRows, S2, ns, pos: new Float32Array(1 << 16), col: new Uint32Array(1 << 15), q: new Float32Array(1 << 16), g: new Float32Array(1 << 15) });
        c.addEventListener("webglcontextlost", e => { e.preventDefault(); GPU.ok = false; cv.requestRenderAll(); });
      } catch (e) { GPU.ok = false; }
    };
    // one run of triangles: multisampled at 2×, resolved, then scaled down into the 512px canvas
    const gpuDraw = (n, paints) => {
      const { gl, S2 } = GPU;
      if (paints && paints.length) {
        const rows = paints.length, ramp = new Uint8Array(512 * 4 * rows), par = new Float32Array(8 * rows);
        paints.forEach((pt, i) => { ramp.set(pt.ramp, i * 2048); par.set(pt.par, i * 8); });
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, GPU.tRamp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, ramp);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, GPU.tPar); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2, rows, 0, gl.RGBA, gl.FLOAT, par);
        gl.uniform1f(GPU.uRows, rows);
        gl.bindBuffer(gl.ARRAY_BUFFER, GPU.bQ); gl.bufferData(gl.ARRAY_BUFFER, GPU.q.subarray(0, n * 2), gl.STREAM_DRAW); gl.enableVertexAttribArray(2);
        gl.bindBuffer(gl.ARRAY_BUFFER, GPU.bG); gl.bufferData(gl.ARRAY_BUFFER, GPU.g.subarray(0, n), gl.STREAM_DRAW); gl.enableVertexAttribArray(3);
      } else { gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); gl.vertexAttrib1f(3, -1); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, GPU.fMs); gl.viewport(0, 0, S2, S2);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, GPU.bP); gl.bufferData(gl.ARRAY_BUFFER, GPU.pos.subarray(0, n * 2), gl.STREAM_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, GPU.bC); gl.bufferData(gl.ARRAY_BUFFER, GPU.col.subarray(0, n), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, n);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, GPU.fMs); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, GPU.fRes);
      gl.blitFramebuffer(0, 0, S2, S2, 0, 0, S2, S2, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, GPU.fRes); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, S2, S2, 0, 0, TS, TS, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    };
    // colours exactly as the browser reads them
    const colOf = (() => {
      const m = new Map(), x = document.createElement("canvas").getContext("2d");
      return s => {
        let v = m.get(s); if (v) return v;
        if (typeof s !== "string") throw new Error("paint");
        x.fillStyle = "#000"; x.fillStyle = s; const t = x.fillStyle;
        if (t[0] === "#") v = [parseInt(t.slice(1, 3), 16), parseInt(t.slice(3, 5), 16), parseInt(t.slice(5, 7), 16), 1];
        else if (t.startsWith("rgba(")) { const q = t.slice(5, -1).split(",").map(Number); v = [q[0], q[1], q[2], q[3]]; }
        else throw new Error("colour space");
        if (m.size > 4000) m.clear();
        m.set(s, v); return v;
      };
    })();
    const pack = (c, ga) => { const a = Math.max(0, Math.min(1, c[3] * ga)); return ((Math.round(a * 255) << 24) | (Math.round(c[2] * a) << 16) | (Math.round(c[1] * a) << 8) | Math.round(c[0] * a)) >>> 0; };
    const TAU = Math.PI * 2;
    // a stand-in drawing context that records Fabric's own drawing as triangles in scene coordinates
    function Rec(tol) { this.tol = tol; this.P = []; this.C = []; this.ops = 0; this.curvy = false; this.canvas = { width: 1, height: 1 }; this.reset([1, 0, 0, 1, 0, 0]); }
    const RP = Rec.prototype;
    RP.reset = function (m) {
      this.m = m.slice(); this.stack = []; this.subs = []; this.cur = null;
      this.globalAlpha = 1; this.fillStyle = "#000"; this.strokeStyle = "#000"; this.lineWidth = 1; this.lineCap = "butt"; this.lineJoin = "miter"; this.miterLimit = 10;
      this.lineDashOffset = 0; this.dash = []; this.globalCompositeOperation = "source-over"; this.filter = "none";
      this.shadowColor = "rgba(0, 0, 0, 0)"; this.shadowBlur = 0; this.shadowOffsetX = 0; this.shadowOffsetY = 0;
    };
    const KEEP = ["globalAlpha", "fillStyle", "strokeStyle", "lineWidth", "lineCap", "lineJoin", "miterLimit", "lineDashOffset", "globalCompositeOperation", "filter", "shadowColor", "shadowBlur", "shadowOffsetX", "shadowOffsetY"];
    RP.save = function () { const s = { m: this.m.slice(), dash: this.dash.slice() }; for (const k of KEEP) s[k] = this[k]; this.stack.push(s); };
    RP.restore = function () { const s = this.stack.pop(); if (!s) return; this.m = s.m; this.dash = s.dash; for (const k of KEEP) this[k] = s[k]; };
    RP.setTransform = function (a, b, c, d, e, f) { if (a && typeof a === "object") ({ a, b, c, d, e, f } = a); this.m = [a, b, c, d, e, f]; };
    RP.resetTransform = function () { this.m = [1, 0, 0, 1, 0, 0]; };
    RP.getTransform = function () { const m = this.m; return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }; };
    RP.transform = function (a, b, c, d, e, f) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; };
    RP.translate = function (x, y) { this.transform(1, 0, 0, 1, x, y); };
    RP.scale = function (x, y) { this.transform(x, 0, 0, y, 0, 0); };
    RP.rotate = function (t) { const c = Math.cos(t), s = Math.sin(t); this.transform(c, s, -s, c, 0, 0); };
    RP.beginPath = function () { this.subs = []; this.cur = null; };
    RP.moveTo = function (x, y) { const m = this.m; this.cur = [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; this.subs.push(this.cur); };
    RP.lineTo = function (x, y) { if (!this.cur) return this.moveTo(x, y); const m = this.m; this.cur.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]); };
    RP.closePath = function () { const c = this.cur; if (!c || !c.length) return; c.closed = true; this.cur = [c[0], c[1]]; this.subs.push(this.cur); };
    RP.quadraticCurveTo = function (cx, cy, x, y) {
      if (!this.cur) this.moveTo(cx, cy);
      const m = this.m, c = this.cur, x0 = c[c.length - 2], y0 = c[c.length - 1];
      const x1 = m[0] * cx + m[2] * cy + m[4], y1 = m[1] * cx + m[3] * cy + m[5], x2 = m[0] * x + m[2] * y + m[4], y2 = m[1] * x + m[3] * y + m[5];
      const dd = Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2), n = Math.min(1000, Math.max(1, Math.ceil(Math.sqrt(dd / (4 * this.tol)))));
      if (n > 1) this.curvy = true;
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; c.push(u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2); }
    };
    RP.bezierCurveTo = function (ax, ay, bx, by, x, y) {
      if (!this.cur) this.moveTo(ax, ay);
      const m = this.m, c = this.cur, x0 = c[c.length - 2], y0 = c[c.length - 1];
      const x1 = m[0] * ax + m[2] * ay + m[4], y1 = m[1] * ax + m[3] * ay + m[5], x2 = m[0] * bx + m[2] * by + m[4], y2 = m[1] * bx + m[3] * by + m[5];
      const x3 = m[0] * x + m[2] * y + m[4], y3 = m[1] * x + m[3] * y + m[5];
      const dd = Math.max(Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2), Math.hypot(x1 - 2 * x2 + x3, y1 - 2 * y2 + y3));
      const n = Math.min(1000, Math.max(1, Math.ceil(Math.sqrt((3 * dd) / (4 * this.tol)))));
      if (n > 1) this.curvy = true;
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t;
        c.push(a * x0 + b * x1 + d * x2 + e * x3, a * y0 + b * y1 + d * y2 + e * y3);
      }
    };
    const mScale = m => Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])) || 1;
    const arcStep = (r, tol) => (r <= tol ? Math.PI / 2 : 2 * Math.acos(Math.max(-1, 1 - tol / r)));
    RP.ellipse = function (x, y, rx, ry, rot, a0, a1, ccw) {
      if (!(rx >= 0 && ry >= 0)) throw new Error("radius");
      let sw = a1 - a0;
      if (!ccw) { if (sw >= TAU) sw = TAU; else { sw %= TAU; if (sw < 0) sw += TAU; } }
      else { if (sw <= -TAU) sw = -TAU; else { sw %= TAU; if (sw > 0) sw -= TAU; } }
      const m = this.m, cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
      const n = Math.min(4096, Math.max(1, Math.ceil(Math.abs(sw) / arcStep(Math.max(rx, ry) * mScale(m), this.tol))));
      this.curvy = true;
      for (let i = 0; i <= n; i++) {
        const t = a0 + (sw * i) / n, ex = rx * Math.cos(t), ey = ry * Math.sin(t), px = x + ex * cr - ey * sr, py = y + ex * sr + ey * cr;
        if (i === 0 && !this.cur) this.moveTo(px, py); else this.lineTo(px, py);
      }
    };
    RP.arc = function (x, y, r, a0, a1, ccw) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); };
    RP.rect = function (x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); };
    // gradients are kept as a description; the chip works out each pixel's colour
    const grad = (t, g) => ({ t, g, s: [], addColorStop(o, c) { if (!(o >= 0 && o <= 1)) throw new Error("stop"); this.s.push([o, colOf(c)]); } });
    RP.createLinearGradient = function (x0, y0, x1, y1) { return grad(0, [x0, y0, 0, x1, y1, 0]); };
    RP.createRadialGradient = function (x0, y0, r0, x1, y1, r1) { if (r0 < 0 || r1 < 0) throw new Error("radius"); return grad(1, [x0, y0, r0, x1, y1, r1]); };
    const rampOf = st => {
      const r = new Uint8Array(2048), s = st.slice().sort((a, b) => a[0] - b[0]);
      if (!s.length) return r;
      for (let i = 0; i < 512; i++) {
        const x = i / 511; let k = 0; while (k < s.length && s[k][0] <= x) k++;
        let c;
        if (k === 0) c = s[0][1]; else if (k === s.length) c = s[s.length - 1][1];
        else { const a = s[k - 1], b = s[k], f = b[0] > a[0] ? (x - a[0]) / (b[0] - a[0]) : 1; c = a[1].map((v, j) => v + (b[1][j] - v) * f); }
        r[i * 4] = Math.round(c[0]); r[i * 4 + 1] = Math.round(c[1]); r[i * 4 + 2] = Math.round(c[2]); r[i * 4 + 3] = Math.round(c[3] * 255);
      }
      return r;
    };
    // what a fill or stroke paints with: a packed flat colour, or a gradient with the map from scene to gradient space
    RP.paint = function (st) {
      if (st && typeof st === "object" && st.addColorStop) {
        const m = this.m, det = m[0] * m[3] - m[1] * m[2]; if (Math.abs(det) < 1e-12) return null;
        const ia = m[3] / det, ib = -m[1] / det, ic = -m[2] / det, id = m[0] / det;
        const opaque = this.globalAlpha >= .999 && st.s.every(x => x[1][3] >= .999);
        const G = this.G || (this.G = []), gi = G.length;
        G.push({ ramp: rampOf(st.s), par: [st.t, st.g[0], st.g[1], st.g[2], st.g[3], st.g[4], st.g[5], this.globalAlpha] });
        return { gi, ia, ib, ic, id, ie: -(ia * m[4] + ic * m[5]), iff: -(ib * m[4] + id * m[5]), opaque };
      }
      const c = colOf(st); if (c[3] * this.globalAlpha <= 0) return null;
      return { c: pack(c, this.globalAlpha), opaque: c[3] * this.globalAlpha >= .999 };
    };
    RP.setLineDash = function (a) { if (!Array.isArray(a) || a.some(v => !(v >= 0) || !isFinite(v))) return; this.dash = a.length % 2 ? a.concat(a) : a.slice(); };
    RP.getLineDash = function () { return this.dash.slice(); };
    RP.check = function () {
      if (this.globalCompositeOperation !== "source-over" || (this.filter && this.filter !== "none")) throw new Error("blend");
      if ((this.shadowBlur || this.shadowOffsetX || this.shadowOffsetY) && colOf(this.shadowColor)[3] > 0) throw new Error("shadow");
    };
    RP.tri = function (ax, ay, bx, by, cx, cy, c) {
      this.P.push(ax, ay, bx, by, cx, cy);
      if (c.gi === undefined) { this.C.push(c.c, c.c, c.c); if (this.Q) this.Q.push(0, 0, 0, 0, 0, 0), this.K.push(-1, -1, -1); return; }
      if (!this.Q) { this.Q = new Array(this.C.length * 2).fill(0); this.K = new Array(this.C.length).fill(-1); }
      this.C.push(0, 0, 0);
      for (const [x, y] of [[ax, ay], [bx, by], [cx, cy]]) this.Q.push(c.ia * x + c.ic * y + c.ie, c.ib * x + c.id * y + c.iff);
      this.K.push(c.gi, c.gi, c.gi);
    };
    const convex = s => {
      let n = s.length / 2;
      if (n > 3 && s[0] === s[2 * n - 2] && s[1] === s[2 * n - 1]) n--;
      if (n < 3) return false;
      let sign = 0, turn = 0;
      for (let i = 0; i < n; i++) {
        const a = i * 2, b = ((i + 1) % n) * 2, c = ((i + 2) % n) * 2;
        const ux = s[b] - s[a], uy = s[b + 1] - s[a + 1], vx = s[c] - s[b], vy = s[c + 1] - s[b + 1], cr = ux * vy - uy * vx;
        if ((ux === 0 && uy === 0) || (vx === 0 && vy === 0)) continue;
        if (Math.abs(cr) > 1e-12) { const sg = cr > 0 ? 1 : -1; if (sign && sg !== sign) return false; sign = sg; }
        turn += Math.atan2(cr, ux * vx + uy * vy);
      }
      return sign !== 0 && Math.abs(turn) < TAU + .01;
    };
    RP.fill = function (rule) {
      if (rule && typeof rule === "object") throw new Error("path2d");
      this.check();
      const cs = this.subs.filter(s => s.length >= 6); if (!cs.length) return;
      const cp = this.paint(this.fillStyle); if (!cp) return;
      this.ops++;
      if (cs.length === 1 && convex(cs[0])) { const s = cs[0], n = s.length / 2; for (let i = 1; i < n - 1; i++) this.tri(s[0], s[1], s[2 * i], s[2 * i + 1], s[2 * i + 2], s[2 * i + 3], cp); return; }
      const T = window.Tess2, res = T.tesselate({ contours: cs, windingRule: rule === "evenodd" ? T.WINDING_ODD : T.WINDING_NONZERO, elementType: T.POLYGONS, polySize: 3, vertexSize: 2 });
      const v = res.vertices, e = res.elements;
      for (let i = 0; i + 2 < e.length; i += 3) {
        if (e[i] < 0 || e[i + 1] < 0 || e[i + 2] < 0) continue;
        const a = e[i] * 2, b = e[i + 1] * 2, d = e[i + 2] * 2;
        this.tri(v[a], v[a + 1], v[b], v[b + 1], v[d], v[d + 1], cp);
      }
    };
    RP.stroke = function (p) {
      if (p && typeof p === "object") throw new Error("path2d");
      this.check();
      const lw = +this.lineWidth; if (!(lw > 0)) return;
      const cp = this.paint(this.strokeStyle); if (!cp) return;
      // a see-through stroke overlaps itself at joins; the canvas draws it in one piece, so it stays with the canvas
      if (!cp.opaque) throw new Error("translucent stroke");
      this.ops++;
      strokeOut(this, lw, cp);
    };
    // strokes are built in the drawing's own space (so a stretched shape gets a stretched pen) and mapped back
    const strokeOut = (R, lw, cp) => {
      const m = R.m, det = m[0] * m[3] - m[1] * m[2];
      if (Math.abs(det) < 1e-12) return;
      const ia = m[3] / det, ib = -m[1] / det, ic = -m[2] / det, id = m[0] / det, ie = -(ia * m[4] + ic * m[5]), iff = -(ib * m[4] + id * m[5]);
      const hw = lw / 2, ms = mScale(m), step = arcStep(hw * ms, R.tol), cap = R.lineCap, join = R.lineJoin, lim = R.miterLimit;
      const W = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
      const T3 = (ax, ay, bx, by, cx, cy) => { const A = W(ax, ay), B = W(bx, by), C = W(cx, cy); R.tri(A[0], A[1], B[0], B[1], C[0], C[1], cp); };
      const fan = (px, py, a0, sw) => {
        const n = Math.max(1, Math.ceil(Math.abs(sw) / step)); if (n > 1 || Math.abs(sw) > .01) R.curvy = true;
        let qx = px + hw * Math.cos(a0), qy = py + hw * Math.sin(a0);
        for (let i = 1; i <= n; i++) { const t = a0 + (sw * i) / n, rx = px + hw * Math.cos(t), ry = py + hw * Math.sin(t); T3(px, py, qx, qy, rx, ry); qx = rx; qy = ry; }
      };
      const capAt = (px, py, dx, dy) => {
        // (dx, dy) points out of the line
        if (cap === "round") fan(px, py, Math.atan2(dx, -dy), -Math.PI);
        else if (cap === "square") { const nx = -dy * hw, ny = dx * hw, ex = dx * hw, ey = dy * hw; T3(px + nx, py + ny, px - nx, py - ny, px + nx + ex, py + ny + ey); T3(px - nx, py - ny, px - nx + ex, py - ny + ey, px + nx + ex, py + ny + ey); }
      };
      const line = (raw, closed) => {
        const pts = [];
        for (let i = 0; i < raw.length; i += 2) {
          const x = raw[i], y = raw[i + 1];
          if (pts.length && Math.abs(pts[pts.length - 2] - x) < 1e-9 && Math.abs(pts[pts.length - 1] - y) < 1e-9) continue;
          pts.push(x, y);
        }
        let n = pts.length / 2;
        if (closed && n > 2 && Math.abs(pts[0] - pts[2 * n - 2]) < 1e-9 && Math.abs(pts[1] - pts[2 * n - 1]) < 1e-9) n--;
        // a line that goes nowhere still shows its round or square cap as a dot
        if (n < 2) { if (!closed && raw.length >= 4 && pts.length) dot(pts[0], pts[1]); return; }
        const segs = closed ? n : n - 1, D = [];
        for (let i = 0; i < segs; i++) {
          const a = i * 2, b = ((i + 1) % n) * 2, x0 = pts[a], y0 = pts[a + 1], x1 = pts[b], y1 = pts[b + 1], L = Math.hypot(x1 - x0, y1 - y0);
          const dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = -dy * hw, ny = dx * hw; D.push(dx, dy);
          T3(x0 + nx, y0 + ny, x0 - nx, y0 - ny, x1 + nx, y1 + ny); T3(x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny);
        }
        const joinAt = (px, py, d0x, d0y, d1x, d1y) => {
          const cr = d0x * d1y - d0y * d1x, dt = d0x * d1x + d0y * d1y;
          if (Math.abs(cr) < 1e-9 && dt > 0) return;
          if (Math.abs(cr) < 1e-9) { if (join === "round") fan(px, py, Math.atan2(d0x, -d0y), -Math.PI); return; }
          const s = cr > 0 ? -1 : 1, ax = px - d0y * hw * s, ay = py + d0x * hw * s, bx = px - d1y * hw * s, by = py + d1x * hw * s;
          if (join === "round") { const a0 = Math.atan2(ay - py, ax - px); let sw = Math.atan2(by - py, bx - px) - a0; if (sw > Math.PI) sw -= TAU; if (sw < -Math.PI) sw += TAU; fan(px, py, a0, sw); return; }
          const sh = Math.sqrt((1 + dt) / 2);
          if (join !== "bevel" && sh > 1e-9 && 1 / sh <= lim) {
            let mx = ax + bx - 2 * px, my = ay + by - 2 * py; const ml = Math.hypot(mx, my) || 1; mx = (mx / ml) * (hw / sh); my = (my / ml) * (hw / sh);
            T3(px, py, ax, ay, px + mx, py + my); T3(px, py, px + mx, py + my, bx, by);
          } else T3(px, py, ax, ay, bx, by);
        };
        // join at each corner, between the segment coming in and the one going out
        for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
          const s0 = ((i - 1 + segs) % segs) * 2, s1 = i * 2;
          joinAt(pts[i * 2], pts[i * 2 + 1], D[s0], D[s0 + 1], D[s1], D[s1 + 1]);
        }
        if (!closed) { capAt(pts[0], pts[1], -D[0], -D[1]); const e = (n - 1) * 2, l = (segs - 1) * 2; capAt(pts[e], pts[e + 1], D[l], D[l + 1]); }
      };
      const dot = (px, py) => {
        if (cap === "round") fan(px, py, 0, TAU);
        else if (cap === "square") { T3(px - hw, py - hw, px + hw, py - hw, px + hw, py + hw); T3(px - hw, py - hw, px + hw, py + hw, px - hw, py + hw); }
      };
      // the pattern is laid along the outline; each dash is a short open line with its own caps
      const dash = R.dash, total = dash.reduce((s, v) => s + v, 0);
      const dashed = (pts, closed) => {
        const q = pts.slice(); if (closed) q.push(pts[0], pts[1]);
        let k = 0, left = 0, on = true, ph = ((R.lineDashOffset % total) + total) % total;
        while (ph > 0) { if (ph >= dash[k]) { ph -= dash[k]; k = (k + 1) % dash.length; on = !on; } else { left = dash[k] - ph; ph = 0; } }
        if (!left) left = dash[k];
        let piece = on ? [q[0], q[1]] : null;
        const end = () => { if (piece) line(piece, false); };
        for (let i = 0; i + 3 < q.length; i += 2) {
          let x0 = q[i], y0 = q[i + 1]; const x1 = q[i + 2], y1 = q[i + 3]; let L = Math.hypot(x1 - x0, y1 - y0);
          while (L > 1e-12) {
            if (left >= L) { left -= L; if (piece) piece.push(x1, y1); L = 0; }
            else {
              const t = left / L, mx = x0 + (x1 - x0) * t, my = y0 + (y1 - y0) * t;
              if (piece) { piece.push(mx, my); end(); piece = null; } else piece = [mx, my];
              L -= left; x0 = mx; y0 = my; k = (k + 1) % dash.length; on = !on; left = dash[k];
              if (on && !piece) piece = [x0, y0];
            }
          }
        }
        end();
      };
      for (const s of R.subs) {
        if (s.length < 4) continue;
        const u = new Array(s.length);
        for (let i = 0; i < s.length; i += 2) { u[i] = ia * s[i] + ic * s[i + 1] + ie; u[i + 1] = ib * s[i] + id * s[i + 1] + iff; }
        if (dash.length && total > 0) dashed(u, !!s.closed); else line(u, !!s.closed);
      }
    };
    // which shapes the chip can draw exactly like the canvas
    const GTYPES = new Set(["rect", "circle", "ellipse", "triangle", "polygon", "polyline", "path", "line"]);
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const plain = o => !o.shadow && !o.clipPath && !o.backgroundColor && !(o.outerGlow && o.outerGlow.b) && !o.feather
      && (!o.globalCompositeOperation || o.globalCompositeOperation === "source-over") && !(view.overprint && (o.opFill || o.opStroke))
      && !(o.widthPts && !window.paper) && !own(o, "render") && !own(o, "_render") && !own(o, "drawObject");
    const recObj = (R, o, depth) => {
      if (o.visible === false) return true;
      if (!plain(o)) return false;
      if (o.type === "group") {
        if (depth > 6 || (o.opacity ?? 1) < 1 || !o._objects) return false;
        for (const c of o._objects) if (!recObj(R, c, depth + 1)) return false;
        return true;
      }
      if (!GTYPES.has(o.type)) return false;
      if (o.width === 0 && o.height === 0 && o.strokeWidth === 0) return true;
      const op = o.opacity ?? 1, ops0 = R.ops;
      R.reset(o.calcTransformMatrix()); R.globalAlpha = op;
      o._render(R);
      // a see-through object with more than one paint is drawn by the canvas as one layer
      return !(op < 1 && R.ops - ops0 > 1);
    };
    const tessOf = (r, lvl, tol) => {
      const o = r.o, g = o.__gpu;
      if (g && g.gen === r.gen && (!g.ok || !g.curvy || g.lvl === lvl)) { g.used = frame; return g.ok ? g : null; }
      if (tessLeft <= 0) { tessPending = true; return null; }
      const R = new Rec(tol), tq = performance.now();
      let ok = false; try { ok = recObj(R, o, 0); } catch (e) { ok = false; }
      const tz = performance.now() - tq; tessLeft -= tz; engStats.tessMs = (engStats.tessMs || 0) + tz;
      let d = { ok: false };
      if (ok) {
        const n = R.C.length, Pw = R.P, P = new Float32Array(n * 2), ox = n ? Math.round(Pw[0]) : 0, oy = n ? Math.round(Pw[1]) : 0;
        for (let i = 0; i < n; i++) { P[2 * i] = Pw[2 * i] - ox; P[2 * i + 1] = Pw[2 * i + 1] - oy; }
        d = { ok: true, P, C: Uint32Array.from(R.C), n, ox, oy, curvy: R.curvy };
        if (R.Q) { d.Q = Float32Array.from(R.Q); d.K = Float32Array.from(R.K); d.G = R.G; }
      }
      if (g && g.ok) gpuMem -= g.n * (g.Q ? 24 : 12);
      d.gen = r.gen; d.lvl = lvl; d.used = frame;
      if (d.ok) gpuMem += d.n * (d.Q ? 24 : 12);
      o.__gpu = d; gpuObjs.add(o);
      return d.ok ? d : null;
    };
    const gpuForget = o => { const g = o.__gpu; if (!g) return; if (g.ok) gpuMem -= g.n * (g.Q ? 24 : 12); delete o.__gpu; gpuObjs.delete(o); };
    // keep the triangles under about 200 MB, dropping what was used least recently
    const gpuEvict = () => {
      if (gpuMem < 200e6) return;
      const all = [...gpuObjs].filter(o => o.__gpu && o.__gpu.ok).sort((a, b) => a.__gpu.used - b.__gpu.used);
      for (const o of all) { if (gpuMem < 140e6) break; gpuForget(o); }
    };
    // shapes that weren't turned into triangles in time are prepared while the editor is idle
    const warm = dl => {
      warmT = 0; if (!tessPending || !GPU.ok) return;
      tessPending = false;
      const v = cv.viewportTransform, d = cv.getRetinaScaling(), S = v[0] * d, lvl = Math.ceil(Math.log2(S)), tol = .3 / (2 ** lvl * 2);
      const W = cv.lowerCanvasEl.width / S, H = cv.lowerCanvasEl.height / S, x0 = -v[4] / v[0], y0 = -v[5] / v[0];
      tessLeft = dl && dl.timeRemaining ? Math.max(4, dl.timeRemaining() - 2) : 12;
      for (const r of query([x0, y0, x0 + W, y0 + H])) { if (!r.lift) tessOf(r, lvl, tol); if (tessPending) break; }
      if (tessPending) warmT = (window.requestIdleCallback || setTimeout)(warm);
    };
    // a run of shapes goes through the chip in one call, then onto the tile
    const gpuRun = (x, t, run, S, lvl, tol) => {
      let n = 0; for (const g of run) n += g.n;
      if (GPU.pos.length < n * 2) GPU.pos = new Float32Array(Math.max(n * 2, GPU.pos.length * 2));
      if (GPU.col.length < n) GPU.col = new Uint32Array(Math.max(n, GPU.col.length * 2));
      const pos = GPU.pos, col = GPU.col, bx = -t.i * TS, by = -t.j * TS, tq = performance.now();
      const anyG = run.some(g => g.G);
      if (anyG) { if (GPU.q.length < n * 2) GPU.q = new Float32Array(Math.max(n * 2, GPU.q.length * 2)); if (GPU.g.length < n) GPU.g = new Float32Array(Math.max(n, GPU.g.length * 2)); }
      const paints = [];
      let k = 0;
      for (const g of run) {
        const P = g.P, m = g.n, ax = g.ox * S + bx, ay = g.oy * S + by;
        for (let i = 0, j = k * 2; i < m * 2; i += 2, j += 2) { pos[j] = P[i] * S + ax; pos[j + 1] = P[i + 1] * S + ay; }
        col.set(g.C, k);
        if (anyG) {
          if (g.G) { GPU.q.set(g.Q, k * 2); const base = paints.length; for (let i = 0; i < m; i++) GPU.g[k + i] = g.K[i] < 0 ? -1 : g.K[i] + base; paints.push(...g.G); }
          else { GPU.q.fill(0, k * 2, (k + m) * 2); GPU.g.fill(-1, k, k + m); }
        }
        k += m;
      }
      const tc = performance.now(); gpuDraw(n, paints);
      x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(GPU.c, 0, 0); x.restore();
      const td = performance.now(); engStats.copyMs = (engStats.copyMs || 0) + tc - tq; engStats.chipMs = (engStats.chipMs || 0) + td - tc; engStats.verts = (engStats.verts || 0) + n;
      engStats.gpu = (engStats.gpu || 0) + run.length; engStats.gpuAll = (engStats.gpuAll || 0) + run.length;
    };
    const renderTile = t => {
      const c = t.c, x = c.getContext("2d");
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, TS, TS);
      F.util.setImageSmoothing(x, cv.imageSmoothingEnabled);
      const keepV = cv.viewportTransform, keepSkip = cv.skipOffscreen;
      const v = [t.z, 0, 0, t.z, -t.i * TS / t.d, -t.j * TS / t.d];
      cv.viewportTransform = v; cv.skipOffscreen = false;
      try {
        x.setTransform(t.d, 0, 0, t.d, 0, 0);
        cv._renderBackground(x);
        x.save(); x.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
        const tr0 = tileRect(t), pad = 2 / (t.z * t.d);
        const list = query([tr0[0] - pad, tr0[1] - pad, tr0[2] + pad, tr0[3] + pad]);
        if (list.length < (gAll ? 1 : 8) || !gpuOn()) { for (let i = 0; i < list.length; i++) { const r = list[i]; if (r.o && !r.lift) r.o.render(x); } }
        else {
          // runs of plain shapes go through the graphics chip; everything else is drawn in between, in order
          const S = t.z * t.d, lvl = Math.ceil(Math.log2(S)), tol = .3 / (2 ** lvl * 2);
          let run = [], rn = 0;
          const flush = () => {
            if (!run.length) return;
            if (!gAll && run.length < 4 && rn < 4000) run.forEach(q => q.r.o.render(x)); else gpuRun(x, t, run.map(q => q.g), S);
            run = []; rn = 0;
          };
          for (let i = 0; i < list.length; i++) {
            const r = list[i]; if (!r.o || r.lift) continue;
            const g = tessOf(r, lvl, tol);
            if (g && g.G && run.reduce((s2, q) => s2 + (q.g.G ? q.g.G.length : 0), 0) + g.G.length > 2000) flush();
            if (g) { run.push({ r, g }); rn += g.n; } else { flush(); r.o.render(x); }
          }
          flush();
        }
        x.restore();
        engStats.drawn += list.length;
      } finally { cv.viewportTransform = keepV; cv.skipOffscreen = keepSkip; }
      t.stale = false; engStats.tr = (engStats.tr || 0) + 1;
    };
    const newTile = (lvl, z, d, i, j) => {
      let c = pool.pop(); if (!c) { c = document.createElement("canvas"); c.width = c.height = TS; }
      const t = { c, lvl, z, d, i, j, stale: true, used: frame };
      tiles.set(lvl + "|" + i + "|" + j, t);
      return t;
    };
    const evict = () => {
      if (tiles.size <= MAXT) return;
      [...tiles.entries()].filter(([, t]) => t.used !== frame).sort((a, b) => a[1].used - b[1].used).slice(0, tiles.size - MAXT).forEach(([k, t]) => drop(k, t));
    };
    const background = () => `${present}|${view.grid}|${prefs.gridSize}|${pasteColour()}|${view.light}|${UIC}|${view.overprint}|${iso ? 1 : 0}|${gpuOn() ? "g" : ""}|` + doc.artboards.map(a => `${a.x},${a.y},${a.w},${a.h},${a.bg}`).join(";");
    const covered = (z, d, i, j) => {
      if (!fbLvl) return false;
      const t0 = [...tiles.values()].find(t => t.lvl === fbLvl); if (!t0) return false;
      const k = (t0.z * t0.d) / (z * d), cx = (i + .5) * TS * k, cy = (j + .5) * TS * k;
      return tiles.has(fbLvl + "|" + Math.floor(cx / TS) + "|" + Math.floor(cy / TS));
    };
    const draw = ctx => {
      const t0 = performance.now(); frame++; engStats.drawn = 0; engStats.gpu = 0; tessLeft = 45;
      const v = cv.viewportTransform, d = cv.getRetinaScaling(), z = v[0];
      const W = ctx.canvas.width, H = ctx.canvas.height;
      const sig = background(); if (sig !== bgSig) { bgSig = sig; dropAll(); }
      // while something is being dragged, scaled or turned, it's lifted out of the tiles and drawn on top,
      // the way Illustrator previews a move; it drops back in place when the mouse is let go
      const ct = cv._currentTransform, tg = ct && ct.actionPerformed && ct.target;
      const live = tg ? (tg.type === "activeSelection" ? tg._objects : [tg]) : null;
      if (live && !lifted) { lifted = live.map(o => o.__eng).filter(r => r && r.o.canvas === cv && recs[r.idx] === r); lifted.forEach(r => { r.lift = true; invalidate(r.b, true); }); }
      sync();
      if (!live && lifted) { lifted.forEach(r => { r.lift = false; invalidate(r.b, true); }); lifted = null; }
      const lvl = z.toFixed(6) + "@" + d;
      if (lvl !== curLvl) { if (curLvl && [...tiles.values()].some(t => t.lvl === curLvl)) fbLvl = curLvl; curLvl = lvl; zoomAt = t0; }
      const zooming = t0 - zoomAt < 140;
      const ox = Math.round(v[4] * d), oy = Math.round(v[5] * d);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = pasteColour(); ctx.fillRect(0, 0, W, H);
      // while the new zoom isn't drawn yet, stretch the last one
      if (fbLvl && fbLvl !== lvl) tiles.forEach(t => {
        if (t.lvl !== fbLvl) return;
        const k = (z * d) / (t.z * t.d), dx = t.i * TS * k + ox, dy = t.j * TS * k + oy, s = TS * k;
        if (dx < W && dy < H && dx + s > 0 && dy + s > 0) { ctx.drawImage(t.c, dx, dy, s, s); t.used = frame; }
      });
      const i0 = Math.floor(-ox / TS), j0 = Math.floor(-oy / TS), i1 = Math.floor((W - 1 - ox) / TS), j1 = Math.floor((H - 1 - oy) / TS);
      const want = [];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) want.push([i, j]);
      const ci = (i0 + i1) / 2, cj = (j0 + j1) / 2; want.sort((a, b) => Math.hypot(a[0] - ci, a[1] - cj) - Math.hypot(b[0] - ci, b[1] - cj));
      let missing = 0;
      for (const [i, j] of want) {
        let t = tiles.get(lvl + "|" + i + "|" + j);
        const spent = performance.now() - t0;
        if (!t) {
          if ((zooming || spent > 40) && covered(z, d, i, j)) { missing++; continue; }
          t = newTile(lvl, z, d, i, j); renderTile(t);
        } else if (t.stale) {
          // a background refresh waits while something is being dragged
          if (!lifted && spent < 10) renderTile(t); else missing++;
        }
        t.used = frame;
        ctx.drawImage(t.c, i * TS + ox, j * TS + oy);
      }
      ctx.restore();
      if (lifted && lifted.length) {
        ctx.save(); ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
        lifted.slice().sort((a, b) => a.idx - b.idx).forEach(r => { if (r.o.canvas === cv) r.o.render(ctx); });
        ctx.restore();
      }
      if (!missing && fbLvl !== lvl && !zooming) fbLvl = "";
      evict();
      engStats.tiles = tiles.size; engStats.ms = performance.now() - t0; engStats.missing = missing; engStats.gpuMem = gpuMem;
      engGpu = GPU.ok && gpuOn();
      gpuEvict();
      if (tessPending && !warmT) warmT = (window.requestIdleCallback || setTimeout)(warm);
      // finish the rest on the next frames
      if (missing) { clearTimeout(settleT); settleT = setTimeout(() => cv.requestRenderAll(), zooming ? 150 : 0); }
    };
    // the viewport moves in whole device pixels, so tiles line up exactly; and objects' screen
    // positions are worked out when they're needed, not for every object on every pan step
    const svt = cv.setViewportTransform;
    cv.setViewportTransform = function (v) {
      if (!engWanted() || !v) return svt.call(this, v);
      const d = this.getRetinaScaling();
      v = [v[0], v[1], v[2], v[3], Math.round(v[4] * d) / d, Math.round(v[5] * d) / d];
      const a = this._activeObject;
      if (this.renderOnAddRemove && a && a.isEditing) a.clearContextTop();
      this.viewportTransform = v; this.__ce = (this.__ce || 0) + 1;
      if (a) a.setCoords();
      this.calcViewportBoundaries();
      if (this.renderOnAddRemove) this.requestRenderAll();
      return this;
    };
    const setC = F.Object.prototype.setCoords, getC = F.Object.prototype._getCoords;
    F.Object.prototype.setCoords = function (skip) { const r = setC.call(this, skip); if (this.canvas) this.__ce = this.canvas.__ce; return r; };
    F.Object.prototype._getCoords = function (abs, calc) {
      if (!calc && !this.group && this.canvas && this.canvas.__ce && this.__ce !== this.canvas.__ce) setC.call(this, true), this.__ce = this.canvas.__ce;
      return getC.call(this, abs, calc);
    };
    // finding what's under the pointer only tests the objects near it
    const search = cv._searchPossibleTargets;
    cv._searchPossibleTargets = function (objects, pointer) {
      if (objects !== this._objects || !engWanted() || present || recs.length < 200 || recs.length !== objects.length) return search.call(this, objects, pointer);
      const v = this.viewportTransform, z = v[0], wx = (pointer.x - v[4]) / z, wy = (pointer.y - v[5]) / z, tol = (this.targetFindTolerance + 4) / z;
      const near = query([wx - tol, wy - tol, wx + tol, wy + tol]).map(r => r.o);
      return search.call(this, near, pointer);
    };
    const baseCanvas = cv.renderCanvas;
    cv.renderCanvas = function (ctx, objects) {
      if (ctx !== this.contextContainer || !this.interactive || present || !engWanted()) {
        if (tiles.size && (present || !engWanted())) { dropAll(); bgSig = ""; }
        return baseCanvas.call(this, ctx, objects);
      }
      this.cancelRequestedRender(); this.calcViewportBoundaries(); this.clearContext(ctx);
      F.util.setImageSmoothing(ctx, this.imageSmoothingEnabled);
      this.fire("before:render", { ctx });
      draw(ctx);
      if (!this.controlsAboveOverlay && this.interactive) this.drawControls(ctx);
      this._renderOverlay(ctx);
      if (this.controlsAboveOverlay && this.interactive) this.drawControls(ctx);
      this.fire("after:render", { ctx });
    };
    // anything an edit changes that the per-frame check can't see gets redrawn in the background
    engBoxes = () => (engWanted() && !present && recs.length >= 200 && recs.length === cv._objects.length ? recs.map(r => r.b.raw) : null);
    // the navigator's picture of a big file, drawn in strips while the editor is idle
    let miniGen = 0;
    engMini = (b, s2, done) => {
      if (!engWanted() || recs.length < 1500 || recs.length !== cv._objects.length) return false;
      const gen = ++miniGen, W = Math.max(1, Math.round(b.w * s2)), H = Math.max(1, Math.round(b.h * s2));
      const STRIP = 32;
      const el = document.createElement("canvas"); el.width = W; el.height = H;
      const x = el.getContext("2d");
      let y = 0;
      const step = () => {
        if (gen !== miniGen) return;
        // it waits while something is being dragged
        if (cv._currentTransform || lifted) { setTimeout(step, 250); return; }
        const t0 = performance.now();
        while (y < H && performance.now() - t0 < 8) {
          const keepV = cv.viewportTransform, keepI = cv.interactive, keepSkip = cv.skipOffscreen;
          const v = [s2, 0, 0, s2, -b.x * s2, -b.y * s2];
          try {
            cv.viewportTransform = v; cv.interactive = false; cv.skipOffscreen = false;
            x.save(); x.beginPath(); x.rect(0, y, W, STRIP); x.clip();
            cv._renderBackground(x);
            x.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
            const w0 = b.x - 4, w1 = b.x + b.w + 4, h0 = b.y + y / s2 - 4, h1 = b.y + (y + STRIP) / s2 + 4;
            const list = query([w0, h0, w1, h1]);
            for (let i = 0; i < list.length; i++) if (list[i].o) list[i].o.render(x);
            x.restore();
          } finally { cv.viewportTransform = keepV; cv.interactive = keepI; cv.skipOffscreen = keepSkip; }
          y += STRIP;
        }
        if (y < H) (window.requestIdleCallback || setTimeout)(step, { timeout: 120 }); else done(el);
      };
      step();
      return true;
    };
    // the objects on screen with their boxes, for snapping (only once the engine has drawn this file)
    engView = () => {
      if (!engWanted() || present || recs.length < 200 || recs.length !== cv._objects.length) return null;
      const v = cv.viewportTransform, z = v[0], W = cv.width, H = cv.height;
      return query([-v[4] / z, -v[5] / z, (W - v[4]) / z, (H - v[5]) / z]).filter(r => !r.lift).map(r => [r.o, r.b.raw]);
    };
    engHook = () => {
      if (!tiles.size) return;
      fullDue = true;
      const act = cv.getActiveObjects();
      if (act.length && act.length <= 400) act.forEach(o => { let t = o; while (t.group && t.group.type !== "activeSelection") t = t.group; if (t.__eng) t.__eng.gen++; if (t.__eng && !t.__eng.lift) invalidate(t.__eng.b, false); });
      cv.requestRenderAll();
    };
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => { staleAll(); cv.requestRenderAll(); });
    window.addEventListener("resize", () => { cv.requestRenderAll(); });
    if (/[?&]cxdebug\b/.test(location.search) && window.__cx) Object.defineProperty(window.__cx, "eng", { get: () => Object.assign({ on: engWanted(), recs: recs.length, cells: grid.size, big: big.size }, engStats) });
    if (/[?&]cxdebug\b/.test(location.search) && window.__cx) window.__cx.engDrop = () => { [...gpuObjs].forEach(gpuForget); dropAll(); bgSig = ""; };
  }
  refreshUI();
};
