// Northern Thai Food Action Cards (8 cards: 4 Pranks, 4 Buffs) with inline SVG art
// Adapted from Bank848/phakpuenban-game (acts.js & rules.js)

export const MAX_ACTS = 3;

export const ACT_CARDS = {
  laab: {
    id: 'laab',
    name: 'ลาบดิบ',
    kind: 'prank',
    target: 'other',
    text: 'เพื่อนอาหารเป็นพิษ ทอยครั้งหน้า -2 แต้ม',
    fact: 'เนื้อดิบมีเชื้อโรคและพยาธิ ปรุงลาบให้สุกก่อนกินทุกครั้ง',
  },
  khaep: {
    id: 'khaep',
    name: 'แคบหมูถุงใหญ่',
    kind: 'prank',
    target: 'other',
    text: 'เพื่อนตัวหนัก ถอยหลัง 3 ช่อง (ตกช่องพิเศษทำงานด้วย!)',
    fact: 'แคบหมูมีไขมันและโซเดียมสูง ควรกินแต่น้อยคู่กับผัก',
  },
  kad: {
    id: 'kad',
    name: 'แอ่วกาดเช้า',
    kind: 'prank',
    target: 'other',
    text: 'หยิบการ์ดผักของเพื่อนมา 1 ใบ',
    fact: 'กาดคือตลาด ควรกินผักผลไม้ให้ได้วันละ 400 กรัม',
  },
  samrap: {
    id: 'samrap',
    name: 'สลับสำรับ',
    kind: 'prank',
    target: 'other',
    text: 'สลับตำแหน่งกระดานกับเพื่อน!',
    fact: 'กินอาหารให้หลากหลายครบ 5 หมู่ ร่างกายจะได้สารอาหารครบถ้วน',
  },
  kaengkhae: {
    id: 'kaengkhae',
    name: 'แกงแค',
    kind: 'buff',
    target: 'any',
    text: 'รักษาอาการป่วยทั้งหมดให้หายทันที!',
    fact: 'แกงแครวมผักพื้นบ้านหลายชนิดในหม้อเดียว ได้ทั้งใยอาหารและวิตามิน',
  },
  namphrik: {
    id: 'namphrik',
    name: 'น้ำพริกหนุ่มผักนึ่ง',
    kind: 'buff',
    target: 'self',
    text: 'เกราะกันการ์ดแกล้งได้ 1 ครั้ง',
    fact: 'ผักหลากสีมีวิตามินที่ช่วยให้ภูมิคุ้มกันทำงานได้ดี',
  },
  khaonueng: {
    id: 'khaonueng',
    name: 'ข้าวนึ่ง',
    kind: 'buff',
    target: 'any',
    text: 'ทอยลูกเต๋าครั้งหน้า +2 แต้ม',
    fact: 'คนเหนือเรียกข้าวเหนียวว่าข้าวนึ่ง เป็นคาร์โบไฮเดรตให้พลังงาน',
  },
  khantok: {
    id: 'khantok',
    name: 'ล้อมวงขันโตก',
    kind: 'buff',
    target: 'other',
    text: 'เรากับเพื่อนได้การ์ดผักเพิ่มคนละ 1 ใบ',
    fact: 'ขันโตกมีกับข้าวหลายอย่างในวงเดียว จึงได้สารอาหารหลากหลาย',
  },
};

export const ACT_IDS = Object.keys(ACT_CARDS);

const steam = '<g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"><path d="M78 58c-8-10 8-16 0-28M100 52c-8-10 8-16 0-28M122 58c-8-10 8-16 0-28"/></g>';
const bowl = (c, d) => `<path d="M36 104h128c0 40-26 62-64 62s-64-22-64-62z" fill="${c}"/><path d="M42 122h116" stroke="${d}" stroke-width="7"/><path d="M74 164h52v10H74z" fill="${d}"/>`;
const leaf = (x, y, r, c = '#3f9a4b') => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0C10-14 10-32 0-44-10-32-10-14 0 0z" fill="${c}"/><path d="M0-4v-32" stroke="#1f5c2e" stroke-width="2.5"/></g>`;
const tray = (y) => `<path d="M52 ${y + 8}l-10 42h14l8-40zM148 ${y + 8}l10 42h-14l-8-40z" fill="#7d2318"/><ellipse cx="100" cy="${y + 7}" rx="82" ry="27" fill="#7d2318"/><ellipse cx="100" cy="${y}" rx="82" ry="27" fill="#c23a26"/><ellipse cx="100" cy="${y}" rx="70" ry="20" fill="#d9573a"/>`;
const dish = (x, y, c) => `<ellipse cx="${x}" cy="${y + 4}" rx="20" ry="9" fill="#2b3a67"/><ellipse cx="${x}" cy="${y}" rx="20" ry="9" fill="#fff"/><ellipse cx="${x}" cy="${y - 2}" rx="14" ry="6" fill="${c}"/>`;

