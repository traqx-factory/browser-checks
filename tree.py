# Lists every file in a folder with its SHA-256, looking inside .kmz and .xlsx files too, because browsers pack zips slightly differently.
import hashlib, io, json, os, sys, unicodedata, zipfile
out = {}
def add(name, data):
    name = unicodedata.normalize('NFC', name)
    if name.lower().endswith(('.kmz', '.xlsx', '.zip')):
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            assert z.testzip() is None
            for n in z.namelist(): add(name + '!' + n, z.read(n))
    else: out[name] = hashlib.sha256(data).hexdigest()
root = sys.argv[1]
for d, _, fs in os.walk(root):
    for f in fs:
        p = os.path.join(d, f)
        with open(p, 'rb') as h: add(os.path.relpath(p, root).replace(os.sep, '/'), h.read())
json.dump(out, sys.stdout, sort_keys=True)
