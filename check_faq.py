import urllib.request
content = urllib.request.urlopen('http://localhost:8000/').read().decode('utf-8', errors='ignore')
idx = content.find('class="faq-a-inner"')
if idx >= 0:
    snippet = content[idx:idx+300]
    with open('snippet2.txt', 'w', encoding='utf-8') as f:
        f.write(snippet)
    print('Written')
else:
    print('Not found')