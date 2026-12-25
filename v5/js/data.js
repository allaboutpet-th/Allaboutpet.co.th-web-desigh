import { calm } from './calm.js';
import { HILLS } from './hills.js';
// Sample catalogue (fictional recipes, sample prices)
export const PRODUCTS = [
  { id:'chicken', brand:'aap', en:'CHICKEN & PUMPKIN', th:'ไก่ & ฟักทอง', pet:'dog', kind:'dry', color:'#F1CD7E',
    shape:{w:1,h:1.42,d:.2}, sizes:[['1.5 กก.',590],['3 กก.',1090],['7 กก.',2290]],
    bits:['drum','pumpkin','kibble'], nut:{โปรตีน:'28%',ไขมัน:'16%',ไฟเบอร์:'3.5%',ความชื้น:'10%'}, kcal:3720,
    ing:'เนื้อไก่สด 40%, ไก่อบแห้ง 18%, ฟักทอง, ข้าวกล้อง, ข้าวโอ๊ต, น้ำมันปลาแซลมอน, แครอท, วิตามินและแร่ธาตุ',
    blurb:'สูตรประจำบ้าน เนื้อไก่สดเป็นวัตถุดิบอันดับหนึ่ง ฟักทองช่วยเรื่องการย่อย กินได้ทุกวันทุกช่วงวัย' },
  { id:'salmon', brand:'aap', en:'SALMON & SWEET POTATO', th:'แซลมอน & มันหวาน', pet:'dog', kind:'dry', color:'#DF9A90',
    shape:{w:1,h:1.42,d:.2}, sizes:[['1.5 กก.',690],['3 กก.',1290],['7 กก.',2690]],
    bits:['fish','potato','kibble'], nut:{โปรตีน:'26%',ไขมัน:'15%',ไฟเบอร์:'4%',ความชื้น:'10%'}, kcal:3650,
    ing:'แซลมอนสด 38%, ปลาขาว 16%, มันหวาน, ถั่วลันเตา, น้ำมันปลา, เมล็ดแฟลกซ์, สาหร่ายเคลป์, วิตามินและแร่ธาตุ',
    blurb:'โอเมก้า 3 จากแซลมอนจริง ขนเงานุ่ม ผิวไม่แห้ง เหมาะกับน้องที่แพ้ไก่' },
  { id:'lamb', brand:'aap', en:'LAMB & GREEN PEA', th:'แกะ & ถั่วลันเตา', pet:'dog', kind:'dry', color:'#ABDC93',
    shape:{w:1,h:1.42,d:.2}, sizes:[['1.5 กก.',650],['3 กก.',1190],['7 กก.',2490]],
    bits:['pea','leaf','kibble'], nut:{โปรตีน:'25%',ไขมัน:'14%',ไฟเบอร์:'4.5%',ความชื้น:'10%'}, kcal:3580,
    ing:'เนื้อแกะสด 36%, แกะอบแห้ง 15%, ถั่วลันเตา, ข้าวบาร์เลย์, ผักโขม, น้ำมันมะพร้าว, วิตามินและแร่ธาตุ',
    blurb:'โปรตีนทางเลือกสำหรับท้องบอบบาง ไม่มีข้าวโพด ไม่มีถั่วเหลือง' },
  { id:'tuna', brand:'neko', en:'TUNA & SEAWEED', th:'ทูน่า & สาหร่าย', pet:'cat', kind:'dry', color:'#90C0DF',
    shape:{w:1,h:1.42,d:.2}, sizes:[['1.2 กก.',520],['2.5 กก.',990]],
    bits:['fish','leaf','kibble'], nut:{โปรตีน:'34%',ไขมัน:'15%',ไฟเบอร์:'3%',ความชื้น:'9%'}, kcal:3900,
    ing:'ทูน่าสด 42%, ไก่อบแห้ง 14%, สาหร่ายทะเล, ข้าวกล้อง, ทอรีน, น้ำมันปลา, แครนเบอร์รี่, วิตามินและแร่ธาตุ',
    blurb:'โปรตีนสูงตามแบบที่แมวต้องการ เติมทอรีนดูแลหัวใจและดวงตา' },
  { id:'duck', brand:'aap', en:'DUCK & BLUEBERRY', th:'เป็ด & บลูเบอร์รี่', pet:'cat', kind:'dry', color:'#BDAAE6',
    shape:{w:1,h:1.42,d:.2}, sizes:[['1.2 กก.',560],['2.5 กก.',1050]],
    bits:['berry','drum','kibble'], nut:{โปรตีน:'33%',ไขมัน:'16%',ไฟเบอร์:'3%',ความชื้น:'9%'}, kcal:3880,
    ing:'เนื้อเป็ดสด 40%, เป็ดอบแห้ง 15%, บลูเบอร์รี่, ฟักทอง, ทอรีน, น้ำมันปลา, วิตามินและแร่ธาตุ',
    blurb:'โปรตีนเดียว (single protein) สำหรับแมวช่างเลือก บลูเบอร์รี่ให้สารต้านอนุมูลอิสระ' },
  { id:'jerky', brand:'muncho', en:'CHICKEN JERKY', th:'ไก่อบแห้ง (ขนม)', pet:'dog', kind:'treat', color:'#DFB890',
    shape:{w:1,h:1.2,d:.16}, sizes:[['100 ก.',189],['250 ก.',420]],
    bits:['drum','bone'], nut:{โปรตีน:'62%',ไขมัน:'6%',ไฟเบอร์:'1%',ความชื้น:'18%'}, kcal:3200,
    ing:'อกไก่ 100% อบช้าที่อุณหภูมิต่ำ ไม่เติมเกลือ ไม่แต่งกลิ่น',
    blurb:'ขนมส่วนผสมเดียว หักแบ่งเป็นรางวัลชิ้นเล็กได้ง่าย' },
  { id:'mousse', brand:'neko', en:'TUNA MOUSSE', th:'มูสทูน่า (อาหารเปียก)', pet:'cat', kind:'wet', color:'#92DED8',
    shape:{w:1,h:1.3,d:.1}, sizes:[['ซอง 70 ก.',45],['กล่อง 12 ซอง',499]],
    bits:['fish','leaf'], nut:{โปรตีน:'12%',ไขมัน:'2%',ไฟเบอร์:'0.5%',ความชื้น:'82%'}, kcal:900,
    ing:'ทูน่า 75%, น้ำซุปปลา, สาหร่าย, ทอรีน, วิตามินอี',
    blurb:'เนื้อมูสเนียน ช่วยให้น้องได้น้ำเพิ่มในแต่ละวัน' },
  { id:'crisps', brand:'muncho', en:'SALMON CRISPS', th:'แซลมอนกรอบ (ขนม)', pet:'cat', kind:'treat', color:'#E9B4CA',
    shape:{w:1,h:1.2,d:.16}, sizes:[['60 ก.',159],['150 ก.',349]],
    bits:['fish','kibble'], nut:{โปรตีน:'40%',ไขมัน:'14%',ไฟเบอร์:'2%',ความชื้น:'8%'}, kcal:3600,
    ing:'แซลมอน 70%, ไก่, มันหวาน, ทอรีน',
    blurb:'ด้านนอกกรอบ ด้านในนุ่ม เขย่าซองแล้วน้องจะวิ่งมาเอง' },
  { id:'beef', brand:'kibbo', en:'BEEF & CARROT', th:'เนื้อวัว & แครอท', pet:'dog', kind:'dry', color:'#DF9E90',
    shape:{w:1,h:1.42,d:.2}, sizes:[['2 กก.',720],['8 กก.',2490]],
    bits:['kibble','pumpkin','kibble'], nut:{โปรตีน:'30%',ไขมัน:'18%',ไฟเบอร์:'3%',ความชื้น:'10%'}, kcal:3850,
    ing:'เนื้อวัว 35%, ไก่อบแห้ง 15%, แครอท, ข้าวกล้อง, ข้าวโอ๊ต, น้ำมันปลา, กลูโคซามีน, วิตามินและแร่ธาตุ',
    blurb:'พลังงานสูงสำหรับหมาที่วิ่งเล่นทั้งวัน เติมกลูโคซามีนดูแลข้อต่อ' },
  { id:'puppy', brand:'kibbo', en:'PUPPY CHICKEN & RICE', th:'ลูกหมา ไก่ & ข้าว', pet:'dog', kind:'dry', color:'#F1E07E',
    shape:{w:1,h:1.42,d:.2}, sizes:[['1 กก.',390],['3 กก.',1050]],
    bits:['drum','kibble'], nut:{โปรตีน:'31%',ไขมัน:'19%',ไฟเบอร์:'2.5%',ความชื้น:'10%'}, kcal:3950,
    ing:'เนื้อไก่สด 38%, ข้าวขาว, ไข่, น้ำมันปลา (DHA), แคลเซียม, วิตามินและแร่ธาตุ',
    blurb:'เม็ดเล็กพิเศษสำหรับลูกหมา 2–12 เดือน มี DHA ช่วยพัฒนาการ' },
  { id:'bonito', brand:'neko', en:'BONITO FLAKES', th:'ปลาโอแห้ง (ขนม)', pet:'cat', kind:'treat', color:'#A1B4E4',
    shape:{w:1,h:1.2,d:.16}, sizes:[['30 ก.',129],['80 ก.',299]],
    bits:['fish','fish'], nut:{โปรตีน:'75%',ไขมัน:'3%',ไฟเบอร์:'0.5%',ความชื้น:'15%'}, kcal:3300,
    ing:'ปลาโอ 100% รมควันอ่อนๆ ไม่เติมเกลือ',
    blurb:'โรยบนอาหารเม็ดให้แมวช่างเลือกยอมกินง่ายขึ้น' },
  { id:'senior', brand:'pawlab', en:'SENIOR WHITEFISH', th:'ปลาขาว สูตรสูงวัย', pet:'cat', kind:'dry', color:'#DCB994',
    shape:{w:1,h:1.42,d:.2}, sizes:[['1.2 กก.',590],['2.5 กก.',1090]],
    bits:['fish','leaf','kibble'], nut:{โปรตีน:'32%',ไขมัน:'11%',ไฟเบอร์:'4%',ความชื้น:'9%'}, kcal:3500,
    ing:'ปลาขาว 38%, ไก่อบแห้ง 14%, ข้าวกล้อง, ทอรีน, แอล-คาร์นิทีน, น้ำมันปลา, วิตามินและแร่ธาตุ',
    blurb:'สำหรับแมว 7 ปีขึ้นไป ไขมันต่ำลง เม็ดนิ่มเคี้ยวง่าย' },
  { id:'dental', brand:'pawlab', en:'DENTAL STICKS', th:'ขนมขัดฟัน', pet:'dog', kind:'treat', color:'#99D5E1',
    shape:{w:1,h:1.2,d:.16}, sizes:[['7 ชิ้น',149],['28 ชิ้น',490]],
    bits:['bone','leaf'], nut:{โปรตีน:'14%',ไขมัน:'5%',ไฟเบอร์:'3%',ความชื้น:'14%'}, kcal:2900,
    ing:'แป้งมันฝรั่ง, เนื้อไก่, ผักชีฝรั่ง, ชาเขียว, สาหร่าย',
    blurb:'ผิวเป็นร่อง ช่วยขัดคราบบนฟันระหว่างเคี้ยว วันละ 1 ชิ้น' },
  /* ---------- Vet Planet line (from Barcode_product_vet_planet_update.xlsx). price = suggested retail, cost = the highest
     cost in the sheet (Nano: before VAT, others: non-VAT), one per size. Nano = real cut-out photos in img/nano/. ---------- */
  { id:'nano-essence', brand:'nano', en:'NANO CARE ESSENCE SPRAY', th:'นาโนแคร์ เอสเซนส์ สเปรย์', pet:'all', kind:'care', color:'#CBB8EB',
    sizes:[['20 มล.',245],['50 มล.',520]], cost:[170,365], bar:['8858763870239','8858763870246'], reg:'10-1-6200026625',
    pack:{ shape:'photo', photo:'img/nano/nano-essence-50.webp' }, blurb:'สเปรย์ฟื้นฟูผิว Skin Recovery Complex ใช้ได้กับทุกสภาพผิว' },
  { id:'nano-plus-gel', brand:'nano', en:'NANO PLUS GEL', th:'นาโน พลัส เจล', pet:'all', kind:'care', color:'#CBB8EB',
    sizes:[['20 ก.',245]], cost:[185], bar:[''], pack:{ shape:'box', cm:{ w:5, h:13, d:3 } }, blurb:'เจลดูแลผิว ซีรีส์นาโน (รอรูปสินค้า)' },
  { id:'nano-scrub', brand:'nano', en:'NANO SCRUB SHAMPOO', th:'นาโน สครับ แชมพู', pet:'all', kind:'care', color:'#BBA8E6',
    sizes:[['280 มล.',220]], cost:[145], bar:[''], pack:{ shape:'photo', photo:'img/nano/nano-scrub.webp' }, blurb:'แชมพูปกป้องผิว ผสมนาโนซิลเวอร์ สำหรับผิวแพ้ง่าย ไม่มีซิลิโคน พาราเบน' },
  { id:'nano-furr', brand:'nano', en:'NANO FURR DETOX SHAMPOO', th:'นาโน เฟอร์ ดีทอกซ์ แชมพู', pet:'all', kind:'care', color:'#D3C8EF',
    sizes:[['280 มล.',235]], cost:[145], bar:['8858763870093'], pack:{ shape:'photo', photo:'img/nano/nano-furr.webp', back:'img/nano/nano-furr-back.webp' },
    blurb:'แชมพูและครีมนวด 5 in 1 นาโนซิลเวอร์ ลาโนลิน โปรตีนนม วิตามิน B5 และ E ทำความสะอาดล้ำลึก ขนนุ่ม' },
  { id:'nano-mousse', brand:'nano', en:'NANO MOUSSE', th:'นาโน มูส', pet:'all', kind:'care', color:'#CBB8EB',
    sizes:[['190 มล.',350]], cost:[240], bar:[''], pack:{ shape:'photo', photo:'img/nano/nano-mousse.webp' }, blurb:'มูสทำความสะอาดแบบไม่ใช้น้ำ ลาโนลินและวิตามิน E ขนนุ่มเงางาม' },
  { id:'nano-kleans', brand:'nano', en:'NANO KLEANS SPRAY', th:'นาโน คลีนส์ สเปรย์', pet:'all', kind:'care', color:'#CBB8EB',
    sizes:[['250 มล.',350]], cost:[230], bar:[''], pack:{ shape:'bottle', cap:'spray', grams:250 }, blurb:'สเปรย์ทำความสะอาด ซีรีส์นาโน (รอรูปสินค้า)' },
  { id:'nano-freshair', brand:'nano', en:'NANO FRESH AIR', th:'นาโน เฟรช แอร์', pet:'all', kind:'care', color:'#CBB8EB',
    sizes:[['200 มล.',350]], cost:[230], bar:[''], pack:{ shape:'bottle', cap:'spray', grams:200 }, blurb:'สเปรย์ดับกลิ่นในบ้านและที่นอนน้อง (รอรูปสินค้า)' },
  { id:'nano-otic', brand:'nano', en:'NANO OTIC', th:'นาโน โอติก น้ำยาเช็ดหู', pet:'all', kind:'care', color:'#CBB8EB',
    sizes:[['120 มล.',220]], cost:[160], bar:[''], pack:{ shape:'photo', photo:'img/nano/nano-otic.webp' }, blurb:'น้ำยาทำความสะอาดหู ทำความสะอาด ทำให้แห้ง ลดกลิ่น อ่อนโยนไม่ระคายเคือง' },
  { id:'nano-softfoam', brand:'nano', en:'NANO SOFT FOAM', th:'นาโน ซอฟต์ โฟม', pet:'all', kind:'care', color:'#D3C8EF',
    sizes:[['190 มล.',279]], cost:[180], bar:[''], pack:{ shape:'photo', photo:'img/nano/nano-softfoam.webp' }, blurb:'โฟมอาบแห้งไม่ใช้น้ำ สาหร่ายโกลเด้นเคลป์ อัลแลนโทอิน วิตามิน B5 และ E' },
  { id:'nano-wipe', brand:'nano', en:'NANO WIPE PLUS', th:'นาโน ไวพ์ ทิชชู่เปียก', pet:'all', kind:'wipe', color:'#CBB8EB',
    sizes:[['20 แผ่น',45],['80 แผ่น',165]], cost:[34,124], bar:['',''], pack:{ shape:'photo', photo:'img/nano/nano-wipe-80.webp' }, blurb:'ทิชชู่เปียกสำหรับสัตว์เลี้ยง นาโนซิลเวอร์ ไม่มีแอลกอฮอล์และพาราเบน' },
  { id:'nano-wipe-nb', brand:'nano', en:'NANO WIPE NEWBORN SCENT', th:'นาโน ไวพ์ กลิ่นนิวบอร์น', pet:'all', kind:'wipe', color:'#ADCDE7',
    sizes:[['20 แผ่น',45],['80 แผ่น',165]], cost:[34,124], bar:['',''], pack:{ shape:'photo', photo:'img/nano/nano-wipe-nb-80.webp' }, blurb:'ทิชชู่เปียกกลิ่นแป้งเด็ก อ่อนโยนสำหรับผิวบอบบาง' },
  { id:'nano-wipe-mf', brand:'nano', en:'NANO WIPE MORNING FRESH', th:'นาโน ไวพ์ กลิ่นมอร์นิ่งเฟรช', pet:'all', kind:'wipe', color:'#9ED8C6',
    sizes:[['20 แผ่น',45],['80 แผ่น',165]], cost:[34,124], bar:['',''], pack:{ shape:'photo', photo:'img/nano/nano-wipe-mf-80.webp' }, blurb:'ทิชชู่เปียกกลิ่นสดชื่นยามเช้า ลดกลิ่น เติมความชุ่มชื้น' },
  { id:'nano-wipe-pb', brand:'nano', en:'NANO WIPE PINK BLOSSOM', th:'นาโน ไวพ์ กลิ่นพิงค์บลอสซัม', pet:'all', kind:'wipe', color:'#ECBECC',
    sizes:[['20 แผ่น',45],['80 แผ่น',165]], cost:[34,124], bar:['',''], pack:{ shape:'photo', photo:'img/nano/nano-wipe-pb-80.webp' }, blurb:'ทิชชู่เปียกกลิ่นดอกไม้หวานๆ อ่อนโยนไม่ระคายเคือง' },
  { id:'nano-sand', brand:'nano', en:'NANO SAND', th:'นาโน แซนด์ ทรายแมว', pet:'cat', kind:'litter', color:'#CBB8EB',
    sizes:[['10 กก. / 12 ลิตร',450]], cost:[300], bar:[''], pack:{ shape:'litter', grams:10000 }, blurb:'ทรายแมวซีรีส์นาโน (รอรูปสินค้า)' },
  { id:'vfour-fermac', brand:'vfour', en:'FERMAC-GEL', th:'เฟอร์แมค เจล', pet:'all', kind:'supp', color:'#F2CE87',
    sizes:[['21 ก.',275]], cost:[195], bar:['8858763873001'], reg:'01 08 54 0014', pack:{ shape:'box', cm:{ w:4.5, h:15, d:3.5 } }, blurb:'เจลอาหารเสริม V-Four (รอรูปสินค้า)' },
  { id:'vfour-betagen', brand:'vfour', en:'BETAGEN-GEL', th:'เบต้าเจน เจล', pet:'all', kind:'supp', color:'#9ED8C6',
    sizes:[['21 ก.',275]], cost:[195], bar:['8858763873025'], reg:'01 08 54 0013', pack:{ shape:'box', cm:{ w:4.5, h:15, d:3.5 } }, blurb:'เจลอาหารเสริม V-Four (รอรูปสินค้า)' },
  { id:'vfour-liposil', brand:'vfour', en:'LIPOSIL-GEL', th:'ไลโปซิล เจล', pet:'all', kind:'supp', color:'#ADCDE7',
    sizes:[['21 ก.',275]], cost:[195], bar:[''], pack:{ shape:'box', cm:{ w:4.5, h:15, d:3.5 } }, blurb:'เจลอาหารเสริม V-Four (รอรูปสินค้า)' },
  { id:'biogut', brand:'vfour', en:'BIOGUT', th:'ไบโอกัท (10 เม็ด)', pet:'all', kind:'supp', color:'#E9B4CA',
    sizes:[['10 เม็ด',200]], cost:[150], bar:[''], pack:{ shape:'box', cm:{ w:9, h:13, d:2.5 }, size:'10 TABLETS' }, blurb:'อาหารเสริมแบบเม็ด แผงละ 10 เม็ด (รอรูปสินค้า)' },
  { id:'basstasia-dog', brand:'basstasia', en:'BASSTASIA AMINO BOOSTER DOG', th:'บาสตาเซีย อะมิโน บูสเตอร์ สำหรับหมา', pet:'dog', kind:'supp', color:'#F1CD7E',
    sizes:[['70 มล.',55]], cost:[50], bar:['8858763770003'], reg:'01 09 64 0820', pack:{ shape:'bottle', grams:70 }, blurb:'อะมิโนบูสเตอร์แบบน้ำ สำหรับน้องหมา (รอรูปสินค้า)' },
  { id:'basstasia-cat', brand:'basstasia', en:'BASSTASIA AMINO BOOSTER CAT', th:'บาสตาเซีย อะมิโน บูสเตอร์ สำหรับแมว', pet:'cat', kind:'supp', color:'#90C0DF',
    sizes:[['40 มล.',55]], cost:[50], bar:[''], pack:{ shape:'bottle', grams:40 }, blurb:'อะมิโนบูสเตอร์แบบน้ำ สำหรับน้องแมว (รอรูปสินค้า)' },
  ...HILLS,
];

