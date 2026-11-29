import type { CustomizationGroup, MenuCategory, MenuItem } from '../types';

type Draft = Omit<
  MenuItem,
  'id' | 'cafeId' | 'categoryId' | 'available' | 'featured' | 'createdAt' | 'sizes' | 'customizations' | 'removable' | 'allergens' | 'glutenFree' | 'dairyFree' | 'vegan' | 'vegetarian' | 'spice'
> &
  Partial<MenuItem>;

const milk: CustomizationGroup = {
  id: 'milk',
  label: 'Milk',
  type: 'single',
  options: [
    { label: 'Whole milk', priceDelta: 0 },
    { label: 'Oat milk', priceDelta: 40 },
    { label: 'Almond milk', priceDelta: 40 },
  ],
};
const extras: CustomizationGroup = {
  id: 'extras',
  label: 'Extras',
  type: 'multi',
  options: [
    { label: 'Extra shot', priceDelta: 50 },
    { label: 'Vanilla syrup', priceDelta: 30 },
    { label: 'Less ice', priceDelta: 0 },
  ],
};
const sweet: CustomizationGroup = {
  id: 'sweet',
  label: 'Sweetness',
  type: 'single',
  options: [
    { label: 'As the barista makes it', priceDelta: 0 },
    { label: 'Less sweet', priceDelta: 0 },
    { label: 'Extra sweet', priceDelta: 0 },
  ],
};
const cupSizes = [
  { label: 'Small · 6oz', priceDelta: 0 },
  { label: 'Regular · 8oz', priceDelta: 30 },
  { label: 'Large · 12oz', priceDelta: 60 },
];
const coldSizes = [
  { label: 'Regular · 12oz', priceDelta: 0 },
  { label: 'Large · 16oz', priceDelta: 50 },
];

export const seedCategories = (cafeId: string): MenuCategory[] => [
  { id: `${cafeId}-coffee`, cafeId, slug: 'coffee', name: 'Coffee', blurb: 'Espresso drinks, made with beans roasted in Chikmagalur.', sort: 1 },
  { id: `${cafeId}-cold`, cafeId, slug: 'cold', name: 'Cold & Refreshing', blurb: 'Iced, brewed cold, or poured over tonic.', sort: 2 },
  { id: `${cafeId}-tea`, cafeId, slug: 'tea', name: 'Tea & Not Coffee', blurb: 'For when you want something gentle.', sort: 3 },
  { id: `${cafeId}-brunch`, cafeId, slug: 'brunch', name: 'Brunch', blurb: 'Served all day, cooked to order.', sort: 4 },
  { id: `${cafeId}-bakery`, cafeId, slug: 'bakery', name: 'Bakery & Sweets', blurb: 'Baked every morning in our kitchen.', sort: 5 },
];

function item(cafeId: string, cat: string, id: string, d: Draft): MenuItem {
  return {
    id: `${cafeId}-${id}`,
    cafeId,
    categoryId: `${cafeId}-${cat}`,
    vegetarian: true,
    vegan: false,
    glutenFree: true,
    dairyFree: false,
    spice: null,
    allergens: [],
    removable: [],
    sizes: [],
    customizations: [],
    available: true,
    featured: false,
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
    ...d,
  };
}

