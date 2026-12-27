export const GRID_SIZE = 3;
export const DEFAULT_MAX_TILES = 64;
export const TILE_COUNT_PRESETS = [32, 64, 96, 128, 160];

export const PLAYER_COLORS = ['#2e8b57', '#dc4a3a', '#2563eb', '#9333ea', '#ea580c', '#0d9488'];

export const SCORE_VALUES = Object.freeze({
  CURE_AILMENT: 100,
  KEEP_HAND_NO_CHANGE: 100,
  PLAY_FOOD_CARD: 50,
  FINISH_RANK_BONUS: [300, 220, 150, 100, 75, 50],
});

export const TileEffectType = Object.freeze({
  None: 'None',
  FoodPoisonMinus2: 'FoodPoisonMinus2',
  CapMoveToOne: 'CapMoveToOne',
  RequireOddRoll: 'RequireOddRoll',
  RequireEvenRoll: 'RequireEvenRoll',
  MoveBack5IfUncured: 'MoveBack5IfUncured',
  AllergyBlockCard: 'AllergyBlockCard',
  MoveForward3: 'MoveForward3',
  Draw1Card: 'Draw1Card',
  Look3Pick1Card: 'Look3Pick1Card',
  SkipOneTurn: 'SkipOneTurn',
  RollAgain: 'RollAgain',
});

export const FloorEffectType = Object.freeze({
  None: 'None',
  DoubleEffect: 'DoubleEffect',
  InvertGoodToBad: 'InvertGoodToBad',
});

export const CureType = Object.freeze({
  None: 'None',
  CureFoodPoison: 'CureFoodPoison',
  CureSkipTurn: 'CureSkipTurn',
  CureFever: 'CureFever',
  CureAllergy: 'CureAllergy',
  CureAnemia: 'CureAnemia',
  CureBack5: 'CureBack5',
});

export const START_TILE_DEF = {
  id: 'start',
  name: 'Start (จุดเริ่มต้น)',
  texture: 'assets/tiles/start.png',
  effectType: TileEffectType.None,
  description: 'จุดเริ่มต้นการเดินทาง',
  isStart: true,
};

export const GOAL_TILE_DEF = {
  id: 'goal',
  name: 'GOAL (เส้นชัย)',
  texture: 'assets/tiles/goal.png',
  effectType: TileEffectType.None,
  description: 'ตกช่องนี้พอดีเพื่อเข้าเส้นชัย!',
  isGoal: true,
};

// Base tile catalog — weighted heavily toward special ability tiles (~74% special / ~26% dot tiles!)
export const NORMAL_TILE_DEFS = [
  {
    id: 'foot1',
    name: 'ช่องทางเดินปกติ',
    texture: 'assets/tiles/foot1.png?v=2',
    effectType: TileEffectType.None,
    description: 'ช่องทางเดินปกติ ไม่มีเอฟเฟกต์พิเศษ',
  },
  {
    id: 'foot2',
    name: 'ช่องทางเดินปกติ',
    texture: 'assets/tiles/foot2.png?v=2',
    effectType: TileEffectType.None,
    description: 'ช่องทางเดินปกติ ไม่มีเอฟเฟกต์พิเศษ',
  },
];

