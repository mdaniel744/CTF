"""Combine current CTF WXR pages with the two WPvivid home slides.

Usage: python scripts/pages.py <WPvivid directory> <WordPress pages.xml>
No executable or private WordPress files are copied to the store.
"""

import argparse
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

from readwp import tables


# Never overwrite the reviewed seller details with legacy WordPress content.
OUTPUT = Path(__file__).resolve().parent.parent / '.private' / 'pages-import.json'
SHORTCODE = re.compile(
    r'\[(/?(?:vc_\w+|woodmart_\w+|woocommerce_\w+|contact-form-7|promo_banner))\b([^\]]*)\]'
)
ATTRIBUTE = re.compile(r'(\w+)="([^"]*)"')
BLOCKS = {'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'div'}
INLINE = {'strong', 'em', 'b', 'i', 'a'}


def safe_link(value):
    """Keep only site-local destinations and contact links. Fix old return URLs."""
    if re.fullmatch(r'(tel:\+?[0-9]{5,20}|mailto:info@ctfcontainer\.de)', value):
        return value
    if re.search(r'[\\\x00-\x20]', value):
        return ''
    link = urlsplit(value)
    if link.netloc and link.netloc not in {'ctfcontainer.de', 'www.ctfcontainer.de'}:
        return ''
    if link.scheme not in {'', 'http', 'https'} or link.path.startswith('//'):
        return ''
    path = link.path or '/'
    if path == '/erstattungen_rueckgaben/':
        path = '/erstattungen-rueckgaben/'
    return path if re.fullmatch(r'/[a-z0-9_/-]*', path) else ''


class BlockReader(HTMLParser):
    """Reserialize only known text blocks, lists, emphasis and checked links.

    WPBakery includes unwrapped lines. Some editor blocks have an extra list
    inside a single list item. Emit one list, populated by nonempty items.
    """

    def __init__(self, title):
        super().__init__()
        self.title = title
        self.blocks = []
        self.text = []
        self.current = 'p'
        self.hidden = 0
        self.inline = []
        self.lists = []
        self.list_type = None

    def end_list(self):
        if self.list_type:
            self.blocks.append(f'</{self.list_type}>')
            self.list_type = None

    def close_inline(self):
        while self.inline:
            self.text.append(f'</{self.inline.pop()}>')

    def flush(self):
        self.close_inline()
        value = ' '.join(''.join(self.text).split())
        self.text.clear()
        label = html.unescape(re.sub(r'<[^>]+>', '', value)).strip()
        if not label or (self.current in ('h1', 'h2') and label == self.title):
            return
        if self.current == 'li' and self.lists:
            if self.list_type != self.lists[-1]:
                self.end_list()
                self.list_type = self.lists[-1]
                self.blocks.append(f'<{self.list_type}>')
        else:
            self.end_list()
        tag = {'h1': 'h2', 'div': 'p'}.get(self.current, self.current)
        self.blocks.append(f'<{tag}>{value}</{tag}>')

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'noscript', 'svg'):
            self.hidden += 1
        if self.hidden:
            return
        if tag in BLOCKS:
            self.flush()
            if not (tag == 'p' and self.current == 'li'):
                self.current = tag
        elif tag in ('ol', 'ul'):
            self.flush()
            self.lists.append(tag)
        elif tag == 'br':
            self.text.append('<br/>')
        elif tag in INLINE:
            attr = ''
            if tag == 'a':
                url = safe_link(dict(attrs).get('href') or '')
                if not url:
                    return
                attr = f' href="{html.escape(url)}"'
            self.text.append(f'<{tag}{attr}>')
            self.inline.append(tag)

    def handle_endtag(self, tag):
        if self.hidden:
            if tag in ('script', 'style', 'noscript', 'svg'):
                self.hidden -= 1
            return
        if tag in BLOCKS:
            self.flush()
            self.current = 'p'
        elif tag in ('ol', 'ul') and self.lists:
            self.flush()
            self.lists.pop()
            if not self.lists:
                self.end_list()
        elif tag in self.inline:
            while self.inline:
                opened = self.inline.pop()
                self.text.append(f'</{opened}>')
                if opened == tag:
                    break

    def handle_data(self, data):
        if self.hidden:
            return
        lines = data.split('\n')
        for idx, line in enumerate(lines):
            if idx and not self.inline and self.current == 'p':
                self.flush()
            elif idx:
                self.text.append(' ')
            self.text.append(html.escape(line, quote=False))


