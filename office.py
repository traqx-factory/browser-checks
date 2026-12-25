# Opens the saved files with other software, not the tool's code.
import csv, glob, io, json, os, re, sys, zipfile
import xml.etree.ElementTree as ET
what, root = sys.argv[1:3]
find = lambda pat: sorted(glob.glob(os.path.join(glob.escape(root), '**', pat), recursive=True))
def rows(f):
    with open(f, encoding='utf-8-sig', newline='') as h: return list(csv.DictReader(h))
if what == 'tasks':
    import icalendar, openpyxl
    def book(f):
        w = openpyxl.load_workbook(f); return w.sheetnames, sum(1 for r in w.worksheets[0].iter_rows(min_row=2, values_only=True) if any(c is not None for c in r))
    names, n = book(os.path.join(root, 'my-tasks.xlsx')); ics = find('*.ics'); todos = 0
    for f in ics:
        with open(f, 'rb') as h: todos += len(icalendar.Calendar.from_ical(h.read()).walk('VTODO'))
    tasks = [sum(1 for r in rows(f) if r.get('TYPE') == 'task' and r.get('INDENT') == '1') for f in find('todoist/*.csv')]
    print(json.dumps({'sheets': names, 'rows': n, 'alone': book(os.path.join(root, 'alone.xlsx'))[1], 'ics': len(ics), 'todos': todos, 'todoist': sum(tasks), 'most': max(tasks)}))
else:
    counts, lost = [], []
    K = '{http://www.opengis.net/kml/2.2}'
    for f in find('*.km[lz]'):
        if f.endswith('.kmz'):
            with zipfile.ZipFile(f) as z:
                names = z.namelist(); text = z.read('doc.kml'); lost += [n for n in re.findall(r'(?:src="|<href>)(files/[^"<]+)', text.decode('utf-8')) if n not in names]
        else:
            with open(f, 'rb') as h: text = h.read()
        counts.append(sum(1 for _ in ET.fromstring(text).iter(K + 'Placemark')))
    G = lambda f: sum(1 for e in ET.parse(f).getroot() if e.tag.split('}')[1] in ('wpt', 'trk', 'rte'))
    def J(f):
        with open(f, encoding='utf-8') as h: return len(json.load(h)['features'])
    print(json.dumps({'places': sum(counts), 'most': max(counts), 'csv': [len(rows(f)) for f in find('*places.csv')], 'geojson': [J(f) for f in find('*.geojson')], 'gpx': [G(f) for f in find('*.gpx')], 'lost': lost}))
