-- An empty set of overrides keeps every existing preset and texture seed.
UPDATE rooms SET data=json_insert(data, '$.finishes', json('{}'))
WHERE json_extract(data, '$.kind') <> 'yard' AND json_type(data, '$.finishes') IS NULL;
