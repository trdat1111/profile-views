CREATE TABLE views (
  id    TEXT    NOT NULL,
  day   TEXT    NOT NULL, -- YYYY-MM-DD, UTC
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id, day)
);
