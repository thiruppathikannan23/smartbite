export interface SeedOutlet {
  id: string;
  code: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  open_time: string;
  close_time: string;
  active_staff: number;
  rush_mode: number;
  slot_capacity: number;
  sort_order: number;
}

export interface SeedMenuItem {
  id: string;
  outlet_id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  is_veg: number;
  spice_level: 'none' | 'mild' | 'medium' | 'hot';
  prep_weight: number;
  available: number;
  packshot_key: string;
  sort_order: number;
  options: {
    sizes?: { label: string; delta: number }[];
    spiceChoices?: string[];
    extras?: { label: string; delta: number }[];
  };
}

export const SEED_OUTLETS: SeedOutlet[] = [
  {
    id: 'outlet-zc',
    code: 'ZC',
    slug: 'z-cafe',
    name: 'Z Cafe',
    tagline: 'Tea, filter coffee, hot puffs, biryani, fried rice and fresh juices',
    description: 'Campus favourite for chai, vadais, crispy puffs, chicken dum biryani, fried rice and fresh fruit juices.',
    open_time: '07:30',
    close_time: '18:30',
    active_staff: 3,
    rush_mode: 0,
    slot_capacity: 14,
    sort_order: 0,
  },
  {
    id: 'outlet-ct',
    code: 'CT',
    slug: 'chatspot',
    name: 'ChatSpot',
    tagline: 'Chaat, milkshakes, dosa, kothu parotta, biryani and manchurian',
    description: 'Full-day counter from pani puri and milkshakes to dosas, uthappam, kothu parotta, biryani and Chinese starters.',
    open_time: '07:30',
    close_time: '18:30',
    active_staff: 3,
    rush_mode: 0,
    slot_capacity: 16,
    sort_order: 1,
  },
  {
    id: 'outlet-ccd',
    code: 'CCD',
    slug: 'college-cafe-day',
    name: 'College Cafe Day',
    tagline: 'Sandwiches, bread omlet, rolls, Maggi, thattavadai and herbal teas',
    description: 'Budget student hangout serving sandwiches, bread omelette, rolls, Maggi, thattavadai sets, rice and herbal teas.',
    open_time: '07:30',
    close_time: '18:30',
    active_staff: 3,
    rush_mode: 0,
    slot_capacity: 14,
    sort_order: 2,
  },
  {
    id: 'outlet-sf',
    code: 'SF',
    slug: 'seyon-foods',
    name: 'Seyon Foods',
    tagline: 'Filter coffee, variety rice, fried rice, noodles and chaat items',
    description: 'Quick campus meals counter serving Kumbakonam filter coffee, variety rice, fried rice, noodles and evening chaat.',
    open_time: '07:30',
    close_time: '18:30',
    active_staff: 4,
    rush_mode: 0,
    slot_capacity: 18,
    sort_order: 3,
  },
];

type CompactDish = [
  name: string,
  category: string,
  price: number,
  isVeg: 0 | 1,
  spice: 'none' | 'mild' | 'medium' | 'hot',
  prepWeight: number,
  packshot: string,
  description: string
];

function buildOutletItems(outletId: string, prefix: string, rows: CompactDish[]): SeedMenuItem[] {
  return rows.map(([name, category, price, is_veg, spice_level, prep_weight, packshot_key, description], idx) => ({
    id: `${prefix}-${String(idx + 1).padStart(2, '0')}`,
    outlet_id: outletId,
    name,
    description,
    category,
    price,
    is_veg,
    spice_level,
    prep_weight,
    available: 1,
    packshot_key,
    sort_order: idx + 1,
    options: {},
  }));
}

