import express from 'express';
import cors from 'cors';
import { resetAndSeedDatabase, seedDatabase } from './seed.js';
import stadiumsRouter from './routes/stadiums.js';
import ticketsRouter from './routes/tickets.js';
import analyticsRouter from './routes/analytics.js';
import assetsRouter from './routes/assets.js';

const PORT = Number(process.env.PORT) || 3001;

// Sunucu açılışında veritabanı boşsa otomatik doldur
const seedResult = seedDatabase();
if (seedResult.seeded) {
  console.log(`[PassoStad API] ${seedResult.message}`);
}

const app = express();

app.use(cors());
app.use(express.json());

// Sağlık kontrolü
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'PassoStad 3D REST API',
    phase: 1,
    timestamp: new Date().toISOString(),
  });
});

// REST API Rotaları
app.post('/api/admin/reset-demo', (req, res, next) => {
  try {
    const result = resetAndSeedDatabase();
    res.json({
      ok: true,
      message: 'Demo verileri başlangıç durumuna sıfırlandı.',
      counts: result.counts,
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/assets', assetsRouter);
app.use('/api', stadiumsRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/analytics', analyticsRouter);

// Tanımsız API uç noktaları için 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'İstenen API uç noktası bulunamadı.' });
});

// Merkezi hata yakalayıcı
app.use((err, req, res, next) => {
  console.error('[PassoStad API Hatası]', err);
  res.status(500).json({
    error: 'Sunucu tarafında beklenmeyen bir hata oluştu.',
    detail: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

const server = app.listen(PORT, () => {
  console.log(`[PassoStad API] http://localhost:${PORT} adresinde çalışıyor`);
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.warn(`[PassoStad API] Port ${PORT} zaten kullanımda — mevcut API sunucusu kullanılıyor.`);
    process.exit(0);
  }
  console.error('[PassoStad API Başlatma Hatası]', err);
  process.exit(1);
});
