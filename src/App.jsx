import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Zap,
  ShoppingBag,
  Sparkles,
  Check,
  Shield,
  ChevronDown,
  X,
  Plus,
  Minus,
  Trash2,
  Ruler,
  MessageSquare,
  Layers,
  ArrowRight,
  Flame,
  CheckCircle2,
  Lock,
  Camera,
  Bot,
  Send,
  Volume2,
  Loader2,
  Wand2,
  Sun,
  Moon,
  Download,
  Calendar,
  Cloud,
  CloudOff,
  RefreshCw,
  Tag,
  Database,
  Settings
} from 'lucide-react';

import {
  getCloudConfig,
  saveCloudConfig,
  saveOrderToCloud,
  fetchOrdersFromCloud,
  fetchPublicOrderCount,
  ownerSignIn,
  generateOrderId,
  exportOrdersToCsv
} from './lib/cloudOrders.js';

import collectionStackPhoto from './assets/collection-stack.jpg';
import emptyCanisterPhoto from './assets/empty-canister.jpg';
import realModelPhoto from './assets/real-model.jpg';
import carbonBlackPhoto from './assets/carbon-black.jpg';
import slateGrayPhoto from './assets/slate-gray.jpg';
import electricPinkPhoto from './assets/electric-pink.jpg';
import deepMaroonPhoto from './assets/deep-maroon.jpg';
import oliveGreenPhoto from './assets/olive-green.jpg';
import mochaBrownPhoto from './assets/mocha-brown.jpg';

// ==========================================
// OFFICIAL RISK BRAND & PAYMENT CONSTANTS
// ==========================================
const WHATSAPP_DISPLAY = "01004458459";
const WHATSAPP_INTL = "201004458459";
const VODAFONE_CASH_NUMBER = "01004458459";
const INSTAPAY_NUMBER = "01004458459";
const INSTAPAY_HANDLE = "risk.eg@instapay";
const INSTAGRAM_URL = "https://www.instagram.com/risk.fit1234?vrfl=aDQxMjRlOGE2cTdx";
const TIKTOK_URL = "https://www.tiktok.com/@risk1779?_r=1&_t=ZS-9AfCZzRDw36";
const FIRST_100_LIMIT = 100;

// ==========================================
// GEMINI API CONFIGURATION & HELPERS
// ==========================================
// AI features (stylist, voice, concierge chat) only switch on when a key is set.
// NOTE: a key in VITE_* is visible to anyone who opens the site's code, so
// restrict it to your domain in Google AI Studio, or leave it empty.
const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
const AI_ENABLED = apiKey.length > 0;

const CART_STORAGE_KEY = 'risk_cart_v2';
const LOCAL_ORDERS_STORAGE_KEY = 'risk_owner_orders_list_v1';

// Accepts 01xxxxxxxxx, +201xxxxxxxxx, 00201xxxxxxxxx, spaces/dashes and Arabic digits.
function normalizeEgyptPhone(input) {
  const western = String(input || '').replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  let digits = western.replace(/[^0-9]/g, '');
  if (digits.startsWith('0020')) digits = digits.slice(3);
  else if (digits.startsWith('20') && digits.length === 12) digits = '0' + digits.slice(2);
  return digits;
}

const fetchWithBackoff = async (url, options, retries = 4) => {
  let delay = 1000;
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) {
        return await response.json();
      }
    } catch (e) {
      // Silent retry per exponential backoff guidelines
    }
    if (i < retries - 1) {
      await new Promise((res) => setTimeout(res, delay));
      delay *= 2;
    }
  }
  throw new Error("Unable to reach RISK AI right now. Please try again in a moment.");
};

const base64ToArrayBuffer = (base64) => {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
};