export const SPECIAL_TILE_DEFS = [
  {
    id: 'allergy_1',
    name: 'ภูมิแพ้กำเริบ',
    texture: 'assets/tiles/allergy_1.jpg',
    effectType: TileEffectType.AllergyBlockCard,
    description: 'ห้ามใช้การ์ดอื่นทุกใบจนกว่าจะใช้ "ผักหวานป่า" (ยังจั่วการ์ดได้!)',
    weight: 2,
  },
  {
    id: 'allergy_2',
    name: 'ภูมิแพ้',
    texture: 'assets/tiles/allergy_2.png',
    effectType: TileEffectType.AllergyBlockCard,
    description: 'ห้ามใช้การ์ดอื่นทุกใบจนกว่าจะใช้ "ผักหวานป่า" (ยังจั่วการ์ดได้!)',
    weight: 2,
  },
  {
    id: 'allergy_3',
    name: 'ภูมิแพ้',
    texture: 'assets/tiles/allergy_3.png',
    effectType: TileEffectType.AllergyBlockCard,
    description: 'ห้ามใช้การ์ดอื่นทุกใบจนกว่าจะใช้ "ผักหวานป่า" (ยังจั่วการ์ดได้!)',
    weight: 1,
  },
  {
    id: 'back5_eye',
    name: 'ตาจ้า!',
    texture: 'assets/tiles/back5_eye.jpg',
    effectType: TileEffectType.MoveBack5IfUncured,
    description: 'หากไม่ใช้ "ผักแค" แก้ทันที เดินถอยหลัง 5 ช่อง',
    weight: 2,
  },
  {
    id: 'back5_cramp',
    name: 'จุกเสียด!',
    texture: 'assets/tiles/back5_cramp.png',
    effectType: TileEffectType.MoveBack5IfUncured,
    description: 'หากไม่ใช้ "ผักแค" แก้ทันที เดินถอยหลัง 5 ช่อง',
    weight: 2,
  },
  {
    id: 'draw_1',
    name: 'สตรอว์เบอร์รีสะเมิง',
    texture: 'assets/tiles/draw_1.jpg',
    effectType: TileEffectType.Draw1Card,
    description: 'จั่วการ์ดเพิ่ม 1 ใบ (ไม่เปลี่ยนการ์ดได้ +100 แต้ม!)',
    weight: 3,
  },
  {
    id: 'draw_2',
    name: 'สตรอว์เบอร์รีสะเมิง',
    texture: 'assets/tiles/draw_2.jpg',
    effectType: TileEffectType.Draw1Card,
    description: 'จั่วการ์ดเพิ่ม 1 ใบ (ไม่เปลี่ยนการ์ดได้ +100 แต้ม!)',
    weight: 2,
  },
  {
    id: 'fever_1',
    name: 'ไอ / เสมหะ',
    texture: 'assets/tiles/fever_1.jpg',
    effectType: TileEffectType.CapMoveToOne,
    description: 'ทอยได้เท่าไหร่ เดินได้แค่ 1 ช่อง (แก้ด้วย "ผักฮอบแฮบ")',
    weight: 2,
  },
  {
    id: 'fever_2',
    name: 'หายใจไม่ค่อยออก',
    texture: 'assets/tiles/fever_2.png',
    effectType: TileEffectType.CapMoveToOne,
    description: 'ทอยได้เท่าไหร่ เดินได้แค่ 1 ช่อง (แก้ด้วย "ผักฮอบแฮบ")',
    weight: 2,
  },
  {
    id: 'fever_3',
    name: 'ไข้หวัดถามหา',
    texture: 'assets/tiles/skip_fat.png',
    effectType: TileEffectType.CapMoveToOne,
    description: 'ทอยได้เท่าไหร่ เดินได้แค่ 1 ช่อง (แก้ด้วย "ผักฮอบแฮบ")',
    weight: 2,
  },
  {
    id: 'foodpoison_1',
    name: 'อาหารเป็นพิษ',
    texture: 'assets/tiles/foodpoison_1.jpg',
    effectType: TileEffectType.FoodPoisonMinus2,
    description: 'ทอยเต๋าครั้งต่อไป -2 แต้ม (แก้ด้วย "ผักเฮือด")',
    weight: 2,
  },
  {
    id: 'foodpoison_2',
    name: 'ท้องร่วง',
    texture: 'assets/tiles/foodpoison_2.png',
    effectType: TileEffectType.FoodPoisonMinus2,
    description: 'ทอยเต๋าครั้งต่อไป -2 แต้ม (แก้ด้วย "ผักเฮือด")',
    weight: 2,
  },
  {
    id: 'foodpoison_3',
    name: 'ท้องเสีย',
    texture: 'assets/tiles/foodpoison_3.png',
    effectType: TileEffectType.FoodPoisonMinus2,
    description: 'ทอยเต๋าครั้งต่อไป -2 แต้ม (แก้ด้วย "ผักเฮือด")',
    weight: 2,
  },
  {
    id: 'forward3_1',
    name: 'ส้มสายน้ำผึ้ง',
    texture: 'assets/tiles/forward3_1.jpg',
    effectType: TileEffectType.MoveForward3,
    description: 'เดินหน้าเพิ่ม 3 ช่องทันที!',
    weight: 3,
  },
  {
    id: 'forward3_2',
    name: 'ส้มสายน้ำผึ้ง',
    texture: 'assets/tiles/forward3_2.jpg',
    effectType: TileEffectType.MoveForward3,
    description: 'เดินหน้าเพิ่ม 3 ช่องทันที!',
    weight: 3,
  },
  {
    id: 'see3',
    name: 'ลูกหม่อน / มัลเบอร์รี',
    texture: 'assets/tiles/see3.jpg',
    effectType: TileEffectType.Look3Pick1Card,
    description: 'ดูการ์ด 3 ใบเลือก 1 (ไม่เปลี่ยนเลยได้ +100 แต้ม!)',
    weight: 4,
  },
  {
    id: 'skip_pressure',
    name: 'ความดันขึ้น',
    texture: 'assets/tiles/skip_pressure.jpg',
    effectType: TileEffectType.SkipOneTurn,
    description: 'หยุดเดิน 1 เทิร์น (แก้ด้วย "ผักเชียงดา" +100 แต้ม!)',
    weight: 2,
  },
  {
    id: 'skip_diabetes',
    name: 'เบาหวานกำเริบ',
    texture: 'assets/tiles/skip_diabetes.png',
    effectType: TileEffectType.SkipOneTurn,
    description: 'หยุดเดิน 1 เทิร์น (แก้ด้วย "ผักเชียงดา" +100 แต้ม!)',
    weight: 2,
  },
  {
    id: 'odd_anemia',
    name: 'โลหิตจาง',
    texture: 'assets/tiles/odd_anemia.jpg',
    effectType: TileEffectType.RequireOddRoll,
    description: 'ต้องทอยได้เลขคี่เท่านั้นถึงจะเดินได้ (แก้ด้วย "ผักกูด")',
    weight: 2,
  },
  {
    id: 'even_dizzy',
    name: 'หน้ามืดจะเป็นลม',
    texture: 'assets/tiles/even_dizzy.jpg',
    effectType: TileEffectType.RequireEvenRoll,
    description: 'ต้องทอยได้เลขคู่เท่านั้นถึงจะเดินได้ (แก้ด้วย "ผักกูด")',
    weight: 2,
  },
  {
    id: 'roll_again',
    name: 'ลิ้นจี่',
    texture: 'assets/tiles/roll_again.jpg',
    effectType: TileEffectType.RollAgain,
    description: 'ได้ทอยลูกเต๋าฟรีอีกครั้ง!',
    weight: 3,
  },
];