const ART = {
  laab: ['#8e2f3c', `<ellipse cx="100" cy="142" rx="78" ry="26" fill="#2b3a67"/><ellipse cx="100" cy="134" rx="78" ry="26" fill="#fff"/><path d="M46 130c2-32 24-46 54-46s52 14 54 46c-14 12-94 12-108 0z" fill="#b51f2c"/><g fill="#dd4a4f"><circle cx="76" cy="112" r="8"/><circle cx="102" cy="100" r="9"/><circle cx="126" cy="114" r="8"/><circle cx="96" cy="124" r="7"/></g><g fill="#3f9a4b"><path d="M84 96l14-8 4 8zM112 118l16-4-2 10zM62 122l12-6 2 9z"/></g><g transform="translate(142 58)"><circle r="25" fill="#9bd04b"/><g stroke="#9bd04b" stroke-width="7" stroke-linecap="round"><path d="M-22-22l-8-8M22-22l8-8M-30 4h-9M30 4h9M-16 26l-6 9M16 26l6 9"/></g><circle cx="-8" cy="-3" r="4.5" fill="#1c2b24"/><circle cx="9" cy="-3" r="4.5" fill="#1c2b24"/><path d="M-9 12c5-7 13-7 18 0" fill="none" stroke="#1c2b24" stroke-width="4" stroke-linecap="round"/></g>`],
  khaep: ['#b8651b', `<path d="M48 56h104l10 116H38z" fill="#fff" opacity=".45"/><g fill="#f3c15a" stroke="#b9761d" stroke-width="4" stroke-linejoin="round"><path d="M56 160c-8-20 10-22 6-40 16-4 22 8 18 22 6 10-6 22-24 18z"/><path d="M92 166c-12-14 2-24-4-42 18-8 28 6 22 20 8 12-2 24-18 22z"/><path d="M126 162c-8-16 6-20 2-38 16-4 24 8 18 22 8 12-6 22-20 16z"/><path d="M70 116c-10-14 6-22 2-38 18-4 24 10 18 22 6 12-8 20-20 16z"/><path d="M108 114c-10-14 6-22 2-36 18-6 26 8 18 22 6 10-8 18-20 14z"/></g><path d="M48 56h104l10 116H38z" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M58 56c12-22 72-22 84 0z" fill="#c23a26"/><path d="M76 34l24 18 24-18" fill="none" stroke="#c23a26" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`],
  kad: ['#6a4a9c', `${leaf(66, 100, -26)}${leaf(84, 96, -8, '#6bbb4a')}${leaf(104, 96, 8)}${leaf(124, 100, 26, '#6bbb4a')}<path d="M146 98c12-16 10-34 0-46-6 14-10 30 0 46z" fill="#d13a3a"/><path d="M40 92h120l-14 78H54z" fill="#c8944a"/><g stroke="#8a5a24" stroke-width="5"><path d="M44 112h112M48 132h104M52 152h96"/><path d="M70 92l6 78M100 92v78M130 92l-6 78"/></g><path d="M34 86h132v14H34z" fill="#a8712f"/><path d="M168 34c-20 0-32 14-40 34l14 8 6-10 2 14 11-2 0-14 7 11 10-6c4-14 4-26-10-35z" fill="#f2c39b"/><path d="M160 26h34v26h-24z" fill="#2b3a67"/>`],
  samrap: ['#1f6f86', `<g transform="translate(-22 -8) scale(.74)">${tray(74)}${dish(76, 66, '#d13a3a')}${dish(124, 68, '#3f9a4b')}</g><g transform="translate(74 62) scale(.74)">${tray(74)}${dish(76, 66, '#f0b429')}${dish(124, 68, '#8a5a24')}</g><g fill="none" stroke="#ffd91f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M134 34c26 4 34 20 34 42M156 64l12 14 14-12"/><path d="M66 168c-26-4-34-20-34-42M44 138l-12-14-14 12"/></g>`],
  kaengkhae: ['#2f7d4f', `${steam}${leaf(72, 106, -34)}${leaf(92, 102, -10, '#6bbb4a')}${leaf(114, 102, 14)}${leaf(132, 108, 38, '#6bbb4a')}<ellipse cx="100" cy="104" rx="64" ry="15" fill="#c9691f"/><g fill="#3f9a4b"><ellipse cx="78" cy="103" rx="12" ry="5"/><ellipse cx="118" cy="106" rx="13" ry="5"/></g><circle cx="98" cy="101" r="5" fill="#d13a3a"/>${bowl('#2b3a67', '#f0b429')}`],
  namphrik: ['#4b7f2a', `<ellipse cx="100" cy="146" rx="84" ry="28" fill="#8a5a24"/><ellipse cx="100" cy="138" rx="84" ry="28" fill="#c8944a"/>${leaf(44, 138, -30)}${leaf(60, 132, -8, '#6bbb4a')}<g fill="#f08a24"><rect x="134" y="92" width="11" height="42" rx="5" transform="rotate(16 140 112)"/><rect x="150" y="98" width="11" height="40" rx="5" transform="rotate(26 156 118)"/></g><path d="M66 108h68c0 26-12 40-34 40s-34-14-34-40z" fill="#5a4632"/><ellipse cx="100" cy="108" rx="34" ry="11" fill="#a9c94f"/><path d="M88 106l10 4M104 103l9 5" stroke="#5f8a24" stroke-width="4" stroke-linecap="round"/><path d="M100 22l32 11c0 28-10 42-32 52-22-10-32-24-32-52z" fill="#ffd91f" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M86 50l10 11 19-22" fill="none" stroke="#1d4a39" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`],
  khaonueng: ['#c98a12', `${steam}<path d="M58 98c4-28 24-36 42-36s38 8 42 36z" fill="#fff"/><g fill="#e6e2cf"><ellipse cx="84" cy="82" rx="6" ry="3.5"/><ellipse cx="106" cy="76" rx="6" ry="3.5"/><ellipse cx="120" cy="88" rx="6" ry="3.5"/></g><path d="M50 96h100l-8 66c-20 10-64 10-84 0z" fill="#d9a552"/><g fill="none" stroke="#8a5a24" stroke-width="4"><path d="M52 112l24 50M70 98l34 70M96 98l32 66M122 98l20 44M148 112l-24 50M130 98l-34 70M104 98l-32 66M78 98l-20 44"/></g><path d="M46 90h108v14H46z" fill="#a8712f"/><path d="M62 164h76l8 14H54z" fill="#8a5a24"/>`],
  khantok: ['#a33a5a', `${tray(118)}${dish(62, 112, '#d13a3a')}${dish(138, 112, '#3f9a4b')}${dish(100, 102, '#f0b429')}${dish(100, 126, '#c9691f')}<g><circle cx="52" cy="50" r="20" fill="#f2c39b"/><path d="M32 48c0-28 40-28 40 0-10-8-30-8-40 0z" fill="#1c2b24"/><path d="M28 92c0-28 48-28 48 0z" fill="#2b3a67"/><circle cx="148" cy="50" r="20" fill="#e3ab7f"/><path d="M128 48c0-28 40-28 40 0-10-8-30-8-40 0z" fill="#1c2b24"/><circle cx="148" cy="24" r="9" fill="#1c2b24"/><path d="M124 92c0-28 48-28 48 0z" fill="#ffd91f"/></g>`],
};

export const ACT_IMAGES = Object.fromEntries(
  Object.entries(ART).map(([id, [bg, svg]]) => [
    id,
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${bg}"/><g fill="#fff" opacity=".1"><path d="M0 0h50L0 50zM200 0v50L150 0zM0 200v-50l50 50zM200 200h-50l50-50z"/><path d="M100 10l90 90-90 90-90-90z"/></g>${svg}</svg>`
    )}`,
  ])
);