const pcmToWav = (pcm16, sampleRate = 24000) => {
  const buffer = new ArrayBuffer(44 + pcm16.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + pcm16.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, pcm16.length * 2, true);
  for (let i = 0; i < pcm16.length; i++) {
    view.setInt16(44 + i * 2, pcm16[i], true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
};

// Exact Uploaded Photo References
const COLLECTION_STACK_PHOTO = collectionStackPhoto;
const EMPTY_CANISTER_PHOTO = emptyCanisterPhoto;
const REAL_MODEL_PHOTO = realModelPhoto;

// ==========================================
// THE 6 SIGNATURE "ELCLASSICO" SHIRTS
// ==========================================
const COLORS = [
  {
    id: 'carbon-black',
    name: 'Carbon Black',
    arabicName: 'أسود كربوني',
    hex: '#161618',
    secondaryHex: '#232327',
    pipingHex: '#52525b',
    logoHex: '#71717a',
    backdropStyle: 'radial-gradient(circle at 50% 35%, #5b0e24 0%, #2d0510 60%, #120206 100%)',
    photoFile: carbonBlackPhoto,
    badge: 'MODEL WORN • #1 SELLER'
  },
  {
    id: 'slate-gray',
    name: 'Heather Slate Gray',
    arabicName: 'رمادي أردوازي',
    hex: '#5c6066',
    secondaryHex: '#45484d',
    pipingHex: '#33363a',
    logoHex: '#18181b',
    backdropStyle: 'radial-gradient(circle at 50% 35%, #16263b 0%, #0b1320 65%, #05080f 100%)',
    photoFile: slateGrayPhoto,
    badge: 'ATHLETIC'
  },
  {
    id: 'electric-pink',
    name: 'Electric Pink',
    arabicName: 'وردي رياضي',
    hex: '#ec6b96',
    secondaryHex: '#d4527d',
    pipingHex: '#18181b',
    logoHex: '#18181b',
    backdropStyle: 'radial-gradient(circle at 50% 35%, #222225 0%, #101012 65%, #070708 100%)',
    photoFile: electricPinkPhoto,
    badge: 'STATEMENT DROP'
  },
  {
    id: 'deep-maroon',
    name: 'Deep Maroon',
    arabicName: 'مارون داكن',
    hex: '#4c1b23',
    secondaryHex: '#361117',
    pipingHex: '#e4e4e7',
    logoHex: '#f4f4f5',
    backdropStyle: 'radial-gradient(circle at 50% 35%, #f1f1f3 0%, #d4d4d8 70%, #a1a1aa 100%)',
    photoFile: deepMaroonPhoto,
    badge: 'DROP 01',
    lightBackdrop: true
  },
  {
    id: 'olive-green',
    name: 'Olive Green',
    arabicName: 'أخضر زيتي',
    hex: '#3b3d28',
    secondaryHex: '#282a1a',
    pipingHex: '#575a42',
    logoHex: '#787c62',
    backdropStyle: 'radial-gradient(circle at 50% 35%, #1d354d 0%, #102030 65%, #09131d 100%)',
    photoFile: oliveGreenPhoto,
    badge: 'TACTICAL'
  },
  {
    id: 'mocha-brown',
    name: 'Mocha Brown',
    arabicName: 'بني موكا',
    hex: '#463026',
    secondaryHex: '#332119',
    pipingHex: '#d6c7b8',
    logoHex: '#e5d7c8',
    backdropStyle: 'radial-gradient(circle at 50% 35%, #cdb294 0%, #a88b6c 65%, #7c6248 100%)',
    photoFile: mochaBrownPhoto,
    badge: 'LIMITED',
    lightBackdrop: true
  }
];

const SIZES = [
  { id: 'S', label: 'S', chest: '96-101 cm', length: '70 cm', weightRange: '55-68 kg' },
  { id: 'M', label: 'M', chest: '102-107 cm', length: '72 cm', weightRange: '68-78 kg' },
  { id: 'L', label: 'L', chest: '108-113 cm', length: '74 cm', weightRange: '78-88 kg' },
  { id: 'XL', label: 'XL', chest: '114-119 cm', length: '76 cm', weightRange: '88-100 kg' },
  { id: 'XXL', label: 'XXL', chest: '120-126 cm', length: '78 cm', weightRange: '100-118 kg' }
];

const GOVERNORATES = [
  { name: 'Alexandria (الإسكندرية)', shipping: 50, eta: '24 - 48 Hours' },
  { name: 'Borg El Arab (برج العرب)', shipping: 55, eta: '24 - 48 Hours' },
  { name: 'Beheira (البحيرة)', shipping: 55, eta: '1 - 2 Days' },
  { name: 'Cairo (القاهرة)', shipping: 65, eta: '1 - 2 Days' },
  { name: 'Giza (الجيزة)', shipping: 65, eta: '1 - 2 Days' },
  { name: 'Dakahlia - Mansoura (الدقهلية)', shipping: 70, eta: '2 - 3 Days' },
  { name: 'Gharbia - Tanta (الغربية)', shipping: 70, eta: '2 - 3 Days' },
  { name: 'Sharqia (الشرقية)', shipping: 70, eta: '2 - 3 Days' },
  { name: 'Monufia (المنوفية)', shipping: 70, eta: '2 - 3 Days' },
  { name: 'Qalyubia (القليوبية)', shipping: 65, eta: '1 - 2 Days' },
  { name: 'Port Said / Ismailia / Suez (مدن القناة)', shipping: 75, eta: '2 - 3 Days' },
  { name: 'Red Sea / Hurghada (البحر الأحمر)', shipping: 90, eta: '3 - 4 Days' },
  { name: 'Upper Egypt - Assiut / Minya / Sohag / Aswan (الصعيد)', shipping: 95, eta: '3 - 5 Days' }
];

const FAQS = [
  {
    q: 'Why is ELCLASSICO priced at 399 EGP, and when does the bundle open?',
    a: '399 EGP is our special launch discount strictly for the First 100 Orders! Because 399 EGP is already discounted, the 2-Tee Bundle is locked during the First 100 Orders Sale and will unlock immediately after the first 100 cans are claimed.'
  },
  {
    q: 'How does the transparent canister look, and can I put my name on it?',
    a: 'Every ELCLASSICO tee is rolled inside our crystal-clear cylindrical canister topped with a brushed-silver aluminum screw lid and our minimalist black geometric R emblem—plus you can enter your Custom Name on Canister directly at checkout.'
  },
  {
    q: 'What makes the ELCLASSICO cut and fabric special?',
    a: 'ELCLASSICO is crafted with diagonal-weave breathable micro-mesh, contrast athletic shoulder seam piping, our signature sharp geometric R chest crest, and the subtle RISK wordmark on the lower right hem.'
  },
  {
    q: 'How can I pay or order via WhatsApp?',
    a: 'You can order directly via WhatsApp at 01004458459. We support Cash on Delivery (COD) across all Egyptian governorates, Vodafone Cash to 01004458459, and InstaPay to 01004458459.'
  }
];

function getLocalDateKey(isoOrDate) {
  if (!isoOrDate) return '';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// ==========================================
// LUXURY MONOCHROME BRAND COMPONENTS
// ==========================================
const ElClassicoWordmark = ({ className = "text-[#0a0a0a] dark:text-white", sizeClass = "text-2xl" }) => (
  <span
    className={`inline-block font-black italic tracking-[0.18em] uppercase ${sizeClass} ${className}`}
    style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
  >
    ELCLASSICO
  </span>
);

const GeometricRLogo = ({ className = "w-7 h-7", color = "#0a0a0a", cutoutColor = "#ffffff" }) => (
  <svg viewBox="0 0 100 100" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
    <path
      d="M12 25 L24 38 L30 22 L84 42 L56 56 L86 88 L67 65 L44 62 L40 86 L34 29 L23 44 L12 25 Z"
      fill={color}
    />
    <path d="M42 36 L44 54 L66 44 L42 36 Z" fill={cutoutColor} />
  </svg>
);

const InstagramIconSVG = ({ className = "w-5 h-5" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const TikTokIconSVG = ({ className = "w-5 h-5" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
  </svg>
);

// ==========================================
// 1. EMPTY CLEAR SILVER-LID CANISTER + ANIMATED ROLLED TEE
// ==========================================
const SilverLidCanisterPhoto = ({ colorObj, customPhotoUrl, onUploadCustomPhoto }) => {
  const activeColor = colorObj || COLORS[0];

  return (
    <div
      className="relative w-full h-full rounded-2xl overflow-hidden bg-[#141311] border border-zinc-200 dark:border-zinc-800 flex items-center justify-center group"
      style={{ containerType: 'size' }}
    >
      {customPhotoUrl ? (
        <img
          src={customPhotoUrl}
          alt={`RISK Silver-Lid Canister — ${activeColor.name}`}
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="risk-jar-stage relative shrink-0 select-none">
          <img
            src={EMPTY_CANISTER_PHOTO}
            alt={`RISK Transparent Silver-Lid Canister with ${activeColor.name} Rolled Tee`}
            className="w-full h-full object-fill block"
          />

          <div
            key={`aperture-${activeColor.id}`}
            style={{ left: '38.8%', top: '21.0%', width: '21.8%', height: '9.4%' }}
            className="absolute pointer-events-none z-10 animate-risk-aperture"
          >
            <div
              className="w-full h-full rounded-t-md"
              style={{
                background: 'linear-gradient(180deg, #1b1b1d 0%, #141416 70%, #242428 100%)',
                boxShadow: 'inset 0 -4px 8px rgba(0,0,0,0.85)'
              }}
            />
            <div
              className="absolute bottom-0 left-[4%] right-[4%] h-[28%] rounded-[50%] border border-zinc-400/50"
              style={{ background: 'radial-gradient(ellipse at center, #08080a 40%, #27272a 100%)' }}
            />
          </div>

          <div
            style={{ left: '36%', top: '6%', width: '27.6%', height: '75.2%' }}
            className="absolute overflow-hidden pointer-events-none z-20"
          >
            <div
              key={`rolled-tee-${activeColor.id}`}
              style={{ left: '16.2%', top: '33.6%', width: '67.6%', height: '66.4%' }}
              className="absolute animate-risk-roll-drop origin-center"
            >
              <div
                className="relative w-full h-full rounded-t-[10px] rounded-b-[13px] overflow-hidden shadow-[inset_0_0_18px_rgba(0,0,0,0.45)]"
                style={{ backgroundColor: activeColor.hex }}
              >
                <div
                  className="absolute inset-0 opacity-65"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(-38deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1.5px, transparent 1.5px, transparent 4px), repeating-linear-gradient(52deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 1px, transparent 1px, transparent 4px)'
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(0,0,0,0.52) 0%, rgba(255,255,255,0.14) 24%, rgba(255,255,255,0.04) 48%, rgba(0,0,0,0.24) 76%, rgba(0,0,0,0.58) 100%)'
                  }}
                />
                <div
                  className="absolute inset-0 opacity-35"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 22%, rgba(0,0,0,0.38) 28%, transparent 35%, transparent 62%, rgba(0,0,0,0.32) 68%, transparent 74%)'
                  }}
                />
                <div
                  className="absolute top-0 inset-x-0 h-[12%] border-b border-black/25"
                  style={{
                    background:
                      'radial-gradient(ellipse at 50% 35%, rgba(0,0,0,0.42) 0%, rgba(255,255,255,0.1) 55%, rgba(0,0,0,0.35) 100%)'
                  }}
                />
                <div className="absolute inset-0 flex items-center justify-center pt-[6%]">
                  <div
                    className="w-[46%] aspect-square flex items-center justify-center"
                    style={{
                      filter:
                        activeColor.id === 'carbon-black'
                          ? 'drop-shadow(0 0 1px rgba(255,255,255,0.22))'
                          : 'drop-shadow(0 1px 2px rgba(0,0,0,0.25))'
                    }}
                  >
                    <GeometricRLogo
                      className="w-full h-full"
                      color="#0a0a0a"
                      cutoutColor={activeColor.hex}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            style={{ left: '39.6%', top: '30.2%', width: '20.4%', height: '52.0%' }}
            className="absolute z-30 pointer-events-none overflow-hidden rounded-b-[12px]"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.06) 11%, transparent 26%, transparent 74%, rgba(255,255,255,0.12) 89%, rgba(255,255,255,0.3) 96%, transparent 100%)'
              }}
            />
            <div
              key={`shimmer-${activeColor.id}`}
              className="absolute inset-y-0 w-[45%] animate-risk-shimmer"
              style={{
                background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.32) 50%, transparent 100%)'
              }}
            />
          </div>

          <div
            key={`lid-${activeColor.id}`}
            style={{ left: '38.8%', top: '21.1%', width: '21.6%', height: '9.0%' }}
            className="absolute z-40 pointer-events-none animate-risk-lid"
          >
            <div
              className="w-full h-full rounded-t-[10px] rounded-b-[4px] border border-zinc-400/70 shadow-[0_8px_18px_rgba(0,0,0,0.55)] overflow-hidden relative"
              style={{
                background:
                  'linear-gradient(90deg, #52525b 0%, #d4d4d8 20%, #f4f4f5 36%, #a1a1aa 58%, #71717a 80%, #3f3f46 100%)'
              }}
            >
              <div className="absolute inset-x-0 top-[28%] h-[1px] bg-black/25" />
              <div className="absolute inset-x-0 top-[52%] h-[1px] bg-white/40" />
              <div className="absolute inset-x-0 top-[74%] h-[1px] bg-black/30" />
            </div>
          </div>
        </div>
      )}

      <div className="absolute bottom-3 left-3 right-3 z-40 bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 flex items-center justify-between gap-2 shadow-lg transition-colors">
        <div className="min-w-0">
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block">
            Silver-Lid Transparent Canister
          </span>
          <span className="text-xs font-extrabold text-[#0a0a0a] dark:text-white truncate block">
            Rolled {activeColor.name} • Clear Armor
          </span>
        </div>
        {onUploadCustomPhoto && (
          <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] text-[10px] font-black uppercase tracking-wider transition-all shrink-0 flex items-center gap-1 shadow-sm">
            <Camera className="w-3.5 h-3.5" />
            <span>Change</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadCustomPhoto('canister-stack', file);
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 2. STUDIO MANNEQUIN TEE CARD
// ==========================================
const StudioMannequinTeeCard = ({
  colorObj,
  showHotspots = false,
  activeHotspot = null,
  onSelectHotspot = () => {},
  customPhotoUrl = null,
  onUploadCustomPhoto = null
}) => {
  const hotspots = [
    {
      id: 'shoulder',
      left: '32%',
      top: '26%',
      title: 'Contrast Athletic Shoulder Piping',
      desc: 'Reinforced contour seam lines along the trapezius and deltoids that frame your upper body.'
    },
    {
      id: 'logo',
      left: '61%',
      top: '34%',
      title: 'Signature Geometric "R" Chest Emblem',
      desc: 'Precision high-density chest crest with the angular lightning-tail R silhouette.'
    },
    {
      id: 'mesh',
      left: '49%',
      top: '54%',
      title: 'Diagonal-Weave Breathable Micro-Mesh',
      desc: 'Engineered diagonal texture that wicks sweat rapidly and keeps air flowing in Egyptian heat.'
    },
    {
      id: 'hem',
      left: '41%',
      top: '77%',
      title: 'Authentic Lower-Right "RISK" Mark',
      desc: 'Clean minimalist RISK authentication print positioned above the twin-needle bottom hem.'
    }
  ];

  return (
    <div
      className="relative w-full h-full rounded-2xl overflow-hidden flex items-center justify-center select-none border border-zinc-200 dark:border-zinc-800 shadow-sm bg-zinc-950 group"
      style={{ background: colorObj.backdropStyle }}
    >
      <img
        src={customPhotoUrl || colorObj.photoFile}
        alt={`ELCLASSICO ${colorObj.name} Studio Photo`}
        className="w-full h-full object-cover z-10 transition-transform duration-500 group-hover:scale-[1.03]"
      />

      {showHotspots && (
        <div className="absolute inset-0 z-20">
          {hotspots.map((spot) => {
            const isSelected = activeHotspot?.id === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectHotspot(spot);
                }}
                style={{ left: spot.left, top: spot.top }}
                className={`-translate-x-1/2 -translate-y-1/2 absolute w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                  isSelected
                    ? 'bg-white text-[#0a0a0a] scale-125 ring-4 ring-white/40 shadow-lg'
                    : 'bg-[#0a0a0a]/85 text-white border-2 border-white hover:scale-110'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-current" />
              </button>
            );
          })}
        </div>
      )}

      {onUploadCustomPhoto && (
        <label
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-3 right-3 z-30 cursor-pointer px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 backdrop-blur-md bg-white/95 dark:bg-[#141416]/95 text-[#0a0a0a] dark:text-white hover:bg-[#0a0a0a] hover:text-white dark:hover:bg-white dark:hover:text-[#0a0a0a] border border-zinc-300 dark:border-zinc-700 transition-all shadow-lg"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Change Photo</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadCustomPhoto(colorObj.id, file);
            }}
          />
        </label>
      )}
    </div>
  );
};

// ==========================================
// 3. REAL MODEL SHOWCASE CARD
// ==========================================
const RealModelPhotoShowcase = ({ selectedColor = COLORS[0], customPhotoUrl, onUploadCustomPhoto, isFirst100Closed }) => (
  <div className="relative w-full h-full rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] shadow-xl group">
    <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between gap-2">
      <div className="px-3.5 py-1.5 rounded-full bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-700 text-[#0a0a0a] dark:text-white text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
        <Camera className="w-3.5 h-3.5" />
        <span>Official Athlete Lookbook</span>
      </div>
      {onUploadCustomPhoto && (
        <label className="cursor-pointer px-3.5 py-1.5 rounded-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] text-[11px] font-black uppercase transition-all flex items-center gap-1.5 shadow-lg">
          <Camera className="w-3.5 h-3.5" />
          <span>Change</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadCustomPhoto('real-model', file);
            }}
          />
        </label>
      )}
    </div>

    <div className="relative w-full h-[500px] sm:h-[560px] bg-zinc-100 dark:bg-zinc-900">
      <img
        src={customPhotoUrl || REAL_MODEL_PHOTO}
        alt="RISK Athlete Real Model in ELCLASSICO Carbon Black Tee"
        className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.02]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/15 pointer-events-none" />
    </div>

    <div className="p-4 sm:p-5 bg-[#0a0a0a] text-white flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <ElClassicoWordmark sizeClass="text-lg" className="text-white" />
          <span className="text-xs font-bold text-zinc-400">• On-Body Street Fit</span>
        </div>
        <p className="text-xs text-zinc-300">
          Athlete wearing <strong className="text-white">{selectedColor.name} ELCLASSICO</strong> (Size L • Athletic Cut)
        </p>
      </div>
      <span className="px-3 py-1 rounded-lg bg-white text-[#0a0a0a] text-[11px] font-black uppercase tracking-wider">
        {isFirst100Closed ? '450 EGP • 2-Tee Bundle Open' : '399 EGP • First 100 Sale'}
      </span>
    </div>
  </div>
);

// ==========================================
// 4. COLLECTION STACK + SILVER CANISTER BANNER
// ==========================================
const CollectionHeroBanner = ({ customPhotoUrl, onUploadCustomPhoto }) => (
  <div className="relative rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141416] shadow-xl group transition-colors">
    <img
      src={customPhotoUrl || COLLECTION_STACK_PHOTO}
      alt="RISK ELCLASSICO 6-Shirt Stack and Silver Lid Canister Photo"
      className="w-full h-[420px] sm:h-[520px] object-cover block"
    />
    <div className="p-4 sm:p-5 bg-white dark:bg-[#141416] border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 transition-colors">
      <div>
        <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block">
          Official Collection Showcase • Label-Free Silver-Lid Container
        </span>
        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
          All 6 folded <strong className="text-[#0a0a0a] dark:text-white">ELCLASSICO</strong> performance shirts next to our crystal-clear canister with the metallic silver screw lid.
        </p>
      </div>
      {onUploadCustomPhoto && (
        <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm">
          <Camera className="w-4 h-4" />
          <span>Change</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadCustomPhoto('collection-banner', file);
            }}
          />
        </label>
      )}
    </div>
  </div>
);

// ==========================================
// MAIN APPLICATION COMPONENT
// ==========================================
export function App() {

  // DARK / LIGHT MODE STATE (PERSISTED)
  const [themeMode, setThemeMode] = useState(() => {
    try {
      return localStorage.getItem('risk_theme_mode') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const isDark = themeMode === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('risk_theme_mode', themeMode);
    } catch {}
  }, [themeMode]);

  const toggleThemeMode = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [heroViewMode, setHeroViewMode] = useState('model');

  const [customPhotos, setCustomPhotos] = useState(() => {
    try {
      const saved = localStorage.getItem('risk_custom_photos_v2');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleUploadCustomPhoto = (key, fileOrUrl) => {
    if (!fileOrUrl) return;
    if (typeof fileOrUrl === 'string') {
      setCustomPhotos((prev) => {
        const next = { ...prev, [key]: fileOrUrl };
        try {
          localStorage.setItem('risk_custom_photos_v2', JSON.stringify(next));
        } catch {}
        return next;
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      setCustomPhotos((prev) => {
        const next = { ...prev, [key]: dataUrl };
        try {
          localStorage.setItem('risk_custom_photos_v2', JSON.stringify(next));
        } catch {}
        return next;
      });
    };
    reader.readAsDataURL(fileOrUrl);
  };

  const [selectedColor, setSelectedColor] = useState(COLORS[0]);
  const [selectedSize, setSelectedSize] = useState('L');
  const [itemQuantity, setItemQuantity] = useState(1);
  const [selectedTier, setSelectedTier] = useState('single'); // 'single' | 'bundle2'
  const [builderPreviewTab, setBuilderPreviewTab] = useState('both');
  const [bundleNoticeOpen, setBundleNoticeOpen] = useState(false);

  const [activeHotspot, setActiveHotspot] = useState({
    id: 'mesh',
    title: 'Diagonal-Weave Breathable Micro-Mesh',
    desc: 'Engineered diagonal texture that wicks sweat rapidly and keeps air flowing in Egyptian heat.'
  });

  // Orders placed on THIS device (owner's local fallback when no cloud is connected).
  const [savedOrdersList, setSavedOrdersList] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCAL_ORDERS_STORAGE_KEY) || '[]');
      // Drop the old built-in demo order so it is never counted or shipped.
      return Array.isArray(saved) ? saved.filter((o) => o && o.orderId !== 'RSK-904821') : [];
    } catch {
      return [];
    }
  });

  // Public order count for the First 100 counter (from the cloud, never customer data).
  const [publicOrderCount, setPublicOrderCount] = useState(null);

  // First 100 Orders Tracker & Auto-Unlock Logic
  const ordersClaimedCount = publicOrderCount ?? 0;
  const isFirst100Closed = ordersClaimedCount >= FIRST_100_LIMIT;
  const remainingFirst100 = Math.max(0, FIRST_100_LIMIT - ordersClaimedCount);
  const first100ProgressPct = Math.min(100, Math.round((ordersClaimedCount / FIRST_100_LIMIT) * 100));
  const currentUnitPrice = isFirst100Closed ? 450 : 399;

  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
      if (!Array.isArray(saved)) return [];
      // Re-attach full colour objects (photos etc.) and drop anything invalid.
      return saved
        .map((item) => {
          const color = COLORS.find((c) => c.id === item?.colorId);
          const size = SIZES.find((sz) => sz.id === item?.size);
          const quantity = Math.min(50, Math.max(1, Number(item?.quantity) || 0));
          if (!color || !size || !item?.title) return null;
          return {
            id: String(item.id),
            title: item.title,
            isBundle: Boolean(item.isBundle),
            price: Number(item.price) || 0,
            originalPrice: Number(item.originalPrice) || 0,
            quantity,
            color,
            size: size.id
          };
        })
        .filter(Boolean);
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify(cart.map(({ color, ...rest }) => ({ ...rest, colorId: color.id })))
      );
    } catch {}
  }, [cart]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSizeModalOpen, setIsSizeModalOpen] = useState(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [addedToast, setAddedToast] = useState(false);

  const [userHeight, setUserHeight] = useState(178);
  const [userWeight, setUserWeight] = useState(78);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedGov, setSelectedGov] = useState(GOVERNORATES[0]);
  const [customerAddress, setCustomerAddress] = useState('');
  const [customCanisterName, setCustomCanisterName] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [formError, setFormError] = useState('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [pendingOrderId, setPendingOrderId] = useState(null);
  const [failedOrderDraft, setFailedOrderDraft] = useState(null);

  // CLOUD DATABASE STATE
  const [cloudConfig, setCloudConfig] = useState(() => getCloudConfig());
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudStatusMsg, setCloudStatusMsg] = useState('');
  const [isCloudSettingsOpen, setIsCloudSettingsOpen] = useState(false);
  const [draftSupabaseUrl, setDraftSupabaseUrl] = useState(() => getCloudConfig().supabaseUrl);
  const [draftSupabaseKey, setDraftSupabaseKey] = useState(() => getCloudConfig().supabaseAnonKey);
  const [draftSheetsUrl, setDraftSheetsUrl] = useState(() => getCloudConfig().sheetsWebhookUrl);

  // OWNER DASHBOARD ADMIN STATE
  // The owner entry point is hidden from customers; open the site with #owner to see it.
  const [showOwnerEntry, setShowOwnerEntry] = useState(() =>
    typeof window !== 'undefined' && window.location.hash === '#owner'
  );
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#owner') {
        setShowOwnerEntry(true);
        setIsAdminDashboardOpen(true);
      }
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
  const [ownerSession, setOwnerSession] = useState(null); // { provider, accessToken | ownerToken }
  const isAdminUnlocked = ownerSession !== null;
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [ownerTokenInput, setOwnerTokenInput] = useState('');
  const [ownerLoginError, setOwnerLoginError] = useState('');
  const [ownerLoginLoading, setOwnerLoginLoading] = useState(false);
  const [ownerFilterMode, setOwnerFilterMode] = useState('all'); // 'today' | 'all'
  const [ownerSearchQuery, setOwnerSearchQuery] = useState('');

  const handleOwnerLogin = async (e) => {
    e.preventDefault();
    setOwnerLoginError('');
    if (cloudConfig.provider === 'local') {
      setOwnerLoginError('No cloud database is connected yet. Open "Cloud Setup" below, or see the README.');
      return;
    }
    setOwnerLoginLoading(true);
    try {
      const session = await ownerSignIn(
        { email: ownerEmail, password: ownerPassword, token: ownerTokenInput },
        cloudConfig
      );
      setOwnerSession(session);
      setOwnerPassword('');
    } catch (err) {
      setOwnerLoginError(err.message || 'Sign-in failed.');
    } finally {
      setOwnerLoginLoading(false);
    }
  };

  const handleOwnerLogout = () => {
    setOwnerSession(null);
    setOwnerTokenInput('');
    setIsCloudSettingsOpen(false);
  };

  const syncOrdersFromCloud = useCallback(async (session, cfg) => {
    if (!session || cfg.provider === 'local') return;
    setCloudSyncing(true);
    setCloudStatusMsg('');
    try {
      const res = await fetchOrdersFromCloud(session, cfg);
      if (res.synced) {
        setSavedOrdersList((prevLocal) => {
          const map = new Map();
          res.orders.forEach((o) => map.set(o.orderId, o));
          prevLocal.forEach((o) => {
            if (!map.has(o.orderId)) map.set(o.orderId, o);
          });
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAtIso || 0).getTime() - new Date(a.createdAtIso || 0).getTime()
          );
        });
        setPublicOrderCount(res.orders.length);
        setCloudStatusMsg(
          `Loaded ${res.orders.length} order(s) from ${res.provider === 'supabase' ? 'Supabase' : 'Google Sheets'}.`
        );
      }
    } catch (err) {
      if (/expired/i.test(err.message || '')) setOwnerSession(null);
      setCloudStatusMsg(err.message || 'Could not load orders. Showing orders saved on this device.');
    } finally {
      setCloudSyncing(false);
    }
  }, []);

  // Owner only: load orders after signing in. Customers never download order data.
  useEffect(() => {
    if (isAdminDashboardOpen && ownerSession) {
      syncOrdersFromCloud(ownerSession, cloudConfig);
    }
  }, [isAdminDashboardOpen, ownerSession, cloudConfig, syncOrdersFromCloud]);

  // Public First-100 counter.
  const refreshPublicOrderCount = useCallback(async () => {
    const count = await fetchPublicOrderCount(cloudConfig);
    if (count !== null) setPublicOrderCount(count);
  }, [cloudConfig]);

  useEffect(() => {
    refreshPublicOrderCount();
  }, [refreshPublicOrderCount]);

  // Keep orders placed on this device in local storage (backup / local mode).
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ORDERS_STORAGE_KEY, JSON.stringify(savedOrdersList.slice(0, 500)));
    } catch {}
  }, [savedOrdersList]);

  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const [aiVibeInput, setAiVibeInput] = useState('Night out in New Cairo after a heavy chest & shoulders session');
  const [aiStylistLoading, setAiStylistLoading] = useState(false);
  const [aiStylistError, setAiStylistError] = useState('');
  const [aiStylistResult, setAiStylistResult] = useState({
    colorId: 'carbon-black',
    recommendedSize: 'L',
    headline: 'Stealth Dusk Street-to-Gym Look',
    whyThisColor: 'Carbon Black highlights the contrast athletic shoulder piping under city lights while keeping a sharp, muscular V-taper silhouette.',
    pantsAndShoes: 'Pair with dark charcoal slim-tapered cargo denim, a silver wristwatch, and clean white or triple-black athletic runners.',
    canisterReuseIdea: 'Use your label-free silver-lid clear jar on your desk to store pre-workout scoops, gym wrist wraps, and daily watches.',
    arabicTagline: 'شياكة الشارع وأداء الجيم في تيشيرت واحد — ELCLASSICO'
  });

  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState(null);

  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      text: 'Welcome to RISK EGYPT! Ask me in English or العامية المصرية about the ELCLASSICO 399 EGP First 100 Sale, custom canister names, sizing, or shipping!'
    }
  ]);

  const handleGenerateAiStyle = async (customPrompt) => {
    const queryText = customPrompt || aiVibeInput;
    if (!queryText.trim()) return;

    setAiStylistLoading(true);
    setAiStylistError('');
    setTtsAudioUrl(null);

    const systemInstruction = `You are the Lead Streetwear & Athletic Stylist for RISK Egypt, creator of the signature 'ELCLASSICO' Performance Tee.
The ELCLASSICO tee is currently ${isFirst100Closed ? '450 EGP (or 2-Tee Bundle)' : 'on First 100 Orders Launch Sale for 399 EGP'}. Every shirt comes rolled inside a reusable crystal-clear canister with a brushed-silver aluminum screw lid and minimalist black geometric R decal.
Available colorIds: carbon-black, slate-gray, electric-pink, deep-maroon, olive-green, mocha-brown.
Available sizes: S, M, L, XL, XXL. Current user height: ${userHeight}cm, weight: ${userWeight}kg.`;

    const payload = {
      contents: [{ role: 'user', parts: [{ text: `Customer Vibe: "${queryText}". Stats: ${userHeight}cm, ${userWeight}kg.` }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            colorId: { type: 'STRING', enum: ['carbon-black', 'slate-gray', 'electric-pink', 'deep-maroon', 'olive-green', 'mocha-brown'] },
            recommendedSize: { type: 'STRING', enum: ['S', 'M', 'L', 'XL', 'XXL'] },
            headline: { type: 'STRING' },
            whyThisColor: { type: 'STRING' },
            pantsAndShoes: { type: 'STRING' },
            canisterReuseIdea: { type: 'STRING' },
            arabicTagline: { type: 'STRING' }
          },
          propertyOrdering: ['colorId', 'recommendedSize', 'headline', 'whyThisColor', 'pantsAndShoes', 'canisterReuseIdea', 'arabicTagline']
        }
      }
    };

    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
      const result = await fetchWithBackoff(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const rawJson = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawJson) {
        const parsed = JSON.parse(rawJson);
        setAiStylistResult(parsed);
        const matchedColor = COLORS.find((c) => c.id === parsed.colorId);
        if (matchedColor) setSelectedColor(matchedColor);
        if (parsed.recommendedSize) setSelectedSize(parsed.recommendedSize);
      }
    } catch (err) {
      setAiStylistError(err.message || 'Failed to generate AI recommendation.');
    } finally {
      setAiStylistLoading(false);
    }
  };

  const handlePlayStylistVoice = async () => {
    if (!aiStylistResult || ttsLoading) return;
    setTtsLoading(true);
    try {
      const matchedColor = COLORS.find((c) => c.id === aiStylistResult.colorId) || selectedColor;
      const script = `Say in an upbeat athletic voice: Yo athlete! For your ${aiStylistResult.headline}, rock the RISK ELCLASSICO in ${matchedColor.name}, size ${aiStylistResult.recommendedSize}. ${aiStylistResult.whyThisColor} ${aiStylistResult.pantsAndShoes}`;

      const payload = {
        contents: [{ parts: [{ text: script }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } } }
        },
        model: 'gemini-2.5-flash-preview-tts'
      };

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`;
      const result = await fetchWithBackoff(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const part = result?.candidates?.[0]?.content?.parts?.[0];
      const audioData = part?.inlineData?.data;
      if (audioData) {
        const pcmBuffer = base64ToArrayBuffer(audioData);
        const pcm16 = new Int16Array(pcmBuffer);
        const wavBlob = pcmToWav(pcm16, 24000);
        const url = URL.createObjectURL(wavBlob);
        setTtsAudioUrl(url);
        const audio = new Audio(url);
        audio.play().catch(() => {});
      }
    } catch (e) {
      setAiStylistError('Voice preview temporarily unavailable.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleSendConciergeChat = async (e) => {
    if (e) e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    const updatedMessages = [...chatMessages, { role: 'user', text: trimmed }];
    setChatMessages(updatedMessages);
    setChatInput('');
    setChatLoading(true);

    const systemPrompt = `You are the official AI Concierge for RISK EGYPT.
Key Facts:
- ELCLASSICO Performance Tee
- Price: ${isFirst100Closed ? '450 EGP (or 2-Tee Bundle 749 EGP)' : '399 EGP (First 100 Orders Launch Sale, was 450 EGP)'}.
- Packaging: Crystal-clear canister with brushed-silver screw lid and black geometric R decal. Customers can add a Custom Name on the canister at checkout!
- Payment: COD, Vodafone Cash (01004458459), InstaPay (01004458459).
- WhatsApp: 01004458459.
Reply concisely (2-4 sentences max) in English or Egyptian Arabic.`;

    try {
      const contents = updatedMessages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }]
      }));

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
      const result = await fetchWithBackoff(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents, systemInstruction: { parts: [{ text: systemPrompt }] } })
      });

      const replyText = result?.candidates?.[0]?.content?.parts?.[0]?.text || 'You can grab your ELCLASSICO Canister right now via WhatsApp at 01004458459!';
      setChatMessages((prev) => [...prev, { role: 'assistant', text: replyText }]);
    } catch (err) {
      setChatMessages((prev) => [...prev, { role: 'assistant', text: 'Connection busy—ELCLASSICO is available now! WhatsApp: 01004458459.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  const recommendedSize = useMemo(() => {
    let baseIndex = 2; // L
    if (userWeight < 66 && userHeight < 173) baseIndex = 0;
    else if (userWeight < 76 && userHeight < 180) baseIndex = 1;
    else if (userWeight < 88 && userHeight < 186) baseIndex = 2;
    else if (userWeight < 100) baseIndex = 3;
    else baseIndex = 4;
    return SIZES[baseIndex].id;
  }, [userHeight, userWeight]);

  // Keep cart prices in line with the current offer (e.g. after the First 100 sale ends),
  // so customers are never charged a price that is no longer valid.
  useEffect(() => {
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const price = item.isBundle ? 749 : currentUnitPrice;
        const originalPrice = item.isBundle ? 900 : 450;
        const title = item.isBundle
          ? 'RISK ELCLASSICO 2-Tee Bundle (2 Canisters)'
          : isFirst100Closed
          ? 'RISK ELCLASSICO Performance Tee'
          : 'RISK ELCLASSICO Performance Tee (First 100 Sale)';
        if (item.price === price && item.originalPrice === originalPrice && item.title === title) return item;
        changed = true;
        return { ...item, price, originalPrice, title };
      });
      return changed ? next : prev;
    });
  }, [currentUnitPrice, isFirst100Closed]);

  const cartCount = useMemo(() => cart.reduce((acc, entry) => acc + entry.quantity, 0), [cart]);
  const subtotalEGP = useMemo(() => cart.reduce((acc, entry) => acc + entry.price * entry.quantity, 0), [cart]);
  const totalSavingsEGP = useMemo(() => cart.reduce((acc, entry) => acc + Math.max(0, entry.originalPrice - entry.price) * entry.quantity, 0), [cart]);
  const shippingCostEGP = selectedGov.shipping;
  const grandTotalEGP = subtotalEGP + shippingCostEGP;

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const activeStudioTotal = selectedTier === 'bundle2' && isFirst100Closed ? 749 : itemQuantity * currentUnitPrice;

  const handleAddToCart = (openDrawerAfter = true) => {
    const isBundle = selectedTier === 'bundle2' && isFirst100Closed;
    const itemTitle = isBundle
      ? 'RISK ELCLASSICO 2-Tee Bundle (2 Canisters)'
      : isFirst100Closed
      ? 'RISK ELCLASSICO Performance Tee'
      : 'RISK ELCLASSICO Performance Tee (First 100 Sale)';
    const unitPrice = isBundle ? 749 : currentUnitPrice;
    const origPrice = isBundle ? 900 : 450;
    const qtyToAdd = isBundle ? 1 : itemQuantity;

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.color.id === selectedColor.id && item.size === selectedSize && Boolean(item.isBundle) === isBundle
      );
      if (existingIndex > -1) {
        // Immutable update (the old code mutated state, which double-added items in StrictMode).
        return prev.map((item, idx) =>
          idx === existingIndex ? { ...item, quantity: Math.min(50, item.quantity + qtyToAdd) } : item
        );
      }
      return [
        ...prev,
        {
          id: `elclassico-${selectedColor.id}-${selectedSize}-${isBundle ? 'bundle' : 'single'}-${Date.now()}`,
          title: itemTitle,
          isBundle,
          price: unitPrice,
          originalPrice: origPrice,
          quantity: qtyToAdd,
          color: selectedColor,
          size: selectedSize
        }
      ];
    });

    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2600);
    if (openDrawerAfter) setIsCartOpen(true);
  };

  const buildWhatsAppUrl = (message) =>
    `https://wa.me/${WHATSAPP_INTL}?text=${encodeURIComponent(message)}`;

  const openWhatsAppDirect = (customMessage) => {
    window.open(buildWhatsAppUrl(customMessage), '_blank', 'noopener,noreferrer');
  };

  const quickWhatsAppMessage = useMemo(() => {
    const isBundle = selectedTier === 'bundle2' && isFirst100Closed;
    const total = isBundle ? 749 : currentUnitPrice * itemQuantity;
    let details = `⚡ *RISK EGYPT — NEW ELCLASSICO ORDER LIST* ⚡\n`;
    details += `━━━━━━━━━━━━━━━━━━━━\n`;
    details += `👕 *Item:* ${isBundle ? '2-Tee Bundle (2x ELCLASSICO + 2 Silver-Lid Canisters)' : 'ELCLASSICO Performance Tee + Silver-Lid Canister'}\n`;
    details += `🎨 *Selected Color:* ${selectedColor.name} (${selectedColor.arabicName})\n`;
    details += `📏 *Selected Size:* ${selectedSize}\n`;
    details += `🔢 *Quantity:* ${isBundle ? '1x Bundle (2 Canisters)' : `${itemQuantity}x Canister(s)`}\n`;
    details += `🔥 *Price:* ${total} EGP\n`;
    details += `━━━━━━━━━━━━━━━━━━━━\n`;
    details += `📱 *WhatsApp Order Line:* ${WHATSAPP_DISPLAY}\n`;
    details += `💳 *Vodafone Cash Wallet:* ${VODAFONE_CASH_NUMBER}\n`;
    details += `💳 *InstaPay Handle:* ${INSTAPAY_HANDLE} (${INSTAPAY_NUMBER})\n`;
    details += `Please confirm my ELCLASSICO order list!`;
    return details;
  }, [selectedColor, selectedSize, itemQuantity, selectedTier, isFirst100Closed, currentUnitPrice]);

  const updateCartQuantity = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, quantity: Math.min(50, Math.max(0, item.quantity + delta)) } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCompleteOrder = async (e) => {
    e.preventDefault();
    if (isSubmittingOrder) return;
    setFormError('');

    if (cart.length === 0) {
      setFormError('Your cart is empty. Add a tee before checking out.');
      return;
    }

    const name = customerName.trim().replace(/\s+/g, ' ');
    if (name.length < 3) {
      setFormError('Please enter your full name for delivery.');
      return;
    }

    const cleanPhone = normalizeEgyptPhone(customerPhone);
    const egyptPhoneRegex = /^01[0125][0-9]{8}$/;
    if (!egyptPhoneRegex.test(cleanPhone)) {
      setFormError('Please enter a valid 11-digit Egyptian mobile number (e.g., 01012345678).');
      return;
    }

    const address = customerAddress.trim();
    if (address.length < 10) {
      setFormError('Please enter your detailed street, building, and apartment address.');
      return;
    }

    const paymentLabels = {
      cod: 'Cash on Delivery (الدفع عند الاستلام)',
      vodafone: `Vodafone Cash (${VODAFONE_CASH_NUMBER})`,
      instapay: `InstaPay (${INSTAPAY_NUMBER})`
    };

    const now = new Date();
    // Reuse the same ID if the customer retries after an error, so the order is never duplicated.
    const orderId = pendingOrderId || generateOrderId(now);
    setPendingOrderId(orderId);

    const orderSummaryObj = {
      orderId,
      date: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      createdAtIso: now.toISOString(),
      customerName: name.slice(0, 120),
      customerPhone: cleanPhone,
      governorate: selectedGov.name,
      eta: selectedGov.eta,
      address: address.slice(0, 500),
      customCanisterName: customCanisterName.trim().slice(0, 30),
      notes: customerNotes.trim().slice(0, 500),
      paymentMethod: paymentLabels[paymentMethod],
      items: cart,
      subtotal: subtotalEGP,
      shipping: shippingCostEGP,
      savings: totalSavingsEGP,
      total: grandTotalEGP,
      cloudSynced: false
    };

    setIsSubmittingOrder(true);
    let syncResult;
    try {
      syncResult = await saveOrderToCloud(orderSummaryObj, cloudConfig);
      orderSummaryObj.cloudSynced = Boolean(syncResult.synced);
    } catch (err) {
      // The order did NOT reach the store. Keep the form filled in and let the customer retry
      // or send it over WhatsApp instead — never show a false "order confirmed".
      setFormError(
          `${err.message || 'We could not submit your order.'} Please try again, or send your order to us on WhatsApp.`
      );
      setFailedOrderDraft(orderSummaryObj);
      setIsSubmittingOrder(false);
      return;
    }
    setIsSubmittingOrder(false);

    setSavedOrdersList((prev) => [orderSummaryObj, ...prev.filter((o) => o.orderId !== orderId)]);
    if (syncResult.synced) {
      setPublicOrderCount((c) => (c === null ? c : c + 1));
      refreshPublicOrderCount();
    }

    setConfirmedOrder({ ...orderSummaryObj, syncResult });
    setFailedOrderDraft(null);
    setPendingOrderId(null);
    setCart([]);
    setCustomerNotes('');
    setCustomCanisterName('');
  };

  const formatReceiptMessage = (order) => {
    if (!order) return '';
    let msg = `⚡ *RISK EGYPT — COMPREHENSIVE ORDER LIST #${order.orderId}* ⚡\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `👤 *Customer Name:* ${order.customerName}\n`;
    msg += `📱 *Phone Number:* ${order.customerPhone}\n`;
    msg += `📍 *Governorate:* ${order.governorate}\n`;
    msg += `🚚 *Delivery ETA:* ${order.eta}\n`;
    msg += `🏠 *Delivery Address:* ${order.address}\n`;
    if (order.customCanisterName) msg += `🏷️ *Custom Name on Canister:* ${order.customCanisterName}\n`;
    if (order.notes) msg += `📝 *Customer Notes:* ${order.notes}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `📦 *ORDERED ITEMS LIST:*\n`;

    order.items.forEach((entry, idx) => {
      msg += `${idx + 1}. *${entry.title}*\n`;
      msg += `   • Color: ${entry.color.name} (${entry.color.arabicName || ''})\n`;
      msg += `   • Size: ${entry.size}\n`;
      msg += `   • Quantity: ${entry.quantity}x Canister(s)\n`;
      msg += `   • Unit Price: ${entry.price} EGP\n`;
      msg += `   • Item Total: ${entry.price * entry.quantity} EGP\n`;
    });

    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `💵 *Subtotal:* ${order.subtotal} EGP\n`;
    msg += `🚚 *Shipping Fee:* ${order.shipping} EGP\n`;
    msg += `🔥 *Launch Savings:* ${order.savings} EGP\n`;
    msg += `⚡ *GRAND TOTAL DUE:* *${order.total} EGP*\n`;
    msg += `💳 *Payment Method:* ${order.paymentMethod}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `📲 Sent directly to WhatsApp Line: ${WHATSAPP_DISPLAY}\n`;
    msg += `Vodafone Cash & InstaPay: ${VODAFONE_CASH_NUMBER}`;
    return msg;
  };

  const todayKey = getLocalDateKey(new Date());
  const todaysOrdersCount = useMemo(
    () => savedOrdersList.filter((o) => getLocalDateKey(o.createdAtIso || o.date) === todayKey).length,
    [savedOrdersList, todayKey]
  );

  const filteredOwnerOrders = useMemo(() => {
    const q = ownerSearchQuery.trim().toLowerCase();
    return savedOrdersList.filter((ord) => {
      if (ownerFilterMode === 'today') {
        if (getLocalDateKey(ord.createdAtIso || ord.date) !== todayKey) return false;
      }
      if (!q) return true;
      return (
        (ord.orderId || '').toLowerCase().includes(q) ||
        (ord.customerName || '').toLowerCase().includes(q) ||
        (ord.customerPhone || '').toLowerCase().includes(q) ||
        (ord.governorate || '').toLowerCase().includes(q) ||
        (ord.customCanisterName || '').toLowerCase().includes(q)
      );
    });
  }, [savedOrdersList, ownerFilterMode, ownerSearchQuery, todayKey]);

  const handleSaveCloudSettings = async (e) => {
    e.preventDefault();
    const nextCfg = {
      supabaseUrl: draftSupabaseUrl.trim().replace(/\/+$/, ''),
      supabaseAnonKey: draftSupabaseKey.trim(),
      sheetsWebhookUrl: draftSheetsUrl.trim(),
    };
    saveCloudConfig(nextCfg);
    const reloaded = getCloudConfig();
    setCloudConfig(reloaded);
    setIsCloudSettingsOpen(false);
    // A new connection needs a fresh sign-in.
    setOwnerSession(null);
    setCloudStatusMsg(
      reloaded.provider !== 'local'
        ? 'Connection saved on this device. Sign in to load orders.'
        : 'Cloud connection cleared — orders will only arrive through WhatsApp.'
    );
  };

  return (
    <div
      className="min-h-screen bg-white dark:bg-[#0a0a0a] text-[#0a0a0a] dark:text-white selection:bg-[#0a0a0a] dark:selection:bg-white selection:text-white dark:selection:text-[#0a0a0a] overflow-x-hidden transition-colors duration-300"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      {addedToast && (
        <div className="fixed top-24 right-5 z-50 bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-wider shadow-2xl border border-zinc-700 dark:border-zinc-300 flex items-center gap-2 animate-bounce">
          <Check className="w-4 h-4 stroke-[3]" />
          <span>ELCLASSICO Canister Added to Cart!</span>
        </div>
      )}

      {/* Top Launch Sale Bar */}
      <div className="bg-[#0a0a0a] dark:bg-zinc-950 text-white text-[11px] sm:text-xs font-bold uppercase tracking-widest py-2.5 px-4 border-b border-zinc-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 fill-white shrink-0" />
            {isFirst100Closed ? (
              <span>
                FIRST 100 SALE COMPLETED • <span className="underline underline-offset-4 font-black">2-TEE BUNDLE NOW UNLOCKED (749 EGP)</span>
              </span>
            ) : (
              <span>
                FIRST 100 ORDERS LAUNCH SALE: <span className="underline underline-offset-4 font-black">399 EGP</span> (WAS 450 EGP) • {remainingFirst100} / 100 LEFT
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-300">
            <a
              href={buildWhatsAppUrl("Hello RISK Egypt! I would like to order the ELCLASSICO Performance Tee.")}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline hover:text-white transition-colors"
            >
              WHATSAPP: {WHATSAPP_DISPLAY}
            </a>
            <span className="hidden md:inline text-zinc-600">•</span>
            <span className="hidden md:inline">VODAFONE CASH: {VODAFONE_CASH_NUMBER}</span>
          </div>
        </div>
      </div>

      {/* Sticky Header with Dark / Light Mode Toggle */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-xl border-b border-zinc-200 dark:border-zinc-800 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
          <div
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#0a0a0a] dark:bg-white border border-zinc-900 dark:border-zinc-200 group-hover:opacity-90 flex items-center justify-center transition-all shadow-sm">
              <GeometricRLogo
                className="w-7 h-7"
                color={themeMode === 'dark' ? '#0a0a0a' : '#ffffff'}
                cutoutColor={themeMode === 'dark' ? '#ffffff' : '#0a0a0a'}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black italic tracking-widest text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                  RISK
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-[#0a0a0a] dark:text-white font-black uppercase">
                  EGYPT
                </span>
              </div>
              <ElClassicoWordmark sizeClass="text-[11px]" className="text-zinc-600 dark:text-zinc-400" />
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <button type="button" onClick={() => scrollToSection('signature-shirts')} className="hover:text-[#0a0a0a] dark:hover:text-white transition-colors">
              The 6 Shirts
            </button>
            <button type="button" onClick={() => scrollToSection('lookbook-section')} className="hover:text-[#0a0a0a] dark:hover:text-white transition-colors">
              Real Model Lookbook
            </button>
            <button type="button" onClick={() => scrollToSection('product-studio')} className="hover:text-[#0a0a0a] dark:hover:text-white transition-colors">
              Order Canister ({currentUnitPrice} EGP)
            </button>
            {AI_ENABLED && (
              <button type="button" onClick={() => scrollToSection('ai-stylist')} className="hover:text-[#0a0a0a] dark:hover:text-white transition-colors flex items-center gap-1 text-[#0a0a0a] dark:text-white">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Style Lab</span>
              </button>
            )}
            {showOwnerEntry && (
              <button type="button" onClick={() => setIsAdminDashboardOpen(true)} className="hover:text-[#0a0a0a] dark:hover:text-white transition-colors flex items-center gap-1 text-zinc-700 dark:text-zinc-300 font-black">
                <Shield className="w-3.5 h-3.5" />
                <span>Owner Orders</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleThemeMode}
              aria-label="Toggle Dark or Light Mode"
              title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-[#0a0a0a] dark:text-white text-xs font-black uppercase tracking-wider transition-all"
            >
              {themeMode === 'dark' ? (
                <>
                  <Sun className="w-4 h-4" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <a
              href={buildWhatsAppUrl("Hello RISK Egypt! I would like to order the ELCLASSICO Performance Tee.")}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#141416] hover:bg-[#0a0a0a] hover:text-white dark:hover:bg-white dark:hover:text-[#0a0a0a] border border-zinc-300 dark:border-zinc-700 text-[#0a0a0a] dark:text-white text-xs font-black uppercase tracking-wider transition-all"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{WHATSAPP_DISPLAY}</span>
            </a>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] font-black text-xs uppercase tracking-wider transition-all shadow-md"
            >
              <ShoppingBag className="w-4 h-4 stroke-[2.2]" />
              <span className="hidden sm:inline">Canister Cart</span>
              <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#0a0a0a] text-[#0a0a0a] dark:text-white text-xs font-black">{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-10 sm:py-16 lg:py-20 bg-white dark:bg-[#0a0a0a] border-b border-zinc-200 dark:border-zinc-800 overflow-hidden transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-[#0a0a0a] dark:text-white text-xs font-black uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>
                  {isFirst100Closed
                    ? 'DROP 01 • 2-TEE BUNDLE UNLOCKED'
                    : `DROP 01 • FIRST 100 ORDERS SALE: 399 EGP (${ordersClaimedCount}/100)`}
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-zinc-500 dark:text-zinc-400">
                  OFFICIAL SIGNATURE PERFORMANCE SERIES
                </div>
                <h1 className="text-4xl sm:text-6xl font-black uppercase leading-[0.98] tracking-tight text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                  MEET <ElClassicoWordmark sizeClass="text-4xl sm:text-6xl" />{' '}
                  <span className="block text-zinc-500 dark:text-zinc-400 mt-1">SEALED IN CLEAR ARMOR.</span>
                </h1>
              </div>

              <p className="text-zinc-600 dark:text-zinc-300 text-sm sm:text-base leading-relaxed max-w-xl">
                Engineered for Egyptian athletes. Diagonal-weave breathable micro-mesh with contrast shoulder piping, delivered rolled inside our reusable <strong className="text-[#0a0a0a] dark:text-white">label-free crystal-clear canister</strong> with a brushed-silver aluminum screw lid.
              </p>

              <div className="bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 transition-colors">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                    {isFirst100Closed ? 'Standard Launch Price' : 'First 100 Orders Launch Price'}
                  </span>
                  <div className="flex items-baseline gap-3 mt-0.5">
                    <span className="text-3xl sm:text-4xl font-black text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                      {currentUnitPrice} EGP
                    </span>
                    {!isFirst100Closed && (
                      <>
                        <span className="text-sm text-zinc-400 line-through font-bold">450 EGP</span>
                        <span className="px-2.5 py-0.5 rounded bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] text-[11px] font-black uppercase">
                          Save 51 EGP
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-bold">
                    {isFirst100Closed ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0a0a0a] dark:text-white" />
                        <span>2-Tee Bundle Unlocked!</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-[#0a0a0a] dark:text-white" />
                        <span>2-Tee Bundle Unlocks After First 100 Sale</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3.5">
                <button
                  type="button"
                  onClick={() => scrollToSection('product-studio')}
                  className="flex-1 bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider py-4 px-6 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-lg transition-all"
                >
                  <ShoppingBag className="w-5 h-5 stroke-[2.2]" />
                  <span>Claim Your {currentUnitPrice} EGP Canister</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>

                <a
                  href={buildWhatsAppUrl(quickWhatsAppMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white dark:bg-[#141416] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[#0a0a0a] dark:text-white border border-zinc-300 dark:border-zinc-700 font-black uppercase tracking-wider py-4 px-6 rounded-2xl text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp Order ({WHATSAPP_DISPLAY})</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
                  <div className="text-xs font-black text-[#0a0a0a] dark:text-white uppercase">Silver-Lid Jar</div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Custom Name Option</div>
                </div>
                <div className="bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
                  <div className="text-xs font-black text-[#0a0a0a] dark:text-white uppercase">{WHATSAPP_DISPLAY}</div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">WhatsApp &amp; VF Cash</div>
                </div>
                <div className="bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
                  <div className="text-xs font-black text-[#0a0a0a] dark:text-white uppercase">24-48H Egypt</div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">COD &amp; InstaPay</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1.5 rounded-2xl">
                {[
                  { id: 'model', label: 'Real Model Photo' },
                  { id: 'split', label: 'Real Shirt + Canister Photo' },
                  { id: 'stack', label: '6-Shirt Stack & Jar Photo' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHeroViewMode(tab.id)}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                      heroViewMode === tab.id ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] shadow-sm' : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0a0a0a] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {heroViewMode === 'model' && (
                <RealModelPhotoShowcase
                  selectedColor={selectedColor}
                  customPhotoUrl={customPhotos['real-model']}
                  onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                  isFirst100Closed={isFirst100Closed}
                />
              )}

              {heroViewMode === 'split' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 min-h-[460px] items-center">
                  <div className="h-[390px]">
                    <StudioMannequinTeeCard
                      colorObj={selectedColor}
                      customPhotoUrl={customPhotos[selectedColor.id]}
                      onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                    />
                  </div>
                  <div className="h-[390px]">
                    <SilverLidCanisterPhoto
                      colorObj={selectedColor}
                      customPhotoUrl={customPhotos['canister-stack']}
                      onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                    />
                  </div>
                </div>
              )}

              {heroViewMode === 'stack' && (
                <CollectionHeroBanner
                  customPhotoUrl={customPhotos['collection-banner']}
                  onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                />
              )}

              <div className="bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                  Preview Colorway: <strong className="text-[#0a0a0a] dark:text-white">{selectedColor.name}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {COLORS.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setSelectedColor(col)}
                      title={col.name}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        selectedColor.id === col.id
                          ? 'border-[#0a0a0a] dark:border-white scale-115 ring-2 ring-[#0a0a0a]/25 dark:ring-white/30 ring-offset-2 dark:ring-offset-[#141416]'
                          : 'border-zinc-300 dark:border-zinc-700 hover:scale-105'
                      }`}
                      style={{ backgroundColor: col.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The 6 Signature Performance Shirts Section */}
      <section id="signature-shirts" className="py-16 sm:py-20 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#0d0d0f] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mb-2 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0a0a0a] dark:text-white" />
                <span>OFFICIAL STUDIO MANNEQUIN COLLECTION</span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-black uppercase text-[#0a0a0a] dark:text-white tracking-tight" style={{ fontFamily: "'Oswald', sans-serif" }}>
                THE 6 SIGNATURE <ElClassicoWordmark sizeClass="text-3xl sm:text-5xl" /> SHIRTS
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-md">
              Click any of the 6 <strong className="text-[#0a0a0a] dark:text-white">ELCLASSICO</strong> colorways below to select it in the studio and watch it roll into your transparent silver-lid canister.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {COLORS.map((colorItem) => {
              const isSelected = selectedColor.id === colorItem.id;
              return (
                <div
                  key={colorItem.id}
                  onClick={() => setSelectedColor(colorItem)}
                  className={`group rounded-3xl overflow-hidden border transition-all duration-300 cursor-pointer flex flex-col justify-between bg-white dark:bg-[#141416] ${
                    isSelected
                      ? 'border-[#0a0a0a] dark:border-white ring-2 ring-[#0a0a0a]/15 dark:ring-white/20 shadow-xl'
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 shadow-sm'
                  }`}
                >
                  <div className="relative h-80 w-full p-2">
                    <StudioMannequinTeeCard
                      colorObj={colorItem}
                      customPhotoUrl={customPhotos[colorItem.id]}
                      onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                    />
                    <div className="absolute top-5 left-5 z-20 px-3 py-1 rounded-full bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-700 text-[10px] font-black uppercase tracking-wider text-[#0a0a0a] dark:text-white shadow-sm">
                      {colorItem.badge}
                    </div>
                    {isSelected && (
                      <div className="absolute top-5 right-5 z-20 w-8 h-8 rounded-full bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] flex items-center justify-center shadow-lg border border-white/20">
                        <Check className="w-5 h-5 stroke-[3]" />
                      </div>
                    )}
                  </div>

                  <div className="p-5 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <ElClassicoWordmark sizeClass="text-sm" className="text-zinc-500 dark:text-zinc-400" />
                        <h3 className="text-lg font-black text-[#0a0a0a] dark:text-white uppercase">
                          {colorItem.name} <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">({colorItem.arabicName})</span>
                        </h3>
                      </div>
                      <div className="text-right">
                        {!isFirst100Closed && <span className="text-xs text-zinc-400 line-through block">450 EGP</span>}
                        <span className="text-lg font-black text-[#0a0a0a] dark:text-white">{currentUnitPrice} EGP</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedColor(colorItem);
                          scrollToSection('product-studio');
                        }}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:bg-[#0a0a0a] dark:hover:bg-white hover:text-white dark:hover:text-[#0a0a0a] text-[#0a0a0a] dark:text-white border border-zinc-300 dark:border-zinc-700 text-xs font-black uppercase tracking-wider transition-all"
                      >
                        Select Color
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedColor(colorItem);
                          handleAddToCart(true);
                        }}
                        className="py-2.5 px-4 rounded-xl bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] text-xs font-black uppercase tracking-wider transition-all"
                      >
                        + Cart
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-6">
            <CollectionHeroBanner
              customPhotoUrl={customPhotos['collection-banner']}
              onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
            />
          </div>
        </div>
      </section>

      {/* Real Model Lookbook Section */}
      <section id="lookbook-section" className="py-16 sm:py-20 bg-white dark:bg-[#0a0a0a] border-b border-zinc-200 dark:border-zinc-800 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <RealModelPhotoShowcase
                selectedColor={selectedColor}
                customPhotoUrl={customPhotos['real-model']}
                onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                isFirst100Closed={isFirst100Closed}
              />
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400 text-xs font-black uppercase tracking-widest">
                <Shield className="w-4 h-4 text-[#0a0a0a] dark:text-white" />
                <span>ENGINEERED FOR EGYPTIAN HEAT &amp; HEAVY LIFTS</span>
              </div>

              <h2 className="text-3xl sm:text-5xl font-black uppercase text-[#0a0a0a] dark:text-white tracking-tight" style={{ fontFamily: "'Oswald', sans-serif" }}>
                WHY ATHLETES ROCK <ElClassicoWordmark sizeClass="text-3xl sm:text-5xl" />
              </h2>

              <div className="h-[380px]">
                <StudioMannequinTeeCard
                  colorObj={selectedColor}
                  showHotspots={true}
                  activeHotspot={activeHotspot}
                  onSelectHotspot={(spot) => setActiveHotspot(spot)}
                  customPhotoUrl={customPhotos[selectedColor.id]}
                  onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                />
              </div>

              {activeHotspot && (
                <div className="bg-zinc-50 dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 rounded-2xl p-4 sm:p-5">
                  <div className="text-xs font-black uppercase text-zinc-500 dark:text-zinc-400 mb-1">Selected Feature • Tap Dots Above</div>
                  <h4 className="text-base font-black text-[#0a0a0a] dark:text-white uppercase">{activeHotspot.title}</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1 leading-relaxed">{activeHotspot.desc}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Product Studio Section */}
      <section id="product-studio" className="py-16 sm:py-20 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#0d0d0f] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12 space-y-2">
            <span className="text-xs font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400">DIRECT FACTORY-TO-ATHLETE DROP • 3 SIMPLE STEPS</span>
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
              CONFIGURE YOUR <ElClassicoWordmark sizeClass="text-3xl sm:text-5xl" /> CANISTER
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              {isFirst100Closed
                ? 'First 100 Sale Completed! Single Tee is 450 EGP & 2-Tee Bundle (749 EGP) is now unlocked.'
                : `First 100 Orders Launch Sale: ${currentUnitPrice} EGP per shirt (Save 51 EGP). Packed in our label-free silver-lid clear canister.`}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-5 sticky top-24 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <ElClassicoWordmark sizeClass="text-lg" />
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 font-bold">
                    {selectedColor.name} • Size {selectedSize} • Qty: {selectedTier === 'bundle2' && isFirst100Closed ? '2 (Bundle)' : itemQuantity}
                  </div>
                </div>
                <div className="flex gap-1.5 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  {[
                    { id: 'both', label: 'Tee + Jar' },
                    { id: 'tee', label: 'Tee' },
                    { id: 'canister', label: 'Jar' },
                    { id: 'model', label: 'Model' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBuilderPreviewTab(t.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase transition-all ${
                        builderPreviewTab === t.id ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] shadow-sm' : 'text-zinc-600 dark:text-zinc-400 hover:text-[#0a0a0a] dark:hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {builderPreviewTab === 'both' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-[380px]">
                  <StudioMannequinTeeCard
                    colorObj={selectedColor}
                    customPhotoUrl={customPhotos[selectedColor.id]}
                    onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                  />
                  <SilverLidCanisterPhoto
                    colorObj={selectedColor}
                    customPhotoUrl={customPhotos['canister-stack']}
                    onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                  />
                </div>
              )}

              {builderPreviewTab === 'tee' && (
                <div className="h-[400px]">
                  <StudioMannequinTeeCard
                    colorObj={selectedColor}
                    customPhotoUrl={customPhotos[selectedColor.id]}
                    onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                  />
                </div>
              )}

              {builderPreviewTab === 'canister' && (
                <div className="h-[400px]">
                  <SilverLidCanisterPhoto
                    colorObj={selectedColor}
                    customPhotoUrl={customPhotos['canister-stack']}
                    onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                  />
                </div>
              )}

              {builderPreviewTab === 'model' && (
                <RealModelPhotoShowcase
                  selectedColor={selectedColor}
                  customPhotoUrl={customPhotos['real-model']}
                  onUploadCustomPhoto={isAdminUnlocked ? handleUploadCustomPhoto : null}
                  isFirst100Closed={isFirst100Closed}
                />
              )}
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[#0a0a0a] dark:text-white">STEP 1 • SELECT DROP TIER</span>
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                    {isFirst100Closed ? '100/100 Claimed • Bundle Unlocked' : `${ordersClaimedCount} / 100 Orders Claimed`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => setSelectedTier('single')}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all space-y-1 ${
                      selectedTier === 'single'
                        ? 'border-[#0a0a0a] dark:border-white bg-zinc-50 dark:bg-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141416]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-[#0a0a0a] dark:text-white">
                        {isFirst100Closed ? 'SINGLE CANISTER' : 'FIRST 100 SALE (ACTIVE)'}
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-[#0a0a0a] dark:text-white" />
                    </div>
                    <div className="text-2xl font-black text-[#0a0a0a] dark:text-white">
                      {currentUnitPrice} EGP {!isFirst100Closed && <span className="text-xs text-zinc-400 line-through">450 EGP</span>}
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400">1x ELCLASSICO Tee + Silver-Lid Clear Canister</p>
                  </div>

                  <div
                    onClick={() => {
                      if (isFirst100Closed) {
                        setSelectedTier('bundle2');
                      } else {
                        setBundleNoticeOpen(!bundleNoticeOpen);
                      }
                    }}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all space-y-1 ${
                      isFirst100Closed && selectedTier === 'bundle2'
                        ? 'border-2 border-[#0a0a0a] dark:border-white bg-zinc-50 dark:bg-zinc-900'
                        : isFirst100Closed
                        ? 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#141416] hover:border-[#0a0a0a] dark:hover:border-white'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40 opacity-85 hover:border-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-zinc-700 dark:text-zinc-200 flex items-center gap-1">
                        {isFirst100Closed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>2-TEE BUNDLE</span>
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold">
                        {isFirst100Closed ? 'UNLOCKED' : 'AFTER SALE'}
                      </span>
                    </div>
                    <div className="text-lg font-black text-[#0a0a0a] dark:text-white">
                      {isFirst100Closed ? '749 EGP (Save 151)' : 'Unlocks After First 100'}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {isFirst100Closed ? '2x ELCLASSICO Tees + 2 Clear Canisters' : 'Unlocks right after the first 100 cans are claimed!'}
                    </p>
                  </div>
                </div>

                {bundleNoticeOpen && !isFirst100Closed && (
                  <div className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5">
                    399 EGP is already discounted for the First 100 Orders Launch Sale ({remainingFirst100} remaining). The 2-Tee Bundle automatically unlocks once 100 orders are reached.
                  </div>
                )}

                {selectedTier === 'single' && (
                  <div className="pt-2 flex items-center justify-between border-t border-zinc-200 dark:border-zinc-800">
                    <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">How many {currentUnitPrice} EGP Canisters?</span>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3].map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setItemQuantity(qty)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black uppercase transition-all ${
                            itemQuantity === qty
                              ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a]'
                              : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700 hover:border-[#0a0a0a] dark:hover:border-white'
                          }`}
                        >
                          {qty}x ({qty * currentUnitPrice} EGP)
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[#0a0a0a] dark:text-white">STEP 2 • CHOOSE ELCLASSICO COLOR</span>
                  <span className="text-xs font-bold text-[#0a0a0a] dark:text-white">{selectedColor.name} ({selectedColor.arabicName})</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`p-3 rounded-2xl border text-left flex items-center gap-2.5 transition-all ${
                        selectedColor.id === c.id
                          ? 'border-[#0a0a0a] dark:border-white bg-zinc-100 dark:bg-zinc-900 text-[#0a0a0a] dark:text-white ring-1 ring-[#0a0a0a] dark:ring-white'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141416] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full shrink-0 border border-zinc-300 dark:border-zinc-600" style={{ backgroundColor: c.hex }} />
                      <div className="truncate">
                        <div className="text-xs font-black truncate text-[#0a0a0a] dark:text-white">{c.name}</div>
                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400">{c.arabicName}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[#0a0a0a] dark:text-white">STEP 3 • SELECT ATHLETIC SIZE</span>
                  <button
                    type="button"
                    onClick={() => setIsSizeModalOpen(true)}
                    className="text-xs font-bold text-[#0a0a0a] dark:text-white underline underline-offset-4 flex items-center gap-1 hover:text-zinc-600 dark:hover:text-zinc-300"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Open Fit Calculator ({recommendedSize})</span>
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {SIZES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSize(s.id)}
                      className={`py-3 rounded-2xl border text-center transition-all ${
                        selectedSize === s.id
                          ? 'border-[#0a0a0a] dark:border-white bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] font-black shadow-sm'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141416] text-[#0a0a0a] dark:text-white hover:border-zinc-400 dark:hover:border-zinc-600 font-bold'
                      }`}
                    >
                      <div className="text-sm">{s.label}</div>
                      <div className={`text-[10px] ${selectedSize === s.id ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'}`}>{s.weightRange}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => handleAddToCart(true)}
                  className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider py-4 px-6 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-lg transition-all"
                >
                  <ShoppingBag className="w-5 h-5 stroke-[2.2]" />
                  <span>
                    {selectedTier === 'bundle2' && isFirst100Closed
                      ? `Add 2-Tee Bundle to Cart (${activeStudioTotal} EGP)`
                      : `Add ${itemQuantity}x ELCLASSICO Canister to Cart (${activeStudioTotal} EGP)`}
                  </span>
                </button>

                <a
                  href={buildWhatsAppUrl(quickWhatsAppMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-white dark:bg-[#141416] hover:bg-zinc-100 dark:hover:bg-zinc-900 text-[#0a0a0a] dark:text-white border-2 border-[#0a0a0a] dark:border-white font-black uppercase tracking-wider py-4 px-6 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <MessageSquare className="w-5 h-5" />
                  <span>Instant WhatsApp Order ({WHATSAPP_DISPLAY}) — Structured List</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Gemini AI Stylist Section */}
{AI_ENABLED && (
      <section id="ai-stylist" className="py-16 sm:py-20 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-zinc-500 dark:text-zinc-400 text-xs font-black uppercase tracking-widest mb-1">
                <Wand2 className="w-4 h-4 text-[#0a0a0a] dark:text-white" />
                <span>POWERED BY GEMINI AI • BILINGUAL STYLE LAB</span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-black uppercase text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                AI <ElClassicoWordmark sizeClass="text-3xl sm:text-5xl" /> OUTFIT ADVISOR
              </h2>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md">
              Tell our AI where you are heading in Egypt or your gym split, and it will pick your ideal ELCLASSICO color, size, and silver-lid canister reuse idea.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 space-y-4">
              <label className="block text-xs font-black uppercase text-[#0a0a0a] dark:text-white">Describe Your Vibe, Workout, or Outing:</label>
              <textarea
                rows={3}
                value={aiVibeInput}
                onChange={(e) => setAiVibeInput(e.target.value)}
                className="w-full bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-2xl p-3.5 text-xs text-[#0a0a0a] dark:text-white focus:outline-none"
              />

              {aiStylistError && (
                <div className="text-xs text-zinc-700 dark:text-zinc-200 bg-zinc-200/70 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2">
                  {aiStylistError}
                </div>
              )}

              <button
                type="button"
                disabled={aiStylistLoading}
                onClick={() => handleGenerateAiStyle()}
                className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider py-3.5 px-5 rounded-2xl text-xs flex items-center justify-center gap-2 transition-all"
              >
                {aiStylistLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate AI Recommendation</span>
                  </>
                )}
              </button>
            </div>

            <div className="lg:col-span-7 bg-zinc-50 dark:bg-[#141416] border border-zinc-300 dark:border-zinc-800 rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                <div>
                  <span className="text-[11px] font-black uppercase text-zinc-500 dark:text-zinc-400 block">AI Recommended Combination</span>
                  <h3 className="text-xl font-black text-[#0a0a0a] dark:text-white uppercase">{aiStylistResult.headline}</h3>
                </div>

                <button
                  type="button"
                  disabled={ttsLoading}
                  onClick={handlePlayStylistVoice}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 hover:bg-[#0a0a0a] dark:hover:bg-white hover:text-white dark:hover:text-[#0a0a0a] text-[#0a0a0a] dark:text-white border border-zinc-300 dark:border-zinc-700 text-xs font-black uppercase flex items-center gap-2 transition-all"
                >
                  {ttsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                  <span>Listen</span>
                </button>
              </div>

              {ttsAudioUrl && <audio controls src={ttsAudioUrl} className="w-full h-9" />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-1">
                  <span className="text-[#0a0a0a] dark:text-white font-black uppercase block">Why This Color:</span>
                  <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">{aiStylistResult.whyThisColor}</p>
                </div>
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-1">
                  <span className="text-[#0a0a0a] dark:text-white font-black uppercase block">Full Street Fit:</span>
                  <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">{aiStylistResult.pantsAndShoes}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* FAQ Section */}
      <section id="faq-section" className="py-16 sm:py-20 bg-zinc-50/70 dark:bg-[#0d0d0f] border-b border-zinc-200 dark:border-zinc-800 transition-colors duration-300">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400">GOT QUESTIONS?</span>
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
              FREQUENTLY ASKED QUESTIONS
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={index} className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4"
                  >
                    <span className="text-sm sm:text-base font-black text-[#0a0a0a] dark:text-white">{faq.q}</span>
                    <ChevronDown className={`w-5 h-5 text-[#0a0a0a] dark:text-white shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed border-t border-zinc-200 dark:border-zinc-800 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer & Direct Social Links */}
      <footer className="bg-white dark:bg-[#0a0a0a] border-t border-zinc-200 dark:border-zinc-800 py-14 text-xs text-zinc-600 dark:text-zinc-400 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="bg-zinc-50 dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-sm">
            <div className="text-center lg:text-left space-y-1.5">
              <div className="inline-flex items-center gap-2 text-zinc-500 dark:text-zinc-400 text-[11px] font-black uppercase tracking-widest">
                <Sparkles className="w-3.5 h-3.5 text-[#0a0a0a] dark:text-white" />
                <span>Join the RISK Egypt Athlete Community</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black uppercase text-[#0a0a0a] dark:text-white tracking-tight" style={{ fontFamily: "'Oswald', sans-serif" }}>
                FOLLOW OUR DROPS ON <span className="underline underline-offset-4">INSTAGRAM &amp; TIKTOK</span>
              </h3>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-white dark:bg-zinc-900 hover:bg-[#0a0a0a] dark:hover:bg-white border border-zinc-300 dark:border-zinc-700 hover:border-[#0a0a0a] dark:hover:border-white text-[#0a0a0a] dark:text-white hover:text-white dark:hover:text-[#0a0a0a] font-black uppercase tracking-wider text-xs transition-all shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#0a0a0a] dark:bg-white group-hover:bg-white dark:group-hover:bg-[#0a0a0a] text-white dark:text-[#0a0a0a] group-hover:text-[#0a0a0a] dark:group-hover:text-white flex items-center justify-center transition-colors">
                  <InstagramIconSVG className="w-5 h-5" />
                </div>
                <span>@risk.fit1234</span>
              </a>

              <a
                href={TIKTOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-white dark:bg-zinc-900 hover:bg-[#0a0a0a] dark:hover:bg-white border border-zinc-300 dark:border-zinc-700 hover:border-[#0a0a0a] dark:hover:border-white text-[#0a0a0a] dark:text-white hover:text-white dark:hover:text-[#0a0a0a] font-black uppercase tracking-wider text-xs transition-all shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#0a0a0a] dark:bg-white group-hover:bg-white dark:group-hover:bg-[#0a0a0a] text-white dark:text-[#0a0a0a] group-hover:text-[#0a0a0a] dark:group-hover:text-white flex items-center justify-center transition-colors">
                  <TikTokIconSVG className="w-5 h-5" />
                </div>
                <span>@risk1779</span>
              </a>

              <a
                href={buildWhatsAppUrl("Hello RISK Egypt! I want to order from the website.")}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 border border-[#0a0a0a] dark:border-white text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider text-xs transition-all shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0a0a0a] text-[#0a0a0a] dark:text-white flex items-center justify-center">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <span>WhatsApp {WHATSAPP_DISPLAY}</span>
              </a>
            </div>
          </div>

          <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#0a0a0a] dark:bg-white border border-zinc-900 dark:border-zinc-200 flex items-center justify-center">
                <GeometricRLogo
                  className="w-6 h-6"
                  color={themeMode === 'dark' ? '#0a0a0a' : '#ffffff'}
                  cutoutColor={themeMode === 'dark' ? '#ffffff' : '#0a0a0a'}
                />
              </div>
              <div>
                <span className="text-xl font-black italic text-[#0a0a0a] dark:text-white tracking-widest mr-2" style={{ fontFamily: "'Oswald', sans-serif" }}>
                  RISK EGYPT
                </span>
                <ElClassicoWordmark sizeClass="text-sm" className="text-zinc-600 dark:text-zinc-400" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
              <span>
                WhatsApp Order:{' '}
                <a
                  href={buildWhatsAppUrl("Hello RISK Egypt! I want to place an order.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0a0a0a] dark:text-white font-mono font-black hover:underline"
                >
                  {WHATSAPP_DISPLAY}
                </a>
              </span>
              {showOwnerEntry && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700">•</span>
                  <button
                    type="button"
                    onClick={() => setIsAdminDashboardOpen(true)}
                    className="text-[#0a0a0a] dark:text-white hover:underline font-bold flex items-center gap-1"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Owner Orders Dashboard</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>

      {/* Owner Dashboard Modal (Cloud Sync + First 100 Tracker + Daily Batch + Export CSV) */}
      {isAdminDashboardOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 rounded-3xl max-w-5xl w-full p-6 sm:p-8 relative shadow-2xl max-h-[92vh] overflow-y-auto space-y-6">
            <button
              type="button"
              onClick={() => setIsAdminDashboardOpen(false)}
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-[#0a0a0a] dark:hover:bg-white hover:text-white dark:hover:text-[#0a0a0a] flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-wrap items-center justify-between gap-4 pr-10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0a0a0a] dark:bg-white flex items-center justify-center text-white dark:text-[#0a0a0a] shrink-0">
                  <Shield className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                    Owner Confidential Admin Access
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-black uppercase text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                    ELCLASSICO CUSTOMER ORDERS LIST
                  </h3>
                </div>
              </div>

              {isAdminUnlocked && (
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-black uppercase ${
                      cloudConfig.provider !== 'local'
                        ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] border-[#0a0a0a] dark:border-white'
                        : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    {cloudConfig.provider !== 'local' ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
                    <span>
                      {cloudConfig.provider === 'supabase'
                        ? 'Supabase Online'
                        : cloudConfig.provider === 'sheets'
                        ? 'Google Sheets Online'
                        : 'Local Mode'}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsCloudSettingsOpen((v) => !v)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-[#0a0a0a] dark:text-white flex items-center gap-1.5"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Cloud Setup</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOwnerLogout}
                    className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-[#0a0a0a] dark:text-white flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>

                {/* Cloud Settings Drawer inside Owner Dashboard */}
                {isCloudSettingsOpen && (isAdminUnlocked || cloudConfig.provider === 'local') && (
                  <form onSubmit={handleSaveCloudSettings} className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-black uppercase text-[#0a0a0a] dark:text-white">
                        <Database className="w-4 h-4" />
                        <span>Connect Free Cloud Database (Supabase or Google Sheets Webhook)</span>
                      </div>
                      <button type="button" onClick={() => setIsCloudSettingsOpen(false)} className="text-xs text-zinc-500 hover:underline">
                        Close
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-2">
                        <label className="font-bold block text-[#0a0a0a] dark:text-white">Option 1: Supabase Project URL</label>
                        <input
                          type="url"
                          placeholder="https://xxxx.supabase.co"
                          value={draftSupabaseUrl}
                          onChange={(e) => setDraftSupabaseUrl(e.target.value)}
                          className="w-full bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-[#0a0a0a] dark:text-white font-mono"
                        />
                        <label className="font-bold block text-[#0a0a0a] dark:text-white pt-1">Supabase Anon Public Key</label>
                        <input
                          type="text"
                          placeholder="eyJhbGciOi..."
                          value={draftSupabaseKey}
                          onChange={(e) => setDraftSupabaseKey(e.target.value)}
                          className="w-full bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-[#0a0a0a] dark:text-white font-mono"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="font-bold block text-[#0a0a0a] dark:text-white">Option 2: Google Sheets Apps Script URL</label>
                        <input
                          type="url"
                          placeholder="https://script.google.com/macros/s/.../exec"
                          value={draftSheetsUrl}
                          onChange={(e) => setDraftSheetsUrl(e.target.value)}
                          className="w-full bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-[#0a0a0a] dark:text-white font-mono"
                        />
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed pt-1">
                          For permanent multi-device sync for all customers, also add these keys in your <code className="font-mono">.env</code> / Vercel/Netlify environment variables (<code className="font-mono">VITE_SUPABASE_URL</code> &amp; <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> or <code className="font-mono">VITE_SHEETS_WEBHOOK_URL</code>). Ready-to-run SQL &amp; Apps Script files are included in the project root.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        className="px-4 py-2.5 rounded-xl bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] text-xs font-black uppercase"
                      >
                        Save Connection
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftSupabaseUrl('');
                          setDraftSupabaseKey('');
                          setDraftSheetsUrl('');
                        }}
                        className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-[#0a0a0a] dark:text-white"
                      >
                        Clear Fields
                      </button>
                    </div>
                  </form>
                )}

            {!isAdminUnlocked ? (
              <form onSubmit={handleOwnerLogin} className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4 max-w-md mx-auto text-center">
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  {cloudConfig.provider === 'supabase'
                    ? 'Sign in with the owner account you created in Supabase (Authentication → Users).'
                    : cloudConfig.provider === 'sheets'
                    ? 'Enter the OWNER_TOKEN you set in your Google Apps Script properties.'
                    : 'No order database is connected yet, so orders only reach you through WhatsApp. Connect Supabase or Google Sheets to collect orders here.'}
                </p>
                {cloudStatusMsg && <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{cloudStatusMsg}</p>}
                {ownerLoginError && (
                  <div role="alert" className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 text-xs font-bold rounded-xl">
                    {ownerLoginError}
                  </div>
                )}
                {cloudConfig.provider === 'supabase' && (
                  <>
                    <input
                      type="email"
                      autoComplete="username"
                      placeholder="Owner email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      required
                      className="w-full bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-4 py-3 text-sm text-[#0a0a0a] dark:text-white focus:outline-none"
                    />
                    <input
                      type="password"
                      autoComplete="current-password"
                      placeholder="Password"
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      required
                      className="w-full bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-4 py-3 text-sm text-[#0a0a0a] dark:text-white focus:outline-none"
                    />
                  </>
                )}
                {cloudConfig.provider === 'sheets' && (
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder="Owner token"
                    value={ownerTokenInput}
                    onChange={(e) => setOwnerTokenInput(e.target.value)}
                    required
                    className="w-full bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-4 py-3 text-sm text-[#0a0a0a] dark:text-white focus:outline-none font-mono"
                  />
                )}
                {cloudConfig.provider !== 'local' ? (
                  <button
                    type="submit"
                    disabled={ownerLoginLoading}
                    className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-60 text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider py-3.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2"
                  >
                    {ownerLoginLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Sign In to Owner Dashboard</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCloudSettingsOpen(true)}
                    className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider py-3.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2"
                  >
                    <Settings className="w-4 h-4" />
                    <span>Connect an Order Database</span>
                  </button>
                )}
              </form>
            ) : (
              <div className="space-y-5">

                {/* First 100 Orders Launch Progress Tracker */}
                <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                        First 100 Orders Launch Tracker (عداد أول 100 أوردر)
                      </span>
                      <div className="text-lg sm:text-xl font-black text-[#0a0a0a] dark:text-white">
                        {ordersClaimedCount} / {FIRST_100_LIMIT} Orders{' '}
                        <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                          {isFirst100Closed
                            ? '— Target Reached! 399 EGP Closed & 2-Tee Bundle Unlocked'
                            : `— ${remainingFirst100} remaining before 2-Tee Bundle unlocks`}
                        </span>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] font-mono font-black text-xs">
                      {first100ProgressPct}%
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-[#0a0a0a] dark:bg-white transition-all duration-500"
                      style={{ width: `${first100ProgressPct}%` }}
                    />
                  </div>
                </div>

                {/* Toolbar: Daily Batch Filter + Search + Sync + Export CSV + WhatsApp */}
                <div className="bg-zinc-50 dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOwnerFilterMode('today')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-1.5 transition-all ${
                          ownerFilterMode === 'today'
                            ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a]'
                            : 'bg-white dark:bg-[#141416] text-[#0a0a0a] dark:text-white border border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Today&apos;s Orders ({todaysOrdersCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOwnerFilterMode('all')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                          ownerFilterMode === 'all'
                            ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a]'
                            : 'bg-white dark:bg-[#141416] text-[#0a0a0a] dark:text-white border border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        All Orders ({savedOrdersList.length})
                      </button>

                      {cloudConfig.provider !== 'local' && (
                        <button
                          type="button"
                          disabled={cloudSyncing}
                          onClick={() => syncOrdersFromCloud(ownerSession, cloudConfig)}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-[#0a0a0a] dark:text-white flex items-center gap-1.5 hover:border-[#0a0a0a] dark:hover:border-white"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                          <span>Sync Cloud</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={filteredOwnerOrders.length === 0}
                        onClick={() =>
                          exportOrdersToCsv(
                            filteredOwnerOrders,
                            ownerFilterMode === 'today' ? 'risk-egypt-today-batch' : 'risk-egypt-all-orders'
                          )
                        }
                        className="px-4 py-2 rounded-xl bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-40 text-white dark:text-[#0a0a0a] text-xs font-black uppercase flex items-center gap-1.5 transition-all"
                      >
                        <Download className="w-4 h-4" />
                        <span>Export CSV — Bosta / Mylerz ({filteredOwnerOrders.length})</span>
                      </button>

                      <button
                        type="button"
                        disabled={filteredOwnerOrders.length === 0}
                        onClick={() => {
                          if (filteredOwnerOrders.length === 0) return;
                          const allText = filteredOwnerOrders.map((o) => formatReceiptMessage(o)).join('\n\n========================\n\n');
                          openWhatsAppDirect(allText);
                        }}
                        className="px-4 py-2 rounded-xl bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 disabled:opacity-40 text-[#0a0a0a] dark:text-white text-xs font-black uppercase flex items-center gap-1.5 hover:border-[#0a0a0a] dark:hover:border-white"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>WhatsApp Batch</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Clear locally cached orders list?')) {
                            setSavedOrdersList([]);
                            localStorage.removeItem('risk_owner_orders_list_v1');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 text-[#0a0a0a] dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-bold"
                      >
                        Clear Local
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <input
                      type="text"
                      value={ownerSearchQuery}
                      onChange={(e) => setOwnerSearchQuery(e.target.value)}
                      placeholder="Search by Order ID, Customer Name, Phone, Governorate, or Canister Name..."
                      className="flex-1 min-w-[240px] bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3.5 py-2 text-xs text-[#0a0a0a] dark:text-white focus:outline-none"
                    />
                    {cloudStatusMsg && <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{cloudStatusMsg}</span>}
                  </div>
                </div>

                {filteredOwnerOrders.length === 0 ? (
                  <div className="text-center py-16 bg-zinc-50 dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 text-xs">
                    {ownerFilterMode === 'today'
                      ? 'No orders recorded for today yet. Switch to "All Orders" to view previous batches.'
                      : 'No customer orders recorded yet. Orders placed through checkout will appear here instantly!'}
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[48vh] overflow-y-auto pr-1">
                    {filteredOwnerOrders.map((ord, idx) => (
                      <div key={ord.orderId || idx} className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded-lg bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] font-mono font-black text-xs">
                              {ord.orderId}
                            </span>
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">{ord.date}</span>
                            {ord.customCanisterName && (
                              <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 text-[11px] font-black text-[#0a0a0a] dark:text-white flex items-center gap-1">
                                <Tag className="w-3 h-3" />
                                <span>Canister: {ord.customCanisterName}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[#0a0a0a] dark:text-white font-black text-sm font-mono">
                            {ord.total} EGP
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-zinc-500 dark:text-zinc-400 block">Customer:</span>
                            <strong className="text-[#0a0a0a] dark:text-white">{ord.customerName}</strong> ({ord.customerPhone})
                          </div>
                          <div>
                            <span className="text-zinc-500 dark:text-zinc-400 block">Delivery Location:</span>
                            <strong className="text-[#0a0a0a] dark:text-white">{ord.governorate}</strong> — {ord.address}
                          </div>
                        </div>

                        <div className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 p-3 rounded-xl text-xs space-y-1">
                          <span className="text-[#0a0a0a] dark:text-white font-bold block">Ordered Items:</span>
                          {ord.items?.map((it, i) => (
                            <div key={i} className="text-zinc-700 dark:text-zinc-300 flex justify-between">
                              <span>• {it.title} ({it.color?.name || 'Color'}, Size {it.size}, Qty {it.quantity})</span>
                              <span className="font-mono font-bold text-[#0a0a0a] dark:text-white">{it.price * it.quantity} EGP</span>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Payment: {ord.paymentMethod}</span>
                          <a
                            href={buildWhatsAppUrl(formatReceiptMessage(ord))}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] text-[11px] font-black uppercase flex items-center gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Send to WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating AI Brand Concierge (only when an AI key is configured) */}
      {AI_ENABLED ? (
      <div className="fixed bottom-5 left-5 z-40">
        {!isAiChatOpen ? (
          <button
            type="button"
            onClick={() => setIsAiChatOpen(true)}
            className="bg-white dark:bg-[#141416] hover:bg-zinc-50 dark:hover:bg-zinc-900 text-[#0a0a0a] dark:text-white border-2 border-[#0a0a0a] dark:border-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 transition-all hover:scale-105"
          >
            <div className="w-8 h-8 rounded-xl bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div className="text-left">
              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 leading-none">Gemini AI</div>
              <div className="text-xs font-extrabold text-[#0a0a0a] dark:text-white">Ask Concierge</div>
            </div>
          </button>
        ) : (
          <div className="w-[330px] sm:w-[370px] bg-white dark:bg-[#141416] border-2 border-[#0a0a0a] dark:border-white rounded-3xl shadow-2xl overflow-hidden flex flex-col">
            <div className="bg-[#0a0a0a] dark:bg-white px-4 py-3.5 border-b border-zinc-800 dark:border-zinc-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#0a0a0a] text-[#0a0a0a] dark:text-white flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="text-xs font-black uppercase text-white dark:text-[#0a0a0a]">RISK AI Concierge</div>
              </div>
              <button type="button" onClick={() => setIsAiChatOpen(false)} className="w-7 h-7 rounded-full bg-zinc-800 dark:bg-zinc-200 text-zinc-300 dark:text-zinc-700 hover:text-white dark:hover:text-[#0a0a0a] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 max-h-72 overflow-y-auto bg-zinc-50 dark:bg-[#0a0a0a] text-xs">
              {chatMessages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                      m.role === 'user'
                        ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] font-bold'
                        : 'bg-white dark:bg-[#141416] text-[#0a0a0a] dark:text-white border border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {chatLoading && <div className="text-xs text-zinc-500 font-semibold">RISK AI is typing...</div>}
            </div>
            <form onSubmit={handleSendConciergeChat} className="p-3 bg-white dark:bg-[#141416] border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask in English or بالعربي..."
                className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3 py-2 text-xs text-[#0a0a0a] dark:text-white focus:outline-none"
              />
              <button type="submit" className="w-9 h-9 rounded-xl bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] flex items-center justify-center">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
      ) : (
        <a
          href={buildWhatsAppUrl('Hi RISK EGYPT! I have a question about the ELCLASSICO tee.')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with RISK EGYPT on WhatsApp"
          className="fixed bottom-5 left-5 z-40 bg-white dark:bg-[#141416] hover:bg-zinc-50 dark:hover:bg-zinc-900 text-[#0a0a0a] dark:text-white border-2 border-[#0a0a0a] dark:border-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 transition-all hover:scale-105"
        >
          <div className="w-8 h-8 rounded-xl bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 leading-none">Questions?</div>
            <div className="text-xs font-extrabold text-[#0a0a0a] dark:text-white">Chat on WhatsApp</div>
          </div>
        </a>
      )}

      {/* Size Modal (Fit Calculator) */}
      {isSizeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-700 rounded-3xl max-w-xl w-full p-6 relative shadow-2xl space-y-5">
            <button type="button" onClick={() => setIsSizeModalOpen(false)} className="absolute top-5 right-5 w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-[#0a0a0a] dark:hover:bg-white hover:text-white dark:hover:text-[#0a0a0a] flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-3xl font-black uppercase text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
              FIT CALCULATOR
            </h3>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold text-[#0a0a0a] dark:text-white mb-1">
                  <span>Height</span>
                  <span className="font-mono">{userHeight} cm</span>
                </div>
                <input
                  type="range"
                  min={155}
                  max={200}
                  value={userHeight}
                  onChange={(e) => setUserHeight(Number(e.target.value))}
                  className="w-full accent-[#0a0a0a] dark:accent-white"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold text-[#0a0a0a] dark:text-white mb-1">
                  <span>Weight</span>
                  <span className="font-mono">{userWeight} kg</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={120}
                  value={userWeight}
                  onChange={(e) => setUserWeight(Number(e.target.value))}
                  className="w-full accent-[#0a0a0a] dark:accent-white"
                />
              </div>
              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-zinc-500 dark:text-zinc-400">Recommended Size</span>
                <span className="text-2xl font-black text-[#0a0a0a] dark:text-white">{recommendedSize}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedSize(recommendedSize);
                  setIsSizeModalOpen(false);
                }}
                className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] font-black uppercase py-3.5 rounded-xl text-xs tracking-wider"
              >
                Apply Size {recommendedSize}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div onClick={() => setIsCartOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white dark:bg-[#141416] border-l border-zinc-200 dark:border-zinc-800 flex flex-col justify-between shadow-2xl">
              <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="text-2xl font-black uppercase text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                  CART ({cartCount})
                </h3>
                <button type="button" onClick={() => setIsCartOpen(false)} className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-[#0a0a0a] dark:hover:bg-white hover:text-white dark:hover:text-[#0a0a0a] flex items-center justify-center">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {cart.length === 0 ? (
                  <div className="text-center py-16 text-xs text-zinc-500 dark:text-zinc-400">
                    Your canister cart is empty. Select an ELCLASSICO colorway to get started.
                  </div>
                ) : (
                  cart.map((entry) => (
                    <div key={entry.id} className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2.5">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="font-black text-[#0a0a0a] dark:text-white text-sm block">{entry.color.name} (Size {entry.size})</span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{entry.title}</span>
                        </div>
                        <button type="button" onClick={() => removeCartItem(entry.id)} className="text-zinc-400 hover:text-[#0a0a0a] dark:hover:text-white">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex justify-between items-center text-xs pt-1">
                        <div className="inline-flex items-center gap-2 bg-white dark:bg-[#141416] border border-zinc-300 dark:border-zinc-700 rounded-lg px-2 py-1">
                          <button type="button" onClick={() => updateCartQuantity(entry.id, -1)} className="text-[#0a0a0a] dark:text-white hover:opacity-70">
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono font-bold px-1 text-[#0a0a0a] dark:text-white">{entry.quantity}</span>
                          <button type="button" onClick={() => updateCartQuantity(entry.id, 1)} className="text-[#0a0a0a] dark:text-white hover:opacity-70">
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-[#0a0a0a] dark:text-white font-black font-mono text-sm">{entry.price * entry.quantity} EGP</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 space-y-4">
                <div className="flex justify-between font-black text-[#0a0a0a] dark:text-white">
                  <span>Subtotal:</span>
                  <span className="font-mono">{subtotalEGP} EGP</span>
                </div>
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => {
                    setIsCartOpen(false);
                    setConfirmedOrder(null);
                    setIsCheckoutModalOpen(true);
                  }}
                  className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-40 text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider py-4 rounded-xl text-sm transition-all"
                >
                  Proceed to Checkout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal (with Custom Name on Canister + Cloud Order Submission) */}
      {isCheckoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-700 rounded-3xl max-w-2xl w-full p-6 relative shadow-2xl max-h-[92vh] overflow-y-auto">
            <button type="button" onClick={() => setIsCheckoutModalOpen(false)} className="absolute top-5 right-5 w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-[#0a0a0a] dark:hover:bg-white hover:text-white dark:hover:text-[#0a0a0a] flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>

            {!confirmedOrder ? (
              <form onSubmit={handleCompleteOrder} className="space-y-4">
                <h3 className="text-3xl font-black uppercase text-[#0a0a0a] dark:text-white mb-4" style={{ fontFamily: "'Oswald', sans-serif" }}>
                  CHECKOUT &amp; ORDER LIST
                </h3>
                {formError && (
                  <div
                    role="alert"
                    ref={(el) => el && el.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                    className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 text-xs font-bold rounded-xl space-y-2"
                  >
                    <p>{formError}</p>
                    {failedOrderDraft && (
                      <a
                        href={buildWhatsAppUrl(formatReceiptMessage(failedOrderDraft))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] text-[11px] font-black uppercase"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Send this order on WhatsApp instead</span>
                      </a>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 mb-1">Full Name *</label>
                    <input
                      type="text"
                      autoComplete="name"
                      maxLength={120}
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="الاسم بالكامل"
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-[#0a0a0a] dark:text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 mb-1">Egyptian Mobile *</label>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={16}
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="010xxxxxxxx"
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-[#0a0a0a] dark:text-white font-mono focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5" />
                    <span>الاسم المطلوب كتابته على الكان (Custom Name on Canister)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={28}
                    value={customCanisterName}
                    onChange={(e) => setCustomCanisterName(e.target.value)}
                    placeholder="مثال: KARIM أو كابتن أحمد (اختياري)"
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-[#0a0a0a] dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 mb-1">Governorate *</label>
                  <select
                    value={selectedGov.name}
                    onChange={(e) => {
                      const found = GOVERNORATES.find((g) => g.name === e.target.value);
                      if (found) setSelectedGov(found);
                    }}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-[#0a0a0a] dark:text-white focus:outline-none"
                  >
                    {GOVERNORATES.map((gov) => (
                      <option key={gov.name} value={gov.name}>
                        {gov.name} — Shipping: {gov.shipping} EGP
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 mb-1">Address *</label>
                  <input
                    type="text"
                    autoComplete="street-address"
                    maxLength={500}
                    required
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Street, Building, Apartment"
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-[#0a0a0a] dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 mb-1">Payment Method</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'cod', label: 'Cash on Delivery' },
                      { id: 'vodafone', label: 'Vodafone Cash' },
                      { id: 'instapay', label: 'InstaPay' }
                    ].map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${
                          paymentMethod === pm.id
                            ? 'bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] border-[#0a0a0a] dark:border-white'
                            : 'bg-zinc-50 dark:bg-zinc-900 text-[#0a0a0a] dark:text-white border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 mb-1">Order Notes (Optional)</label>
                  <input
                    type="text"
                    maxLength={500}
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="Preferred delivery window or notes"
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:border-[#0a0a0a] dark:focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-[#0a0a0a] dark:text-white focus:outline-none"
                  />
                </div>

                <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 rounded-xl text-xs space-y-1 font-mono text-zinc-700 dark:text-zinc-300">
                  <div>Subtotal: {subtotalEGP} EGP</div>
                  <div>Shipping: {shippingCostEGP} EGP</div>
                  <div className="text-[#0a0a0a] dark:text-white font-black text-sm">Total: {grandTotalEGP} EGP</div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingOrder}
                  className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-60 text-white dark:text-[#0a0a0a] font-black uppercase py-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-all"
                >
                  {isSubmittingOrder ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Placing your order...</span>
                    </>
                  ) : (
                    <span>Place Order — {grandTotalEGP} EGP</span>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-5 text-center py-4">
                <div className="w-14 h-14 rounded-2xl bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] flex items-center justify-center mx-auto">
                  <Check className="w-8 h-8 stroke-[3]" />
                </div>
                <h3 className="text-3xl font-black uppercase text-[#0a0a0a] dark:text-white" style={{ fontFamily: "'Oswald', sans-serif" }}>
                  {confirmedOrder.syncResult?.synced ? 'ORDER RECEIVED!' : 'ONE LAST STEP'}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  Order #{confirmedOrder.orderId} • Total: {confirmedOrder.total} EGP
                  {confirmedOrder.customCanisterName ? ` • Canister Name: ${confirmedOrder.customCanisterName}` : ''}
                </p>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 max-w-md mx-auto">
                  {confirmedOrder.syncResult?.synced
                    ? `Thank you, ${confirmedOrder.customerName.split(' ')[0]}! We have your order and will call ${confirmedOrder.customerPhone} to confirm delivery (${confirmedOrder.eta}). You can also send it to us on WhatsApp for faster confirmation.`
                    : 'Your order is not confirmed yet. Tap the button below to send it to us on WhatsApp — we confirm every order there.'}
                </p>
                <a
                  href={buildWhatsAppUrl(formatReceiptMessage(confirmedOrder))}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsCheckoutModalOpen(false)}
                  className="w-full bg-[#0a0a0a] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-[#0a0a0a] font-black uppercase tracking-wider py-4 px-5 rounded-xl text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <MessageSquare className="w-5 h-5" />
                  <span>{confirmedOrder.syncResult?.synced ? 'Send Order on WhatsApp' : 'Send Order on WhatsApp to Confirm'} ({WHATSAPP_DISPLAY})</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