export const ALL_TILE_DEFS = [START_TILE_DEF, GOAL_TILE_DEF, ...NORMAL_TILE_DEFS, ...SPECIAL_TILE_DEFS];

// Compute grid half-extent needed to cleanly fit any even tile count (32..200)
export function getBoardGridRadius(tileCount) {
  if (tileCount <= 40) return 6;   // 13x13 = 169 cells
  if (tileCount <= 72) return 8;   // 17x17 = 289 cells
  if (tileCount <= 112) return 10; // 21x21 = 441 cells
  if (tileCount <= 160) return 12; // 25x25 = 625 cells
  return 14;                       // 29x29 = 841 cells
}

// Generate proportional tile quota pool for ANY even tile count: ~26% dot tiles, ~74% ability tiles!
export function buildQuotasForTileCount(tileCount) {
  const middleCount = Math.max(2, tileCount - 2);
  const normalTotal = Math.max(2, Math.round(middleCount * 0.26));
  const specialTotal = middleCount - normalTotal;

  const quotas = [
    { ...NORMAL_TILE_DEFS[0], maxCount: Math.ceil(normalTotal / 2) },
    { ...NORMAL_TILE_DEFS[1], maxCount: Math.floor(normalTotal / 2) },
  ];

  const totalWeight = SPECIAL_TILE_DEFS.reduce((acc, t) => acc + (t.weight || 1), 0);
  let assigned = 0;

  const specialQuotas = SPECIAL_TILE_DEFS.map((t) => {
    const exact = (specialTotal * (t.weight || 1)) / totalWeight;
    const count = Math.max(1, Math.floor(exact));
    assigned += count;
    return { ...t, maxCount: count, frac: exact - Math.floor(exact) };
  });

  // Distribute remainder or trim cleanly so sum matches middleCount
  if (assigned < specialTotal) {
    const sorted = [...specialQuotas].sort((a, b) => b.frac - a.frac);
    let idx = 0;
    while (assigned < specialTotal) {
      sorted[idx % sorted.length].maxCount++;
      assigned++;
      idx++;
    }
  } else if (assigned > specialTotal) {
    const sorted = [...specialQuotas].sort((a, b) => b.maxCount - a.maxCount);
    let idx = 0;
    while (assigned > specialTotal && idx < sorted.length * 3) {
      const item = sorted[idx % sorted.length];
      if (item.maxCount > 1) {
        item.maxCount--;
        assigned--;
      }
      idx++;
    }
  }

  return [...quotas, ...specialQuotas];
}

