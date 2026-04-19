// ============================================================
// src/data/shopData.js
//
// 🔧 EDIT THIS FILE to update menu items, prices, hours, etc.
// All components pull data from here — one source of truth.
// ============================================================

// ── MENU ─────────────────────────────────────────────────────
// 💰 TO UPDATE PRICES: Change the `price` field on any item.
// 🖼  TO ADD ITEMS: Duplicate an object and edit the fields.
// ✅  `tags` options: "vegan", "vegetarian", "seasonal"

export const menuCategories = [
  {
    id: "espresso",
    label: "Coffee & Espresso",
    icon: "fa-mug-hot",
    items: [
      { id: 1,  name: "Espresso",                price: "£2.80", desc: "Single origin shot, clean and bright",                        tags: ["vegan"] },
      { id: 2,  name: "Flat White",               price: "£3.60", desc: "Silky microfoam with our house espresso blend",              tags: ["vegetarian"] },
      { id: 3,  name: "Cappuccino",               price: "£3.40", desc: "Equal parts espresso, steamed milk and foam",                tags: ["vegetarian"] },
      { id: 4,  name: "Latte",                    price: "£3.80", desc: "Smooth and mellow — our most popular order",                 tags: ["vegetarian"] },
      { id: 5,  name: "Long Black",               price: "£3.00", desc: "Double espresso over hot water, bold and clean",             tags: ["vegan"] },
      { id: 6,  name: "Pour-Over Filter",         price: "£4.50", desc: "V60 and seasonal methods. Ask us what's on today",           tags: ["vegan"] },
    ],
  },
  {
    id: "tea",
    label: "Tea & Other Drinks",
    icon: "fa-leaf",
    items: [
      { id: 7,  name: "Loose Leaf Tea",           price: "£3.00", desc: "Rotating selection of single estate teas",                   tags: ["vegan"] },
      { id: 8,  name: "Specialty Teas",           price: "£3.50", desc: "Seasonal blends curated by our team",                       tags: ["vegan"] },
      { id: 9,  name: "Hot Chocolate",            price: "£4.00", desc: "Rich Valrhona chocolate, steamed oat milk",                  tags: ["vegan"] },
    ],
  },
  {
    id: "food",
    label: "Food & Pastries",
    icon: "fa-bread-slice",
    items: [
      { id: 10, name: "Freshly Baked Pastry",     price: "£3.50", desc: "Croissants, kouign-amann and daily specials",                tags: ["vegetarian"] },
      { id: 11, name: "Cake of the Day",           price: "£4.50", desc: "Seasonal bakes — ask the team what's in today",             tags: ["vegetarian"] },
      { id: 12, name: "Sandwich",                  price: "£6.00", desc: "Seasonal fillings on artisan bread",                        tags: ["vegetarian"] },
      { id: 13, name: "Brunch Plate",              price: "£8.50", desc: "Selected days only — follow @facultycoffee for updates",    tags: ["vegetarian"] },
      { id: 14, name: "Vegan Pastry",              price: "£3.50", desc: "100% plant-based daily bake",                               tags: ["vegan"] },
    ],
  },
];

// ── FEATURED MENU ITEMS (shown on homepage) ───────────────────
// Change these IDs to spotlight different items.
export const featuredItems = [
  {
    id: "f1",
    name: "Flat White",
    category: "Espresso",
    desc: "Our signature. Silky microfoam poured over a precisely extracted double ristretto.",
    price: "£3.60",
    image: "/images/flat-white.png",
    tag: "Most Popular",
    vegan: false,
  },
  {
    id: "f2",
    name: "Latte",
    category: "Espresso",
    desc: "Single origin, beautifully poured. The craft in every cup.",
    price: "£3.80",
    image: "/images/latte2.png",
    tag: "Specialty",
    vegan: false,
  },
  {
    id: "f3",
    name: "Freshly Baked Pastry",
    category: "Bakery",
    desc: "Rotating daily bake. Cinnamon rolls, croissants and more — ask the team.",
    price: "£3.50",
    image: "/images/pastries.png",
    tag: "Fresh Daily",
    vegan: false,
  },
  {
    id: "f4",
    name: "Sandwich",
    category: "Food",
    desc: "Seasonal fillings on artisan bread. Made fresh in-house every morning.",
    price: "£6.00",
    image: "/images/sandwich.png",
    tag: "Fan Favourite",
    vegan: false,
  },
];

// ── GALLERY ──────────────────────────────────────────────────
// 🖼 REPLACE: swap each `src` URL with your real Faculty Coffee photos.
// Recommended size: at least 1200px wide for the large slot.
export const galleryImages = [
  {
    id: 1,
    src: "/images/interior-wide.png",
    alt: "Faculty Coffee — full interior view",
    size: "large",
  },
  {
    id: 2,
    src: "/images/latte.png",
    alt: "Latte art being poured",
    size: "normal",
  },
  {
    id: 3,
    src: "/images/door.png",
    alt: "Faculty Coffee entrance",
    size: "normal",
  },
  {
    id: 4,
    src: "/images/barista.png",
    alt: "Barista preparing coffee",
    size: "normal",
  },
  {
    id: 5,
    src: "/images/pastries.png",
    alt: "Freshly baked cinnamon rolls",
    size: "normal",
  },
  {
    id: 6,
    src: "/images/counter.png",
    alt: "Faculty Coffee counter",
    size: "normal",
  },
];

// ── SHOP INFO ────────────────────────────────────────────────
export const shopInfo = {
  name: "Faculty Coffee",
  tagline: "Specialty Coffee in Birmingham",
  address: "14 Piccadilly Arcade",
  city: "Birmingham B2 4HD",
  country: "United Kingdom",
  email: "hello@facultycoffee.co.uk",
  careersEmail: "careers@facultycoffee.co.uk",
  instagram: "https://instagram.com/facultycoffee",
  instagramHandle: "@facultycoffee",
  mapsUrl: "https://maps.google.com/?q=14+Piccadilly+Arcade+Birmingham+B2+4HD",
};

// ── OPENING HOURS ────────────────────────────────────────────
export const openingHours = [
  { day: "Monday – Friday", open: "07:30", close: "17:00" },
  { day: "Saturday",         open: "09:00", close: "18:00" },
  { day: "Sunday",           open: "10:00", close: "16:00" },
];

// ── SOPHIE CHATBOT KNOWLEDGE BASE ────────────────────────────
// Edit this to change what Sophie knows / how she responds.
export const sophieKnowledge = {
  greeting: "Hi there! ☕ I'm Sophie, Faculty Coffee's barista bot. How can I help you today?",
  followUp: "I can help with our menu, opening hours, location, or anything else about the café!",
  quickReplies: [
    "What's on the menu?",
    "What are your opening hours?",
    "Where are you located?",
    "Do you have vegan options?",
    "What's your most popular drink?",
  ],
};
