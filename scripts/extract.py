"""Extract referenced store photography to a temporary directory, by attachment ID."""
from pathlib import Path
import sys, json
from readwp import tables, archives
root, dest = sys.argv[1:]
dest=Path(dest)
dest.mkdir(exist_ok=True,parents=True)
base=Path(__file__).resolve().parents[1]
catalog=json.loads((base/'data/catalog.json').read_text(encoding='utf8'))
images={23,41,10478,10480,10487,10514,10516,10517,10518,10520,10554}
images.update(p['image'] for p in catalog['categories'] if p['image'])
for p in catalog['products']:
    for offer in [p,*p['variants']]:
        images.update(offer['images'])
t=tables(root,('postmeta',))
wanted={'uploads/'+item['meta_value']:int(item['post_id']) for item in t['postmeta'] if item['meta_key']=='_wp_attached_file' and int(item['post_id']) in images}
for archive in archives(root,'uploads'):
    for entry in archive.namelist():
        if entry in wanted and entry.lower().endswith(('.jpg','.jpeg','.png','.webp')):
            ident=wanted[entry]
            (dest/str(ident)).write_bytes(archive.read(entry))
            images.discard(ident)
if images: raise ValueError(f'Missing {images}')
print(f'{len(wanted)} public images extracted')
