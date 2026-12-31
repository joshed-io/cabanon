-- These pieces share their replacements' footprints. Preserve every place and ref.
UPDATE things
SET data = json_set(data, '$.kind', 'sign', '$.look',
  coalesce(json_extract(data, '$.look'),
    CASE json_extract(data, '$.kind') WHEN 'poster' THEN 'banner' ELSE 'chalk' END))
WHERE json_extract(data, '$.kind') IN ('poster', 'chalkboard');

-- Keep an unconfigured desk unconfigured. json_each visits lines in array order.
UPDATE things
SET data = json_set(data, '$.kind', 'diary'),
    content = CASE WHEN content IS NOT NULL THEN json_object('pages', json((
      SELECT json_group_array(json_object(
        'id', json_extract(value, '$.id'),
        'date', json_extract(value, '$.at'),
        'text', coalesce(json_extract(value, '$.who') || ': ', '') || json_extract(value, '$.text')
      )) FROM json_each(things.content, '$.lines')
    ))) END
WHERE json_extract(data, '$.kind') = 'journal';