export function seedMenu(cafeId: string): MenuItem[] {
  const i = (cat: string, id: string, d: Draft) => item(cafeId, cat, id, d);
  return [
    i('coffee', 'espresso', {
      name: 'Espresso', price: 160, tagline: 'A small, strong shot of pure coffee.',
      description: 'A short, concentrated shot of coffee brewed by pushing hot water through finely ground beans. It is about two sips, intense and full of flavour — the base of almost every coffee drink on this menu.',
      familiarAs: 'Like the strongest black coffee you have had, in a tiny cup.',
      ingredients: ['Espresso (double shot)'], tasteNotes: ['Dark chocolate', 'Toasted nuts', 'Bold'],
      sweetness: 0, bitterness: 4, texture: 'Thin with a light crema on top', temperature: 'hot', caffeine: 'high',
      vegan: true, dairyFree: true, prepMinutes: 2, calories: 5, art: { kind: 'cup', color: '#3B241B', accent: '#B98255' },
      customizations: [extras],
    }),
    i('coffee', 'cortado', {
      name: 'Cortado', price: 210, tagline: 'Espresso softened with an equal splash of warm milk.',
      description: 'Half espresso, half steamed milk, served small. The milk takes the edge off the bitterness while keeping the coffee flavour front and centre.',
      familiarAs: 'Stronger than a latte, gentler than an espresso.',
      ingredients: ['Espresso', 'Steamed milk'], removable: [], tasteNotes: ['Caramel', 'Cocoa', 'Balanced'],
      sweetness: 1, bitterness: 3, texture: 'Silky and short', temperature: 'hot', caffeine: 'high',
      allergens: ['Milk'], prepMinutes: 3, calories: 60, art: { kind: 'cup', color: '#79543D', accent: '#D8B99A' },
      customizations: [milk],
    }),
    i('coffee', 'flat-white', {
      name: 'Flat White', price: 240, tagline: 'Velvety milk coffee with a stronger coffee taste.',
      description: 'A double espresso topped with a thin layer of finely steamed, velvety milk. Less foam than a cappuccino and a stronger coffee taste than a latte.',
      familiarAs: 'Like a latte, but smaller and more coffee-forward.',
      ingredients: ['Double espresso', 'Micro-foamed milk'], tasteNotes: ['Milk chocolate', 'Toffee', 'Smooth'],
      sweetness: 1, bitterness: 2, texture: 'Velvety, smooth', temperature: 'hot', caffeine: 'high',
      allergens: ['Milk'], prepMinutes: 4, calories: 120, featured: true, art: { kind: 'cup', color: '#B98255', accent: '#F4EBDD' },
      sizes: cupSizes.slice(1), customizations: [milk, extras],
    }),
    i('coffee', 'spanish-latte', {
      name: 'Spanish Latte', price: 270, tagline: 'Creamy, gently sweet and easy to love.',
      description: 'A smooth espresso mixed with steamed milk and sweetened condensed milk. Creamy, slightly sweet and less bitter than a regular latte.',
      familiarAs: 'Like a café latte with a spoon of milkmaid stirred in.',
      ingredients: ['Espresso', 'Steamed milk', 'Sweetened condensed milk'], removable: ['Sweetened condensed milk'],
      tasteNotes: ['Caramelised milk', 'Vanilla', 'Mellow coffee'],
      sweetness: 4, bitterness: 1, texture: 'Creamy and rich', temperature: 'hot', caffeine: 'medium',
      allergens: ['Milk'], prepMinutes: 4, calories: 210, featured: true, art: { kind: 'cup', color: '#D8B99A', accent: '#FAF7F1' },
      sizes: cupSizes.slice(1), customizations: [sweet, extras],
    }),
    i('coffee', 'cappuccino', {
      name: 'Cappuccino', price: 230, tagline: 'Espresso under a soft, airy cap of milk foam.',
      description: 'Espresso, steamed milk and a thick layer of airy milk foam. Lighter in the mouth than a latte, with a gentle cocoa dusting on top.',
      ingredients: ['Espresso', 'Steamed milk', 'Milk foam', 'Cocoa dusting'], removable: ['Cocoa dusting'],
      tasteNotes: ['Cocoa', 'Roasted', 'Light'],
      sweetness: 1, bitterness: 2, texture: 'Light and foamy', temperature: 'hot', caffeine: 'high',
      allergens: ['Milk'], prepMinutes: 4, calories: 110, art: { kind: 'mug', color: '#A87A55', accent: '#F4EBDD' },
      sizes: cupSizes.slice(1), customizations: [milk, extras],
    }),
    i('coffee', 'honey-oat', {
      name: 'Honey Oat Latte', price: 290, tagline: 'Dairy-free latte with a little wild honey.',
      description: 'Espresso with creamy steamed oat milk and a drizzle of wild forest honey. Naturally a bit sweet, nutty and completely dairy-free.',
      familiarAs: 'Like a latte with honey toast notes.',
      ingredients: ['Espresso', 'Oat milk', 'Wild honey'], removable: ['Wild honey'], tasteNotes: ['Honey', 'Oats', 'Cereal'],
      sweetness: 3, bitterness: 1, texture: 'Creamy, lighter than dairy', temperature: 'hot', caffeine: 'medium',
      dairyFree: true, glutenFree: false, allergens: ['Gluten (oats)'], prepMinutes: 4, calories: 170, art: { kind: 'mug', color: '#C9A27B', accent: '#FAF7F1' },
      sizes: cupSizes.slice(1), customizations: [extras],
    }),
    i('cold', 'cold-brew', {
      name: 'Cold Brew', price: 250, tagline: 'Coffee steeped cold for 18 hours — smooth, not bitter.',
      description: 'Coffee grounds soaked in cold water for 18 hours, then strained and served over ice. Cold brewing makes it naturally smooth and low in acidity, with no added sugar.',
      familiarAs: 'Like iced black coffee, but much smoother.',
      ingredients: ['Cold-brewed coffee', 'Ice'], tasteNotes: ['Dark cocoa', 'Molasses', 'Clean finish'],
      sweetness: 0, bitterness: 2, texture: 'Light and crisp', temperature: 'cold', caffeine: 'high',
      vegan: true, dairyFree: true, prepMinutes: 2, calories: 10, featured: true, art: { kind: 'iced', color: '#3B241B', accent: '#D8B99A' },
      sizes: coldSizes, customizations: [{ ...milk, label: 'Add milk' }, extras],
    }),
    i('cold', 'espresso-tonic', {
      name: 'Espresso Tonic', price: 280, tagline: 'Fizzy tonic water with espresso poured on top.',
      description: 'A shot of espresso floated over chilled tonic water and ice, finished with a slice of orange. Bubbly, bright and refreshing — a bit bitter, a bit citrusy, not sweet.',
      familiarAs: 'Like a coffee soda.',
      ingredients: ['Espresso', 'Tonic water', 'Orange slice', 'Ice'], removable: ['Orange slice'],
      tasteNotes: ['Citrus', 'Bittersweet', 'Sparkling'],
      sweetness: 1, bitterness: 3, texture: 'Fizzy', temperature: 'cold', caffeine: 'medium',
      vegan: true, dairyFree: true, prepMinutes: 3, calories: 70, art: { kind: 'glass', color: '#8C5A3C', accent: '#E9C46A' },
    }),
    i('cold', 'iced-spanish', {
      name: 'Iced Spanish Latte', price: 290, tagline: 'Our creamy Spanish latte, over ice.',
      description: 'Espresso, cold milk and sweetened condensed milk shaken over ice. Sweet, creamy and the most popular drink on a warm afternoon.',
      ingredients: ['Espresso', 'Cold milk', 'Sweetened condensed milk', 'Ice'], removable: ['Sweetened condensed milk'],
      tasteNotes: ['Caramel', 'Cream', 'Sweet'],
      sweetness: 4, bitterness: 1, texture: 'Creamy and chilled', temperature: 'cold', caffeine: 'medium',
      allergens: ['Milk'], prepMinutes: 4, calories: 230, art: { kind: 'iced', color: '#C9A27B', accent: '#F4EBDD' },
      sizes: coldSizes, customizations: [sweet, extras],
    }),
    i('cold', 'iced-matcha', {
      name: 'Iced Matcha Latte', price: 310, tagline: 'Japanese green tea whisked with cold milk.',
      description: 'Stone-ground Japanese green tea powder whisked with water and poured over cold milk and ice. Earthy and grassy, lightly sweetened, with gentle caffeine.',
      familiarAs: 'Like green tea, but creamy and much richer.',
      ingredients: ['Matcha', 'Milk', 'Cane sugar', 'Ice'], removable: ['Cane sugar'],
      tasteNotes: ['Grassy', 'Umami', 'Creamy'],
      sweetness: 2, bitterness: 2, texture: 'Smooth and creamy', temperature: 'cold', caffeine: 'low',
      allergens: ['Milk'], prepMinutes: 3, calories: 150, art: { kind: 'iced', color: '#87917A', accent: '#F4EBDD' },
      sizes: coldSizes, customizations: [milk],
    }),
    i('cold', 'hibiscus', {
      name: 'Hibiscus Iced Tea', price: 220, tagline: 'Tangy, ruby-red flower tea over ice.',
      description: 'Dried hibiscus flowers brewed and chilled with a touch of jaggery and fresh mint. Tart like cranberry, lightly sweet and caffeine-free.',
      ingredients: ['Hibiscus', 'Jaggery', 'Mint', 'Lime', 'Ice'], removable: ['Mint', 'Jaggery'],
      tasteNotes: ['Tart berry', 'Mint', 'Floral'],
      sweetness: 2, bitterness: 0, texture: 'Light and refreshing', temperature: 'cold', caffeine: 'none',
      vegan: true, dairyFree: true, prepMinutes: 2, calories: 60, art: { kind: 'glass', color: '#9E3B3B', accent: '#87917A' },
    }),
    i('tea', 'chai', {
      name: 'Masala Chai', price: 160, tagline: 'Spiced milk tea, brewed slowly on the stove.',
      description: 'Assam black tea simmered with milk, ginger, cardamom, cinnamon and black pepper. Warming and fragrant, sweetened to taste.',
      ingredients: ['Assam tea', 'Milk', 'Ginger', 'Cardamom', 'Cinnamon', 'Black pepper', 'Sugar'], removable: ['Sugar', 'Black pepper'],
      tasteNotes: ['Warm spice', 'Ginger', 'Malty'],
      sweetness: 3, bitterness: 1, spice: 2, texture: 'Smooth', temperature: 'hot', caffeine: 'medium',
      allergens: ['Milk'], prepMinutes: 5, calories: 130, art: { kind: 'mug', color: '#B07A4E', accent: '#E9D3B8' },
      customizations: [milk],
    }),
    i('tea', 'hot-chocolate', {
      name: 'Belgian Hot Chocolate', price: 260, tagline: 'Thick, rich drinking chocolate.',
      description: 'Real Belgian dark chocolate melted into steamed milk. Rich and comforting, with no coffee at all.',
      ingredients: ['Dark chocolate', 'Milk', 'Cocoa'], tasteNotes: ['Dark chocolate', 'Velvety', 'Sweet'],
      sweetness: 4, bitterness: 1, texture: 'Thick and rich', temperature: 'hot', caffeine: 'low',
      allergens: ['Milk', 'Soy (chocolate)'], prepMinutes: 4, calories: 320, art: { kind: 'mug', color: '#4A2C20', accent: '#D8B99A' },
      customizations: [milk],
    }),
    i('brunch', 'shakshuka', {
      name: 'Shakshuka', price: 420, tagline: 'Eggs gently cooked in a spiced tomato sauce.',
      description: 'A North African and Middle Eastern classic: eggs poached in a simmering sauce of tomatoes, peppers, onion and cumin, finished with feta and herbs. Served with toasted sourdough for dipping.',
      familiarAs: 'Like egg curry, but saucier and baked in a pan.',
      ingredients: ['Eggs', 'Tomato', 'Bell pepper', 'Onion', 'Cumin', 'Paprika', 'Feta', 'Coriander', 'Sourdough'], removable: ['Feta', 'Coriander'],
      tasteNotes: ['Smoky', 'Tangy', 'Herby'],
      sweetness: 1, bitterness: 0, spice: 2, texture: 'Saucy with soft eggs', temperature: 'hot', caffeine: 'none',
      vegetarian: true, glutenFree: false, allergens: ['Eggs', 'Milk', 'Gluten'], prepMinutes: 14, calories: 480, featured: true,
      art: { kind: 'bowl', color: '#B4452F', accent: '#F4D58D' },
      customizations: [{ id: 'side', label: 'On the side', type: 'multi', options: [{ label: 'Extra sourdough', priceDelta: 60 }, { label: 'Add avocado', priceDelta: 90 }] }],
    }),
    i('brunch', 'avo-toast', {
      name: 'Avocado Toast & Dukkah', price: 380, tagline: 'Smashed avocado on sourdough with a nutty crunch.',
      description: 'Toasted sourdough topped with smashed avocado, lime, chilli flakes and dukkah — an Egyptian blend of toasted nuts, seeds and spices that adds crunch.',
      ingredients: ['Sourdough', 'Avocado', 'Lime', 'Chilli flakes', 'Dukkah (hazelnut, sesame, coriander seed)', 'Microgreens'], removable: ['Chilli flakes', 'Microgreens'],
      tasteNotes: ['Fresh', 'Nutty', 'Zesty'],
      sweetness: 0, bitterness: 0, spice: 1, texture: 'Creamy on crunchy', temperature: 'room', caffeine: 'none',
      vegan: true, dairyFree: true, glutenFree: false, allergens: ['Gluten', 'Tree nuts', 'Sesame'], prepMinutes: 9, calories: 410,
      art: { kind: 'plate', color: '#87917A', accent: '#D8B99A' },
      customizations: [{ id: 'top', label: 'Top it', type: 'multi', options: [{ label: 'Poached egg', priceDelta: 70 }, { label: 'Feta', priceDelta: 60 }] }],
    }),
    i('brunch', 'katsu-sando', {
      name: 'Spicy Chicken Katsu Sando', price: 450, tagline: 'Crispy fried chicken in soft milk bread.',
      description: 'A Japanese-style sandwich: panko-crumbed crispy chicken with a spicy sriracha mayo and crunchy cabbage, pressed between thick slices of soft milk bread.',
      familiarAs: 'Like a crispy chicken burger, in fluffy sandwich bread.',
      ingredients: ['Chicken thigh', 'Panko crumbs', 'Milk bread', 'Sriracha mayo', 'Cabbage', 'Pickled cucumber'], removable: ['Sriracha mayo', 'Pickled cucumber'],
      tasteNotes: ['Savoury', 'Spicy', 'Tangy'],
      sweetness: 1, bitterness: 0, spice: 3, texture: 'Crunchy outside, soft bread', temperature: 'hot', caffeine: 'none',
      vegetarian: false, glutenFree: false, allergens: ['Gluten', 'Eggs', 'Milk'], prepMinutes: 12, calories: 620,
      art: { kind: 'sandwich', color: '#D9A35F', accent: '#F4EBDD' },
    }),
    i('brunch', 'mushroom-toastie', {
      name: 'Truffle Mushroom Toastie', price: 390, tagline: 'Golden grilled cheese with garlicky mushrooms.',
      description: 'Sautéed mushrooms with garlic and thyme, melted cheddar and mozzarella, and a few drops of truffle oil, grilled between sourdough until golden.',
      ingredients: ['Sourdough', 'Mushrooms', 'Cheddar', 'Mozzarella', 'Garlic', 'Thyme', 'Truffle oil', 'Butter'], removable: ['Truffle oil'],
      tasteNotes: ['Earthy', 'Cheesy', 'Buttery'],
      sweetness: 0, bitterness: 0, spice: 0, texture: 'Crisp and gooey', temperature: 'hot', caffeine: 'none',
      glutenFree: false, allergens: ['Gluten', 'Milk'], prepMinutes: 10, calories: 560,
      art: { kind: 'sandwich', color: '#C98F4A', accent: '#F2D9A0' },
    }),
    i('bakery', 'croissant', {
      name: 'Butter Croissant', price: 180, tagline: 'Flaky, buttery French pastry.',
      description: 'A crescent-shaped French pastry made from dough folded with butter many times. Crisp and flaky outside, soft and airy inside. Lovely on its own or with any coffee.',
      ingredients: ['Flour', 'Butter', 'Milk', 'Sugar', 'Yeast', 'Egg wash'],
      tasteNotes: ['Buttery', 'Lightly sweet', 'Toasty'],
      sweetness: 1, bitterness: 0, texture: 'Flaky and airy', temperature: 'room', caffeine: 'none',
      glutenFree: false, allergens: ['Gluten', 'Milk', 'Eggs'], prepMinutes: 2, calories: 290,
      art: { kind: 'pastry', color: '#D9A35F', accent: '#8A5A2B' },
      customizations: [{ id: 'warm', label: 'Serve', type: 'single', options: [{ label: 'As is', priceDelta: 0 }, { label: 'Warmed', priceDelta: 0 }] }],
    }),
    i('bakery', 'pain-choc', {
      name: 'Pain au Chocolat', price: 210, tagline: 'A croissant rolled around dark chocolate.',
      description: 'The same flaky, buttery dough as our croissant, rolled around two bars of dark chocolate. A classic French breakfast pastry.',
      ingredients: ['Flour', 'Butter', 'Dark chocolate', 'Milk', 'Sugar', 'Yeast'], tasteNotes: ['Chocolate', 'Buttery', 'Flaky'],
      sweetness: 3, bitterness: 1, texture: 'Flaky with melty chocolate', temperature: 'room', caffeine: 'low',
      glutenFree: false, allergens: ['Gluten', 'Milk', 'Soy'], prepMinutes: 2, calories: 340,
      art: { kind: 'pastry', color: '#C88E52', accent: '#3B241B' },
    }),
    i('bakery', 'basque', {
      name: 'Basque Burnt Cheesecake', price: 320, tagline: 'Creamy cheesecake with a caramelised top.',
      description: 'A crustless Spanish cheesecake baked very hot so the top caramelises dark while the centre stays soft and custardy. Rich, creamy and only mildly sweet.',
      familiarAs: 'Like a cheesecake crossed with caramel custard.',
      ingredients: ['Cream cheese', 'Cream', 'Eggs', 'Sugar', 'Flour (a little)'],
      tasteNotes: ['Caramelised', 'Creamy', 'Tangy'],
      sweetness: 3, bitterness: 1, texture: 'Custardy and soft', temperature: 'room', caffeine: 'none',
      glutenFree: false, allergens: ['Milk', 'Eggs', 'Gluten'], prepMinutes: 2, calories: 420, featured: true,
      art: { kind: 'cake', color: '#E6C79C', accent: '#5A3420' },
    }),
  ];
}

export function seedMiniMenu(cafeId: string): MenuItem[] {
  // A second tenant uses a subset to demonstrate isolation.
  return seedMenu(cafeId).filter((m) => /espresso|cold-brew|croissant|chai|flat-white/.test(m.id));
}
