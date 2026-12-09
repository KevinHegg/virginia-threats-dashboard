#!/usr/bin/env python3
"""Rebuild newspaper-network/data.json from the repository's public data files.

Run from anywhere:  python3 newspaper-network/build_data.py
Uses only the Python standard library. Re-run after newspaper-articles.csv,
newspaper-article-leads.csv, episodes.json or data.json change.

Inputs (repository root): episodes.json, newspaper-articles.csv,
newspaper-article-leads.csv, data.json (county geometry and map anchors).
Inputs (this folder): neighbour-states.json (outlines of surrounding states, already
fitted to the dashboard map) and machine-read-transcripts.json (unproofed OCR text,
used only where the catalog has no transcript, and labelled machine-read in the app).
Geography inputs: newspaper-authority.json, publication-places.json, and
article-geography-overrides.json. Also writes geography-audit.json.
"""
import collections as C, csv, json, os
from geography import Geography, audit

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

AREA = {'Norfolk': 'Norfolk city', 'Princess Anne': 'Virginia Beach city', 'Nansemond': 'Suffolk city', 'Elizabeth City': 'Hampton city', 'Warwick': 'Newport News city',
 'Isle Of Wight': 'Isle of Wight County', 'Alexandria County': 'Arlington County', 'Winchester': 'Winchester city', 'Richmond city': 'Richmond city'}

def main():
    E = json.load(open(os.path.join(ROOT, 'episodes.json'), encoding='utf-8'))
    A = list(csv.DictReader(open(os.path.join(ROOT, 'newspaper-articles.csv'), encoding='utf-8', newline='')))
    L = list(csv.DictReader(open(os.path.join(ROOT, 'newspaper-article-leads.csv'), encoding='utf-8', newline='')))
    G = json.load(open(os.path.join(ROOT, 'data.json'), encoding='utf-8'))
    extra = {}
    p = os.path.join(HERE, 'machine-read-transcripts.json')
    if os.path.exists(p): extra = {r['article_record_id']: r['transcript'] for r in json.load(open(p, encoding='utf-8'))}
    cent = {c['name']: (json.loads(c['xy']) if isinstance(c['xy'], str) else c['xy']) for c in G['counties']}
    marks = {b['label']: b['xy'] for b in G['base'] + G['wide'] if b.get('label')}

    geo = Geography()
    leads = C.defaultdict(list)
    for l in L: leads[l['episode_id']].append(l['publication'])
    arts, by_ep, places = [], C.defaultdict(list), {}
    for a in A:
        text, machine = a['transcript'].strip(), 1 if a['transcript_status'] == 'machine_read' else 0
        if not text and a['article_record_id'] in extra: text, machine = extra[a['article_record_id']].strip(), 1
        clips = [{'f': '../' + x.strip()} for x in a['clipping_paths'].split('|') if x.strip() and os.path.exists(os.path.join(ROOT, x.strip()))]
        alts = [u for u in [a['source_link']] + [x.strip() for x in a['alternate_links'].split('|')] if u and u != a['link']]
        rec = {'id': a['article_record_id'], 'ep': a['episode_id'], 'pub': a['publication'], 'date': a['publication_date'], 'page': a['page_number'],
               'title': a['article_title'], 'link': a['link'], 'alts': list(dict.fromkeys(alts)),
               'flag': a['citation_status'] if 'questioned' in a['citation_status'] else '', 't': text, 'm': machine, 'clips': clips}
        geo.apply(rec, places)
        by_ep[a['episode_id']].append(len(arts)); arts.append(rec)

    eps = []
    for e in E:
        alt = {x['target_index']: x['names'] for x in e.get('alternate_names', [])}
        people = [{'n': '' if n.strip().lower() == 'unknown' else n.strip(), 'alt': alt.get(i, [])} for i, n in enumerate(e['names'])]
        while len(people) < e['peopleTargeted']: people.append({'n': '', 'alt': []})
        rec = {'id': e['episode_id'], 'y': e['year'], 'date': e['event_date'], 'area': e['area'], 'sig': e['signals'], 'ver': e['name_verified'],
               'people': people, 'arts': sorted(by_ep[e['episode_id']], key=lambda i: arts[i]['date']), 'leads': sorted(set(leads[e['episode_id']]))}
        ar = e['area']; xy = marks.get(ar) or marks.get(ar + ' County')
        if not xy:
            k = AREA.get(ar) or (ar + ' County' if ar + ' County' in cent else None)
            xy = cent.get(k) if k else None
        if xy: rec['xy'] = [round(v, 1) for v in xy]
        eps.append(rec)
    eps.sort(key=lambda e: (e['date'].replace('-00', '-99'), e['id']))

    near = json.load(open(os.path.join(HERE, 'neighbour-states.json'), encoding='utf-8'))
    out = {'episodes': eps, 'articles': arts, 'range': [min(e['y'] for e in eps), max(e['y'] for e in eps)], 'places': places,
           'map': {'vb': '0 0 915 425', 'paths': [c['path'] for c in G['counties']], 'near': near}}
    json.dump(out, open(os.path.join(HERE, 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(HERE, 'geography-audit.json'), 'w', encoding='utf-8') as f:
        json.dump(audit(arts, eps, geo), f, ensure_ascii=False, indent=2)
        f.write('\n')
    print('episodes', len(eps), '| people', sum(len(e['people']) for e in eps), '| reports', len(arts), '| transcribed', sum(1 for a in arts if a['t']),
          '| machine-read', sum(a['m'] for a in arts), '| with clippings', sum(1 for a in arts if a['clips']),
          '| placed on map', sum(1 for a in arts if 'pl' in a), '| beyond Virginia', sum(1 for a in arts if 'far' in a))

if __name__ == '__main__':
    main()
