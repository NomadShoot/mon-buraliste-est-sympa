/* Seulement des totaux par jour et par page : rien sur les visiteurs. */
CREATE TABLE IF NOT EXISTS vues (jour TEXT NOT NULL, page TEXT NOT NULL, vues INTEGER NOT NULL, visites INTEGER NOT NULL, PRIMARY KEY (jour, page));