const ZC_ITEMS: CompactDish[] = [
  // Tea
  ['Normal Tea', 'Tea', 15, 1, 'none', 0.35, 'ex1-1', 'Classic hot campus milk tea brewed fresh.'],
  ['Black Tea', 'Tea', 15, 1, 'none', 0.35, 'ex1-1', 'Brisk plain black tea served piping hot.'],
  ['Lemon Tea', 'Tea', 15, 1, 'none', 0.35, 'ex1-1', 'Refreshing light tea infused with fresh lemon juice.'],
  ['Ginger Tea', 'Tea', 20, 1, 'mild', 0.4, 'ex1-1', 'Warming crushed-ginger milk tea.'],
  ['Nattuchakkara Tea', 'Tea', 20, 1, 'none', 0.4, 'ex1-1', 'Country-jaggery sweetened milk tea.'],
  ['Cardamom Tea', 'Tea', 25, 1, 'none', 0.4, 'ex1-1', 'Fragrant green elakkai brewed milk tea.'],
  // Coffee
  ['Normal Coffee', 'Coffee', 25, 1, 'none', 0.4, 'sf-8', 'Hot milk coffee pulled frothy.'],
  ['Black Coffee', 'Coffee', 25, 1, 'none', 0.35, 'zc-1', 'Strong dark black coffee without milk.'],
  ['Nattuchakkarai Coffee', 'Coffee', 25, 1, 'none', 0.4, 'sf-8', 'Traditional coffee sweetened with country jaggery.'],
  ['Boost', 'Coffee', 35, 1, 'none', 0.4, 'zc-2', 'Hot chocolate-malt Boost energy milk drink.'],
  ['Horlicks', 'Coffee', 35, 1, 'none', 0.4, 'zc-2', 'Warm creamy malted Horlicks milk drink.'],
  // Snacks
  ['Vadai', 'Snacks', 10, 1, 'mild', 0.3, 'ex1-2', 'Crisp golden urad dal medu vadai.'],
  ['Paruppu Vadai', 'Snacks', 10, 1, 'mild', 0.3, 'ex1-2', 'Crunchy masala chana dal vadai.'],
  ['Bhajji', 'Snacks', 10, 1, 'mild', 0.3, 'ex1-2', 'Hot golden-fried crispy gram-flour bhajji.'],
  ['Onion Bonda', 'Snacks', 10, 1, 'mild', 0.3, 'ex1-2', 'Spiced crispy onion-besan tea-time bonda.'],
  // Puffs
  ['Veg Puffs', 'Puffs', 25, 1, 'mild', 0.35, 'ex1-3', 'Flaky bakery puff pastry with spiced veg masala.'],
  ['Egg Puffs', 'Puffs', 30, 0, 'mild', 0.4, 'ex1-3', 'Crisp puff stuffed with boiled egg and onion roast.'],
  ['Mushroom Puffs', 'Puffs', 35, 1, 'medium', 0.45, 'ex1-3', 'Savory pepper mushroom filling inside flaky puff.'],
  // Lunch
  ['Egg Biriyani', 'Lunch', 90, 0, 'medium', 0.9, 'sf-4', 'Aromatic spiced biryani served with boiled masala eggs.'],
  ['Chicken Dum Biriyani', 'Lunch', 110, 0, 'hot', 1.0, 'sf-4', 'Slow-cooked chicken dum biryani with raita.'],
  ['Chicken 65 Biriyani', 'Lunch', 120, 0, 'hot', 1.1, 'sf-4', 'Fragrant biryani topped with crispy Chicken 65.'],
  ['Chilli Chicken 65 (120g)', 'Lunch', 120, 0, 'hot', 1.1, 'ex2-3', 'Crispy spicy boneless Chicken 65 tossed with curry leaves.'],
  ['Veg Fried Rice', 'Lunch', 90, 1, 'mild', 1.0, 'ex2-1', 'Wok-tossed vegetable fried rice with pepper and soy.'],
  ['Chicken Fried Rice', 'Lunch', 120, 0, 'medium', 1.2, 'ex2-1', 'Savory wok-fried rice with tender chicken and egg.'],
  ['Egg Fried Rice', 'Lunch', 100, 0, 'medium', 1.1, 'ex2-1', 'Classic street-style scrambled egg fried rice.'],
  // Juices
  ['Watermelon Juice', 'Juices', 35, 1, 'none', 0.45, 'ex1-4', 'Chilled fresh watermelon juice.'],
  ['Lemon Mint Juice', 'Juices', 35, 1, 'none', 0.45, 'ex1-4', 'Cool tangy lemon-mint refresher.'],
  ['Orange Juice', 'Juices', 60, 1, 'none', 0.55, 'ex1-4', 'Freshly squeezed sweet orange juice.'],
  ['Mango Juice', 'Juices', 60, 1, 'none', 0.55, 'zc-5', 'Thick golden mango juice.'],
  ['Grape Juice', 'Juices', 60, 1, 'none', 0.55, 'ex1-4', 'Chilled sweet black grape juice.'],
  ['Mosambi Juice', 'Juices', 60, 1, 'none', 0.55, 'ex1-4', 'Freshly pressed sweet lime juice.'],
  ['Papaya Juice', 'Juices', 60, 1, 'none', 0.55, 'zc-5', 'Smooth blended fresh papaya juice.'],
  ['Muskmelon Juice', 'Juices', 60, 1, 'none', 0.55, 'zc-5', 'Chilled creamy muskmelon juice.'],
  ['Pineapple Juice', 'Juices', 60, 1, 'none', 0.55, 'zc-5', 'Tangy fresh-pressed pineapple juice.'],
  ['ABC Juice', 'Juices', 80, 1, 'none', 0.65, 'ex1-4', 'Fresh Apple, Beetroot and Carrot vitality blend.'],
  ['Apple Juice', 'Juices', 90, 1, 'none', 0.65, 'ex1-4', 'Chilled fresh apple juice.'],
  ['Pomegranate Juice', 'Juices', 90, 1, 'none', 0.65, 'ex1-4', 'Antioxidant-rich ruby pomegranate juice.'],
  ['Avocado Juice', 'Juices', 120, 1, 'none', 0.75, 'zc-5', 'Rich creamy blended avocado shake.'],
  ['Dragon Fruit Juice', 'Juices', 120, 1, 'none', 0.75, 'ex2-7', 'Refreshing vibrant pink dragon fruit blend.'],
  ['Dry Nuts Shake', 'Juices', 120, 1, 'none', 0.75, 'zc-2', 'Thick milk shake blended with almonds, cashews and dates.'],
  // Cut Fruits
  ['Watermelon Cut Fruits', 'Cut Fruits', 35, 1, 'none', 0.35, 'ex1-5', 'Freshly chilled diced watermelon cubes.'],
  ['Mango Cut Fruits', 'Cut Fruits', 30, 1, 'none', 0.35, 'ex1-5', 'Sweet ripe sliced mango bowl.'],
  ['Pineapple Cut Fruits', 'Cut Fruits', 50, 1, 'none', 0.35, 'ex1-5', 'Juicy fresh-cut pineapple spears.'],
  ['Apple Cut Fruits', 'Cut Fruits', 60, 1, 'none', 0.35, 'ex1-5', 'Crisp freshly sliced apple wedges.'],
  ['Fruit Salad (5 Fruits)', 'Cut Fruits', 120, 1, 'none', 0.65, 'ex1-5', 'Chilled bowl of 5 seasonal fresh cut fruits.'],
];

