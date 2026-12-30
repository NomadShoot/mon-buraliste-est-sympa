CREATE TABLE IF NOT EXISTS espaces (ref TEXT PRIMARY KEY, g TEXT NOT NULL, hash TEXT NOT NULL, code TEXT NOT NULL UNIQUE, data TEXT NOT NULL, maj INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS entrees (lieu TEXT NOT NULL, g TEXT NOT NULL, id TEXT NOT NULL, maj INTEGER NOT NULL, seq INTEGER NOT NULL, data TEXT NOT NULL, par TEXT NOT NULL, PRIMARY KEY (lieu, g, id));
CREATE INDEX IF NOT EXISTS entrees_seq ON entrees (lieu, seq);
CREATE TABLE IF NOT EXISTS essais (ip TEXT PRIMARY KEY, fen INTEGER NOT NULL, n INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS acces (ref TEXT NOT NULL, hash TEXT NOT NULL, cree INTEGER NOT NULL, PRIMARY KEY (ref, hash));
CREATE TABLE IF NOT EXISTS carte (id TEXT PRIMARY KEY, insee TEXT NOT NULL, commune TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL);
-- Monjbar : le mot de passe du patron (empreinte) et les appareils connectés avec lui.
-- Mot de passe oublié : effacer la ligne de secrets et celles de patrons pour 'lbar', puis mettre dans espaces.hash l'empreinte d'une nouvelle clé. Le lien #/lieu/bar/<clé> demande alors un nouveau mot de passe.
CREATE TABLE IF NOT EXISTS secrets (ref TEXT PRIMARY KEY, hash TEXT NOT NULL, maj INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS patrons (ref TEXT NOT NULL, hash TEXT NOT NULL, cree INTEGER NOT NULL, PRIMARY KEY (ref, hash));
-- La ligne « masque » de secrets sert à remplacer les identifiants des joueurs dans ce que reçoit le public. Ne pas l'effacer.
CREATE INDEX IF NOT EXISTS entrees_par ON entrees (lieu, par);
-- Sauvegardes chiffrées sur les téléphones. ref et hash viennent du code de secours, que le serveur ne connaît pas.
CREATE TABLE IF NOT EXISTS sauvegardes (ref TEXT PRIMARY KEY, hash TEXT NOT NULL, n INTEGER NOT NULL, data TEXT NOT NULL, maj INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sauvegardes_maj ON sauvegardes (maj);
