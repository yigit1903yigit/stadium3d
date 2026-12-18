const STORAGE_KEY = 'passostad_static_demo_db_v1';

function createRng(seed = 20261212) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

const SAMPLE_BUYERS = [
  'Ahmet Yılmaz',
  'Zeynep Kaya',
  'Mehmet Demir',
  'Elif Çelik',
  'Burak Şahin',
  'Selin Yıldız',
  'Caner Öztürk',
  'Merve Aydın',
  'Emre Arslan',
  'Deniz Koç',
  'Kerem Aksoy',
  'Ece Kurt',
  'Oğuzhan Özkan',
  'İrem Polat',
  'Furkan Erdoğan',
  'Büşra Kılıç',
  'Hakan Güneş',
  'Dilara Yalçın',
  'Alperen Doğan',
  'Sude Karaca',
];

const STADIUM_SEEDS = [
  {
    code: 'gs',
    name: 'RAMS Park',
    club_name: 'Galatasaray',
    city: 'İstanbul',
    lat: 41.1034,
    lng: 28.9912,
    primary_color: '#A90432',
    secondary_color: '#FDB912',
    accent_color: '#FDB912',
    capacity: 52600,
    description:
      'Seyrantepe Ali Sami Yen Spor Kompleksi içerisinde yer alan, dik tribün eğimi ve yüksek akustik atmosferiyle öne çıkan modern stadyum.',
    soldRatioBase: 0.34,
    matches: [
      { home_team: 'Galatasaray', away_team: 'Fenerbahçe', match_date: '2026-12-20T19:00:00', league: 'Trendyol Süper Lig • Derbi', status: 'upcoming' },
      { home_team: 'Galatasaray', away_team: 'Trabzonspor', match_date: '2027-01-10T20:00:00', league: 'Trendyol Süper Lig', status: 'upcoming' },
      { home_team: 'Galatasaray', away_team: 'RAMs Başakşehir', match_date: '2027-01-24T19:30:00', league: 'Ziraat Türkiye Kupası', status: 'upcoming' },
    ],
    blocks: [
      { code: 'B101', name: 'Batı Alt VIP 101', tribune_name: 'Batı', gate_name: 'Batı VIP Kapı B1', tier: 'Alt', category: 'VIP', price: 4250, angle_deg: 270, elevation_m: 6.5, distance_m: 14.0 },
      { code: 'B401', name: 'Batı Üst 401', tribune_name: 'Batı', gate_name: 'Batı Kapı B4', tier: 'Üst', category: 'Kategori 2', price: 2400, angle_deg: 270, elevation_m: 21.0, distance_m: 34.5 },
      { code: 'D108', name: 'Doğu Alt 108', tribune_name: 'Doğu', gate_name: 'Doğu Kapı D2', tier: 'Alt', category: 'Kategori 1', price: 3400, angle_deg: 90, elevation_m: 7.0, distance_m: 15.5 },
      { code: 'D408', name: 'Doğu Üst 408', tribune_name: 'Doğu', gate_name: 'Doğu Kapı D5', tier: 'Üst', category: 'Kategori 3', price: 1950, angle_deg: 90, elevation_m: 22.5, distance_m: 36.0 },
      { code: 'K112', name: 'Kuzey Alt 112', tribune_name: 'Kuzey', gate_name: 'Kuzey Kapı K1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1450, angle_deg: 0, elevation_m: 5.5, distance_m: 19.0 },
      { code: 'K412', name: 'Kuzey Üst 412', tribune_name: 'Kuzey', gate_name: 'Kuzey Kapı K3', tier: 'Üst', category: 'Kale Arkası Üst', price: 1100, angle_deg: 0, elevation_m: 20.0, distance_m: 39.0 },
      { code: 'G115', name: 'Güney Alt 115', tribune_name: 'Güney', gate_name: 'Güney Kapı G1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1450, angle_deg: 180, elevation_m: 5.5, distance_m: 19.5 },
      { code: 'G415', name: 'Güney Üst 415', tribune_name: 'Güney', gate_name: 'Güney Kapı G3', tier: 'Üst', category: 'Kale Arkası Üst', price: 1100, angle_deg: 180, elevation_m: 20.5, distance_m: 40.0 },
    ],
  },
  {
    code: 'fb',
    name: 'Ülker Stadyumu',
    club_name: 'Fenerbahçe',
    city: 'İstanbul',
    lat: 40.9876,
    lng: 29.0369,
    primary_color: '#002D72',
    secondary_color: '#FFED00',
    accent_color: '#FFED00',
    capacity: 47834,
    description:
      'Kadıköy’ün kalbinde sahaya en yakın tribün yapısına sahip, Maraton ve Fenerium tribünleriyle ikonikleşmiş futbol mabedi.',
    soldRatioBase: 0.32,
    matches: [
      { home_team: 'Fenerbahçe', away_team: 'Beşiktaş', match_date: '2026-12-21T19:00:00', league: 'Trendyol Süper Lig • Derbi', status: 'upcoming' },
      { home_team: 'Fenerbahçe', away_team: 'Galatasaray', match_date: '2027-01-17T19:00:00', league: 'Trendyol Süper Lig • Kıtalararası Derbi', status: 'upcoming' },
      { home_team: 'Fenerbahçe', away_team: 'Göztepe', match_date: '2027-01-31T19:00:00', league: 'Trendyol Süper Lig', status: 'upcoming' },
    ],
    blocks: [
      { code: 'FN-E', name: 'Fenerium Alt E Blok', tribune_name: 'Fenerium', gate_name: 'Fenerium Kapı F1', tier: 'Alt', category: 'VIP', price: 4400, angle_deg: 270, elevation_m: 6.0, distance_m: 13.5 },
      { code: 'FN-H', name: 'Fenerium Üst H Blok', tribune_name: 'Fenerium', gate_name: 'Fenerium Kapı F4', tier: 'Üst', category: 'Kategori 2', price: 2450, angle_deg: 270, elevation_m: 19.5, distance_m: 32.0 },
      { code: 'MR-D', name: 'Maraton Alt D Blok', tribune_name: 'Maraton', gate_name: 'Maraton Kapı M2', tier: 'Alt', category: 'Kategori 1', price: 3600, angle_deg: 90, elevation_m: 6.5, distance_m: 14.5 },
      { code: 'MR-G', name: 'Maraton Üst G Blok', tribune_name: 'Maraton', gate_name: 'Maraton Kapı M5', tier: 'Üst', category: 'Kategori 3', price: 2100, angle_deg: 90, elevation_m: 20.0, distance_m: 33.5 },
      { code: 'OA-1', name: 'Okul Açık Alt A1', tribune_name: 'Okul Açık', gate_name: 'Okul Açık Kapı A1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1500, angle_deg: 0, elevation_m: 5.0, distance_m: 17.5 },
      { code: 'OA-2', name: 'Okul Açık Üst A2', tribune_name: 'Okul Açık', gate_name: 'Okul Açık Kapı A3', tier: 'Üst', category: 'Kale Arkası Üst', price: 1150, angle_deg: 0, elevation_m: 18.5, distance_m: 36.5 },
      { code: 'ST-1', name: 'Spor Toto Alt S1', tribune_name: 'Spor Toto', gate_name: 'Spor Toto Kapı S1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1500, angle_deg: 180, elevation_m: 5.0, distance_m: 18.0 },
      { code: 'ST-2', name: 'Spor Toto Üst S2', tribune_name: 'Spor Toto', gate_name: 'Spor Toto Kapı S3', tier: 'Üst', category: 'Kale Arkası Üst', price: 1150, angle_deg: 180, elevation_m: 19.0, distance_m: 37.0 },
    ],
  },
  {
    code: 'bjk',
    name: 'Tüpraş Stadyumu',
    club_name: 'Beşiktaş',
    city: 'İstanbul',
    lat: 41.0392,
    lng: 29.0005,
    primary_color: '#111111',
    secondary_color: '#FFFFFF',
    accent_color: '#E5E7EB',
    capacity: 42590,
    description:
      'Dolmabahçe’de Boğaz’a komşu, tarihi taş cephesi ve akıllı eliptik çatı mimarisiyle Avrupa’nın ödüllü akıllı stadyumu.',
    soldRatioBase: 0.29,
    matches: [
      { home_team: 'Beşiktaş', away_team: 'Galatasaray', match_date: '2026-12-27T19:00:00', league: 'Trendyol Süper Lig • Derbi', status: 'upcoming' },
      { home_team: 'Beşiktaş', away_team: 'Trabzonspor', match_date: '2027-01-11T20:00:00', league: 'Trendyol Süper Lig', status: 'upcoming' },
      { home_team: 'Beşiktaş', away_team: 'Samsunspor', match_date: '2027-01-25T19:00:00', league: 'Trendyol Süper Lig', status: 'upcoming' },
    ],
    blocks: [
      { code: 'B102', name: 'Batı Alt VIP 102', tribune_name: 'Batı', gate_name: 'Dolmabahçe VIP Kapı B1', tier: 'Alt', category: 'VIP', price: 4100, angle_deg: 270, elevation_m: 5.8, distance_m: 13.0 },
      { code: 'B402', name: 'Batı Üst 402', tribune_name: 'Batı', gate_name: 'Batı Kapı B4', tier: 'Üst', category: 'Kategori 2', price: 2250, angle_deg: 270, elevation_m: 19.0, distance_m: 31.5 },
      { code: 'D114', name: 'Doğu Alt 114', tribune_name: 'Doğu', gate_name: 'Boğaz Kapı D2', tier: 'Alt', category: 'Kategori 1', price: 3250, angle_deg: 90, elevation_m: 6.2, distance_m: 14.0 },
      { code: 'D414', name: 'Doğu Üst 414', tribune_name: 'Doğu', gate_name: 'Doğu Kapı D5', tier: 'Üst', category: 'Kategori 3', price: 1850, angle_deg: 90, elevation_m: 19.8, distance_m: 33.0 },
      { code: 'K108', name: 'Kuzey Alt 108', tribune_name: 'Kuzey', gate_name: 'Kuzey Kapı K1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1350, angle_deg: 0, elevation_m: 5.2, distance_m: 17.0 },
      { code: 'K408', name: 'Kuzey Üst 408', tribune_name: 'Kuzey', gate_name: 'Kuzey Kapı K3', tier: 'Üst', category: 'Kale Arkası Üst', price: 1050, angle_deg: 0, elevation_m: 18.2, distance_m: 35.5 },
      { code: 'G120', name: 'Güney Alt 120', tribune_name: 'Güney', gate_name: 'Güney Kapı G1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1350, angle_deg: 180, elevation_m: 5.2, distance_m: 17.5 },
      { code: 'G420', name: 'Güney Üst 420', tribune_name: 'Güney', gate_name: 'Güney Kapı G3', tier: 'Üst', category: 'Kale Arkası Üst', price: 1050, angle_deg: 180, elevation_m: 18.6, distance_m: 36.0 },
    ],
  },
  {
    code: 'ts',
    name: 'Papara Park',
    club_name: 'Trabzonspor',
    city: 'Trabzon',
    lat: 40.9967,
    lng: 39.6476,
    primary_color: '#800020',
    secondary_color: '#38BDF8',
    accent_color: '#38BDF8',
    capacity: 40782,
    description:
      'Akyazı’da Karadeniz kıyısına kurulu, çevreci akıllı çatı membranı ve yüksek görüş açılı tribünleriyle Karadeniz’in kalesi.',
    soldRatioBase: 0.27,
    matches: [
      { home_team: 'Trabzonspor', away_team: 'Fenerbahçe', match_date: '2026-12-28T20:00:00', league: 'Trendyol Süper Lig • Dev Maç', status: 'upcoming' },
      { home_team: 'Trabzonspor', away_team: 'Beşiktaş', match_date: '2027-01-18T19:00:00', league: 'Trendyol Süper Lig', status: 'upcoming' },
      { home_team: 'Trabzonspor', away_team: 'Antalyaspor', match_date: '2027-02-01T16:00:00', league: 'Trendyol Süper Lig', status: 'upcoming' },
    ],
    blocks: [
      { code: 'B105', name: 'Batı Alt VIP 105', tribune_name: 'Batı', gate_name: 'Akyazı VIP Kapı B1', tier: 'Alt', category: 'VIP', price: 3600, angle_deg: 270, elevation_m: 6.0, distance_m: 14.5 },
      { code: 'B305', name: 'Batı Üst 305', tribune_name: 'Batı', gate_name: 'Batı Kapı B3', tier: 'Üst', category: 'Kategori 2', price: 1950, angle_deg: 270, elevation_m: 19.5, distance_m: 33.5 },
      { code: 'D106', name: 'Doğu Alt 106', tribune_name: 'Doğu', gate_name: 'Doğu Kapı D2', tier: 'Alt', category: 'Kategori 1', price: 2750, angle_deg: 90, elevation_m: 6.4, distance_m: 15.0 },
      { code: 'D306', name: 'Doğu Üst 306', tribune_name: 'Doğu', gate_name: 'Doğu Kapı D4', tier: 'Üst', category: 'Kategori 3', price: 1600, angle_deg: 90, elevation_m: 20.2, distance_m: 34.5 },
      { code: 'K104', name: 'Kuzey Alt 104', tribune_name: 'Kuzey', gate_name: 'Kuzey Kapı K1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1150, angle_deg: 0, elevation_m: 5.4, distance_m: 18.5 },
      { code: 'K304', name: 'Kuzey Üst 304', tribune_name: 'Kuzey', gate_name: 'Kuzey Kapı K3', tier: 'Üst', category: 'Kale Arkası Üst', price: 900, angle_deg: 0, elevation_m: 18.8, distance_m: 37.5 },
      { code: 'G109', name: 'Güney Alt 109', tribune_name: 'Güney', gate_name: 'Güney Kapı G1', tier: 'Alt', category: 'Kale Arkası Alt', price: 1150, angle_deg: 180, elevation_m: 5.4, distance_m: 19.0 },
      { code: 'G309', name: 'Güney Üst 309', tribune_name: 'Güney', gate_name: 'Güney Kapı G3', tier: 'Üst', category: 'Kale Arkası Üst', price: 900, angle_deg: 180, elevation_m: 19.2, distance_m: 38.0 },
    ],
  },
];

function formatSqlDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function createInitialDb() {
  const rng = createRng(20261212);
  const stadiums = [];
  const matches = [];
  const blocks = [];
  const seats = [];
  const tickets = [];

  let stadiumId = 1;
  let matchId = 1;
  let blockId = 1;
  let seatId = 1;
  let ticketId = 1;

  const rows = ['A', 'B', 'C'];
  const now = Date.now();

  for (const s of STADIUM_SEEDS) {
    const curStadiumId = stadiumId++;
    stadiums.push({
      id: curStadiumId,
      code: s.code,
      name: s.name,
      club_name: s.club_name,
      city: s.city,
      lat: s.lat,
      lng: s.lng,
      primary_color: s.primary_color,
      secondary_color: s.secondary_color,
      accent_color: s.accent_color,
      capacity: s.capacity,
      description: s.description,
    });

    const stadiumMatchIds = [];
    for (const m of s.matches) {
      const mid = matchId++;
      stadiumMatchIds.push(mid);
      matches.push({ id: mid, stadium_id: curStadiumId, ...m });
    }

    for (const b of s.blocks) {
      const bid = blockId++;
      blocks.push({ id: bid, stadium_id: curStadiumId, ...b });

      for (const rLabel of rows) {
        for (let num = 1; num <= 10; num += 1) {
          const sid = seatId++;
          const isSold = rng() < s.soldRatioBase;
          seats.push({
            id: sid,
            block_id: bid,
            row_label: rLabel,
            seat_number: num,
            status: isSold ? 'sold' : 'available',
          });

          if (isSold) {
            const tid = ticketId++;
            const cleanCode = b.code.replace(/[^A-Z0-9]/gi, '').toUpperCase();
            const hex = Math.floor(rng() * 0xffffff)
              .toString(16)
              .padStart(6, '0')
              .toUpperCase();
            const buyer = SAMPLE_BUYERS[Math.floor(rng() * SAMPLE_BUYERS.length)];
            const passolig = String(10000000000 + Math.floor(rng() * 89999999999));
            const created = new Date(now - Math.floor(rng() * 6 * 86400000));
            tickets.push({
              id: tid,
              ticket_code: `PS-${s.code.toUpperCase()}-${cleanCode}-${hex}`,
              match_id: stadiumMatchIds[0],
              seat_id: sid,
              buyer_name: buyer,
              buyer_passolig_no: passolig,
              price_paid: b.price,
              created_at: formatSqlDate(created),
            });
          }
        }
      }
    }
  }

  return { stadiums, matches, blocks, seats, tickets, nextTicketId: ticketId };
}

let memoryDb = null;

function loadDb() {
  if (memoryDb) return memoryDb;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.stadiums?.length === 4) {
        memoryDb = parsed;
        return memoryDb;
      }
    }
  } catch {
    // localStorage kullanılamıyorsa bellekte çalış
  }
  memoryDb = createInitialDb();
  saveDb();
  return memoryDb;
}

function saveDb() {
  if (!memoryDb) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryDb));
  } catch {
    // Kota aşımı veya gizli modda yoksay
  }
}

function enrichTicket(db, t) {
  const match = db.matches.find((m) => m.id === t.match_id);
  const seat = db.seats.find((s) => s.id === t.seat_id);
  const block = db.blocks.find((b) => b.id === seat?.block_id);
  const stadium = db.stadiums.find((st) => st.id === block?.stadium_id);
  return {
    ...t,
    home_team: match?.home_team || stadium?.club_name || '',
    away_team: match?.away_team || '',
    match_date: match?.match_date || '',
    league: match?.league || '',
    row_label: seat?.row_label || 'A',
    seat_number: seat?.seat_number || 1,
    block_id: block?.id,
    block_code: block?.code || '',
    block_name: block?.name || '',
    tribune_name: block?.tribune_name || '',
    gate_name: block?.gate_name || '',
    tier: block?.tier || '',
    category: block?.category || '',
    angle_deg: block?.angle_deg || 270,
    elevation_m: block?.elevation_m || 6,
    distance_m: block?.distance_m || 14,
    stadium_id: stadium?.id,
    stadium_code: stadium?.code || '',
    stadium_name: stadium?.name || '',
    club_name: stadium?.club_name || '',
    city: stadium?.city || '',
    lat: stadium?.lat || 41.0,
    lng: stadium?.lng || 29.0,
    primary_color: stadium?.primary_color || '#111111',
    secondary_color: stadium?.secondary_color || '#ffffff',
    accent_color: stadium?.accent_color || '#ffe600',
  };
}

export function staticFetchStadiums() {
  const db = loadDb();
  const stadiums = db.stadiums.map((st) => {
    const stBlocks = db.blocks.filter((b) => b.stadium_id === st.id);
    const blockIds = new Set(stBlocks.map((b) => b.id));
    const stSeats = db.seats.filter((se) => blockIds.has(se.block_id));
    const sold = stSeats.filter((se) => se.status === 'sold').length;
    const total = stSeats.length;
    const prices = stBlocks.map((b) => b.price);
    const upcoming = db.matches.filter((m) => m.stadium_id === st.id && m.status === 'upcoming').length;
    return {
      ...st,
      total_seats: total,
      sold_seats: sold,
      available_seats: total - sold,
      block_count: stBlocks.length,
      min_price: prices.length ? Math.min(...prices) : 0,
      max_price: prices.length ? Math.max(...prices) : 0,
      upcoming_matches_count: upcoming,
      occupancy_rate: total > 0 ? Number(((sold / total) * 100).toFixed(1)) : 0,
    };
  });
  return { stadiums };
}

export function staticFetchStadiumDetail(code) {
  const db = loadDb();
  const c = String(code || '').trim().toLowerCase();
  const st = db.stadiums.find((s) => s.code === c);
  if (!st) throw new Error('Stadyum bulunamadı.');

  const stBlocks = db.blocks.filter((b) => b.stadium_id === st.id);
  let totalAll = 0;
  let soldAll = 0;

  const blocks = stBlocks.map((b) => {
    const bSeats = db.seats.filter((se) => se.block_id === b.id);
    const sold = bSeats.filter((se) => se.status === 'sold').length;
    const total = bSeats.length;
    totalAll += total;
    soldAll += sold;
    return {
      ...b,
      total_seats: total,
      available_seats: total - sold,
      sold_seats: sold,
      occupancy_rate: total > 0 ? Number(((sold / total) * 100).toFixed(1)) : 0,
    };
  });

  const matches = db.matches
    .filter((m) => m.stadium_id === st.id)
    .sort((a, b) => a.match_date.localeCompare(b.match_date));

  return {
    stadium: {
      ...st,
      total_seats: totalAll,
      sold_seats: soldAll,
      available_seats: totalAll - soldAll,
      occupancy_rate: totalAll > 0 ? Number(((soldAll / totalAll) * 100).toFixed(1)) : 0,
    },
    matches,
    blocks,
  };
}

export function staticFetchBlockSeats(blockId) {
  const db = loadDb();
  const bid = Number(blockId);
  const b = db.blocks.find((x) => x.id === bid);
  if (!b) throw new Error('Blok bulunamadı.');
  const st = db.stadiums.find((s) => s.id === b.stadium_id);
  const seats = db.seats
    .filter((se) => se.block_id === bid)
    .sort((a, b2) => a.row_label.localeCompare(b2.row_label) || a.seat_number - b2.seat_number);
  const available = seats.filter((s) => s.status === 'available').length;
  return {
    block: {
      ...b,
      stadium_code: st?.code,
      stadium_name: st?.name,
      club_name: st?.club_name,
      city: st?.city,
      lat: st?.lat,
      lng: st?.lng,
      primary_color: st?.primary_color,
      secondary_color: st?.secondary_color,
      accent_color: st?.accent_color,
      total_seats: seats.length,
      available_seats: available,
      sold_seats: seats.length - available,
    },
    seats,
  };
}

export function staticPurchaseTicket({ match_id, seat_id, buyer_name, buyer_passolig_no }) {
  const db = loadDb();
  const matchId = Number(match_id);
  const seatId = Number(seat_id);
  const buyerName = String(buyer_name || '').trim();
  const buyerPassoligNo = String(buyer_passolig_no || '').trim();

  if (buyerName.length < 3) {
    throw new Error('Lütfen geçerli bir Ad Soyad giriniz (en az 3 karakter).');
  }
  if (!/^[0-9]{11}$/.test(buyerPassoligNo) && !/^[A-Za-z0-9-]{6,20}$/.test(buyerPassoligNo)) {
    throw new Error('Lütfen 11 haneli T.C. Kimlik No veya geçerli Passolig Kart No giriniz.');
  }

  const seat = db.seats.find((s) => s.id === seatId);
  if (!seat) throw new Error('Seçilen koltuk bulunamadı.');
  if (seat.status !== 'available') {
    throw new Error('Bu koltuk zaten satılmış. Lütfen başka bir boş koltuk seçiniz.');
  }

  const block = db.blocks.find((b) => b.id === seat.block_id);
  const st = db.stadiums.find((s) => s.id === block?.stadium_id);
  seat.status = 'sold';

  const cleanBlock = (block?.code || 'BLK').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const suffix = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0')
    .toUpperCase();

  const rawTicket = {
    id: db.nextTicketId++,
    ticket_code: `PS-${(st?.code || 'GS').toUpperCase()}-${cleanBlock}-${suffix}`,
    match_id: matchId,
    seat_id: seatId,
    buyer_name: buyerName,
    buyer_passolig_no: buyerPassoligNo,
    price_paid: block?.price || 1500,
    created_at: formatSqlDate(new Date()),
  };
  db.tickets.unshift(rawTicket);
  saveDb();

  return {
    message: 'Biletiniz başarıyla oluşturuldu.',
    ticket: enrichTicket(db, rawTicket),
  };
}

export function staticFetchTickets({ stadium = 'all', search = '', limit = 60 } = {}) {
  const db = loadDb();
  const q = String(search || '').trim().toLowerCase();
  const stFilter = String(stadium || 'all').trim().toLowerCase();

  const enriched = db.tickets
    .map((t) => enrichTicket(db, t))
    .filter((t) => {
      if (stFilter && stFilter !== 'all' && t.stadium_code !== stFilter) return false;
      if (q) {
        const hay = `${t.ticket_code} ${t.buyer_name} ${t.buyer_passolig_no}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
    .slice(0, limit);

  return { tickets: enriched, count: enriched.length };
}

export function staticFetchAnalytics() {
  const db = loadDb();
  const allEnriched = db.tickets.map((t) => enrichTicket(db, t));

  const stadiumStats = db.stadiums
    .map((st) => {
      const stBlocks = db.blocks.filter((b) => b.stadium_id === st.id);
      const bIds = new Set(stBlocks.map((b) => b.id));
      const stSeats = db.seats.filter((se) => bIds.has(se.block_id));
      const sold = stSeats.filter((se) => se.status === 'sold').length;
      const total = stSeats.length;
      const stTickets = allEnriched.filter((t) => t.stadium_id === st.id);
      const revenue = stTickets.reduce((sum, t) => sum + Number(t.price_paid || 0), 0);
      return {
        ...st,
        total_seats: total,
        sold_seats: sold,
        available_seats: total - sold,
        occupancy_rate: total > 0 ? Number(((sold / total) * 100).toFixed(1)) : 0,
        tickets_sold: stTickets.length,
        total_revenue: revenue,
      };
    })
    .sort((a, b) => b.occupancy_rate - a.occupancy_rate || b.total_revenue - a.total_revenue);

  const popularBlocks = db.blocks
    .map((b) => {
      const st = db.stadiums.find((s) => s.id === b.stadium_id);
      const bSeats = db.seats.filter((se) => se.block_id === b.id);
      const sold = bSeats.filter((se) => se.status === 'sold').length;
      const total = bSeats.length;
      const bTickets = allEnriched.filter((t) => t.block_id === b.id);
      const rev = bTickets.reduce((sum, t) => sum + Number(t.price_paid || 0), 0);
      return {
        ...b,
        stadium_code: st?.code,
        stadium_name: st?.name,
        club_name: st?.club_name,
        primary_color: st?.primary_color,
        secondary_color: st?.secondary_color,
        total_seats: total,
        sold_seats: sold,
        occupancy_rate: total > 0 ? Number(((sold / total) * 100).toFixed(1)) : 0,
        total_revenue: rev,
      };
    })
    .sort((a, b) => b.sold_seats - a.sold_seats || b.total_revenue - a.total_revenue)
    .slice(0, 8);

  const recentSales = [...allEnriched]
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
    .slice(0, 10);

  const totals = stadiumStats.reduce(
    (acc, st) => {
      acc.total_revenue += st.total_revenue;
      acc.total_tickets += st.tickets_sold;
      acc.total_seats += st.total_seats;
      acc.sold_seats += st.sold_seats;
      return acc;
    },
    { total_revenue: 0, total_tickets: 0, total_seats: 0, sold_seats: 0 }
  );

  const top = stadiumStats[0] || null;

  return {
    summary: {
      total_revenue: totals.total_revenue,
      total_tickets: totals.total_tickets,
      total_seats: totals.total_seats,
      sold_seats: totals.sold_seats,
      available_seats: totals.total_seats - totals.sold_seats,
      average_occupancy_rate:
        totals.total_seats > 0
          ? Number(((totals.sold_seats / totals.total_seats) * 100).toFixed(1))
          : 0,
      active_stadiums: stadiumStats.length,
      top_stadium: top
        ? {
            code: top.code,
            name: top.name,
            club_name: top.club_name,
            occupancy_rate: top.occupancy_rate,
          }
        : null,
    },
    stadiums: stadiumStats,
    popular_blocks: popularBlocks,
    recent_sales: recentSales,
  };
}

export function staticResetDemoData() {
  memoryDb = createInitialDb();
  saveDb();
  return {
    ok: true,
    message: 'Demo verileri başlangıç durumuna sıfırlandı.',
  };
}