const CT_ITEMS: CompactDish[] = [
  // Chat Items
  ['Pani Puri', 'Chat Items', 40, 1, 'hot', 0.55, 'ct-1', 'Crisp hollow puris with spiced potato, mint and tamarind pani.'],
  ['Bhel Puri', 'Chat Items', 45, 1, 'medium', 0.55, 'ct-2', 'Puffed rice tossed with tangy chutneys, onion and crunchy sev.'],
  ['Masal Puri', 'Chat Items', 45, 1, 'hot', 0.65, 'ct-5', 'Crushed puris drenched in hot spiced peas gravy and sev.'],
  ['Egg Bhel Puri', 'Chat Items', 60, 0, 'medium', 0.7, 'ct-2', 'Crunchy bhel puri topped with grated boiled egg and spice.'],
  ['Egg Masal Puri', 'Chat Items', 60, 0, 'hot', 0.75, 'ct-5', 'Hot masal puri loaded with spiced egg slices.'],
  // Milkshake
  ['Strawberry Milkshake', 'Milkshake', 70, 1, 'none', 0.6, 'ex2-7', 'Chilled creamy strawberry milkshake.'],
  ['Mango Milkshake', 'Milkshake', 70, 1, 'none', 0.6, 'zc-5', 'Thick Alphonso mango milkshake.'],
  ['Blueberry Milkshake', 'Milkshake', 80, 1, 'none', 0.6, 'ex2-7', 'Velvety berry-swirl blueberry milkshake.'],
  ['Black Currant Milkshake', 'Milkshake', 80, 1, 'none', 0.6, 'ex2-7', 'Rich black currant blended milkshake.'],
  ['Rose Milk', 'Milkshake', 55, 1, 'none', 0.45, 'ex2-7', 'Classic chilled fragrant rose milk.'],
  ['Chocolate Milkshake', 'Milkshake', 80, 1, 'none', 0.6, 'zc-2', 'Thick dark chocolate campus milkshake.'],
  ['Dry Fruits Milkshake', 'Milkshake', 100, 1, 'none', 0.7, 'zc-2', 'Rich almond, pistachio and cashew milkshake.'],
  ['Butterscotch Milkshake', 'Milkshake', 80, 1, 'none', 0.6, 'zc-8', 'Caramel-crunch butterscotch milkshake.'],
  ['Kiwi Milkshake', 'Milkshake', 80, 1, 'none', 0.6, 'zc-5', 'Tangy-sweet fresh kiwi milkshake.'],
  ['Butterscotch with Ice Cream', 'Milkshake', 95, 1, 'none', 0.7, 'zc-8', 'Butterscotch shake crowned with a scoop of ice cream.'],
  // Fruit & Pure Juice
  ['Pineapple Juice', 'Fruit Juice', 50, 1, 'none', 0.5, 'zc-5', 'Fresh chilled pineapple juice.'],
  ['Grape Juice', 'Fruit Juice', 50, 1, 'none', 0.5, 'ex1-4', 'Fresh sweet grape juice.'],
  ['Orange Juice', 'Fruit Juice', 50, 1, 'none', 0.5, 'ex1-4', 'Fresh squeezed orange juice.'],
  ['Sweet Lime Juice', 'Fruit Juice', 50, 1, 'none', 0.5, 'ex1-4', 'Refreshing fresh mosambi juice.'],
  ['Lemon Juice', 'Fruit Juice', 35, 1, 'none', 0.4, 'ex1-4', 'Cool sweet-salted fresh lime cooler.'],
  ['Lemon Soda', 'Fruit Juice', 35, 1, 'none', 0.4, 'ex1-4', 'Sparkling fresh lime soda.'],
  ['Watermelon Pure', 'Pure Juice', 60, 1, 'none', 0.5, 'ex1-4', '100% pure undiluted watermelon juice.'],
  ['Orange Pure', 'Pure Juice', 70, 1, 'none', 0.55, 'ex1-4', '100% pure fresh-pressed orange juice.'],
  ['Sweet Lime Pure', 'Pure Juice', 70, 1, 'none', 0.55, 'ex1-4', '100% pure fresh mosambi juice.'],
  ['Pomegranate Pure', 'Pure Juice', 85, 1, 'none', 0.6, 'ex1-4', '100% pure ruby pomegranate juice.'],
  ['Muskmelon Pure', 'Pure Juice', 65, 1, 'none', 0.55, 'zc-5', '100% pure chilled muskmelon juice.'],
  // Tea & Coffee
  ['Tea', 'Tea', 15, 1, 'none', 0.35, 'ex1-1', 'Hot brewed campus milk tea.'],
  ['Green Tea', 'Tea', 25, 1, 'none', 0.35, 'ex1-1', 'Light soothing hot green tea.'],
  ['Ginger Tea', 'Tea', 20, 1, 'mild', 0.4, 'ex1-1', 'Hot ginger-infused chai.'],
  ['Sukku Tea', 'Tea', 25, 1, 'mild', 0.4, 'ex1-1', 'Traditional dry-ginger spice sukku tea.'],
  ['Tulsi Tea', 'Tea', 25, 1, 'none', 0.4, 'ex1-1', 'Herbal holy-basil tulsi tea.'],
  ['Lemon Tea', 'Tea', 20, 1, 'none', 0.35, 'ex1-1', 'Zesty hot lemon tea.'],
  ['Black Tea with Honey', 'Tea', 30, 1, 'none', 0.4, 'ex1-1', 'Warm black tea sweetened with natural honey.'],
  ['Masala Tea', 'Tea', 25, 1, 'mild', 0.4, 'ex1-1', 'Spiced cardamom-cinnamon masala chai.'],
  ['Filter Coffee', 'Coffee', 25, 1, 'none', 0.4, 'sf-8', 'Authentic South Indian decoction filter coffee.'],
  ['Instant Coffee', 'Coffee', 25, 1, 'none', 0.35, 'zc-1', 'Quick frothy hot instant coffee.'],
  // Fried Rice (individual)
  ['Veg Fried Rice', 'Fried Rice', 75, 1, 'mild', 1.0, 'ex2-1', 'Wok-tossed vegetable fried rice with pepper and soy.'],
  ['Egg Fried Rice', 'Fried Rice', 90, 0, 'medium', 1.1, 'ex2-1', 'Hot scrambled egg fried rice.'],
  ['Chicken Fried Rice', 'Fried Rice', 110, 0, 'medium', 1.2, 'ex2-1', 'Savory wok-tossed chicken fried rice.'],
  ['Mushroom Fried Rice', 'Fried Rice', 95, 1, 'medium', 1.1, 'ex2-1', 'Fresh button-mushroom fried rice.'],
  ['Cauliflower Fried Rice', 'Fried Rice', 90, 1, 'medium', 1.1, 'ex2-1', 'Crispy gobi-tossed fried rice.'],
  // Noodles (individual)
  ['Veg Noodles', 'Noodles', 75, 1, 'mild', 1.0, 'ex2-2', 'Stir-fried vegetable hakka noodles.'],
  ['Egg Noodles', 'Noodles', 90, 0, 'medium', 1.1, 'ex2-2', 'Hot scrambled egg street-style noodles.'],
  ['Chicken Noodles', 'Noodles', 110, 0, 'medium', 1.2, 'ex2-2', 'Sizzling wok-tossed chicken noodles.'],
  ['Mushroom Noodles', 'Noodles', 95, 1, 'medium', 1.1, 'ex2-2', 'Fresh mushroom tossed hakka noodles.'],
  ['Cauliflower Noodles', 'Noodles', 90, 1, 'medium', 1.1, 'ex2-2', 'Crispy gobi-tossed hakka noodles.'],
  // Mushroom & Gravy & Bread
  ['Mushroom Gravy', 'Mushroom', 90, 1, 'medium', 1.1, 'ex2-4', 'Rich spiced mushroom masala gravy.'],
  ['Egg Gravy', 'Mushroom', 90, 0, 'medium', 1.1, 'ex2-4', 'Boiled egg cooked in pepper-onion masala gravy.'],
  ['Chicken Mushroom Gravy', 'Mushroom', 120, 0, 'hot', 1.3, 'ex2-4', 'Hearty chicken and mushroom masala gravy.'],
  ['Bread Omelette', 'Mushroom', 50, 0, 'medium', 0.75, 'ex1-8', 'Golden toasted street-style bread omelette.'],
  ['Chicken Bread Omelette', 'Mushroom', 80, 0, 'hot', 0.95, 'ex1-8', 'Spiced chicken stuffed bread omelette.'],
  ['Romali Roti', 'Mushroom', 25, 1, 'none', 0.5, 'ex2-4', 'Paper-thin soft folded romali roti.'],
  ['Kadai Chicken', 'Gravy', 125, 0, 'hot', 1.3, 'ex2-4', 'Wok-cooked chicken with bell peppers and crushed spices.'],
  ['Butter Chicken', 'Gravy', 130, 0, 'mild', 1.3, 'ex2-4', 'Creamy tomato-butter tandoori chicken gravy.'],
  ['Butter Masala', 'Gravy', 110, 1, 'mild', 1.2, 'ex2-4', 'Rich velvety butter masala curry.'],
  // Breakfast
  ['Sambar Idly', 'Breakfast', 40, 1, 'none', 0.5, 'sf-7', 'Soft steamed idlis soaked in hot tiffin sambar.'],
  ['Mini Idly', 'Breakfast', 50, 1, 'none', 0.55, 'sf-7', 'Bite-sized mini idlis drizzled with ghee and sambar.'],
  ['Ghee Pongal', 'Breakfast', 55, 1, 'none', 0.6, 'ex2-6', 'Warm ghee ven pongal with cashews, chutney and sambar.'],
  ['Dosa Roast', 'Breakfast', 50, 1, 'none', 0.85, 'sf-1', 'Crisp golden plain roast dosa with chutneys.'],
  ['Ghee Roast', 'Breakfast', 75, 1, 'none', 0.95, 'sf-1', 'Paper-thin crepe roasted in fragrant pure cow ghee.'],
  ['Onion Roast', 'Breakfast', 65, 1, 'mild', 0.95, 'sf-1', 'Crispy roast dosa topped with caramelized onions.'],
  ['Podi Roast', 'Breakfast', 65, 1, 'medium', 0.95, 'sf-1', 'Crisp dosa dusted generously with spiced idli podi.'],
  ['Egg Roast', 'Breakfast', 70, 0, 'medium', 1.0, 'sf-1', 'Crispy tawa dosa layered with spiced beaten egg.'],
  ['Masala Roast', 'Breakfast', 70, 1, 'mild', 1.0, 'sf-1', 'Golden roast dosa stuffed with spiced potato masala.'],
  ['Ice Cream Dosa', 'Breakfast', 90, 1, 'none', 0.9, 'sf-1', 'Sweet crispy dosa served with chilled ice cream scoop.'],
  // Uthappam
  ['Onion Uthappam', 'Uthappam', 60, 1, 'mild', 0.95, 'sf-2', 'Thick golden uthappam studded with crisp onions.'],
  ['Carrot Uthappam', 'Uthappam', 60, 1, 'none', 0.95, 'sf-2', 'Soft uthappam topped with grated fresh carrots.'],
  ['Ghee Uthappam', 'Uthappam', 75, 1, 'none', 1.0, 'sf-2', 'Thick uthappam roasted rich in pure ghee.'],
  ['Egg Uthappam', 'Uthappam', 75, 0, 'medium', 1.05, 'sf-2', 'Hearty tawa uthappam topped with spiced egg.'],
  ['Chicken Uthappam', 'Uthappam', 95, 0, 'hot', 1.15, 'sf-2', 'Loaded uthappam topped with spiced minced chicken.'],
  // Lunch
  ['Chicken Biriyani', 'Lunch', 120, 0, 'hot', 1.0, 'sf-4', 'ChatSpot aromatic spiced chicken biriyani with raita.'],
  ['Chilly Biriyani', 'Lunch', 125, 0, 'hot', 1.1, 'sf-4', 'Fiery biriyani topped with crispy chilli chicken.'],
  ['Thokku Biriyani', 'Lunch', 125, 0, 'hot', 1.1, 'sf-4', 'Rich spiced chicken thokku tossed over biriyani rice.'],
  ['Egg Biriyani', 'Lunch', 95, 0, 'medium', 0.9, 'sf-4', 'Spiced biriyani served with masala boiled eggs.'],
  ['MT Biriyani', 'Lunch', 85, 1, 'medium', 0.8, 'sf-4', 'Flavourful plain kuska biriyani rice with salna and raita.'],
  ['Egg Burji', 'Lunch', 50, 0, 'medium', 0.7, 'ex2-8', 'Spiced scrambled egg bhurji with onion and green chilli.'],
  // Parotta
  ['Veg Kothu Parotta', 'Parotta', 85, 1, 'medium', 1.15, 'sf-6', 'Minced flaky parotta wok-tossed with veg salna.'],
  ['Egg Kothu Parotta', 'Parotta', 100, 0, 'hot', 1.25, 'sf-6', 'Tawa-minced parotta scrambled with eggs and salna.'],
  ['Chicken Kothu Parotta', 'Parotta', 125, 0, 'hot', 1.35, 'sf-6', 'Signature iron-tawa minced chicken kothu parotta.'],
  // Variety Rice
  ['Tomato Rice', 'Variety Rice', 55, 1, 'mild', 0.6, 'ex2-5', 'Tangy spiced South Indian thakkali sadam.'],
  ['Curd Rice', 'Variety Rice', 55, 1, 'none', 0.5, 'ex2-5', 'Cool creamy tempered curd rice with pickle.'],
  ['Lemon Rice', 'Variety Rice', 55, 1, 'mild', 0.55, 'ex2-5', 'Zesty turmeric-peanut elumichai sadam.'],
  ['Sambar Rice', 'Variety Rice', 55, 1, 'mild', 0.6, 'ex2-5', 'Warm comforting drumstick sambar sadam.'],
  ['Veg Biriyani', 'Variety Rice', 75, 1, 'medium', 0.75, 'sf-4', 'Spiced mixed vegetable biriyani with raita.'],
  ['Veg Pulav', 'Variety Rice', 75, 1, 'mild', 0.75, 'ex2-5', 'Mild fragrant basmati veg pulav with cashews.'],
  // Omelette Items
  ['Omelette', 'Omelette Items', 25, 0, 'mild', 0.45, 'ex2-8', 'Hot fluffy onion-pepper tawa omelette.'],
  ['Half Boil', 'Omelette Items', 20, 0, 'none', 0.35, 'ex2-8', 'Runny sunny-side tawa half boil egg with pepper.'],
  ['Full Boil', 'Omelette Items', 20, 0, 'none', 0.4, 'ex2-8', 'Well-done tawa fried egg with salt and pepper.'],
  ['Kalakki', 'Omelette Items', 25, 0, 'mild', 0.45, 'ex2-8', 'Soft-folded Madurai-style spiced kalakki.'],
  ['Kolambu Kalakki', 'Omelette Items', 35, 0, 'medium', 0.5, 'ex2-8', 'Creamy kalakki beaten with spicy kolambu gravy.'],
  ['Chicken Kalakki', 'Omelette Items', 55, 0, 'hot', 0.65, 'ex2-8', 'Loaded kalakki folded with minced spiced chicken.'],
  // Side Dish & Manchurian
  ['Chilli Chicken', 'Side Dish', 115, 0, 'hot', 1.2, 'ex2-3', 'Crispy wok-tossed chilli chicken with peppers.'],
  ['Pepper Chicken', 'Side Dish', 120, 0, 'hot', 1.2, 'ex2-3', 'Aromatic crushed black-pepper roast chicken.'],
  ['Mushroom Fry', 'Side Dish', 95, 1, 'medium', 1.0, 'ex2-3', 'Crisp pepper-tossed button mushroom fry.'],
  ['Cauliflower Fry', 'Side Dish', 85, 1, 'medium', 1.0, 'ex2-3', 'Crunchy spiced gobi 65 fry.'],
  ['Baby Corn Fry', 'Side Dish', 95, 1, 'medium', 1.0, 'ex2-3', 'Golden crispy spiced baby corn fry.'],
  ['Chicken Manchurian', 'Manchurian', 120, 0, 'hot', 1.2, 'ex2-3', 'Glossy Indo-Chinese tossed chicken manchurian.'],
  ['Gobi Manchurian', 'Manchurian', 85, 1, 'medium', 1.0, 'ex2-3', 'Crispy cauliflower florets in tangy garlic-soy glaze.'],
  ['Mushroom Manchurian', 'Manchurian', 95, 1, 'medium', 1.05, 'ex2-3', 'Fried mushrooms tossed in savoury manchurian sauce.'],
  ['Garlic Manchurian', 'Manchurian', 95, 1, 'hot', 1.05, 'ex2-3', 'Bold burnt-garlic tossed crispy manchurian.'],
  ['Egg Manchurian', 'Manchurian', 95, 0, 'medium', 1.05, 'ex2-3', 'Crispy batter-fried egg bites in manchurian sauce.'],
];

