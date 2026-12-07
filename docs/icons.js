// Our own stamp-style drawings for each travel day and each kind of food. Colours come from app.css.
// Which drawing is used is set by "icon" in trip.json.

const wave = (y) => `<path class="f-sea" d="M0 ${y}q12-7 25 0t25 0 25 0 25 0v40H0Z"/><path class="s-ocean" d="M8 ${y + 10}q6-4 12 0t12 0M60 ${y + 14}q6-4 12 0t12 0"/>`;
const plane = (transform) => `<path class="f-card s-ink" transform="${transform}" d="M17 0c0 2-2 3-5 3H4L-5 15h-5L-5 3h-8l-4 5h-3l2-8-2-8h3l4 5h8l-5-12h5L4-3h8c3 0 5 1 5 3Z"/>`;
const steam = (x, y) => `<path class="s-ocean" d="M${x} ${y}c-3-4 3-6 0-10M${x + 8} ${y + 1}c-3-4 3-6 0-10"/>`;

// 100 × 100, shown inside a round frame
const DAYS = {
  arrival: `<path class="f-dusk" d="M0 0h100v100H0Z"/><path class="f-sun" d="M76 14a13 13 0 1 0 10 21 11 11 0 0 1-10-21Z"/><path class="s-card" d="M16 22h.1M34 12h.1M54 28h.1M90 52h.1M12 46h.1"/>
    ${plane("translate(44 36) rotate(18) scale(1.15)")}<path class="s-card" d="M8 24q9 3 15 8M6 34q8 2 13 6"/>
    <path class="f-ink" d="M0 100V70h12v-8h14v14h9V58h16v18h10V66h13v8h10V64h16v36Z"/><path class="s-sun" d="M18 70h.1M18 78h.1M41 66h.1M47 66h.1M41 75h.1M68 74h.1M91 72h.1M91 81h.1"/>
    <path class="s-card" d="M12 76Q50 90 88 76" opacity=".6"/><g class="f-coral s-card"><ellipse cx="30" cy="85" rx="5" ry="6"/><ellipse cx="50" cy="88" rx="5" ry="6"/><ellipse cx="70" cy="85" rx="5" ry="6"/></g>`,
  castle: `<path class="f-sky" d="M0 0h100v100H0Z"/><circle class="f-sun" cx="78" cy="22" r="10"/><path class="f-card" d="M8 28q3-9 12-6 5-8 13-1 9-1 8 7Z"/>
    <path class="f-leaf s-ink" d="M-4 82q10-22 24-10 8-8 14 2v14H-4ZM68 78q8-14 18-5 12-6 18 8v8H68Z"/>
    <path class="f-coral s-ink" d="M10 47q12-4 15-14h50q3 10 15 14Z"/><path class="f-coral s-ink" d="M25 33q9-3 11-14h28q2 11 11 14Z"/><path class="s-ink" d="M36 19q-3-6-8-5M64 19q3-6 8-5M41 19h18"/>
    <path class="f-card s-ink" d="M39 36h22v9H39Z"/><path class="s-gold" d="M44 40.500h12"/><path class="s-coral thick" d="M24 47v34M39 47v34M61 47v34M76 47v34M18 55h64"/><path class="f-sand s-ink" d="M10 80h80v8H10ZM4 88h92v12H4Z"/><path class="s-ink" d="M44 88l-4 12M56 88l4 12" opacity=".6"/>`,
  coach: `<path class="f-sky" d="M0 0h100v100H0Z"/><circle class="f-sun" cx="20" cy="18" r="9"/>
    <path class="f-ocean s-ink" d="M31 30c4-13 24-18 43-9l15-11c0 9-2 14-5 18 3 4 6 9 6 16l-15-11c-15 11-40 12-44-3Z"/><path class="f-card" d="M33 32q12 8 30 6-17 9-27 2Z"/><circle class="f-card" cx="40" cy="27" r="2"/><path class="s-card" d="M50 21h.1M57 24h.1M64 21h.1M61 30h.1M70 26h.1M54 29h.1"/>
    ${wave(53)}<path class="f-sand s-ink" d="M0 78q50-10 100 0v22H0Z"/><path class="s-card" d="M4 90q46-8 92 0" stroke-dasharray="6 7"/>
    <rect class="f-sun s-ink" x="22" y="55" width="52" height="28" rx="8"/><path class="f-card s-ink" d="M28 61h10v10H28ZM42 61h10v10H42ZM56 61h12v10H56Z"/><path class="s-coral" d="M24 77h48"/><circle class="f-ink" cx="34" cy="83" r="6"/><circle class="f-ink" cx="62" cy="83" r="6"/><circle class="f-card" cx="34" cy="83" r="2"/><circle class="f-card" cx="62" cy="83" r="2"/>`,
  homeward: `<path class="f-sky" d="M0 0h100v100H0Z"/><circle class="f-sun" cx="50" cy="66" r="25"/><path class="s-sun" d="M50 30v-8M24 40l-6-6M76 40l6-6M14 64H6M86 64h8"/>
    ${wave(68)}<path class="s-card" d="M12 64Q30 62 50 40" stroke-dasharray="2 6"/>${plane("translate(63 28) rotate(-34) scale(1.1)")}
    <g transform="translate(9 -7)"><path class="s-ink" d="M20 70v-7h14v7"/><rect class="f-coral s-ink" x="12" y="70" width="30" height="24" rx="5"/><path class="s-card" d="M20 71v22M34 71v22"/><circle class="f-card s-ink" cx="27" cy="82" r="5"/><path class="f-leaf s-ink" d="M23 82q4-6 8 0-4 6-8 0Z"/></g>`,
};

