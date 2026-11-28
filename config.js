// Replace the values inside the quotes with your own details
window.APP_CONFIG = {
  SITE_NAME: "EASY RESUME MAKER",
  SUPABASE_URL: "https://olguqgxisxnnoifpuejr.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_T52Wk1USc7_gikhmsTPZPQ_SzmnR5Mb",
  EBOOK: {
    TITLE: "Hired in 90 Seconds",
    SUBTITLE: "101 Rules to Win the Room Before Your First Answer",
    COVER_URL: "/ebook-cover.png",
    PRICE_INR: 59,
    PRICE_USD: "0.99",
    TOPMATE_EBOOK_INR_URL: "", // Paste Topmate INR product link here
    TOPMATE_EBOOK_USD_URL: ""  // Paste Topmate USD ($0.99 or min accepted) product link here
  },
  QR_BLOG_PAYWALL: {
    // Adjust to the exact minimum Topmate accepts so you net >= ₹1 (India) / >= $0.99 (International)
    INDIA_PRICE_INR: 2,
    INTL_PRICE_USD: "1.20",
    TOPMATE_BLOG_INR_URL: "", // Paste Topmate Digital Blog + QR link (INR)
    TOPMATE_BLOG_USD_URL: "", // Paste Topmate Digital Blog + QR link (USD)
    DAYS_PER_YEAR: 365,
    REMINDER_DAYS_BEFORE_EXPIRY: [26, 20, 14, 7, 2]
  },
  PROMO_VIDEO: {
    ENABLED: true,
    VIDEO_URL: "", // Leave empty until you upload your ad video MP4/WebM; shows clean ready-to-drop card meanwhile
    POSTER_URL: "/ebook-cover.png",
    TITLE: "See How EASY RESUME MAKER + Hired in 90 Seconds Lands Offers",
    CAPTION: "Ad showcase preview slot — drop your video file URL in config.js once rendered."
  }
};
