/**
 * Sample Menu Data for Midnight Monk
 *
 * IMPORTANT: These items, descriptions, and prices are editable sample placeholders
 * for demonstration. Replace them with confirmed Midnight Monk kitchen items and
 * pricing before going live.
 */

export const MENU_IS_SAMPLE = true;

export const MENU_CATEGORIES = [
  "All",
  "Meals",
  "Rice & Bowls",
  "Snacks",
  "Fast Food",
  "Beverages",
];

export const MENU_ITEMS = [
  {
    id: 1,
    name: "Butter Chicken & Garlic Naan Combo",
    description:
      "Slow-simmered tomato-fenugreek chicken curry paired with two charred tandoori garlic naans and pickled onions.",
    price: 249,
    category: "Meals",
    image: "/images/meal-butter-chicken.webp",
    available: true,
  },
  {
    id: 2,
    name: "After-Hours Comfort Thali",
    description:
      "Homestyle yellow tadka dal, seasonal paneer sabzi, steamed jeera rice, three tawa rotis, and cucumber raita.",
    price: 199,
    category: "Meals",
    image: "/images/meal-homestyle-thali.webp",
    available: true,
  },
  {
    id: 3,
    name: "Hyderabadi Dum Biryani Bowl",
    description:
      "Long-grain saffron basmati layered with spiced marinated protein, crisp birista onions, mint, and cooling burhani raita.",
    price: 229,
    category: "Rice & Bowls",
    image: "/images/bowl-hyderabadi-biryani.webp",
    available: true,
  },
  {
    id: 4,
    name: "Wok Chilli Garlic Fried Rice",
    description:
      "High-flame wok-tossed rice with roasted garlic, crushed red chillies, spring onion greens, and smoky soy glaze.",
    price: 169,
    category: "Rice & Bowls",
    image: "/images/bowl-chilli-garlic-rice.webp",
    available: true,
  },
  {
    id: 5,
    name: "Peri-Peri Masala Fries",
    description:
      "Thick-cut skin-on fries tossed in house-ground spice dust, served hot with roasted garlic dip.",
    price: 119,
    category: "Snacks",
    image: "/images/snack-masala-fries.webp",
    available: true,
  },
  {
    id: 6,
    name: "Charred Paneer Tikka Bites",
    description:
      "Smoky tandoor-roasted cottage cheese cubes with bell peppers, mint-coriander chutney, and masala onion rings.",
    price: 179,
    category: "Snacks",
    image: "/images/snack-paneer-tikka-rolls.webp",
    available: false,
  },
  {
    id: 7,
    name: "Double Seared Smash Burger",
    description:
      "Two lacy-edged spiced patties with melted cheddar, caramelized onions, house burger sauce, and toasted brioche.",
    price: 189,
    category: "Fast Food",
    image: "/images/fastfood-smash-burger.webp",
    available: true,
  },
  {
    id: 8,
    name: "Toasted Pepperoni & Herb Wrap",
    description:
      "Griddled flatbread packed with spiced roasted fillings, crisp greens, and smoky chipotle drizzle.",
    price: 149,
    category: "Fast Food",
    image: "/images/fastfood-loaded-wrap.webp",
    available: true,
  },
  {
    id: 9,
    name: "Midnight Kulhad Masala Chai",
    description:
      "Freshly brewed Assam tea simmered with crushed cardamom, ginger, and whole spices, packed hot for late-night study or work.",
    price: 59,
    category: "Beverages",
    image: "/images/bev-masala-chai.webp",
    available: true,
  },
  {
    id: 10,
    name: "House Cold Brew Coffee",
    description:
      "18-hour steeped dark roast served chilled over ice with a balanced touch of milk and cane syrup.",
    price: 109,
    category: "Beverages",
    image: "/images/bev-cold-coffee.webp",
    available: true,
  },
];
