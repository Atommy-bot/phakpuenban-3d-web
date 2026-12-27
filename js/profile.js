// Persistent Player Profile: Banked Points, 11 Unlockable Skins (Char + Dice), & Character Customizer

const STORAGE_KEY = 'phak3d_profile_v1';

export const BODY_STYLES = [
  { id: 'chibi', name: '🧸 จิบิฟิกเกอร์' },
  { id: 'hero', name: '🧍 สไตล์ฮีโร่' },
  { id: 'mascot', name: '🐻 มาสคอตกลม' },
  { id: 'mecha', name: '🤖 หุ่นยนต์จิ๋ว' },
];

export const SKIN_TONES = [
  { id: 'cream', name: 'ครีมอ่อน', hex: '#ffe2c2' },
  { id: 'peach', name: 'ขาวอมชมพู', hex: '#ffd1bd' },
  { id: 'honey', name: 'น้ำผึ้ง', hex: '#e8b482' },
  { id: 'tan', name: 'ผิวแทน', hex: '#c78c56' },
  { id: 'cocoa', name: 'น้ำตาลเข้ม', hex: '#8c5832' },
  { id: 'mint', name: 'มิ้นต์แฟนตาซี', hex: '#b7f5d2' },
  { id: 'sky', name: 'ฟ้าพาสเทล', hex: '#bae6fd' },
  { id: 'lavender', name: 'ม่วงลาเวนเดอร์', hex: '#e9d5ff' },
];

export const HAIR_COLORS = [
  { id: 'espresso', name: 'ดำน้ำตาล', hex: '#2c1e16' },
  { id: 'chestnut', name: 'น้ำตาลอุ่น', hex: '#6b3e26' },
  { id: 'blonde', name: 'บลอนด์ทอง', hex: '#eab308' },
  { id: 'berry', name: 'แดงเบอร์รี่', hex: '#be123c' },
  { id: 'sakura', name: 'ชมพูพาสเทล', hex: '#f472b6' },
  { id: 'ice', name: 'ฟ้าไอซ์บลู', hex: '#38bdf8' },
  { id: 'matcha', name: 'เขียวมัทฉะ', hex: '#22c55e' },
  { id: 'silver', name: 'ขาวเงิน', hex: '#e2e8f0' },
];

export const OUTFIT_COLORS = [
  { id: 'emerald', name: 'เขียวมรกต', hex: '#2e8b57' },
  { id: 'coral', name: 'แดงคอรัล', hex: '#dc4a3a' },
  { id: 'sky', name: 'ฟ้าน้ำทะเล', hex: '#2563eb' },
  { id: 'plum', name: 'ม่วงพลัม', hex: '#9333ea' },
  { id: 'sunflower', name: 'เหลืองทานตะวัน', hex: '#e69b00' },
  { id: 'sakura', name: 'ชมพูซากุระ', hex: '#ec4899' },
  { id: 'charcoal', name: 'เทาเข้มเท่', hex: '#374151' },
  { id: 'teal', name: 'เขียวน้ำทะเล', hex: '#0d9488' },
  { id: 'cream', name: 'ครีมมินิมอล', hex: '#f5efe2' },
  { id: 'indigo', name: 'น้ำเงินกรมท่า', hex: '#1e3a8a' },
];

export const ACCENT_COLORS = [
  { id: 'gold', name: 'ทองสว่าง', hex: '#f59e0b' },
  { id: 'cream', name: 'ขาวครีม', hex: '#fff7e6' },
  { id: 'crimson', name: 'แดงทับทิม', hex: '#e11d48' },
  { id: 'cyan', name: 'ฟ้านีออน', hex: '#06b6d4' },
  { id: 'lime', name: 'เขียวสดใส', hex: '#4ade80' },
  { id: 'violet', name: 'ม่วงสด', hex: '#a855f7' },
  { id: 'rose', name: 'ชมพูอ่อน', hex: '#fda4af' },
  { id: 'slate', name: 'ดำกราไฟต์', hex: '#1e293b' },
];

export const OUTFIT_STYLES = [
  { id: 'adventurer', name: '🌿 นักผจญภัย' },
  { id: 'hoodie', name: '🧥 ฮู้ดสตรีท' },
  { id: 'lanna', name: '🪷 พื้นเมืองล้านนา' },
  { id: 'overalls', name: '🧑‍🌾 เอี๊ยมชาวสวน' },
  { id: 'cape', name: '🛡️ อัศวินผ้าคลุม' },
  { id: 'dress', name: '👗 กระโปรงระบาย' },
];

