-- Central wallet: the balance is always the SUM of this ledger.
CREATE TABLE coin_transactions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    amount     INTEGER NOT NULL,          -- negative = spent (later phase)
    reason     TEXT    NOT NULL,
    ref_key    TEXT    NOT NULL,          -- unique per achievement: never paid twice
    created_at TEXT    NOT NULL,
    UNIQUE (user_id, ref_key)
);
CREATE INDEX idx_coin_tx_user_time ON coin_transactions (user_id, created_at);