// 64 × 64
const FOODS = {
  musubi: `<path class="f-ink" d="M10 45l22 12 22-12v-5L32 52 10 40Z"/><path class="f-card s-ink" d="M10 22 32 10l22 12v20L32 54 10 42Z"/><path class="f-sun s-ink" d="M10 27l22 12 22-12v7L32 46 10 34Z"/><path class="f-pork s-ink" d="M10 33l22 12 22-12v6L32 51 10 39Z"/><path class="f-ink" d="M25 14.500 47 27v11l-9 5V32L17 19Z"/><path class="s-ink" d="M10 22l22 12 22-12M32 34v5"/>`,
  katsu: `<ellipse class="f-card s-ink" cx="32" cy="46" rx="27" ry="11"/><path class="f-leaf s-ink" d="M8 42c-2-8 6-10 9-7 1-7 11-7 12 0 5-1 8 3 6 9Z"/><g class="f-crust s-ink"><path d="M22 46 27 24q6-3 9 1l-4 23q-6 2-10-2Z"/><path d="M34 48 38 25q6-2 9 2l-3 22q-6 3-10-1Z"/><path d="M46 49l4-20q5 0 7 4l-4 16q-4 2-7 0Z"/></g><path class="s-card" d="M28 31l-2 11M40 32l-2 11M52 35l-2 9"/><path class="f-sun s-ink" d="M7 50q5-9 13-3Z"/>`,
  shrimp: `<ellipse class="f-card s-ink" cx="32" cy="47" rx="28" ry="11"/><path class="f-card s-ink" d="M33 48c0-14 20-14 21 0Z"/><path class="f-coral s-ink" d="M34 17c-17-5-30 13-18 27 4 4 10 4 11 0-8-5-8-16 2-18l6 3c6-1 6-9-1-12Z"/><path class="s-card" d="M24 20q4 4 3 9M18 25q5 2 7 7M15 33q5 0 9 3M17 40q4-2 8-1"/><path class="f-coral s-ink" d="M25 44l9-4-1 7 4 4-10-1Z"/><circle class="f-ink" cx="35" cy="22" r="1.8"/><path class="s-ink" d="M37 18q9-9 17-6M38 22q10-4 17 3"/><path class="f-sun s-ink" d="M7 47q3-10 13-6Z"/>${steam(45, 36)}`,
  tacorice: `<path class="f-card s-ink" d="M6 34h52c-2 14-11 23-26 23S8 48 6 34Z"/><path class="s-coral" d="M10 44q22 8 44 0"/><path class="f-leaf s-ink" d="M7 34c2-9 8-6 10-12 5 2 6-5 13-3 4-6 11-2 11 2 7-2 8 4 8 6 5 0 8 3 8 7Z"/><path class="f-crust s-ink" d="M14 34c4-12 31-14 36 0Z"/><path class="s-sun" d="M20 29l7-6M27 31l8-9M36 30l6-7M43 32l4-4"/><g class="f-coral s-ink"><circle cx="19" cy="25" r="4"/><circle cx="46" cy="25" r="4.500"/><circle cx="33" cy="18" r="4"/></g>`,
  icecream: `<path class="f-crust s-ink" d="M20 36h24L32 61Z"/><path class="s-ink" d="M24 40l12 13M29 37l11 10M40 40 28 53M35 37 24 47" opacity=".5"/><path class="f-imo s-ink" d="M16 34c-2-11 9-14 12-11 2-5 14-4 15 2 8 0 9 11 3 13-3 5-8 0-11 2-3 4-9 3-10-1-3 2-8 0-9-5Z"/><path class="f-card s-ink" d="M21 21c-1-13 21-16 23-2 2 7-5 8-8 6-4 4-14 2-15-4Z"/><circle class="f-coral s-ink" cx="36" cy="8" r="4.500"/><path class="s-ink" d="M36 4q1-3 5-3"/><path class="s-card" d="M22 31q2-3 6-3M27 17q3-4 7-3"/>`,
  hotdog: `<path class="f-crust s-ink" d="M7 36c1-9 49-9 50 0 0 15-49 15-50 0Z"/><rect class="f-pork s-ink" x="3" y="26" width="58" height="13" rx="6.500"/><path class="s-sun thick" d="M10 33q4-7 8 0t8 0 8 0 8 0 8 0"/><path class="f-sand s-ink" d="M8 39c10 6 38 6 48 0-2 17-46 17-48 0Z"/><path class="f-leaf s-ink" d="M12 41q4-5 8 1 5-4 8 2 5-5 9 0 4-5 8-1 3-4 7-2-8 7-20 7t-20-7Z"/>${steam(28, 20)}`,
  taco: `<path class="f-leaf s-ink" d="M9 37c0-9 8-9 9-13 6-1 7-7 15-5 6-4 12 0 13 4 8 1 11 7 9 14Z"/><g class="f-coral s-ink"><circle cx="22" cy="28" r="4"/><circle cx="41" cy="26" r="4.500"/></g><path class="f-imo s-ink" d="M27 24q5-8 11 0-5 6-11 0Z"/><path class="f-sun s-ink" d="M5 52c0-36 54-36 54 0Z"/><path class="s-ink" d="M17 43h.1M27 36h.1M39 40h.1M47 46h.1M31 47h.1" opacity=".7"/><path class="f-leaf s-ink" d="M44 12q10-2 12 8-9 4-12-8Z"/>`,
  soba: `<path class="f-card s-ink" d="M6 31h52c-1 16-11 27-26 27S7 47 6 31Z"/><path class="s-ocean" d="M10 42q6-5 11 0t11 0 11 0 11 0"/><ellipse class="f-crust s-ink" cx="32" cy="31" rx="26" ry="9"/><path class="s-sun" d="M13 31q6-5 12 0t12 0M20 35q6-5 12 0t12 0 8-2"/><path class="f-pork s-ink" d="M33 24q10-5 17 3l-9 7q-8-1-8-10Z"/><circle class="f-card s-ink" cx="22" cy="28" r="6"/><path class="s-coral" d="M22 28a2 2 0 1 1 3 1 4 4 0 1 1-6-3"/><path class="f-coral" d="M30 33l5-3 3 4-6 2Z"/><path class="s-leaf" d="M27 24h.1M31 27h.1M28 30h.1"/><path class="s-ink thick" d="M38 29 60 7M44 30 63 14"/>${steam(14, 17)}`,
  pie: `<path class="f-crust s-ink" d="M7 38 49 22l9 13v12L16 61 7 50Z"/><path class="f-sun s-ink" d="M16 50l42-15v6L16 56Z"/><path class="f-sand s-ink" d="M7 38 49 22l9 13-42 15Z"/><path class="s-crust" d="M15 36l12 11M24 32l12 11M33 29l12 11M42 25l11 11M14 43l36-14M20 47l35-13"/><path class="s-ink" d="M16 50v11"/><path class="f-coral s-ink" d="M18 22c-8-5-5-18 4-13 9-5 12 8 4 13q-4 3-8 0Z"/><path class="s-ink" d="M22 10q0-4 3-6"/><path class="f-leaf s-ink" d="M25 7q8-5 11 1-6 5-11-1Z"/>`,
  salt: `<path class="f-sky s-ink" d="M18 20h28l6 10v24q0 6-6 6H18q-6 0-6-6V30Z"/><path class="f-coral s-ink" d="M17 10h30v10H17Z"/><path class="f-card s-ink" d="M18 33h28v18H18Z"/><path class="s-ocean" d="M21 45q4-4 8 0t8 0 6 0"/><path class="f-ocean" d="M32 36l2 3-2 3-2-3Z"/><g class="f-card s-ink"><path d="M52 52l5-4 4 5-4 5Z"/><path d="M3 55l4-3 4 4-4 4Z"/></g><path class="s-card" d="M17 28v-1M17 53v1"/>`,
};

