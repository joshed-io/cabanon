-- NULL until measured. Zero denotes an unreadable legacy header.
ALTER TABLE pictures ADD COLUMN width INTEGER;
ALTER TABLE pictures ADD COLUMN height INTEGER;
