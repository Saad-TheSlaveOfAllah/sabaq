"""Builds dist/artifact.html: CSS+fonts inlined as data URIs, JS inlined. data/quran.json stays a separate file."""
import re, base64, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root/'index.html').read_text()
css = (root/'css/styles.css').read_text()
css = re.sub(r"url\((['\"]?)\.\./fonts/([^'\")]+)\1\)", lambda m: "url(data:font/woff2;base64,%s)" % base64.b64encode((root/'fonts'/m.group(2)).read_bytes()).decode(), css)
body = re.search(r'<body>(.*)</body>', html, re.S).group(1)
body = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>'+(root/m.group(1)).read_text().replace('</script','<\\/script')+'</script>', body)
out = ('<title>Sabaq</title>\n<meta name="claude:search" content="Sabaq daily Quran habit app hasanaat Urdu English translation study partner Ramadan">\n'
       '<meta name="claude:viewport-fit-sides" content="cover">\n<style>'+css+'</style>\n'+body)
(root/'dist').mkdir(exist_ok=True); (root/'dist/artifact.html').write_text(out)
print(len(out)//1024,'KB')