// 6 Herbal Cure Cards
export const CARD_DECK = [
  {
    id: 'pak_heaud',
    name: 'ผักเฮือด',
    image: 'assets/cards/pak_heaud.png',
    cureEffect: CureType.CureFoodPoison,
    curesLabel: 'อาหารเป็นพิษ / ท้องเสีย',
  },
  {
    id: 'pak_chiangda',
    name: 'ผักเชียงดา',
    image: 'assets/cards/pak_chiangda.png',
    cureEffect: CureType.CureSkipTurn,
    curesLabel: 'เบาหวาน / ความดัน / ข้ามเทิร์น',
  },
  {
    id: 'pak_hobhaeb',
    name: 'ผักฮอบแฮบ',
    image: 'assets/cards/pak_hobhaeb.png',
    cureEffect: CureType.CureFever,
    curesLabel: 'ไข้ / ไอ / หายใจไม่ออก',
  },
  {
    id: 'pak_khae',
    name: 'ผักแค',
    image: 'assets/cards/pak_khae.png',
    cureEffect: CureType.CureBack5,
    curesLabel: 'ตาจ้า / จุกเสียด (กันถอยหลัง 5 ช่อง)',
  },
  {
    id: 'pak_kood',
    name: 'ผักกูด',
    image: 'assets/cards/pak_kood.png',
    cureEffect: CureType.CureAnemia,
    curesLabel: 'โลหิตจาง / หน้ามืด',
  },
  {
    id: 'pak_wanpa',
    name: 'ผักหวานป่า',
    image: 'assets/cards/pak_wanpa.png',
    cureEffect: CureType.CureAllergy,
    curesLabel: 'ภูมิแพ้ (ต้องแก้ก่อนใช้การ์ดอื่น)',
  },
];

export const DICE_TEXTURES = [
  'assets/dice/dice_1.jpg',
  'assets/dice/dice_2.jpg',
  'assets/dice/dice_3.jpg',
  'assets/dice/dice_4.jpg',
  'assets/dice/dice_5.jpg',
  'assets/dice/dice_6.jpg',
];
