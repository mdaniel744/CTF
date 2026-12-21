"""Read selected WPvivid tables as data only. Never load backup PHP or execute SQL."""
import io, re, zipfile, pathlib, sys, collections
def parts(root):
    return sorted(pathlib.Path(root).glob('*_backup_all.part*.zip'))
def archives(root,kind):
    for path in parts(root):
        with zipfile.ZipFile(path) as z:
            for name in z.namelist():
                if '_backup_'+kind in name and name.endswith('.zip'):
                    with zipfile.ZipFile(io.BytesIO(z.read(name))) as nested:
                        yield nested
def sql(root):
    for z in archives(root,'db'):
        for name in z.namelist():
            if name.endswith('.sql'):
                return z.read(name).decode('utf-8')
    raise ValueError('Missing backup database')
def tables(root, selection=('posts','postmeta','terms','termmeta','term_taxonomy','term_relationships')):
    source=sql(root)
    result={}
    def unescape(m):
        c=m[1]
        return {'n':'\n','r':'\r','t':'\t','0':'\0','Z':'\x1a'}.get(c,c)
    field=re.compile(r"""(?:'((?:[^'\\]|\\.)*)'|([^,]*))(?:,|$)""")
    for table in selection:
        schema=re.search('CREATE TABLE `wp_'+table+r'` \((.*?)\) ENGINE',source,re.S)
        cols=re.findall(r'^  `([^`]+)`',schema[1],re.M)
        rows=result[table]=[]
        for row in re.finditer('^INSERT INTO `wp_'+table+r'` VALUES \((.*)\);',source,re.M):
            values=[re.sub(r'\\(.)',unescape,m[1]) if m[1]!=None else m[2] for m in field.finditer(row[1]) if m.end()>m.start()]
            if len(values)!=len(cols): raise ValueError((table,len(cols),len(values)))
            rows.append(dict(zip(cols,values)))
    return result
if __name__=='__main__':
    t=tables(sys.argv[1])
    print(collections.Counter((p['post_type'],p['post_status']) for p in t['posts']))
    for p in t['posts']:
        if p['post_status']=='publish' and p['post_type'] in ('page','product','post','cms_block','product_variation'):
            print(p['ID'],p['post_type'],p['post_name'],len(p['post_content']),p['post_title'][:100])
    print([(a['term_id'],a['name']) for a in t['terms'] if a['term_id'] in {r['term_id'] for r in t['term_taxonomy'] if r['taxonomy']=='product_cat'}])
