/* Seulement des totaux par jour et par page : rien sur les visiteurs. */
CREATE TABLE IF NOT EXISTS vues (jour TEXT NOT NULL, page TEXT NOT NULL, vues INTEGER NOT NULL, visites INTEGER NOT NULL, PRIMARY KEY (jour, page));
/* quoi : ouvert, partie ou concours. Poker et belote en ligne ont leur page : leurs ouvertures se lisent dans vues. */
CREATE TABLE IF NOT EXISTS jeux (jour TEXT NOT NULL, jeu TEXT NOT NULL, quoi TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (jour, jeu, quoi));