// Stamp-book emblems for the Chiikawa spots: our own simple pictures, 64 × 64.
const STAMPS = {
  bag: `<path class="f-coral s-ink" d="M14 24h36l3 32H11Z"/><path class="s-ink" d="M23 24v-4a9 9 0 0 1 18 0v4"/><path class="f-sun s-ink" d="m32 33 2.600 5.300 5.900.9-4.300 4.100 1 5.800-5.200-2.800-5.200 2.800 1-5.800-4.300-4.100 5.900-.9Z"/>`,
  shisa: `<circle class="f-coral s-ink" cx="32" cy="32" r="23"/><g class="f-sun s-ink"><circle cx="32" cy="10" r="5"/><circle cx="48" cy="16" r="5"/><circle cx="54" cy="32" r="5"/><circle cx="48" cy="48" r="5"/><circle cx="32" cy="54" r="5"/><circle cx="16" cy="48" r="5"/><circle cx="10" cy="32" r="5"/><circle cx="16" cy="16" r="5"/></g><circle class="f-card s-ink" cx="32" cy="33" r="15"/><circle class="f-ink" cx="26" cy="30" r="2.200"/><circle class="f-ink" cx="38" cy="30" r="2.200"/><ellipse class="f-ink" cx="32" cy="36" rx="3.200" ry="2.200"/><path class="s-ink" d="M25 41q7 6 14 0"/>`,
  bowl: `<path class="f-card s-ink" d="M8 30h48c-1 15-10 25-24 25S9 45 8 30Z"/><ellipse class="f-crust s-ink" cx="32" cy="30" rx="24" ry="8"/><path class="s-sun" d="M16 30q5-4 10 0t10 0 8 0"/>${steam(24, 22)}${steam(38, 20)}`,
  tea: `<path class="f-sky s-ink" d="M18 22h28l-4 34H22Z"/><path class="f-card s-ink" d="M16 17h32v6H16Z"/><path class="s-ink" d="m36 17 6-11"/><g class="f-ink"><circle cx="27" cy="51" r="2.800"/><circle cx="34" cy="52" r="2.800"/><circle cx="40" cy="50" r="2.800"/><circle cx="31" cy="46" r="2.800"/><circle cx="37" cy="45" r="2.800"/></g><path class="s-ocean" d="M23 33q5-3 9 0t9 0"/>`,
  plane: `${plane("translate(32 34) rotate(-28) scale(1.5)")}<path class="s-ocean" d="M8 50q8-4 14 0t14 0 14 0"/>`,
};

const svg = (kind, box, body, label) => `<svg class="art ${kind}" viewBox="0 0 ${box} ${box}" role="img" aria-label="${label}">${body}</svg>`;
export const dayIcon = (key, label) => (DAYS[key]
  ? svg("day-icon", 100, `<defs><clipPath id="day-clip"><circle cx="50" cy="50" r="47"/></clipPath></defs><g clip-path="url(#day-clip)">${DAYS[key]}</g><circle class="s-ink" cx="50" cy="50" r="47"/><circle class="s-card" cx="50" cy="50" r="43.500" stroke-dasharray="3 4"/>`, label)
  : "");
export const foodIcon = (key, label) => (FOODS[key] ? svg("food-icon", 64, FOODS[key], label) : "");
export const stampIcon = (key, label) => (STAMPS[key] ? svg("stamp-icon", 64, STAMPS[key], label) : "");
