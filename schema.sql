CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT NOT NULL, at INTEGER NOT NULL);
INSERT OR IGNORE INTO settings (key, value) VALUES
 ('meta_atual','0'),('meta_alvo','1000'),
 ('destaque_titulo','Carro exclusivo da semana'),('destaque_imagem',''),
 ('tiktok',''),('instagram',''),('youtube',''),('whatsapp','');