const CCD_ITEMS: CompactDish[] = [
  // Juices
  ['Lemon Juice', 'Juices', 30, 1, 'none', 0.4, 'ex1-4', 'Chilled fresh lime juice.'],
  ['Watermelon Juice', 'Juices', 35, 1, 'none', 0.45, 'ex1-4', 'Fresh chilled watermelon juice.'],
  ['Muskmelon Juice', 'Juices', 50, 1, 'none', 0.5, 'zc-5', 'Sweet blended muskmelon juice.'],
  ['Orange Juice', 'Juices', 50, 1, 'none', 0.5, 'ex1-4', 'Fresh squeezed orange juice.'],
  ['Mango Juice', 'Juices', 50, 1, 'none', 0.5, 'zc-5', 'Chilled mango fruit juice.'],
  ['Grapes Juice', 'Juices', 50, 1, 'none', 0.5, 'ex1-4', 'Fresh crushed black grape juice.'],
  ['Apple Juice', 'Juices', 75, 1, 'none', 0.6, 'ex1-4', 'Chilled fresh apple juice.'],
  ['Pomegranate Juice', 'Juices', 75, 1, 'none', 0.6, 'ex1-4', 'Fresh ruby pomegranate juice.'],
  ['Carrot Juice', 'Juices', 50, 1, 'none', 0.55, 'ex1-4', 'Healthy fresh-pressed carrot juice.'],
  ['Beetroot Juice', 'Juices', 50, 1, 'none', 0.55, 'ex1-4', 'Fresh energising beetroot juice.'],
  ['Mosambi Juice', 'Juices', 50, 1, 'none', 0.5, 'ex1-4', 'Fresh sweet lime juice.'],
  ['Pineapple Juice', 'Juices', 50, 1, 'none', 0.5, 'zc-5', 'Tangy chilled pineapple juice.'],
  ['Fruit Salad', 'Juices', 75, 1, 'none', 0.6, 'ex1-5', 'Fresh diced mixed seasonal fruit bowl.'],
  // Rolls
  ['Sweet Corn Roll', 'Rolls', 65, 1, 'mild', 0.9, 'ct-3', 'Creamy spiced sweet corn wrapped in flaky paratha.'],
  ['Pannir Roll', 'Rolls', 80, 1, 'medium', 1.0, 'ct-3', 'Grilled paneer tikka kathi roll with mint chutney.'],
  ['Egg Roll', 'Rolls', 75, 0, 'medium', 0.95, 'ct-4', 'Egg-lined paratha roll with onion and sauces.'],
  ['Chicken Roll', 'Rolls', 95, 0, 'hot', 1.1, 'ct-4', 'Hot spiced chicken kathi roll.'],
  ['Mushroom Roll', 'Rolls', 75, 1, 'medium', 1.0, 'ct-3', 'Pepper-roasted mushroom paratha roll.'],
  // Thattavadai Set
  ['Thattavadai Set', 'Thattavadai', 40, 1, 'medium', 0.5, 'ex1-7', 'Crispy thattavadai sandwich with chutney and carrot.'],
  ['Egg Thattavadai Set', 'Thattavadai', 55, 0, 'medium', 0.6, 'ex1-7', 'Thattavadai set layered with masala boiled egg.'],
  ['Chicken Thattavadai Set', 'Thattavadai', 65, 0, 'hot', 0.7, 'ex1-7', 'Crunchy thattavadai stuffed with spiced chicken.'],
  ['Sweetcorn Thattavadai Set', 'Thattavadai', 45, 1, 'mild', 0.55, 'ex1-7', 'Thattavadai set topped with buttered sweet corn.'],
  ['Mango Thattavadai Set', 'Thattavadai', 45, 1, 'medium', 0.55, 'ex1-7', 'Tangy raw-mango grated thattavadai set.'],
  ['Cucumber Thattavadai Set', 'Thattavadai', 45, 1, 'mild', 0.55, 'ex1-7', 'Refreshing crisp cucumber thattavadai set.'],
  // Maggi
  ['Maggi', 'Maggi', 45, 1, 'mild', 0.75, 'ex1-6', 'Hot classic masala Maggi noodles.'],
  ['Egg Maggi', 'Maggi', 60, 0, 'medium', 0.85, 'ex1-6', 'Masala Maggi scrambled with egg and pepper.'],
  ['Chicken Maggi', 'Maggi', 75, 0, 'hot', 0.95, 'ex1-6', 'Spiced chicken chunks tossed with hot Maggi.'],
  // Lunch: Fried Rice (individual)
  ['Veg Rice', 'Lunch', 60, 1, 'mild', 0.9, 'ex2-1', 'Budget campus plate of veg fried rice.'],
  ['Egg Rice', 'Lunch', 70, 0, 'medium', 1.0, 'ex2-1', 'Hot scrambled egg fried rice.'],
  ['Sweet Corn Rice', 'Lunch', 75, 1, 'mild', 1.0, 'ex2-1', 'Buttered sweet corn tossed fried rice.'],
  ['Pannir Rice', 'Lunch', 85, 1, 'medium', 1.1, 'ex2-1', 'Paneer cubes tossed with spiced fried rice.'],
  ['Chicken Rice', 'Lunch', 90, 0, 'medium', 1.15, 'ex2-1', 'Spiced wok-fried chicken rice.'],
  ['Schezwan Rice', 'Lunch', 80, 1, 'hot', 1.1, 'ex2-1', 'Fiery Schezwan-tossed fried rice.'],
  // Lunch: Noodles (individual)
  ['Veg Noodles', 'Noodles', 60, 1, 'mild', 0.9, 'ex2-2', 'Street-style vegetable hakka noodles.'],
  ['Egg Noodles', 'Noodles', 70, 0, 'medium', 1.0, 'ex2-2', 'Wok-tossed egg noodles with pepper.'],
  ['Sweet Corn Noodles', 'Noodles', 75, 1, 'mild', 1.0, 'ex2-2', 'Sweet corn tossed hakka noodles.'],
  ['Pannir Noodles', 'Noodles', 85, 1, 'medium', 1.1, 'ex2-2', 'Spiced paneer tossed hakka noodles.'],
  ['Chicken Noodles', 'Noodles', 90, 0, 'medium', 1.15, 'ex2-2', 'Sizzling chicken hakka noodles.'],
  ['Schezwan Noodles', 'Noodles', 80, 1, 'hot', 1.1, 'ex2-2', 'Fiery red Schezwan tossed noodles.'],
  // Breads & Meals
  ['Chappathi (2 pcs)', 'Meals', 50, 1, 'mild', 0.8, 'sf-5', 'Two soft wheat chappathis served with veg kurma.'],
  ['Parotta (2 pcs)', 'Meals', 50, 1, 'mild', 0.85, 'sf-5', 'Two flaky layered parottas with salna.'],
  ['Sambar Rice', 'Meals', 55, 1, 'mild', 0.65, 'ex2-5', 'Warm homestyle sambar rice.'],
  ['Vegetable Biriyani', 'Meals', 75, 1, 'medium', 0.8, 'sf-4', 'Aromatic mixed veg biriyani with raita.'],
  ['Chicken Thokku Biriyani', 'Meals', 110, 0, 'hot', 1.05, 'sf-4', 'Rich spiced chicken thokku served over biriyani.'],
  ['Naan Pannir', 'Meals', 90, 1, 'mild', 1.2, 'ex2-4', 'Soft butter naan paired with creamy paneer masala.'],
  ['Naan Butter Chicken', 'Meals', 110, 0, 'mild', 1.3, 'ex2-4', 'Soft naan served with rich butter chicken gravy.'],
  // Sandwiches & Bread Omlet
  ['Bread Omlet', 'Sandwiches', 50, 0, 'medium', 0.75, 'ex1-8', 'Classic toasted bread omelette.'],
  ['Chicken Bread Omlet', 'Sandwiches', 80, 0, 'hot', 0.95, 'ex1-8', 'Toasted bread omelette stuffed with spiced chicken.'],
  ['Veg Sandwich', 'Sandwiches', 50, 1, 'mild', 0.7, 'zc-3', 'Crisp toasted vegetable and mint chutney sandwich.'],
  ['Egg Sandwich', 'Sandwiches', 65, 0, 'mild', 0.8, 'zc-4', 'Toasted sandwich with spiced boiled egg and mayo.'],
  ['Sweetcorn Sandwich', 'Sandwiches', 60, 1, 'mild', 0.75, 'zc-3', 'Creamy sweetcorn and pepper toasted sandwich.'],
  ['Chocolate Sandwich', 'Sandwiches', 60, 1, 'none', 0.7, 'zc-6', 'Warm grilled dark chocolate melted sandwich.'],
  ['Chicken Sandwich', 'Sandwiches', 80, 0, 'medium', 0.95, 'zc-4', 'Grilled spiced chicken club-style sandwich.'],
  ['Cheese Corn Sandwich', 'Sandwiches', 70, 1, 'mild', 0.8, 'zc-3', 'Melted mozzarella and sweetcorn toasted sandwich.'],
  ['Omlet Sandwich', 'Sandwiches', 65, 0, 'medium', 0.8, 'ex1-8', 'Fluffy masala omelette tucked in grilled toast.'],
  ['Masala Egg Sandwich', 'Sandwiches', 70, 0, 'hot', 0.85, 'zc-4', 'Spicy onion-tomato masala egg grilled sandwich.'],
  ['Club Sandwich', 'Sandwiches', 80, 1, 'mild', 0.95, 'zc-3', 'Triple-decker toasted veggie club sandwich.'],
  ['Bombay Sandwich', 'Sandwiches', 60, 1, 'medium', 0.8, 'ct-7', 'Mumbai-style potato, beetroot and green chutney grill.'],
  ['Cucumber Sandwich', 'Sandwiches', 50, 1, 'none', 0.65, 'zc-3', 'Cool crisp cucumber and butter sandwich.'],
  // Chaat & Cold Drinks
  ['Bhel Poori', 'Chaat', 40, 1, 'medium', 0.55, 'ct-2', 'Tangy puffed-rice bhel poori with sev.'],
  ['Masal Poori', 'Chaat', 40, 1, 'hot', 0.6, 'ct-5', 'Hot peas-gravy masal poori.'],
  ['Badam Milk', 'Cold Drinks', 40, 1, 'none', 0.4, 'ccd-1', 'Chilled saffron-almond badam milk.'],
  ['Rose Milk', 'Cold Drinks', 40, 1, 'none', 0.4, 'ex2-7', 'Sweet chilled rose milk.'],
  ['Butter Milk', 'Cold Drinks', 25, 1, 'none', 0.35, 'ccd-1', 'Spiced curry-leaf and ginger neermor buttermilk.'],
  ['Lassi', 'Cold Drinks', 45, 1, 'none', 0.45, 'ccd-1', 'Thick churned sweet Punjabi lassi.'],
  ['Salt Lemon Soda', 'Cold Drinks', 35, 1, 'none', 0.4, 'ex1-4', 'Fizzy chilled salted fresh lime soda.'],
  ['Sweet Lemon Soda', 'Cold Drinks', 35, 1, 'none', 0.4, 'ex1-4', 'Fizzy chilled sweet fresh lime soda.'],
  ['Strawberry Cold Tea', 'Cold Drinks', 50, 1, 'none', 0.45, 'ex2-7', 'Iced berry-infused strawberry cold tea.'],
  ['Mango Cold Tea', 'Cold Drinks', 50, 1, 'none', 0.45, 'zc-5', 'Chilled mango iced tea.'],
  ['Lychee Cold Tea', 'Cold Drinks', 50, 1, 'none', 0.45, 'ccd-8', 'Sweet fragrant lychee iced tea.'],
  ['Lemon Cold Tea', 'Cold Drinks', 45, 1, 'none', 0.45, 'ccd-8', 'Crisp chilled lemon iced tea.'],
  ['Cold Coffee', 'Cold Drinks', 55, 1, 'none', 0.5, 'ccd-1', 'Frothy blended CCD-style cold coffee.'],
  // Hot Teas, Coffee & Milk (each individual!)
  ['Black Tea', 'Tea', 15, 1, 'none', 0.35, 'ex1-1', 'Brisk plain black tea served hot.'],
  ['Lemon Tea', 'Tea', 15, 1, 'none', 0.35, 'ex1-1', 'Hot refreshing lemon tea.'],
  ['Green Tea', 'Tea', 20, 1, 'none', 0.35, 'ex1-1', 'Light soothing hot green tea.'],
  ['Ginger Tea', 'Tea', 20, 1, 'mild', 0.4, 'ex1-1', 'Hot crushed-ginger milk tea.'],
  ['Ginger Lemon Tea', 'Tea', 20, 1, 'mild', 0.4, 'ex1-1', 'Soothing ginger and fresh lemon tea.'],
  ['Cardamom Tea', 'Tea', 25, 1, 'none', 0.4, 'ex1-1', 'Aromatic elakkai milk tea.'],
  ['Pepper Mint Tea', 'Tea', 25, 1, 'none', 0.4, 'ex1-1', 'Cooling herbal peppermint infusion tea.'],
  ['Masala Tea', 'Tea', 20, 1, 'mild', 0.4, 'ex1-1', 'Hot spiced campus masala tea.'],
  ['Chocolate Tea', 'Tea', 25, 1, 'none', 0.4, 'ex1-1', 'Warm cocoa-dusted milk tea.'],
  ['Hibiscus Tea', 'Tea', 25, 1, 'none', 0.4, 'ex1-1', 'Ruby floral caffeine-free hibiscus tea.'],
  ['Palm Tea', 'Tea', 25, 1, 'none', 0.4, 'ex1-1', 'Karupatti palm-jaggery brewed milk tea.'],
  ['Palm Black Tea', 'Tea', 20, 1, 'none', 0.35, 'ex1-1', 'Black tea sweetened with pure palm jaggery.'],
  ['Ginger Lemon Honey Green Tea', 'Tea', 30, 1, 'none', 0.4, 'ex1-1', 'Immunity blend green tea with honey.'],
  ['Jaggery Tea', 'Tea', 20, 1, 'none', 0.4, 'ex1-1', 'Natural jaggery sweetened milk tea.'],
  ['Black Coffee', 'Coffee', 20, 1, 'none', 0.35, 'zc-1', 'Strong plain black coffee.'],
  ['Palm Coffee', 'Coffee', 25, 1, 'none', 0.4, 'sf-8', 'Traditional karupatti palm-jaggery coffee.'],
  ['Sukkumalli Coffee', 'Coffee', 25, 1, 'mild', 0.4, 'sf-8', 'Dry-ginger and coriander herbal sukkumalli coffee.'],
  ['Boost', 'Coffee', 35, 1, 'none', 0.4, 'zc-2', 'Hot chocolate-malt Boost energy milk.'],
  ['Jaggery Coffee', 'Coffee', 25, 1, 'none', 0.4, 'sf-8', 'Hot milk coffee sweetened with jaggery.'],
  ['Horlicks', 'Coffee', 35, 1, 'none', 0.4, 'zc-2', 'Warm creamy malted Horlicks drink.'],
  ['Ragimalt', 'Hot Milk', 30, 1, 'none', 0.45, 'zc-2', 'Warm nutritious finger-millet ragi malt.'],
  ['Hot Milk', 'Hot Milk', 20, 1, 'none', 0.35, 'sf-8', 'Steaming fresh hot milk.'],
  ['Palm Milk', 'Hot Milk', 25, 1, 'none', 0.4, 'sf-8', 'Hot milk sweetened with karupatti palm jaggery.'],
  ['Jaggery Milk', 'Hot Milk', 25, 1, 'none', 0.4, 'sf-8', 'Hot milk sweetened with natural jaggery.'],
  ['Turmeric Milk', 'Hot Milk', 30, 1, 'mild', 0.4, 'sf-8', 'Soothing golden turmeric milk.'],
  ['Pepper Milk', 'Hot Milk', 30, 1, 'mild', 0.4, 'sf-8', 'Warming crushed black-pepper spiced milk.'],
  ['Palm Sukku Milk', 'Hot Milk', 30, 1, 'mild', 0.4, 'sf-8', 'Hot milk infused with dry ginger and palm jaggery.'],
];

