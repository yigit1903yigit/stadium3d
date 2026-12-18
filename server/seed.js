import { fileURLToPath } from 'node:url';
import db, { initializeSchema } from './db.js';

// Tekrarlanabilir gerçekçi veri dağılımı için hafif PRNG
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
      {
        home_team: 'Galatasaray',
        away_team: 'Fenerbahçe',
        match_date: '2026-12-20T19:00:00',
        league: 'Trendyol Süper Lig • Derbi',
        status: 'upcoming',
      },
      {
        home_team: 'Galatasaray',
        away_team: 'Trabzonspor',
        match_date: '2027-01-10T20:00:00',
        league: 'Trendyol Süper Lig',
        status: 'upcoming',
      },
      {
        home_team: 'Galatasaray',
        away_team: 'RAMs Başakşehir',
        match_date: '2027-01-24T19:30:00',
        league: 'Ziraat Türkiye Kupası',
        status: 'upcoming',
      },
    ],
    blocks: [
      {
        code: 'B101',
        name: 'Batı Alt VIP 101',
        tribune_name: 'Batı',
        gate_name: 'Batı VIP Kapı B1',
        tier: 'Alt',
        category: 'VIP',
        price: 4250,
        angle_deg: 270,
        elevation_m: 6.5,
        distance_m: 14.0,
      },
      {
        code: 'B401',
        name: 'Batı Üst 401',
        tribune_name: 'Batı',
        gate_name: 'Batı Kapı B4',
        tier: 'Üst',
        category: 'Kategori 2',
        price: 2400,
        angle_deg: 270,
        elevation_m: 21.0,
        distance_m: 34.5,
      },
      {
        code: 'D108',
        name: 'Doğu Alt 108',
        tribune_name: 'Doğu',
        gate_name: 'Doğu Kapı D2',
        tier: 'Alt',
        category: 'Kategori 1',
        price: 3400,
        angle_deg: 90,
        elevation_m: 7.0,
        distance_m: 15.5,
      },
      {
        code: 'D408',
        name: 'Doğu Üst 408',
        tribune_name: 'Doğu',
        gate_name: 'Doğu Kapı D5',
        tier: 'Üst',
        category: 'Kategori 3',
        price: 1950,
        angle_deg: 90,
        elevation_m: 22.5,
        distance_m: 36.0,
      },
      {
        code: 'K112',
        name: 'Kuzey Alt 112',
        tribune_name: 'Kuzey',
        gate_name: 'Kuzey Kapı K1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1450,
        angle_deg: 0,
        elevation_m: 5.5,
        distance_m: 19.0,
      },
      {
        code: 'K412',
        name: 'Kuzey Üst 412',
        tribune_name: 'Kuzey',
        gate_name: 'Kuzey Kapı K3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 1100,
        angle_deg: 0,
        elevation_m: 20.0,
        distance_m: 39.0,
      },
      {
        code: 'G115',
        name: 'Güney Alt 115',
        tribune_name: 'Güney',
        gate_name: 'Güney Kapı G1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1450,
        angle_deg: 180,
        elevation_m: 5.5,
        distance_m: 19.5,
      },
      {
        code: 'G415',
        name: 'Güney Üst 415',
        tribune_name: 'Güney',
        gate_name: 'Güney Kapı G3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 1100,
        angle_deg: 180,
        elevation_m: 20.5,
        distance_m: 40.0,
      },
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
      {
        home_team: 'Fenerbahçe',
        away_team: 'Beşiktaş',
        match_date: '2026-12-21T19:00:00',
        league: 'Trendyol Süper Lig • Derbi',
        status: 'upcoming',
      },
      {
        home_team: 'Fenerbahçe',
        away_team: 'Galatasaray',
        match_date: '2027-01-17T19:00:00',
        league: 'Trendyol Süper Lig • Kıtalararası Derbi',
        status: 'upcoming',
      },
      {
        home_team: 'Fenerbahçe',
        away_team: 'Göztepe',
        match_date: '2027-01-31T19:00:00',
        league: 'Trendyol Süper Lig',
        status: 'upcoming',
      },
    ],
    blocks: [
      {
        code: 'FN-E',
        name: 'Fenerium Alt E Blok',
        tribune_name: 'Fenerium',
        gate_name: 'Fenerium Kapı F1',
        tier: 'Alt',
        category: 'VIP',
        price: 4400,
        angle_deg: 270,
        elevation_m: 6.0,
        distance_m: 13.5,
      },
      {
        code: 'FN-H',
        name: 'Fenerium Üst H Blok',
        tribune_name: 'Fenerium',
        gate_name: 'Fenerium Kapı F4',
        tier: 'Üst',
        category: 'Kategori 2',
        price: 2450,
        angle_deg: 270,
        elevation_m: 19.5,
        distance_m: 32.0,
      },
      {
        code: 'MR-D',
        name: 'Maraton Alt D Blok',
        tribune_name: 'Maraton',
        gate_name: 'Maraton Kapı M2',
        tier: 'Alt',
        category: 'Kategori 1',
        price: 3600,
        angle_deg: 90,
        elevation_m: 6.5,
        distance_m: 14.5,
      },
      {
        code: 'MR-G',
        name: 'Maraton Üst G Blok',
        tribune_name: 'Maraton',
        gate_name: 'Maraton Kapı M5',
        tier: 'Üst',
        category: 'Kategori 3',
        price: 2100,
        angle_deg: 90,
        elevation_m: 20.0,
        distance_m: 33.5,
      },
      {
        code: 'OA-1',
        name: 'Okul Açık Alt A1',
        tribune_name: 'Okul Açık',
        gate_name: 'Okul Açık Kapı A1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1500,
        angle_deg: 0,
        elevation_m: 5.0,
        distance_m: 17.5,
      },
      {
        code: 'OA-2',
        name: 'Okul Açık Üst A2',
        tribune_name: 'Okul Açık',
        gate_name: 'Okul Açık Kapı A3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 1150,
        angle_deg: 0,
        elevation_m: 18.5,
        distance_m: 36.5,
      },
      {
        code: 'ST-1',
        name: 'Spor Toto Alt S1',
        tribune_name: 'Spor Toto',
        gate_name: 'Spor Toto Kapı S1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1500,
        angle_deg: 180,
        elevation_m: 5.0,
        distance_m: 18.0,
      },
      {
        code: 'ST-2',
        name: 'Spor Toto Üst S2',
        tribune_name: 'Spor Toto',
        gate_name: 'Spor Toto Kapı S3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 1150,
        angle_deg: 180,
        elevation_m: 19.0,
        distance_m: 37.0,
      },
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
      {
        home_team: 'Beşiktaş',
        away_team: 'Galatasaray',
        match_date: '2026-12-27T19:00:00',
        league: 'Trendyol Süper Lig • Derbi',
        status: 'upcoming',
      },
      {
        home_team: 'Beşiktaş',
        away_team: 'Trabzonspor',
        match_date: '2027-01-11T20:00:00',
        league: 'Trendyol Süper Lig',
        status: 'upcoming',
      },
      {
        home_team: 'Beşiktaş',
        away_team: 'Samsunspor',
        match_date: '2027-01-25T19:00:00',
        league: 'Trendyol Süper Lig',
        status: 'upcoming',
      },
    ],
    blocks: [
      {
        code: 'B102',
        name: 'Batı Alt VIP 102',
        tribune_name: 'Batı',
        gate_name: 'Dolmabahçe VIP Kapı B1',
        tier: 'Alt',
        category: 'VIP',
        price: 4100,
        angle_deg: 270,
        elevation_m: 5.8,
        distance_m: 13.0,
      },
      {
        code: 'B402',
        name: 'Batı Üst 402',
        tribune_name: 'Batı',
        gate_name: 'Batı Kapı B4',
        tier: 'Üst',
        category: 'Kategori 2',
        price: 2250,
        angle_deg: 270,
        elevation_m: 19.0,
        distance_m: 31.5,
      },
      {
        code: 'D114',
        name: 'Doğu Alt 114',
        tribune_name: 'Doğu',
        gate_name: 'Boğaz Kapı D2',
        tier: 'Alt',
        category: 'Kategori 1',
        price: 3250,
        angle_deg: 90,
        elevation_m: 6.2,
        distance_m: 14.0,
      },
      {
        code: 'D414',
        name: 'Doğu Üst 414',
        tribune_name: 'Doğu',
        gate_name: 'Doğu Kapı D5',
        tier: 'Üst',
        category: 'Kategori 3',
        price: 1850,
        angle_deg: 90,
        elevation_m: 19.8,
        distance_m: 33.0,
      },
      {
        code: 'K108',
        name: 'Kuzey Alt 108',
        tribune_name: 'Kuzey',
        gate_name: 'Kuzey Kapı K1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1350,
        angle_deg: 0,
        elevation_m: 5.2,
        distance_m: 17.0,
      },
      {
        code: 'K408',
        name: 'Kuzey Üst 408',
        tribune_name: 'Kuzey',
        gate_name: 'Kuzey Kapı K3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 1050,
        angle_deg: 0,
        elevation_m: 18.2,
        distance_m: 35.5,
      },
      {
        code: 'G120',
        name: 'Güney Alt 120',
        tribune_name: 'Güney',
        gate_name: 'Güney Kapı G1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1350,
        angle_deg: 180,
        elevation_m: 5.2,
        distance_m: 17.5,
      },
      {
        code: 'G420',
        name: 'Güney Üst 420',
        tribune_name: 'Güney',
        gate_name: 'Güney Kapı G3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 1050,
        angle_deg: 180,
        elevation_m: 18.6,
        distance_m: 36.0,
      },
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
      {
        home_team: 'Trabzonspor',
        away_team: 'Fenerbahçe',
        match_date: '2026-12-28T20:00:00',
        league: 'Trendyol Süper Lig • Dev Maç',
        status: 'upcoming',
      },
      {
        home_team: 'Trabzonspor',
        away_team: 'Beşiktaş',
        match_date: '2027-01-18T19:00:00',
        league: 'Trendyol Süper Lig',
        status: 'upcoming',
      },
      {
        home_team: 'Trabzonspor',
        away_team: 'Antalyaspor',
        match_date: '2027-02-01T16:00:00',
        league: 'Trendyol Süper Lig',
        status: 'upcoming',
      },
    ],
    blocks: [
      {
        code: 'B105',
        name: 'Batı Alt VIP 105',
        tribune_name: 'Batı',
        gate_name: 'Akyazı VIP Kapı B1',
        tier: 'Alt',
        category: 'VIP',
        price: 3600,
        angle_deg: 270,
        elevation_m: 6.0,
        distance_m: 14.5,
      },
      {
        code: 'B305',
        name: 'Batı Üst 305',
        tribune_name: 'Batı',
        gate_name: 'Batı Kapı B3',
        tier: 'Üst',
        category: 'Kategori 2',
        price: 1950,
        angle_deg: 270,
        elevation_m: 19.5,
        distance_m: 33.5,
      },
      {
        code: 'D106',
        name: 'Doğu Alt 106',
        tribune_name: 'Doğu',
        gate_name: 'Doğu Kapı D2',
        tier: 'Alt',
        category: 'Kategori 1',
        price: 2750,
        angle_deg: 90,
        elevation_m: 6.4,
        distance_m: 15.0,
      },
      {
        code: 'D306',
        name: 'Doğu Üst 306',
        tribune_name: 'Doğu',
        gate_name: 'Doğu Kapı D4',
        tier: 'Üst',
        category: 'Kategori 3',
        price: 1600,
        angle_deg: 90,
        elevation_m: 20.2,
        distance_m: 34.5,
      },
      {
        code: 'K104',
        name: 'Kuzey Alt 104',
        tribune_name: 'Kuzey',
        gate_name: 'Kuzey Kapı K1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1150,
        angle_deg: 0,
        elevation_m: 5.4,
        distance_m: 18.5,
      },
      {
        code: 'K304',
        name: 'Kuzey Üst 304',
        tribune_name: 'Kuzey',
        gate_name: 'Kuzey Kapı K3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 900,
        angle_deg: 0,
        elevation_m: 18.8,
        distance_m: 37.5,
      },
      {
        code: 'G109',
        name: 'Güney Alt 109',
        tribune_name: 'Güney',
        gate_name: 'Güney Kapı G1',
        tier: 'Alt',
        category: 'Kale Arkası Alt',
        price: 1150,
        angle_deg: 180,
        elevation_m: 5.4,
        distance_m: 19.0,
      },
      {
        code: 'G309',
        name: 'Güney Üst 309',
        tribune_name: 'Güney',
        gate_name: 'Güney Kapı G3',
        tier: 'Üst',
        category: 'Kale Arkası Üst',
        price: 900,
        angle_deg: 180,
        elevation_m: 19.2,
        distance_m: 38.0,
      },
    ],
  },
];

function formatSqlDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function seedDatabase() {
  initializeSchema();

  const existing = db.prepare('SELECT COUNT(*) AS count FROM stadiums').get();
  if (existing.count > 0) {
    return {
      seeded: false,
      message: 'Veritabanı zaten dolu; mevcut veriler korundu.',
    };
  }

  const rng = createRng(20261212);
  const rows = ['A', 'B', 'C'];
  const seatsPerRow = 10;

  const insertStadium = db.prepare(`
    INSERT INTO stadiums (
      code, name, club_name, city, lat, lng,
      primary_color, secondary_color, accent_color, capacity, description
    ) VALUES (
      @code, @name, @club_name, @city, @lat, @lng,
      @primary_color, @secondary_color, @accent_color, @capacity, @description
    )
  `);

  const insertMatch = db.prepare(`
    INSERT INTO matches (stadium_id, home_team, away_team, match_date, league, status)
    VALUES (@stadium_id, @home_team, @away_team, @match_date, @league, @status)
  `);

  const insertBlock = db.prepare(`
    INSERT INTO blocks (
      stadium_id, code, name, tribune_name, gate_name, tier,
      category, price, angle_deg, elevation_m, distance_m
    ) VALUES (
      @stadium_id, @code, @name, @tribune_name, @gate_name, @tier,
      @category, @price, @angle_deg, @elevation_m, @distance_m
    )
  `);

  const insertSeat = db.prepare(`
    INSERT INTO seats (block_id, row_label, seat_number, status)
    VALUES (@block_id, @row_label, @seat_number, @status)
  `);

  const insertTicket = db.prepare(`
    INSERT INTO tickets (
      ticket_code, match_id, seat_id, buyer_name, buyer_passolig_no, price_paid, created_at
    ) VALUES (
      @ticket_code, @match_id, @seat_id, @buyer_name, @buyer_passolig_no, @price_paid, @created_at
    )
  `);

  let counts = { stadiums: 0, matches: 0, blocks: 0, seats: 0, soldSeats: 0, tickets: 0 };
  let ticketSeq = 1001;
  const nowMs = Date.now();

  const runSeed = db.transaction(() => {
    for (const stadiumData of STADIUM_SEEDS) {
      const stadiumInfo = insertStadium.run(stadiumData);
      const stadiumId = stadiumInfo.lastInsertRowid;
      counts.stadiums += 1;

      const matchIds = [];
      for (const m of stadiumData.matches) {
        const matchInfo = insertMatch.run({ stadium_id: stadiumId, ...m });
        matchIds.push(matchInfo.lastInsertRowid);
        counts.matches += 1;
      }

      for (const b of stadiumData.blocks) {
        const blockInfo = insertBlock.run({ stadium_id: stadiumId, ...b });
        const blockId = blockInfo.lastInsertRowid;
        counts.blocks += 1;

        // Alt kat ve VIP/Kategori 1 bloklar biraz daha yüksek talep görsün (genel ortalama ~%30)
        const tierBoost = b.tier === 'Alt' ? 0.04 : -0.03;
        const soldThreshold = Math.min(0.45, Math.max(0.2, stadiumData.soldRatioBase + tierBoost));

        for (const rowLabel of rows) {
          for (let seatNumber = 1; seatNumber <= seatsPerRow; seatNumber += 1) {
            const isSold = rng() < soldThreshold;
            const seatStatus = isSold ? 'sold' : 'available';

            const seatInfo = insertSeat.run({
              block_id: blockId,
              row_label: rowLabel,
              seat_number: seatNumber,
              status: seatStatus,
            });
            counts.seats += 1;

            if (isSold) {
              counts.soldSeats += 1;
              const chosenMatchId = matchIds[Math.floor(rng() * Math.min(2, matchIds.length))];
              const buyerName = SAMPLE_BUYERS[Math.floor(rng() * SAMPLE_BUYERS.length)];
              const passoligNum = `${1 + Math.floor(rng() * 8)}${String(
                Math.floor(1000000000 + rng() * 8999999999)
              )}`;
              const ticketCode = `PS-${stadiumData.code.toUpperCase()}-${b.code.replace(
                /[^A-Z0-9]/g,
                ''
              )}-${ticketSeq}`;
              ticketSeq += 1;

              // Son 72 saat içine yayılmış gerçekçi satış zaman damgaları
              const offsetMinutes = Math.floor(rng() * 72 * 60);
              const createdAt = formatSqlDate(new Date(nowMs - offsetMinutes * 60 * 1000));

              insertTicket.run({
                ticket_code: ticketCode,
                match_id: chosenMatchId,
                seat_id: seatInfo.lastInsertRowid,
                buyer_name: buyerName,
                buyer_passolig_no: passoligNum,
                price_paid: b.price,
                created_at: createdAt,
              });
              counts.tickets += 1;
            }
          }
        }
      }
    }
  });

  runSeed();

  return {
    seeded: true,
    counts,
    message: 'PassoStad 3D veritabanı başarıyla oluşturuldu ve gerçekçi verilerle dolduruldu.',
  };
}

export function resetAndSeedDatabase() {
  initializeSchema();
  const clearAll = db.transaction(() => {
    db.prepare('DELETE FROM tickets').run();
    db.prepare('DELETE FROM seats').run();
    db.prepare('DELETE FROM blocks').run();
    db.prepare('DELETE FROM matches').run();
    db.prepare('DELETE FROM stadiums').run();
    try {
      db.prepare('DELETE FROM sqlite_sequence').run();
    } catch {
      // sqlite_sequence tablosu yoksa sessizce devam et
    }
  });
  clearAll();
  return seedDatabase();
}

// Doğrudan `node server/seed.js` ile çalıştırılırsa
const isDirectExecution = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectExecution) {
  const result = seedDatabase();
  console.log(`[PassoStad Seed] ${result.message}`);
  if (result.counts) {
    console.table(result.counts);
  }
}