def convert(content, attachment_ids, title):
    images = []

    def image(raw):
        for value in raw.split(','):
            if value.isdecimal() and int(value) in attachment_ids:
                images.append(int(value))
            elif value.isdecimal():
                print(f'{title}: missing media ID {value}')

    def widget(match):
        name = match[1]
        attrs = dict(ATTRIBUTE.findall(match[2]))
        for key in ('image', 'images', 'img_id', 'image_id'):
            image(attrs.get(key, ''))
        if name not in ('woodmart_title', 'woodmart_info_box', 'woodmart_button', 'promo_banner'):
            return '\n'
        tag = 'h3' if name == 'woodmart_info_box' else 'h2'
        result = ''
        if name != 'woodmart_button':
            for key, el in [('subtitle', 'p'), ('title', tag), ('after_title', 'p')]:
                if attrs.get(key):
                    result += f'<{el}>{attrs[key].strip()}</{el}>'
        link = attrs.get('link', '').split('|')[0]
        if link.startswith('url:'):
            url = safe_link(unquote(link[4:]))
            label = attrs.get('btn_text') or attrs.get('title')
            if url and label:
                result += f'<p><a href="{html.escape(url)}">{label}</a></p>'
        return '\n' + result + '\n'

    content = re.sub(r'<!--.*?-->', '', content, flags=re.DOTALL)
    for raw_id in re.findall(r'\bwp-image-(\d+)\b', content):
        image(raw_id)
    reader = BlockReader(title)
    reader.feed(SHORTCODE.sub(widget, content))
    reader.close()
    reader.flush()
    reader.end_list()
    return ''.join(reader.blocks), list(dict.fromkeys(images))


def extract(source, wxr):
    backup = tables(source, ('posts',))['posts']
    attachments = {int(p['ID']) for p in backup if
                   p['post_type'] == 'attachment' and p['post_status'] == 'inherit'
                   and p['post_mime_type'].startswith('image/')}
    ns = dict(elem for _, elem in ET.iterparse(wxr, events=['start-ns']))
    items = ET.parse(wxr).findall('./channel/item')

    def value(item, key):
        return item.findtext(key, namespaces=ns) or ''

    attachments.update(int(value(item, 'wp:post_id')) for item in items
                       if value(item, 'wp:post_type') == 'attachment'
                       and value(item, 'wp:status') == 'inherit')

    records = []
    for item in items:
        if (value(item, 'wp:post_type') != 'page' or value(item, 'wp:status') != 'publish'
                or value(item, 'wp:post_password')):
            continue
        title = value(item, 'title')
        metadata = {value(meta, 'wp:meta_key'): value(meta, 'wp:meta_value')
                    for meta in item.findall('wp:postmeta', ns)}
        body, images = convert(value(item, 'content:encoded'), attachments, title)
        if value(item, 'wp:post_name') == 'agb' and '[bereit / nicht bereit]' in body:
            # Preserve the shop owner's decision when reimporting the original template.
            body = body.replace('<p><strong>[Vor Veröffentlichung bitte entsprechend der tatsächlichen Unternehmensentscheidung ergänzen:]</strong></p>', '')
            body = body.replace(
                '<p>CTF Container ist zur Teilnahme an einem Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle <strong>[bereit / nicht bereit]</strong> und <strong>[verpflichtet / nicht verpflichtet]</strong>.</p>',
                '<p>CTF Container ist bereit, an einem Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen. Eine Verpflichtung zur Teilnahme besteht nicht.</p>')
        records.append({
            'id': int(value(item, 'wp:post_id')),
            'slug': value(item, 'wp:post_name'),
            'type': 'page',
            'title': title,
            'html': body,
            'images': images,
            'seoTitle': metadata.get('_yoast_wpseo_title') or metadata.get('rank_math_title', ''),
            'seoDescription': metadata.get('_yoast_wpseo_metadesc') or metadata.get('rank_math_description', '')
        })
    for post in backup:
        if post['post_type'] != 'woodmart_slide' or post['post_status'] != 'publish' or post['post_password']:
            continue
        title = html.unescape(post['post_title'])
        body, images = convert(post['post_content'], attachments, title)
        records.append({
            'id': int(post['ID']), 'slug': post['post_name'], 'type': post['post_type'],
            'title': title, 'html': body, 'images': images, 'seoTitle': '', 'seoDescription': ''
        })
    if not any(p['type'] == 'page' for p in records):
        raise ValueError('No public WordPress pages found')
    if len({p['slug'] for p in records}) != len(records):
        raise ValueError('Conflicting slugs found')
    for record in records:
        ET.fromstring('<section>' + record['html'] + '</section>')
    return records


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('wxr', type=Path)
    args = parser.parse_args()
    pages = extract(args.source, args.wxr)
    OUTPUT.parent.mkdir(exist_ok=True, parents=True)
    OUTPUT.write_text(json.dumps(pages, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Imported {len(pages)} pages and slides into {OUTPUT.name}')