const SF_ITEMS: CompactDish[] = [
  ['Filter Coffee', 'Coffee', 25, 1, 'none', 0.4, 'sf-8', 'Brass-tumbler Kumbakonam filter coffee.'],
  ['Tomato Rice', 'Variety Rice', 60, 1, 'mild', 0.6, 'ex2-5', 'Spiced South Indian thakkali sadam with appalam.'],
  ['Lemon Rice', 'Variety Rice', 60, 1, 'mild', 0.55, 'ex2-5', 'Zesty turmeric-peanut lemon rice.'],
  ['Curd Rice', 'Variety Rice', 60, 1, 'none', 0.5, 'ex2-5', 'Cool tempered curd rice with pickle.'],
  ['Sambar Rice', 'Variety Rice', 60, 1, 'mild', 0.6, 'ex2-5', 'Hot comforting tiffin sambar sadam.'],
  ['Veg Fried Rice', 'Fried Rice', 80, 1, 'mild', 1.0, 'ex2-1', 'Wok-tossed vegetable fried rice served hot.'],
  ['Egg Fried Rice', 'Fried Rice', 95, 0, 'medium', 1.1, 'ex2-1', 'Fluffy scrambled egg fried rice.'],
  ['Chicken Fried Rice', 'Fried Rice', 115, 0, 'medium', 1.2, 'ex2-1', 'Loaded wok-seared chicken fried rice.'],
  ['Veg Noodles', 'Noodles', 80, 1, 'medium', 1.0, 'ex2-2', 'Stir-fried street-style veg hakka noodles.'],
  ['Egg Noodles', 'Noodles', 95, 0, 'medium', 1.1, 'ex2-2', 'Hot scrambled egg hakka noodles.'],
  ['Chicken Noodles', 'Noodles', 115, 0, 'hot', 1.2, 'ex2-2', 'Sizzling wok-tossed chicken noodles.'],
  ['Pani Puri', 'Chaat', 40, 1, 'hot', 0.55, 'ct-1', 'Crisp evening puris with mint and tamarind pani.'],
  ['Bhel Puri', 'Chaat', 45, 1, 'medium', 0.55, 'ct-2', 'Tangy puffed-rice bhel puri topped with sev.'],
  ['Masal Puri', 'Chaat', 45, 1, 'hot', 0.65, 'ct-5', 'Hot spiced peas gravy masal puri.'],
];

export const SEED_MENU_ITEMS: SeedMenuItem[] = [
  ...buildOutletItems('outlet-zc', 'zc', ZC_ITEMS),
  ...buildOutletItems('outlet-ct', 'ct', CT_ITEMS),
  ...buildOutletItems('outlet-ccd', 'ccd', CCD_ITEMS),
  ...buildOutletItems('outlet-sf', 'sf', SF_ITEMS),
];
