import { imageSize } from 'image-size';

export function dimensions(bytes) {
  try {
    const { width, height, orientation } = imageSize(bytes);
    if (width > 0 && height > 0)
      return orientation >= 5 ? { width: height, height: width } : { width, height };
  } catch { /* Older uploads only needed a matching magic number. */ }
  return { width: 0, height: 0 };
}

// Enrich reads of older content without rewriting things or issuing events.
export async function pictureSizes(db) {
  const rows = await db.all('SELECT id,width,height FROM pictures WHERE @scope AND width>0');
  return new Map(rows.map(({id,width,height}) => [id, {width,height}]));
}
export function measured(content, sizes) {
  for (const item of content?.pictures ?? []) {
    if (item.picture) Object.assign(item, sizes.get(item.picture));
  }
  return content;
}
