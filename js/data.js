/* =====================================================================
   DRAFTY LABS — CONTENT
   Everything the site shows comes from this one file. Edit it on GitHub
   (pencil icon), click "Commit changes", and the site updates.

   ADDING A DESIGN
     1. Upload the files to a folder in files/, e.g. files/mockups/cap-mockup/
     2. Upload a preview image (JPG or PNG, about 1200px wide) to previews/
     3. Copy an entry below, paste it at the top of the `items` list,
        and change the details.

   Common mistakes that break the site:
     • a missing comma between two entries  },{
     • a file path that doesn't match the uploaded name exactly
       (names are case-sensitive: "Logo.svg" is not "logo.svg")

   FIELDS
     id           unique, lowercase, no spaces (used in the link)
     title        name shown on the site
     category     "Mockups", "Logos" or "Templates"
     description  one or two sentences
     specs        size or format, e.g. "A4 portrait" or "3456 × 4608 px"
     colors       main colours, for the Colour filter. Pick from the names in
                  `colors` below the items list, e.g. ["blue", "white"]
     orientation  (optional) "horizontal", "vertical", "square" or "panoramic"
                  for the Orientation filter. Leave it out and it's worked out
                  from the first "W × H" in specs.
     letter       (logos, optional) the logo's letter for the Letter filter, e.g. "K".
                  Leave it out and it's taken from "Letter K" in the title.
     type         (logos) the kind of brand it suits, for the Type filter. Pick
                  from `logoTypes` below the items list, e.g. "Tech" or
                  ["Sport", "Tech"]. Leave it out and it shows under "Other".
     requires     (optional) the app needed to open it, e.g. "Adobe Photoshop"
     tags         search words
     preview      path to the preview image
     gallery      (optional) more preview images, e.g. ["previews/cap-2.jpg"];
                  they show as thumbnails under the main preview
     files        one line per download: { format, path, size }
                  Files too big for GitHub can live on Google Drive: use the
                  share link as the path and add name: "file-name.psd".
                  A ZIP file becomes the "Download all" button.
     price        (optional) e.g. "R350" — shows a price and a
                  "Buy on WhatsApp" button instead of downloads
     priceFrom    (with price) true = show it as a starting price, "From R450"
     includes     (with price) the formats the buyer gets
     date         YYYY-MM-DD (newest designs are shown first)
     featured     true = show in the hero and "Fresh drops" first
   ===================================================================== */

