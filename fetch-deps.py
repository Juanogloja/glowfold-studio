#!/usr/bin/env python3
"""Install third-party browser assets pinned by SHA-256."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path, PurePosixPath
import tarfile
import tempfile
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

HOSTS = {'registry.npmjs.org', 'storage.googleapis.com', 'raw.githubusercontent.com'}
ENTRY = {'energia-manos': 'app.mjs', 'triptico-3d': 'viewer.mjs'}

def authorized(url):
    p = urlsplit(url)
    if p.scheme != 'https' or p.hostname not in HOSTS or p.username or p.password:
        raise ValueError(f'Source host not allowed: {url}')
    return url

def match(data, size, digest):
    return len(data) == size and sha256(data).hexdigest() == digest

def download(source):
    size = source['size']
    if not 0 < size < 64*1024*1024:
        raise ValueError('Invalid size')
    url = authorized(source['url'])
    with urlopen(Request(url, headers={'User-Agent':'taller-visual-bootstrap/1'}), timeout=45) as r:
        authorized(r.geturl())
        data = r.read(size+1)
    if not match(data,size,source['sha256']):
        raise ValueError(f'Size or SHA-256 mismatch: {url}')
    return data

def path_in(root, name):
    rel = PurePosixPath(name)
    if rel.is_absolute() or '..' in rel.parts or '\\' in name or not rel.parts:
        raise ValueError(f'Invalid path: {name}')
    dst = root.joinpath(*rel.parts)
    if dst.resolve() != dst:
        raise ValueError(f'Symbolic path is not allowed: {dst}')
    return dst

def save(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(data)
        tmp = Path(f.name)
    try:
        os.replace(tmp,path)
    finally:
        if tmp.exists():tmp.unlink()

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--root',type=Path,default=Path(__file__).resolve().parent,help='Repository root containing dist/')
    cli.add_argument('--pdf',action='store_true',help='Also install Foldspace 3D assets')
    cli.add_argument('--check',action='store_true',help='Verify without writing files or using the network')
    opts = cli.parse_args()
    root = opts.root.resolve()
    lock = json.loads(Path(__file__).with_name('deps.lock.json').read_text(encoding='utf-8'))
    if lock['format'] != 1:
        raise ValueError('Unknown lockfile format')
    groups={'energia-manos','triptico-3d'} if opts.pdf else {'energia-manos'}
    paths, queue, staged = set(), [], []
    for s in lock['sources']:
        group = s['group']
        if group not in groups:continue
        base = path_in(root,f'dist/apps/{group}')
        if not (base/'index.html').is_file() or not (base/ENTRY[group]).is_file():
            raise ValueError(f'Application not found at {base}')
        missing=[]
        for item in s['files']:
            dst=path_in(base/'vendor',item['path'])
            if dst in paths:raise ValueError(f'Duplicate path: {dst}')
            paths.add(dst)
            if dst.exists():
                if not dst.is_file() or not match(dst.read_bytes(),item['bytes'],item['sha256']):
                    raise ValueError(f'Existing file differs; refusing to overwrite: {dst}')
            else:
                missing.append((dst,item))
        if missing:
            if opts.check:raise ValueError(f'Assets are missing. Run without --check: {missing[0][0]}')
            queue.append((s,missing))
    for s,missing in queue:
        print('Downloading',s['url'])
        data=download(s)
        if s['archive']:
            with tarfile.open(fileobj=BytesIO(data),mode='r:gz') as archive:
                for dst,item in missing:
                    member=archive.getmember(item['member'])
                    if not member.isfile() or member.size!=item['bytes']:
                        raise ValueError(f'Invalid archive member: {member.name}')
                    f=archive.extractfile(member)
                    if f is None:raise ValueError(f'Unreadable archive member: {member.name}')
                    blob=f.read(item['bytes']+1)
                    if not match(blob,item['bytes'],item['sha256']):
                        raise ValueError(f'Archive member SHA-256 mismatch: {member.name}')
                    staged.append((dst,blob))
        else:
            for dst,item in missing:
                if not match(data,item['bytes'],item['sha256']):
                    raise ValueError(f'Asset SHA-256 mismatch: {item["path"]}')
                staged.append((dst,data))
    for dst,data in staged:
        save(dst,data)
    print(f'{len(paths)} assets verified; {len(staged)} installed.')

if __name__=='__main__':
    try:
        main()
    except (OSError,ValueError,KeyError,tarfile.TarError) as e:
        raise SystemExit(f'Error: {e}') from None
