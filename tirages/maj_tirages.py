#!/usr/bin/env python3
"""Premier passage : montre le format des fichiers officiels."""
import io, urllib.request, zipfile
B = "https://www.sto.api.fdj.fr/anonymous/service-draw-info/v3/documentations/1a2b3c4d-9876-4562-b3fc-2c963f66"
for n, f in {"loto": "afp6", "superloto": "afk6", "grandloto": "afg6", "euromillions": "afe6", "eurodreams": "afa5", "crescendo": "afa7", "keno": "bft6"}.items():
    try:
        with urllib.request.urlopen(urllib.request.Request(B + f, headers={"Accept": "*/*"}), timeout=40) as r:
            print("##", n, r.status, r.headers.get("Last-Modified"), r.headers.get("Content-Type"))
            z = zipfile.ZipFile(io.BytesIO(r.read()))
        for i in z.infolist():
            L = z.read(i).decode("latin-1").splitlines()
            print(i.filename, i.date_time, len(L)); print("\n".join(L[:4])); print("FIN", L[-1][:200])
    except Exception as e:
        print("##", n, repr(e))
