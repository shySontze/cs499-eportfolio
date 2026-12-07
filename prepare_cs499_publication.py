#!/usr/bin/env python3
"""Create a clean, reviewable GitHub Pages publication copy.
Never alters the working portfolio or the Outreach repository.
"""
from pathlib import Path
import shutil, re, html, sys

base = Path.cwd()
src = base / 'cs499-portfolio'
dst = base / 'cs499-publish'
if not (src / 'index.html').is_file():
    sys.exit('ERROR: run from ~/outreach; cs499-portfolio/index.html was not found')
if dst.exists():
    sys.exit('ERROR: cs499-publish already exists. Move or rename it before running again; no files were changed.')

def ignore(dirpath, names):
    return {name for name in names if name in {'.git','node_modules','dist','__pycache__','submissions'} or name.endswith(('.bak','.log','.sqlite','.zip','.tar.gz','.pyc')) or name.startswith('.env')}

shutil.copytree(src, dst, ignore=ignore)
page_file = dst / 'index.html'
page = page_file.read_text(encoding='utf-8')

# ZIP download links -> local static source browser; Github Pages cannot browse dirs by itself.
targets = {
    'Two': 'enhancement-1',
    'Three': 'enhancement-2',
    'Four': 'enhancement-3',
}
count = 0
for match in list(re.finditer(r'href="assets/submissions/([^"]+\.zip)"(?:\s+download)?', page)):
    filename = match.group(1)
    key = next((v for k,v in targets.items() if 'Milestone_'+k+'_' in filename), None)
    if key is None:
        sys.exit('ERROR: unrecognized submission ZIP link: ' + filename)
    page = page.replace(match.group(0), f'href="source.html#{key}"')
    count += 1
page = page.replace('Download submitted artifact', 'Browse source code')
page = page.replace('Code archive ↓', 'Browse source code →')
page = page.replace('along with the submitted milestone ZIPs.', 'with the original baseline and each enhancement available for review.')
page = page.replace('These are the submitted artifact archives and narrative files, included for direct download.', 'Browse the complete source code for each enhancement and read its accompanying narrative.')
page_file.write_text(page, encoding='utf-8')

# Create a browsable source-code listing without another zip or build tool.
sections = []
for label, slug in [('Original POC','original'),('Software engineering','enhancement-1'),('Algorithms and data structures','enhancement-2'),('Databases','enhancement-3')]:
    root = dst / 'artifacts' / slug
    if not root.is_dir():
        sys.exit(f'ERROR: missing code snapshot: {root}')
    files = sorted(p for p in root.rglob('*') if p.is_file() and p.suffix in {'.ts','.tsx','.js','.json','.sql','.md','.css','.html'} and not p.name.endswith('.tsbuildinfo'))
    links = '\n'.join(f'<li><a href="{html.escape(p.relative_to(dst).as_posix(), quote=True)}">{html.escape(p.relative_to(root).as_posix())}</a></li>' for p in files)
    sections.append(f'<section id="{slug}"><h2>{html.escape(label)}</h2><p>{len(files)} readable project files</p><ul class="source-files">{links}</ul></section>')
source_html = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Source Code | CS 499 ePortfolio</title><link rel="stylesheet" href="style.css"><style>main{max-width:880px;margin:0 auto;padding:3rem 1rem}.source-files{columns:2;column-gap:2rem;list-style:none;padding:0}.source-files li{break-inside:avoid;padding:.35rem 0;overflow-wrap:anywhere}.source-files a{color:inherit;text-decoration:underline}@media(max-width:640px){.source-files{columns:1}}section{margin-top:3rem}</style></head><body><main><p><a href="index.html">← Back to portfolio</a></p><h1>Outreach source code</h1><p>Original and enhanced implementations are provided for side-by-side review. Select a file to view its contents.</p>''' + '\n'.join(sections) + '</main></body></html>'
(dst / 'source.html').write_text(source_html, encoding='utf-8')

readme = '''# CS 499 ePortfolio — Shy Sontze

A curated portfolio website and the complete source code for the Outreach capstone.

## Contents
- `index.html`: professional self-assessment and three enhancement narratives
- `source.html`: accessible index of the original and enhanced code
- `artifacts/original`: pre-enhancement code
- `artifacts/enhancement-1`: software design and engineering
- `artifacts/enhancement-2`: algorithms and data structures
- `artifacts/enhancement-3`: databases
- `assets/documents`: final Word narratives and self-assessment

Intermediate patches, installer archives, dependency directories, local databases and backup documents are intentionally excluded. The separate Outreach development repository retains its authentic project history.

## GitHub Pages
Publish from the `main` branch, repository root. No build command is required.

Verify the code review YouTube link, author name, document text, and public links before submitting to your instructor.
'''
(dst / 'README.md').write_text(readme, encoding='utf-8')

# Keep self-assessment and narrative documents, discard copies made during editing.
documents = dst / 'assets' / 'documents'
if documents.is_dir():
    finalized = documents / 'CS499_Professional_Self_Assessment.docx'
    draft = documents / 'CS499_Professional_Self_Assessment_Draft.docx'
    if finalized.is_file() and draft.is_file():
        draft.unlink()

# Verify local HTML links after editing.
for path in (dst/'index.html', dst/'source.html'):
    content = path.read_text(encoding='utf-8')
    for target in re.findall(r'href="([^"]+)"',content):
        if target.startswith(('https:','http:','mailto:','#')): continue
        target_path = target.split('#',1)[0]
        if not (dst / target_path).is_file():
            sys.exit(f'ERROR: broken local link in {path.name}: {target}')

print(f'Clean publication directory: {dst}')
print(f'Replaced {count} milestone ZIP links with source-code links')
print('Original portfolio and Outreach Git history were not modified.')
print('Next: cd cs499-publish && git init && git add . && git commit -m "Publish CS 499 ePortfolio"')