export const HAIR_STYLES = [
  { id: 'sprout', name: '🌱 ยอดผัก' },
  { id: 'bob', name: '💇 ผมบ๊อบหน้าม้า' },
  { id: 'spiky', name: '⚡ ผมตั้งอนิเมะ' },
  { id: 'bun', name: '🍡 มวยผมล้านนา' },
  { id: 'twintails', name: '🎀 ผมแกละคู่' },
  { id: 'wavy', name: '✨ ผมยาวลอน' },
  { id: 'strawhat', name: '👒 หมวกชาวสวน' },
  { id: 'catears', name: '🐱 หูแมวเหมียว' },
  { id: 'bunnyears', name: '🐰 หูกระต่าย' },
];

export const FACE_ACCESSORIES = [
  { id: 'none', name: '🚫 ไม่มี' },
  { id: 'round_glasses', name: '👓 แว่นกลม' },
  { id: 'shades', name: '🕶️ แว่นกันแดด' },
  { id: 'scarf', name: '🧣 ผ้าพันคอ' },
  { id: 'headphones', name: '🎧 หูฟัง' },
  { id: 'bowtie', name: '🎀 โบว์ผูกคอ' },
];

export const BACK_ACCESSORIES = [
  { id: 'backpack', name: '🎒 เป้สมุนไพร' },
  { id: 'none', name: '🚫 ไม่มี' },
  { id: 'wings', name: '🪽 ปีกนางฟ้าจิ๋ว' },
  { id: 'tail', name: '🦊 หางจิ้งจอกฟู' },
  { id: 'sword', name: '🗡️ ดาบไม้ไผ่' },
  { id: 'star_orbit', name: '⭐ ดาวลอยรอบตัว' },
];

export const FACE_STYLES = [
  { id: 'happy', name: '😊 ยิ้มสดใส' },
  { id: 'uwu', name: '🥺 ตาแป๋วอ้อน' },
  { id: 'cool', name: '😎 แว่นดำเท่' },
  { id: 'silly', name: '😜 ซนแลบลิ้น' },
  { id: 'sleepy', name: '😴 ง่วงน่ารัก' },
  { id: 'fierce', name: '😠 จริงจังสู้สุด!' },
];

export const CHEEK_STYLES = [
  { id: 'normal', name: 'แก้มใสปกติ' },
  { id: 'blush', name: 'แก้มแดงเขิน' },
  { id: 'freckles', name: 'กระน่ารัก' },
  { id: 'mustache', name: 'หนวดจิ๋วคุณลุง' },
];

// 11 Unlockable Skins (6 Character Skins + 5 Dice Skins) + 2 Free Defaults = 13 total options
export const CHARACTER_SKINS = [
  {
    id: 'char_default',
    type: 'character',
    name: 'นักผจญภัยสมุนไพร',
    icon: '🌿',
    cost: 0,
    desc: 'ชุดเริ่มต้นสุดคลาสสิก ปรับแต่งสีและหน้าตาได้อิสระ',
  },
  {
    id: 'char_king',
    type: 'character',
    name: 'ราชาผักพื้นบ้าน',
    icon: '👑',
    cost: 150,
    desc: 'สวมมงกุฎทองคำเปล่งประกายพร้อมผ้าคลุมสีแดงหรู',
  },
  {
    id: 'char_wizard',
    type: 'character',
    name: 'พ่อมดล้านนา',
    icon: '🧙‍♂️',
    cost: 250,
    desc: 'หมวกพ่อมดสีม่วงทรงสูงประดับแถบดาวทอง',
  },
  {
    id: 'char_ninja',
    type: 'character',
    name: 'นินจาใบชา',
    icon: '⚔️',
    cost: 350,
    desc: 'ผ้าคาดหัวนินจาสีแดงเข้มพร้อมปลอกคอลับ',
  },
  {
    id: 'char_cyber',
    type: 'character',
    name: 'ไซบอร์กสมุนไพร',
    icon: '🤖',
    cost: 500,
    desc: 'แว่นวิเซอร์นีออนไซไฟและเกราะไหล่เรืองแสง',
  },
  {
    id: 'char_sakura',
    type: 'character',
    name: 'ชาวสวนซากุระ',
    icon: '🌸',
    cost: 650,
    desc: 'วงแหวนกลีบดอกซากุระและหมวกดอกไม้สีชมพู',
  },
  {
    id: 'char_golden',
    type: 'character',
    name: 'เทพพงไพรทองคำ',
    icon: '✨',
    cost: 900,
    desc: 'ร่างทองคำเมทัลลิกแวววาวพร้อมรัศมีเทพเจ้า!',
  },
];

