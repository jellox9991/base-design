/* ============================================================
   BASE — site configuration
   Edit these lines, then run  python tools/build_site.py
   ============================================================ */

window.SITE = {
  // Kuwait number in international format, digits only (no +, no spaces).
  whatsapp: "96597116574",

  // Shown on the site, formatted however you like.
  phoneDisplay: "+965 9711 6574",

  email: "basedesignkw@gmail.com",

  // Shown at the foot of every page.
  instagram: "https://instagram.com/base_architecture_",
  instagramHandle: "@base_architecture_",

  // Free email endpoint: sign up at https://formspree.io, create a form,
  // and paste its URL here, e.g. "https://formspree.io/f/abcdwxyz".
  // With an empty value the form opens WhatsApp instead.
  formEndpoint: "https://formspree.io/f/mbgokgra",

  // A second copy of each request for the office system. It is locked on arrival. Empty = the mailbox only.
  leadEndpoint: "https://base-signals-blush.vercel.app/api/lead",

  // Address of the price calculator's own service, e.g. "https://abc.execute-api.eu-north-1.amazonaws.com".
  // Empty = prices come from assets/data/pricing-rules.json and requests go through the form above.
  pricingEndpoint: "",

  // Cloudflare Turnstile, the check that keeps robots out of the quote form. Empty = off.
  // Paste the public SITE key here only after its secret key is saved in Formspree (form settings, CAPTCHA).
  turnstileSiteKey: "",

  // BASE's own anonymous visit measurement (js/track.js). Empty = nothing is measured and no question is shown.
  eventEndpoint: "https://base-signals-blush.vercel.app/api/e",

  // Optional outside statistics. Empty = nothing loads. With an id, they load only after the visitor allows it.
  ga4: "",             // "G-XXXXXXXXXX"
  metaPixel: "",       // digits only
  searchConsole: "xU6VXvL2eDxWq0CxQC97Og5ZqkVD3DQU_5wAlfD0UdQ"    // the content value of Google's verification tag
};
