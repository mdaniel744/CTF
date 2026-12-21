"""Build the public CTF catalog, including WooCommerce galleries and Woodmart text tabs.

    python scripts/catalog.py PATH_TO_WPVIVID_PARTS [products.xml variants.xml]

Use both dashboard exports for the current storefront. With the backups alone the
output is historical and includes products subsequently removed from the store.
No database, PHP runtime, network access or third-party modules are required.
"""
from collections import defaultdict
from html import escape, unescape
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree
import json
import re
import sys

from readwp import tables


class ProductHTML(HTMLParser):
    """Retain only text and structural markup. No imported attributes or embeds."""

    tags = set("p br hr strong b em i h2 h3 h4 ul ol li table thead tbody tr td th".split())
    void = {"br", "hr"}
    hidden = {"script", "style", "iframe", "object", "template", "svg", "noscript"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.stack = []
        self.skip = []

    def handle_starttag(self, tag, attrs):
        if tag in self.hidden:
            self.skip.append(tag)
        if self.skip or tag not in self.tags:
            return
        self.parts.append(f"<{tag}>")
        if tag not in self.void:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if self.skip:
            if tag == self.skip[-1]:
                self.skip.pop()
        elif tag in self.stack:
            while self.stack:
                t = self.stack.pop()
                self.parts.append(f"</{t}>")
                if t == tag:
                    break

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.parts.append(escape(re.sub(r"\s+", " ", data), quote=False))
        elif not self.skip and data and "\n" not in data:
            self.parts.append(" ")

    def result(self):
        self.close()
        if self.stack:
            self.handle_endtag(self.stack[0])
        body = "".join(self.parts).strip()
        # Unwrap WordPress's redundant paragraph inside single-line list/table cells.
        body = re.sub(r"<(li|td|th)>\s*<p>([^<>]*)</p>\s*</\1>", r"<\1>\2</\1>", body)
        if body and not re.match(r"<(?:p|h[234]|hr|ul|ol|table)>", body):
            body = f"<p>{body}</p>"
        return body


def clean(source):
    body = re.sub(r"\[/?vc_[^]]*]", "", source).replace("\r", "").strip()
    # Plain WordPress paragraphs use a blank line rather than <p> markup.
    if not re.search(r"<(?:p|ul|ol|table)\b", body):
        body = re.sub(r"</h([234])>\s*", r"</h\1>\n\n", body)
        body = "".join(
            part if part.startswith("<h") else f"<p>{part}</p>"
            for part in re.split(r"\n\s*\n", body) if unescape(part).strip()
        )
    parser = ProductHTML()
    parser.feed(body)
    return parser.result()


def summary(product):
    """Prefer a complete, descriptive source sentence over truncated marketing copy."""
    sources = (product["description"], product["excerpt"])
    # This archived Woodmart tab still describes used stock, although WordPress
    # now assigns the listing to new stock. Prefer its condition-neutral excerpt.
    if product["id"] == 10600:
        sources = sources[::-1]
    for source in sources:
        first = re.match(r"<p>(.+?)</p>", source)
        if not first:
            continue
        text = unescape(re.sub(r"<[^>]+>", "", first[1].replace("<br>", ". ")))
        text = re.split(r"(?<!ca)\.\s+", text, maxsplit=1)[0].rstrip(".") + "."
        if 65 <= len(text) <= 160 and re.search(r"\d+\s*(?:Fuß|ft)", text) and "?" not in text:
            return text
    text = product["title"].strip(".") + "."
    for key in ("Zustand", "Farbe", "Boden"):
        value = product["attributes"].get(key)
        if value and value.lower() not in text.lower() and len(text) + len(value) <= 125:
            text += f" {value}."
    return text + " Bei CTF Container ansehen."


def metadata(rows, key):
    values = defaultdict(dict)
    for row in rows:
        values[int(row[key])][row["meta_key"]] = row["meta_value"]
    return values


def images(meta):
    refs = []
    for field in ("_thumbnail_id", "_product_image_gallery", "wd_additional_variation_images_data"):
        refs.extend(int(n) for n in meta.get(field, "").split(",") if n.isdigit() and int(n))
    return list(dict.fromkeys(refs))


def offer(id_, meta):
    return {
        "id": id_,
        "price": float(meta["_price"]),
        "regular": float(meta.get("_regular_price") or meta["_price"]),
        "sku": meta.get("_sku", ""),
        "stock": meta["_stock_status"] == "instock",
        "images": images(meta),
    }


CATEGORY_NAMES = {
    121: "10 Fuß Container",
    104: "20 Fuß Container",
    199: "40 Fuß Container",
    105: "Open Side Container",
    200: "Doppeltür-Container",
    152: "Gebrauchte Seecontainer",
}
ATTRIBUTES = {
    "pa_size": "Größe",
    "pa_containertyp": "Containertyp",
    "pa_zustand-des-containers": "Zustand",
    "pa_farbe": "Farbe",
    "pa_hoehe": "Höhe",
    "pa_laenge": "Länge",
    "pa_floor-type": "Boden",
}


def reconcile(product):
    """Resolve site-specific migration errors without changing published URL slugs."""
    id_ = product["id"]
    attrs = product["attributes"]
    if id_ == 10556:
        # The 10 ft standard listing was assigned to 20 ft and has no copy at all.
        product["categories"] = ["10-fuss-container"]
        if not product["excerpt"]:
            product["excerpt"] = "<p>10 Fuß Standardcontainer in RAL 5010, neu nach einer Einmalfahrt.</p>"
        if not product["description"]:
            product["description"] = "<p>Dieser 10 Fuß Schiffscontainer ist ein Standardcontainer in RAL 5010. Er wird nach einer Einmalfahrt als Neuware angeboten.</p>"
    if id_ == 10575:
        # English attribute references orphaned during the original Woo import.
        product["categories"] = ["20fuss-container"]
        attrs.update({"Größe": "20 Fuß", "Containertyp": "Standardcontainer",
                      "Zustand": "Neu (Einmalfahrt)", "Höhe": "High Cube",
                      "Farbe": ", ".join(v["label"] for v in product["variants"]),
                      "Boden": "Sperrholzboden"})
    if id_ == 10583:
        attrs.update({"Größe": "20 Fuß", "Containertyp": "Werkstattcontainer",
                      "Höhe": "Standardhöhe", "Boden": "Werkstattboden"})
    if id_ == 10584 and product["excerpt"].endswith("ausgestattet mit:</p>"):
        # The excerpt stops just before the equipment list. Use the stated specs.
        product["excerpt"] += "<ul><li>Marinesperrholzboden</li><li>Doppelflügeltüren</li></ul>"
    if id_ in {10588, 10589}:
        # Technical data and/or product title explicitly identify Fenstergrau.
        attrs["Farbe"] = "RAL 7040"
    if id_ == 10600 and "gebraucht-seecontainer" in product["categories"]:
        # Only the historical backup has this in the used category.
        attrs["Zustand"] = "Gebrauchter Container"
    if id_ == 10605:
        # Current listing and archived technical data agree on 6,058 mm.
        for field in ("title", "description"):
            product[field] = re.sub(r"Grün, 12\s*m\b", "Grün, 6 m", product[field])


def read_exports(paths, terms, taxonomy):
    """Treat WXR as a replacement, so products deleted since the backup stay gone.

    WooCommerce's filtered WXR exports omit term IDs and category imagery.
    Match each taxonomy and slug to the archived terms for those references.
    """
    known = {(tax["taxonomy"], terms[int(tax["term_id"])]["slug"]): int(tax["term_id"])
             for tax in taxonomy.values()}
    posts, meta = {}, {}
    links = defaultdict(lambda: defaultdict(list))
    for path, kind in zip(paths, ("product", "product_variation"), strict=True):
        channel = ElementTree.parse(path).find("channel")
        if channel is None or channel.findtext("link", "").rstrip("/") != "https://ctfcontainer.de":
            raise ValueError(f"Not a CTF WordPress export: {path}")
        for row in channel.findall("item"):
            if (row.findtext("{*}post_type") != kind or row.findtext("{*}status") != "publish"
                    or row.findtext("{*}post_password")):
                continue
            pid = int(row.findtext("{*}post_id"))
            posts[pid] = {
                "post_type": kind,
                "post_name": row.findtext("{*}post_name"),
                "post_parent": int(row.findtext("{*}post_parent")),
                "post_title": row.findtext("title"),
                "post_content": row.findtext("{http://purl.org/rss/1.0/modules/content/}encoded", ""),
                "post_excerpt": row.findtext("{http://wordpress.org/export/1.2/excerpt/}encoded", ""),
            }
            meta[pid] = {node.findtext("{*}meta_key"): node.findtext("{*}meta_value", "")
                         for node in row.findall("{*}postmeta")}
            for node in row.findall("category"):
                tax, slug = node.get("domain"), node.get("nicename")
                if tax not in ATTRIBUTES and tax not in ("product_cat", "product_tag"):
                    continue
                if (tax, slug) not in known:
                    if tax == "product_cat":
                        raise ValueError(f"New category {slug!r} requires a matching backup for media")
                    known[tax, slug] = max(terms) + 1
                tid = known[tax, slug]
                terms[tid] = {"slug": slug, "name": node.text or slug}
                links[pid][tax].append(tid)
        if not any(p["post_type"] == kind for p in posts.values()):
            raise ValueError(f"Missing published {kind} records in {path}")
    return posts, meta, links


def build(root, *exports):
    data = tables(root)
    posts = {int(p["ID"]): p for p in data["posts"]
             if p["post_status"] == "publish" and not p["post_password"]
             and p["post_type"] in ("product", "product_variation")}
    meta = metadata(data["postmeta"], "post_id")
    term_meta = metadata(data["termmeta"], "term_id")
    terms = {int(t["term_id"]): t for t in data["terms"]}
    taxonomy = {int(t["term_taxonomy_id"]): t for t in data["term_taxonomy"]}
    links = defaultdict(lambda: defaultdict(list))
    for row in data["term_relationships"]:
        product_id = int(row["object_id"])
        if product_id not in posts or posts[product_id]["post_type"] != "product":
            continue
        tax = taxonomy[int(row["term_taxonomy_id"])]
        tid = int(tax["term_id"])
        links[product_id][tax["taxonomy"]].append(tid)
    if exports:
        posts, meta, links = read_exports(exports, terms, taxonomy)
    tagged = defaultdict(list)
    for product_id, rel in links.items():
        for tid in rel["product_tag"]:
            tagged[tid].append(product_id)
    categories = []
    for tax in taxonomy.values():
        if tax["taxonomy"] != "product_cat":
            continue
        tid = int(tax["term_id"])
        categories.append({
            "id": tid,
            "title": CATEGORY_NAMES.get(tid, unescape(terms[tid]["name"])),
            "slug": terms[tid]["slug"],
            "image": int(term_meta[tid].get("thumbnail_id") or 0) or None,
            "description": clean(tax["description"]),
        })
    order = {id_: i for i, id_ in enumerate(CATEGORY_NAMES)}
    categories.sort(key=lambda c: order.get(c["id"], len(order)))
    tags = [{"slug": terms[k]["slug"], "title": unescape(terms[k]["name"]),
             "products": sorted(ids)} for k, ids in sorted(tagged.items())]

    variants = defaultdict(list)
    for id_, post in posts.items():
        if post["post_type"] == "product_variation":
            variant = offer(id_, meta[id_])
            variant["label"] = meta[id_]["attribute_pa_color"].replace("-", " ").upper()
            variants[int(post["post_parent"])].append(variant)
    products = []
    for id_, post in posts.items():
        if post["post_type"] != "product":
            continue
        fields, rel = meta[id_], links[id_]
        product = offer(id_, fields)
        # The two _price entries on the variable parent form a range.
        if variants[id_]:
            minimum = min(variants[id_], key=lambda v: v["price"])
            product.update(price=minimum["price"], regular=minimum["regular"],
                           stock=any(v["stock"] for v in variants[id_]))
        product.update({
            "slug": post["post_name"],
            "title": " ".join(unescape(post["post_title"]).split()).replace(" ,", ","),
            "quantity": int(fields["_stock"]) if fields["_manage_stock"] == "yes" else None,
            "categories": [c["slug"] for c in categories if c["id"] in rel["product_cat"]],
            "description": (clean(fields.get("_woodmart_product_custom_tab_content", ""))
                            + clean(post["post_content"])
                            + clean(fields.get("_woodmart_product_custom_tab_content_2", ""))),
            "excerpt": clean(post["post_excerpt"]),
            "attributes": {label: ", ".join(unescape(terms[tid]["name"]) for tid in rel[tax])
                           for tax, label in ATTRIBUTES.items() if rel[tax]},
            "variants": variants[id_],
        })
        reconcile(product)
        product["seoTitle"] = product["title"]
        product["seoDescription"] = summary(product)
        products.append(product)
    return {"products": products, "categories": categories, "tags": tags}


if __name__ == "__main__":
    if len(sys.argv) not in (2, 4):
        raise SystemExit("Usage: python scripts/catalog.py PATH_TO_WPVIVID_PARTS [products.xml variants.xml]")
    result = build(*sys.argv[1:])
    path = Path(__file__).resolve().parents[1] / "data" / "catalog.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(", ".join(f"{len(rows)} {label}" for label, rows in result.items()))