window.DS = {
  site: {
    name: "Drafty Labs",
    tagline: "Free mockups, logos and templates for people who make things.",
    // The site's public address, used for share previews and Google (tools/build-seo.js)
    url: "https://arclay2026.github.io/DraftStudio/",
    email: "thedraftstudio.design@gmail.com",
    whatsapp: "27656955104",          // country code + number, no spaces or +
    // Address of the AI chat server (see worker/README.md). Leave empty and
    // Drafty answers from the site's own data instead.
    chatEndpoint: "",
    // Drafty, the chat assistant (bottom-right bubble and the "Ask" button). false = hidden, and a
    // back-to-top button takes his place. Change to true to bring him back.
    chat: false,
    // The website pop-up (prices, shown once a week when someone opens the site). false = off.
    // Add ?promo to any page address to preview it while it's off.
    webPopup: true,
    // Visitor stats with GoatCounter (free, no cookies). Put your GoatCounter
    // code here, e.g. "draftstudio" for draftstudio.goatcounter.com. Empty = off.
    goatcounter: "",
    // social accounts, shown as icons in the footer (empty = hidden)
    instagram: "https://www.instagram.com/drafty.labs/",
    tiktok: "https://www.tiktok.com/@draftylabs.design",
    youtube: "https://www.youtube.com/channel/UC0zl38RlyuKA3azGktBfOcA",
    license:
      "Free for personal and commercial projects. Credit is appreciated but not required. " +
      "You may not resell or redistribute the files as-is."
  },

  items: [
    {
      id: "business-card-mockup",
      title: "Business Card Mockup — Chrome Rails",
      category: "Mockups",
      description: "A business card resting on curved chrome rails against a soft grey studio backdrop. Swap in your front design through the smart object layer.",
      specs: "3543 × 5179 px · portrait",
      requires: "Adobe Photoshop",
      tags: ["business card", "card", "stationery", "branding", "print", "chrome", "studio", "smart object"],
      preview: "previews/business-card-mockup.jpg",
      files: [],
      colors: ["red", "grey", "white"],
      date: "2026-11-29",
      featured: true
    },
    {
      id: "hoodie-mockup",
      title: "Hoodie Mockup — Flat Lay",
      category: "Mockups",
      description: "A cream hoodie laid flat on concrete, styled with a coffee cup and a burger on a steel tray. Drop your artwork onto the chest through the smart object layer.",
      specs: "1737 × 2315 px · portrait",
      requires: "Adobe Photoshop",
      tags: ["hoodie", "sweatshirt", "apparel", "merch", "flat lay", "streetwear", "concrete", "smart object"],
      preview: "previews/hoodie-mockup.jpg",
      files: [],
      colors: ["white", "grey", "red"],
      date: "2026-11-29",
      featured: true
    },
    {
      id: "magazine-cover-mockup",
      title: "Magazine Cover Mockup — Red Chair",
      category: "Mockups",
      description: "A magazine lying on a glossy red chair under a single dramatic spotlight. Place your cover design through the smart object layer.",
      specs: "3290 × 4699 px · portrait",
      requires: "Adobe Photoshop",
      tags: ["magazine", "cover", "editorial", "print", "publication", "chair", "spotlight", "smart object"],
      preview: "previews/magazine-cover-mockup.jpg",
      files: [],
      colors: ["red", "black", "grey"],
      date: "2026-11-29",
      featured: true
    },
    {
      id: "logo-sign-mockup",
      title: "Outdoor Logo Sign Mockup — Hanging Round Sign",
      category: "Mockups",
      description: "A round hanging shop sign on a sunlit stone facade, mounted on a navy bracket. Show off a logo or badge through the smart object layer.",
      specs: "1853 × 2565 px · portrait",
      requires: "Adobe Photoshop",
      tags: ["sign", "signage", "shop sign", "storefront", "outdoor", "logo", "branding", "round", "smart object"],
      preview: "previews/logo-sign-mockup.jpg",
      files: [],
      colors: ["white", "blue", "red"],
      date: "2026-11-29",
      featured: true
    },
    {
      id: "iphone-15-pro-max-mockup",
      title: "iPhone 15 Pro Max Mockup — Floating Pair",
      category: "Mockups",
      description: "Two titanium iPhone 15 Pro Max phones floating on a light grey backdrop, front and back. Put your app or website on the screen through the smart object layer.",
      specs: "2263 × 3395 px · portrait",
      requires: "Adobe Photoshop",
      tags: ["iphone", "phone", "mobile", "app", "screen", "device", "ui", "titanium", "smart object"],
      preview: "previews/iphone-15-pro-max-mockup.jpg",
      files: [
        { format: "PSD", path: "https://drive.google.com/file/d/12oU1-jlmtitHkHbL9_bogaPrH7j-hTnc/view?usp=sharing", name: "iphone-15-pro-max-mockup.psd" }
      ],
      colors: ["grey", "white", "black"],
      date: "2026-11-29",
      featured: true
    },
    {
      id: "luma-logo",
      title: "Luma — Light Burst Logo",
      category: "Logos",
      description: "A rounded app-style icon with rays of light fanning out, in an electric blue-to-violet gradient with a mint glow, beside a clean Luma wordmark. Made for tech, apps and creative studios. Exclusive: sold once.",
      specs: "Vector · any size (raster 2250 × 2250 px)",
      letter: "L",
      type: "Tech",
      tags: ["letter l", "icon", "app icon", "wordmark", "gradient", "light", "rays", "aperture", "tech", "app", "blue", "purple", "teal"],
      preview: "previews/luma-logo.jpg",
      gallery: ["previews/luma-logo-2.jpg"],
      price: "R500",
      includes: ["AI", "EPS", "SVG", "PDF", "PNG"],
      colors: ["blue", "purple", "teal", "white"],
      date: "2026-11-29",
      featured: true
    },
    {
      id: "kaven-logo",
      title: "Kaven — Letter K Logo",
      category: "Logos",
      description: "A sharp, chevron-cut K in burnt orange, paired with a strong uppercase KAVEN wordmark. Built for construction, logistics and outdoor brands. Free for personal and commercial use.",
      specs: "Vector · any size (raster 2250 × 2250 px)",
      type: "Construction",
      tags: ["letter k", "lettermark", "monogram", "wordmark", "bold", "uppercase", "orange", "rust", "construction"],
      preview: "previews/kaven-logo.jpg",
      gallery: ["previews/kaven-logo-2.jpg"],
      includes: ["AI", "EPS", "SVG", "PDF", "PNG"],
      files: [
        { format: "ZIP", path: "files/logos/kaven-logo.zip", size: "1.3 MB" },
        { format: "AI", path: "files/logos/kaven/kaven-logo.ai", size: "421 KB" },
        { format: "EPS", path: "files/logos/kaven/kaven-logo.eps", size: "5.6 MB" },
        { format: "PDF", path: "files/logos/kaven/kaven-logo.pdf", size: "406 KB" },
        { format: "SVG", path: "files/logos/kaven/kaven-logo-full-colour.svg", size: "3 KB" },
        { format: "SVG", path: "files/logos/kaven/kaven-logo-full-white.svg", size: "3 KB" },
        { format: "SVG", path: "files/logos/kaven/kaven-icon-colour.svg", size: "11 KB" },
        { format: "SVG", path: "files/logos/kaven/kaven-icon-white.svg", size: "11 KB" },
        { format: "PNG", path: "files/logos/kaven/kaven-logo-full-colour.png", size: "36 KB" },
        { format: "PNG", path: "files/logos/kaven/kaven-logo-full-white.png", size: "36 KB" },
        { format: "PNG", path: "files/logos/kaven/kaven-icon-colour.png", size: "41 KB" },
        { format: "PNG", path: "files/logos/kaven/kaven-icon-white.png", size: "42 KB" }
      ],
      colors: ["orange", "red", "white"],
      date: "2026-10-26",
      featured: true
    },
    {
      id: "wiltz-logo",
      title: "Wiltz — Letter W Logo",
      category: "Logos",
      description: "A slanted, fast-moving W in electric indigo, paired with a bold italic Wiltz wordmark. Made for sport, motion and tech brands. Exclusive: sold once.",
      specs: "Vector · any size (raster 2250 × 2250 px)",
      type: ["Sport", "Tech"],
      tags: ["letter w", "lettermark", "monogram", "wordmark", "italic", "sport", "speed", "indigo", "blue", "purple"],
      preview: "previews/wiltz-logo.jpg",
      gallery: ["previews/wiltz-logo-2.jpg"],
      price: "R450",
      priceFrom: true,
      includes: ["AI", "EPS", "SVG", "PDF", "PNG"],
      colors: ["blue", "purple", "white"],
      date: "2026-10-25",
      featured: true
    },
    {
      id: "mato-logo",
      title: "Mato — Letter M Logo",
      category: "Logos",
      description: "A bold geometric M in coral red, paired with a crisp Mato wordmark whose t is capped with a matching red square. Exclusive: sold once.",
      specs: "Vector · any size (raster 2250 × 2250 px)",
      type: "Agency",
      tags: ["letter m", "lettermark", "monogram", "wordmark", "geometric", "red"],
      preview: "previews/mato-logo.jpg",
      gallery: ["previews/mato-logo-2.jpg"],
      price: "R450",
      priceFrom: true,
      includes: ["AI", "EPS", "SVG", "PDF", "PNG"],
      colors: ["red", "black", "white"],
      date: "2026-10-25",
      featured: true
    }
  ],

  // CLIENT LOGOS we designed, shown on portfolio.html (newest first). The page
  // joins the side menu as soon as there is at least one.
  //   file      the SVG, saved in assets/work/logos/ (cropped to the artwork, no background)
  //   client, industry   shown when the card is hovered ("Mabs Tech → E-commerce")
  clientLogos: [
    { id: "mabs-tech", client: "Mabs Tech", industry: "E-commerce", file: "assets/work/logos/mabs-tech.svg" },
    { id: "webgraphs", client: "WebGraphs", industry: "Tech", file: "assets/work/logos/webgraphs.svg" },
    { id: "vorne", client: "Vorne", industry: "Clothing", file: "assets/work/logos/vorne.svg" },
    { id: "orbi-crm", client: "Orbi CRM", industry: "CRM software", file: "assets/work/logos/orbi-crm.svg" },
  ],

  // WEBSITES we designed and built, shown as cards on websites.html.
  //   shot   a full-page screenshot, 1200px wide (it scrolls inside the card on hover)
  //   url    the real address; frame is the address loaded in the live preview,
  //          which must allow being framed (GitHub Pages does)
  sites: [
    {
      id: "webgraphs",
      name: "Web Graphs Technologies",
      type: "Business website",
      year: "2026",
      summary: "A fast, multi-page site for a Johannesburg tech and design studio.",
      tags: ["12 pages", "Mobile-first"],
      shot: "assets/sites/webgraphs/index.webp",
      url: "https://webgraphs.co.za",
      frame: "https://arclay2026.github.io/WebGraphs-/"
    }
  ],

  // WEBSITE PACKAGES on pricing.html (prices in rands, once-off).
  //   from: true shows "From" before the price; popular: true highlights the card.
  //   "Get started" opens WhatsApp with the package name filled in.
  webPackages: [
    { name: "Landing Page", price: "R3,500", desc: "One page that gets customers to call, book or message you.",
      items: ["Single-page, mobile-first design", "WhatsApp button and contact form", "Google Maps and opening hours", "Basic SEO setup", "1 month of free changes"] },
    { name: "Business Website", price: "R7,500", popular: true, desc: "A proper home for your business online, built to be found.",
      items: ["Up to 5 pages", "Custom design in your brand", "Contact form, WhatsApp and maps", "Google Business Profile setup", "3 months of support"] },
    { name: "Pro Website", price: "R14,500", desc: "For growing businesses that need bookings, a blog or more pages.",
      items: ["Up to 10 pages", "Booking system or blog", "Speed and SEO optimisation", "Visitor analytics", "3 months of support"] },
    { name: "Online Store", price: "R22,000", from: true, desc: "Sell online with card and instant EFT payments built in.",
      items: ["Up to 50 products to start", "PayFast or Yoco payments", "Delivery and collection options", "Order emails and stock control", "Training and 3 months of support"] }
  ],
  webPackagesNote: "Domain and hosting are not included. I'll help you set them up and quote them separately.",

  // LOGO TYPES for the Type filter on the Logos page
  logoTypes: ["Agency", "Tech", "Sport", "Construction", "Fashion & beauty", "Food & drink", "Finance", "Health", "Other"],

  // COLOURS for the Colour filter on the browse page (name: hex)
  colors: {
    black: "#1f2328", white: "#ffffff", teal: "#4fd9cf", "light-blue": "#92cdf8", blue: "#1673ea", purple: "#8582f0",
    pink: "#ffb8c9", red: "#ff5252", orange: "#ffa024", yellow: "#ffd77a", grey: "#c4c4c4"
  },

  // GRADIENT COMBOS on palettes.html: mesh gradients (a base colour with four colour clouds)
  gradients: [
    { name: "Sunset Boulevard", mood: "Warm", base: "#ffe9dc", colors: ["#ff6a4d", "#ff5fa2", "#ffb547", "#b48cff"] },
    { name: "Peach Bloom", mood: "Warm", base: "#fff1e6", colors: ["#ffb38a", "#ff7eb3", "#ffd29d", "#ff9a6b"] },
    { name: "Golden Hour", mood: "Warm", base: "#fff4d6", colors: ["#ffc93c", "#ff8a3d", "#ffe08a", "#ff5e62"] },
    { name: "Ember Glow", mood: "Warm", base: "#2a0f0a", colors: ["#ff4e1f", "#ffb03a", "#c2185b", "#ff7a3d"] },
    { name: "Coral Reef", mood: "Warm", base: "#ffe8e6", colors: ["#ff7f7f", "#ffb199", "#ff5f9e", "#ffd6a5"] },
    { name: "Ocean Breeze", mood: "Cool", base: "#e6fbff", colors: ["#2af598", "#009efd", "#6ee7ff", "#4f6bff"] },
    { name: "Arctic Light", mood: "Cool", base: "#f0f7ff", colors: ["#a1c4fd", "#c2e9fb", "#7f7fd5", "#86e3ce"] },
    { name: "Deep Sea", mood: "Cool", base: "#07172e", colors: ["#1e5bff", "#00c2ff", "#3a1c9c", "#0e8f9a"] },
    { name: "Mint Fizz", mood: "Cool", base: "#f1fff5", colors: ["#a8ff78", "#78ffd6", "#5ee7df", "#b6f7c1"] },
    { name: "Lagoon", mood: "Cool", base: "#e8fffb", colors: ["#43e97b", "#38f9d7", "#2bb6ff", "#9be15d"] },
    { name: "Cotton Candy", mood: "Pastel", base: "#fff5fb", colors: ["#fbc2eb", "#a6c1ee", "#ffd1e8", "#c9b6ff"] },
    { name: "Lavender Mist", mood: "Pastel", base: "#f7f3ff", colors: ["#e0c3fc", "#8ec5fc", "#f5d0fe", "#b8c6ff"] },
    { name: "Morning Dew", mood: "Pastel", base: "#f7fbff", colors: ["#d4fc79", "#96e6a1", "#c3e8ff", "#ffe6f2"] },
    { name: "Sorbet", mood: "Pastel", base: "#fff7f0", colors: ["#ffecd2", "#fcb69f", "#ffc3d8", "#fff1a8"] },
    { name: "Lilac Haze", mood: "Pastel", base: "#fbf8ff", colors: ["#d6c8ff", "#ffd1ec", "#c8e6ff", "#f3d9ff"] },
    { name: "Electric Violet", mood: "Bold", base: "#140a3d", colors: ["#4776e6", "#8e54e9", "#ff4ecd", "#2de2e6"] },
    { name: "Neon Pop", mood: "Bold", base: "#1a0533", colors: ["#f72585", "#7209b7", "#4cc9f0", "#ffbe0b"] },
    { name: "Cyber Lime", mood: "Bold", base: "#06221c", colors: ["#b6f400", "#00c9a7", "#00e0ff", "#7cff6b"] },
    { name: "Blaze", mood: "Bold", base: "#2b0010", colors: ["#ff0844", "#ff7a00", "#ffb199", "#ff2f92"] },
    { name: "Aurora", mood: "Bold", base: "#04102b", colors: ["#00c6fb", "#005bea", "#8e2de2", "#2bff88"] },
    { name: "Midnight City", mood: "Dark", base: "#0d0f14", colors: ["#3a3f5c", "#1f4068", "#5b3a70", "#2b2f3a"] },
    { name: "Night Sky", mood: "Dark", base: "#06121a", colors: ["#203a43", "#2c5364", "#1a2a6c", "#3d5a80"] },
    { name: "Black Cherry", mood: "Dark", base: "#12060b", colors: ["#5c1a33", "#b02e5a", "#2d0b1e", "#8a1c4a"] },
    { name: "Royal Ink", mood: "Dark", base: "#0a0018", colors: ["#3c096c", "#7b2cbf", "#240046", "#c77dff"] }
  ],

  /* ---------- Colour palettes (palettes.html) ----------
     name: shown on the card · mood: one of Warm, Cool, Pastel, Earthy, Bold, Dark, Neutral, Retro
     colors: hex values, light or dark in any order (5 reads best) */
  palettes: [
    { name: "Sunset Boulevard", mood: "Warm",    colors: ["#ff6b35", "#f7931e", "#ffd23f", "#ee4266", "#540d6e"] },
    { name: "Desert Clay",      mood: "Earthy",  colors: ["#e07a5f", "#3d405b", "#81b29a", "#f2cc8f", "#f4f1de"] },
    { name: "Nordic Frost",     mood: "Cool",    colors: ["#2e3440", "#3b4252", "#88c0d0", "#81a1c1", "#eceff4"] },
    { name: "Matcha Latte",     mood: "Earthy",  colors: ["#e9edc9", "#ccd5ae", "#fefae0", "#faedcd", "#d4a373"] },
    { name: "Midnight Neon",    mood: "Dark",    colors: ["#0d0221", "#261447", "#ff3864", "#2de2e6", "#f6019d"] },
    { name: "Cotton Candy",     mood: "Pastel",  colors: ["#cdb4db", "#ffc8dd", "#ffafcc", "#bde0fe", "#a2d2ff"] },
    { name: "Ocean Depths",     mood: "Cool",    colors: ["#03045e", "#0077b6", "#00b4d8", "#90e0ef", "#caf0f8"] },
    { name: "Vintage Poster",   mood: "Retro",   colors: ["#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51"] },
    { name: "Citrus Pop",       mood: "Bold",    colors: ["#ff9f1c", "#ffbf69", "#ffffff", "#cbf3f0", "#2ec4b6"] },
    { name: "Berry Smoothie",   mood: "Bold",    colors: ["#3a0ca3", "#7209b7", "#f72585", "#4361ee", "#4cc9f0"] },
    { name: "Monochrome Studio",mood: "Neutral", colors: ["#0f0f0f", "#3a3a3a", "#8a8a8a", "#d4d4d4", "#f5f5f5"] },
    { name: "Sage & Stone",     mood: "Earthy",  colors: ["#3f4238", "#6b705c", "#a5a58d", "#b7b7a4", "#ffe8d6"] },
    { name: "Peach Fuzz",       mood: "Pastel",  colors: ["#ffcdb2", "#ffb4a2", "#e5989b", "#b5838d", "#6d6875"] },
    { name: "Forest Floor",     mood: "Earthy",  colors: ["#283618", "#606c38", "#fefae0", "#dda15e", "#bc6c25"] },
    { name: "Black & Amber",    mood: "Dark",    colors: ["#000000", "#14213d", "#fca311", "#e5e5e5", "#ffffff"] },
    { name: "Ultra Violet",     mood: "Bold",    colors: ["#e0aaff", "#c77dff", "#9d4edd", "#7b2cbf", "#5a189a"] },
    { name: "Lavender Haze",    mood: "Pastel",  colors: ["#f8f7ff", "#e7e6f7", "#c8c6f0", "#a9a3e5", "#8b80d9"] },
    { name: "Miami Vice",       mood: "Retro",   colors: ["#f15bb5", "#fee440", "#00bbf9", "#00f5d4", "#9b5de5"] },
    { name: "Coffee House",     mood: "Earthy",  colors: ["#582f0e", "#7f4f24", "#936639", "#a68a64", "#b6ad90"] },
    { name: "Arctic Mint",      mood: "Cool",    colors: ["#d8f3dc", "#b7e4c7", "#95d5b2", "#74c69d", "#40916c"] },
    { name: "Royal Ink",        mood: "Dark",    colors: ["#10002b", "#240046", "#3c096c", "#5a189a", "#e0aaff"] },
    { name: "Playground",       mood: "Bold",    colors: ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93"] },
    { name: "Coral Reef",       mood: "Warm",    colors: ["#ff7f50", "#ff6f61", "#ffb5a7", "#fcd5ce", "#f8edeb"] },
    { name: "Deep Tech",        mood: "Dark",    colors: ["#0b132b", "#1c2541", "#3a506b", "#5bc0be", "#ffffff"] },
    { name: "Paper & Ink",      mood: "Neutral", colors: ["#fbf8f1", "#f0e9d8", "#c9bfa9", "#57534e", "#1c1917"] },
    { name: "Tokyo Night",      mood: "Dark",    colors: ["#1a1b26", "#24283b", "#7aa2f7", "#bb9af7", "#f7768e"] },
    { name: "Golden Hour",      mood: "Warm",    colors: ["#ffba08", "#faa307", "#f48c06", "#e85d04", "#d00000"] },
    { name: "Seventies Lounge", mood: "Retro",   colors: ["#f4a259", "#f4e285", "#8cb369", "#5b8e7d", "#bc4b51"] },
    { name: "Dusty Rose",       mood: "Neutral", colors: ["#f9dbdd", "#f4acb7", "#9d8189", "#4a4e69", "#22223b"] },
    { name: "Glacier",          mood: "Cool",    colors: ["#e3f2fd", "#bbdefb", "#64b5f6", "#1e88e5", "#0d47a1"] },
    { name: "Chilli Market",    mood: "Warm",    colors: ["#6a040f", "#9d0208", "#d00000", "#dc2f02", "#e85d04"] },
    { name: "Olive Grove",      mood: "Earthy",  colors: ["#414833", "#656d4a", "#a4ac86", "#c2c5aa", "#ebebeb"] },
    { name: "Bubblegum",        mood: "Pastel",  colors: ["#fff1e6", "#fde2e4", "#fad2e1", "#e2ece9", "#bee1e6"] },
    { name: "Brutalist",        mood: "Bold",    colors: ["#f5f0e1", "#ff6e40", "#ffc13b", "#1e3d59", "#0f0f0f"] },
    { name: "Aurora",           mood: "Dark",    colors: ["#0b090a", "#22333b", "#00a6a6", "#8ef6e4", "#c3f0ca"] },
    { name: "Retro Diner",      mood: "Retro",   colors: ["#d62828", "#f77f00", "#fcbf49", "#eae2b7", "#003049"] }
  ]
};