// Brands carried by the shop (fictional, for the demo)
export const BRANDS = [
  { id:'aap', name:'ALLABOUTPET', th:'แบรนด์ของร้าน อบช้า เนื้อแท้', color:'#F1CD7E' },
  { id:'kibbo', name:'KIBBO', th:'อาหารหมาพลังงานสูง', color:'#DF9E90' },
  { id:'neko', name:'NEKONOMI', th:'อาหารแมว ปลาทะเลเป็นหลัก', color:'#90C0DF' },
  { id:'muncho', name:'MUNCHO', th:'ขนมส่วนผสมน้อย', color:'#E9B4CA' },
  { id:'pawlab', name:'PAWPAW LAB', th:'สูตรเฉพาะทาง สูงวัย ดูแลฟัน', color:'#BDAAE6' },
  { id:'nano', name:'NANO SERIES', th:'ดูแลผิวขน นาโนซิลเวอร์', color:'#B591DE' },
  { id:'vfour', name:'V-FOUR', th:'อาหารเสริมเจลและเม็ด', color:'#A9DC93' },
  { id:'basstasia', name:'BASSTASIA', th:'อะมิโนบูสเตอร์', color:'#DF9A90' },
  { id:'hills', name:"HILL'S", th:'อาหารสุนัขและแมว Science Diet / Prescription Diet', color:'#8FB4E3' },
];
export const brandOf = p => BRANDS.find(b => b.id === p.brand) || BRANDS[0];
export const brandById = id => BRANDS.find(b => b.id === id);
export const HERO = ['hills-dog-adult','hills-cat-adult','hills-cd-dog','chicken','salmon','lamb','tuna','duck'];
/* ---------- catalogue edits from the back office ----------
   localStorage 'aap-catalog' = { edits: { id: {changed fields} }, added: [new products] }.
   ALL holds every product (also ones taken off sale, so old orders still show); PRODUCTS only what is on sale.
   The arrays and product objects are updated in place, so every module that imported them sees the change. */
