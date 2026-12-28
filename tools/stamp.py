"""Puts a version in the address of every script, stylesheet and model file the pages load.

Browsers keep the files of the last visit for a while. Without a version, a returning visitor
can get a new page with the old release's scripts. Run it after changing css, js or models:

    python tools/stamp.py
"""
import glob
import hashlib
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FILES = ["css/*.css", "js/*.js", "boq/*.css", "boq/*.js", "boq/models/*.js", "viewer/*.css", "viewer/*.js",
         "walk/*.css", "walk/*.js", "assets/models/villa-01/*"]
PAGES = ["index.html", "walk/index.html", "viewer/index.html", "services/*.html", "about/index.html", "contact/index.html"]

digest = hashlib.sha256()
for path in sorted(p for f in FILES for p in glob.glob(os.path.join(ROOT, f))):
    digest.update(open(path, "rb").read())
version = digest.hexdigest()[:8]

for path in sorted(p for f in PAGES for p in glob.glob(os.path.join(ROOT, f))):
    text = open(path, encoding="utf-8").read()
    text = re.sub(r'((?:href|src)="(?!https?:)[^"?]+\.(?:css|js))(?:\?v=\w+)?"', rf'\1?v={version}"', text)
    # modules import each other without a version, so the import map adds it
    text = re.sub(r'(": "[^"?]*/js/(?:bim|walk)\.js)(?:\?v=\w+)?"', rf'\1?v={version}"', text)
    open(path, "w", encoding="utf-8").write(text)
print("version", version)
