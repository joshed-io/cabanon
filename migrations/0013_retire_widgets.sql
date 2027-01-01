-- Mirror delete_thing, including a contiguous cursor for clients already walking.
CREATE TABLE retired_widgets (world TEXT, id TEXT, PRIMARY KEY(world,id));
INSERT INTO retired_widgets
SELECT world,id FROM things WHERE json_extract(data,'$.kind') IN (
  'timeline','chart','scoreboard','gauge','progress','jar','mailbox','answerphone','choice','quiz','month','calendar','upcoming','tray','checklist','diary','documents'
);
INSERT INTO events(world,seq,data)
SELECT r.world, w.seq + row_number() OVER (PARTITION BY r.world ORDER BY r.id),
  json_object('type','thing.deleted','thing',r.id,'fields',json_array(),
              'actor','migration','at',unixepoch()*1000)
FROM retired_widgets r JOIN worlds w ON w.id=r.world;
UPDATE worlds SET seq=seq+(SELECT count(*) FROM retired_widgets WHERE world=worlds.id)
WHERE id IN (SELECT world FROM retired_widgets);
DELETE FROM events WHERE world IN (SELECT world FROM retired_widgets)
AND seq <= (SELECT seq-1000 FROM worlds WHERE id=events.world);
DELETE FROM things WHERE (world,id) IN (SELECT world,id FROM retired_widgets);
DROP TABLE retired_widgets;