export const ALL = [];
PRODUCTS.forEach(p => { p.shape ??= { w: 1, h: 1.42, d: .2 }; p.bits ??= []; p.nut ??= {}; });
const BASE = PRODUCTS.map(p => JSON.parse(JSON.stringify(p))), HERO0 = [...HERO], HERO_DEF = [...HERO], OBJ = {};
export const DEF = { dry: { shape: { w: 1, h: 1.42, d: .2 }, bits: ['kibble', 'leaf', 'drum'] }, wet: { shape: { w: 1, h: 1.3, d: .1 }, bits: ['fish', 'leaf'] }, treat: { shape: { w: 1, h: 1.2, d: .16 }, bits: ['bone', 'drum'] } };
export const catalog = () => { try { const c = JSON.parse(localStorage.getItem('aap-catalog')); return { edits: c?.edits || {}, added: c?.added || [] }; } catch { return { edits: {}, added: [] }; } };
export const isBase = id => BASE.some(p => p.id === id);
export const baseOf = id => BASE.find(p => p.id === id);
export function applyCatalog(c = catalog()) {
  const list = [...BASE.map(b => ({ ...JSON.parse(JSON.stringify(b)), ...(c.edits[b.id] || {}) })), ...c.added.map(a => ({ ...JSON.parse(JSON.stringify(DEF[a.kind] || DEF.dry)), ...a, _new: true }))];
  /* packs saved on Supabase win over this browser's copy, so every device shows the same 3D pack */
  list.forEach(n => { const cp = CLOUD_PACKS[n.id]; if (cp) { n.pack = cp.pack; if (cp.color) n.color = cp.color; } });
  list.forEach(n => { if (n.color) n.color = calm(n.color); });
  ALL.length = 0; PRODUCTS.length = 0;
  list.forEach(n => { const o = OBJ[n.id] || (OBJ[n.id] = {}); Object.keys(o).forEach(k => delete o[k]); Object.assign(o, n); ALL.push(o); if (!o.hidden) PRODUCTS.push(o); });
  const hv = HERO0.filter(id => !OBJ[id]?.hidden); HERO.length = 0; HERO.push(...(hv.length ? hv : HERO0));
}
/* ---------- home showcase (back office → หน้าแรก): which products the hero shows, in order, with per-product overrides ---------- */
export const HERO_X = {}; // id → { color, title, bg }
export function setHero(ids, extra = {}) {
  const l = (ids || []).filter((id, i, a) => byId(id) && a.indexOf(id) === i);
  HERO0.length = 0; HERO0.push(...(l.length >= 2 ? l : HERO_DEF));
  Object.keys(HERO_X).forEach(k => delete HERO_X[k]); Object.assign(HERO_X, extra);
  const hv = HERO0.filter(id => !OBJ[id]?.hidden); HERO.length = 0; HERO.push(...(hv.length ? hv : HERO_DEF));
}
/* page tint behind a product: the shop's yellow and pink in turn (a colour set in the back office still wins) */
export const heroColor = id => calm(HERO_X[id]?.color || ['#FF7FAA', '#FFD23F'][Math.max(0, HERO.indexOf(id)) % 2]);
export const heroTitle = id => HERO_X[id]?.title || byId(id)?.en || '';
export const CLOUD_PACKS = {};
export function setCloudPacks(rows, replace = true) { if (replace) Object.keys(CLOUD_PACKS).forEach(k => delete CLOUD_PACKS[k]); rows.forEach(r => { if (r.pack) CLOUD_PACKS[r.product_id] = { pack: r.pack, color: r.color }; else delete CLOUD_PACKS[r.product_id]; }); applyCatalog(); }
export function saveCatalog(c) { localStorage.setItem('aap-catalog', JSON.stringify(c)); applyCatalog(c); }
export const byId = id => OBJ[id] || ALL.find(p => p.id === id);
export const PET = { dog:'น้องหมา', cat:'น้องแมว', all:'หมาและแมว' };
export const KIND = { dry:'อาหารเม็ด', wet:'อาหารเปียก', treat:'ขนม', care:'ดูแลผิวขน', wipe:'ทิชชู่เปียก', litter:'ทรายแมว', supp:'อาหารเสริม' };
export const FOOD = k => k === 'dry' || k === 'wet' || k === 'treat';
export const baht = n => '฿' + n.toLocaleString('th-TH');
export const SHIP_FREE = 990, SHIP = 50;

