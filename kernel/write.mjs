const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const attrs = (a) =>
  Object.entries(a)
    .filter(([, v]) => v != null && v !== false)
    .map(([k, v]) => (v === true ? ' ' + k : ' ' + k + '="' + esc(v) + '"'))
    .join('');
const tag = (name, value) => (value ? '<' + name + '>' + esc(value) + '</' + name + '>' : '');
const paragraphs = (s) =>
  s
    ? s
        .split('\n\n')
        .map((p) => '<p>' + esc(p).replaceAll('\n', '<br>') + '</p>')
        .join('')
    : '';
const media = (p) => ({ src: p.url, width: p.width, height: p.height });
const img = (p) => '<img' + attrs({ ...media(p), alt: p.alt }) + '>';
function body(t) {
  const c = t.content ?? {};
  const href = c.to ? '#' + c.to : (c.href ?? c.link);
  return [
    tag('h3', t.title),
    paragraphs(c.text),
    c.url && t.kind !== 'video' ? img(c) : '',
    href ? '<a href="' + esc(href) + '">' + esc(c.label ?? href) + '</a>' : '',
    c.pictures
      ?.map((p) => '<figure>' + img(p) + paragraphs(p.text) + tag('figcaption', p.caption) + '</figure>')
      .join(''),
    c.items
      ? '<ul>' +
        c.items
          .map(
            (i) =>
              '<li' +
              attrs({ id: i.id, 'data-done': i.done, 'data-task': t.kind === 'board' && i.done === false }) +
              '>' +
              esc(i.text) +
              tag('small', i.detail) +
              '</li>',
          )
          .join('') +
        '</ul>'
      : '',
    c.pages
      ?.map((i) => '<article' + attrs({ id: i.id }) + '>' + tag('h4', i.title) + paragraphs(i.text) + '</article>')
      .join(''),
    c.cards
      ?.map(
        (i) =>
          '<details' +
          attrs({ id: i.id }) +
          '><summary>' +
          esc(i.front) +
          '</summary>' +
          paragraphs(i.back) +
          '</details>',
      )
      .join(''),
    c.minutes ? '<time datetime="PT' + c.minutes + 'M">' + esc(c.label ?? c.minutes + ' minutes') + '</time>' : '',
    t.kind === 'video'
      ? '<video' +
        attrs({ ...media(c), controls: true, loop: c.mode === 'loop' }) +
        '></video>' +
        paragraphs(c.caption)
      : '',
  ]
    .filter(Boolean)
    .join('\n        ');
}
export function write(m) {
  const lines = [
    '<!doctype html>',
    '<meta charset="utf-8">',
    tag('title', m.name),
    '<w-world' + attrs({ time: m.settings.time, pixels: m.settings.pixels }) + '>',
    tag('h1', m.name),
  ];
  for (const floor of new Set(m.rooms.map((r) => r.floor ?? 1))) {
    lines.push('<w-floor n="' + floor + '">');
    for (const r of m.rooms.filter((r) => (r.floor ?? 1) === floor)) {
      const finishes = Object.fromEntries(
        Object.entries(r.finishes ?? {}).map(([k, v]) => [k.replace('Colour', '-colour'), v]),
      );
      lines.push(
        '  <w-room' +
          attrs({
            id: r.id,
            kind: r.kind,
            width: r.width,
            depth: r.depth,
            height: r.height,
            'min-length': r.minLength,
            at: r.at?.join(','),
            turn: r.turn || null,
            look: r.style,
            sound: r.sound,
            volume: r.volume,
            ...finishes,
          }) +
          '>',
        '    ' + tag('h2', r.name),
      );
      if (r.note) lines.push('    ' + paragraphs(r.note));
      for (const o of r.openings ?? []) lines.push('    <w-opening' + attrs(o) + '></w-opening>');
      for (const t of m.things.filter((t) => t.place.room === r.id)) {
        const p = t.place;
        lines.push(
          '    <w-piece' +
            attrs({
              id: t.id,
              kind: t.kind,
              wall: p.surface === 'floor' ? null : p.surface,
              at: [p.x, p.y].join(','),
              scale: p.size === 1 ? null : p.size,
              turn: p.turn || null,
              look: t.look,
              colour: t.doorColour ?? t.colour,
              'text-size': t.textSize,
              flag: t.flag,
            }) +
            '>',
          '        ' + body(t),
          '    </w-piece>',
        );
      }
      lines.push('  </w-room>');
    }
    lines.push('</w-floor>');
  }
  return [...lines, '</w-world>', ''].join('\n');
}

// Convert local snapshots. A caller with stored picture ids must supply a resolver.
export function convert(
  snapshot,
  resolve = (p) => p.url?.replace(/^\/museum\//, 'media/').replace(/^\/demo\//, 'demo/'),
) {
  const m = structuredClone(snapshot);
  for (const t of m.things) {
    const c = t.content;
    if (!c) continue;
    for (const list of [c.cards, c.items, c.pages]) for (const i of list ?? []) i.id = t.id + '-' + i.id;
    for (const p of [...(c.pictures ?? []), ...(c.url || c.picture || c.video ? [c] : [])]) {
      p.url = resolve(p);
      if (!p.url) throw Error('#' + t.id + ' supply a media path');
      p.alt ??= p.caption || t.title || t.kind;
    }
  }
  return write(m);
}