export const DICE_SKINS = [
  {
    id: 'dice_default',
    type: 'dice',
    name: 'ลูกเต๋างาช้างคลาสสิก',
    icon: '🎲',
    cost: 0,
    desc: 'ลูกเต๋างาช้างขอบมนเงางาม กรอบทองอ่อน แต้ม 1 สีแดงนำโชค',
    tint: '#ffffff',
    emissive: '#000000',
    emissiveIntensity: 0,
    metalness: 0.06,
    roughness: 0.15,
  },
  {
    id: 'dice_crystal',
    type: 'dice',
    name: 'คริสตัลน้ำแข็ง',
    icon: '💎',
    cost: 200,
    desc: 'ลูกเต๋าคริสตัลสีฟ้าใสแวววาวเย็นเฉียบ',
    tint: '#7dd3fc',
    emissive: '#0284c7',
    emissiveIntensity: 0.25,
    metalness: 0.35,
    roughness: 0.12,
  },
  {
    id: 'dice_lava',
    type: 'dice',
    name: 'ลาวาเพลิงเดือด',
    icon: '🔥',
    cost: 350,
    desc: 'ลูกเต๋าสีเพลิงร้อนแรงเรืองแสงสีส้มแดง',
    tint: '#fb923c',
    emissive: '#dc2626',
    emissiveIntensity: 0.42,
    metalness: 0.2,
    roughness: 0.4,
  },
  {
    id: 'dice_gold',
    type: 'dice',
    name: 'ทองคำแท้ 24K',
    icon: '👑',
    cost: 550,
    desc: 'ลูกเต๋าทองคำเมทัลลิกสุดหรูหราสะท้อนแสง',
    tint: '#fde047',
    emissive: '#ca8a04',
    emissiveIntensity: 0.22,
    metalness: 0.72,
    roughness: 0.18,
  },
  {
    id: 'dice_galaxy',
    type: 'dice',
    name: 'กาแล็กซี่นีออน',
    icon: '🌌',
    cost: 750,
    desc: 'ลูกเต๋าอวกาศสีม่วงนีออนเรืองแสงลึกลับ',
    tint: '#c084fc',
    emissive: '#7e22ce',
    emissiveIntensity: 0.48,
    metalness: 0.45,
    roughness: 0.2,
  },
  {
    id: 'dice_pastel',
    type: 'dice',
    name: 'พาสเทลสีรุ้ง',
    icon: '🌈',
    cost: 1000,
    desc: 'ลูกเต๋าสีพาสเทลสดใสแต่ละหน้าไม่ซ้ำสี!',
    rainbow: true,
    metalness: 0.15,
    roughness: 0.25,
  },
];

export const ALL_SKINS = [...CHARACTER_SKINS, ...DICE_SKINS];

const DEFAULT_PROFILE = {
  points: 0,
  unlockedSkins: ['char_default', 'dice_default'],
  equippedCharSkin: 'char_default',
  equippedDiceSkin: 'dice_default',
  avatar: {
    bodyStyle: 'chibi',
    skinTone: '#ffe2c2',
    hairColor: '#2c1e16',
    outfitColor: '#2e8b57',
    accentColor: '#f59e0b',
    outfitStyle: 'adventurer',
    hairStyle: 'sprout',
    faceAccessory: 'none',
    backAccessory: 'backpack',
    faceStyle: 'happy',
    cheekStyle: 'blush',
    useCustomFace: false,
    customFaceData: '',
  },
};

class ProfileManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_PROFILE);
      const parsed = JSON.parse(raw);
      return {
        points: Number(parsed.points) || 0,
        unlockedSkins: Array.from(new Set(['char_default', 'dice_default', ...(parsed.unlockedSkins || [])])),
        equippedCharSkin: parsed.equippedCharSkin || 'char_default',
        equippedDiceSkin: parsed.equippedDiceSkin || 'dice_default',
        avatar: { ...DEFAULT_PROFILE.avatar, ...(parsed.avatar || {}) },
      };
    } catch {
      return structuredClone(DEFAULT_PROFILE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  addPoints(amount) {
    if (amount <= 0) return;
    this.data.points += Math.round(amount);
    this.save();
  }

  isUnlocked(skinId) {
    return this.data.unlockedSkins.includes(skinId);
  }

  buyOrEquip(skinId) {
    const skin = ALL_SKINS.find((s) => s.id === skinId);
    if (!skin) return { ok: false, msg: 'ไม่พบสกินนี้' };

    if (!this.isUnlocked(skinId)) {
      if (this.data.points < skin.cost) {
        return { ok: false, msg: `แต้มไม่พอ! ต้องการ ${skin.cost} แต้ม (มี ${this.data.points})` };
      }
      this.data.points -= skin.cost;
      this.data.unlockedSkins.push(skinId);
    }

    if (skin.type === 'character') {
      this.data.equippedCharSkin = skinId;
    } else {
      this.data.equippedDiceSkin = skinId;
    }
    this.save();
    return { ok: true, skin };
  }

  updateAvatar(patch) {
    this.data.avatar = { ...this.data.avatar, ...patch };
    this.save();
  }

  getDiceSkinDef() {
    return DICE_SKINS.find((s) => s.id === this.data.equippedDiceSkin) || DICE_SKINS[0];
  }
}

export const profileManager = new ProfileManager();
