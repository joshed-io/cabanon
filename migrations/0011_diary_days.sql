-- 0010 copied feed timestamps verbatim. Keep the written day without
-- timezone conversion, and remove only the signature of the player.
UPDATE things
SET content = json_set(content, '$.pages', json((
  SELECT json_group_array(json(CASE
    WHEN day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T*'
    THEN json_set(page, '$.date', substr(day, 1, 10), '$.text',
      CASE WHEN substr(words, 1, 8) = 'player: ' THEN substr(words, 9) ELSE words END)
    ELSE page END))
  FROM (
    SELECT value AS page, json_extract(value, '$.date') AS day,
           json_extract(value, '$.text') AS words
    FROM json_each(things.content, '$.pages') ORDER BY key
  )
)))
WHERE json_extract(data, '$.kind') = 'diary'
  AND EXISTS (
    SELECT 1 FROM json_each(things.content, '$.pages')
    WHERE json_extract(value, '$.date') GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T*'
  );