// Ingredient stickers: flat shapes, thick black outline
const S = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#000" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
export const BITS = {
  drum: S('<path d="M30 70c-12-12-6-36 12-46s38-4 42 10-8 30-24 36c-8 3-12 6-16 10" fill="#E8A057"/><path d="M44 80l-14 12m4-26l-14 10" fill="none"/><circle cx="22" cy="84" r="7" fill="#fff"/><circle cx="16" cy="76" r="7" fill="#fff"/><path d="M48 34c8-4 18-2 22 4" fill="none" stroke="#fff" stroke-width="4"/>'),
  fish: S('<path d="M10 50c14-20 44-26 64-10l16-12v44l-16-12C54 76 24 70 10 50z" fill="#FF8E7A"/><circle cx="30" cy="46" r="5" fill="#000" stroke="none"/><path d="M46 38c6 6 6 18 0 24m12-22c4 5 4 15 0 20" fill="none"/>'),
  pumpkin: S('<path d="M50 26c-26 0-38 16-38 34s16 30 38 30 38-12 38-30-12-34-38-34z" fill="#FF9F2E"/><path d="M50 28c-10 10-10 52 0 62m0-62c10 10 10 52 0 62M30 34c-8 14-8 38 2 52m38-52c8 14 8 38-2 52" fill="none"/><path d="M48 26c0-10 4-16 12-18" fill="none" stroke-width="7"/>'),
  potato: S('<path d="M18 62c-8-20 10-44 34-46s40 12 36 30-20 38-42 38c-14 0-24-8-28-22z" fill="#C9673F"/><circle cx="40" cy="40" r="3" fill="#000" stroke="none"/><circle cx="62" cy="56" r="3" fill="#000" stroke="none"/><circle cx="44" cy="66" r="3" fill="#000" stroke="none"/>'),
  pea: S('<path d="M10 70C20 40 50 20 88 22c-6 34-36 56-78 48z" fill="#A9DC93"/><circle cx="34" cy="56" r="9" fill="#B8EC8A"/><circle cx="52" cy="46" r="9" fill="#B8EC8A"/><circle cx="70" cy="36" r="9" fill="#B8EC8A"/>'),
  leaf: S('<path d="M50 92C20 74 16 40 50 8c34 32 30 66 0 84z" fill="#3FAF6E"/><path d="M50 84V30m0 26l-14-12m14 26l16-14" fill="none" stroke="#fff" stroke-width="4"/>'),
  berry: S('<circle cx="36" cy="58" r="20" fill="#5B6CFF"/><circle cx="64" cy="62" r="18" fill="#7A86FF"/><circle cx="52" cy="34" r="16" fill="#4A55E0"/><path d="M48 28l4 6 4-6" fill="none" stroke="#fff" stroke-width="4"/>'),
  kibble: S('<path d="M30 30c4-12 18-12 22-4 4-8 18-8 22 4s-4 18-10 20c6 2 14 8 10 20s-18 12-22 4c-4 8-18 8-22-4s4-18 10-20c-6-2-14-8-10-20z" fill="#B87333"/>'),
  bone: S('<g fill="#fff"><circle cx="24" cy="34" r="12"/><circle cx="24" cy="58" r="12"/><circle cx="76" cy="42" r="12"/><circle cx="76" cy="66" r="12"/><path d="M28 40l46 8v12l-46-8z" stroke="none"/></g><path d="M30 40l44 8M30 52l44 8" fill="none"/>'),
};
export const bitURL = k => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BITS[k]);

applyCatalog();
