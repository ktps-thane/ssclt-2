#!/usr/bin/env python3
"""รวมไฟล์ใน src/ เป็นไฟล์ HTML เดียว (เปิดได้ทันทีในเบราว์เซอร์ ไม่ต้องติดตั้งอะไร)"""
import base64
import pathlib

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / 'src'
OUT = ROOT / 'ssc-hr-kpi.html'

logo = base64.b64encode((ROOT / 'assets' / 'ssc-logo.png').read_bytes()).decode()
css = (SRC / 'styles.css').read_text(encoding='utf-8')
js = '\n'.join((SRC / f).read_text(encoding='utf-8') for f in ['core.js', 'ui.js', 'pages.js', 'pages2.js', 'main.js'])
js = js.replace('</script', '<\\/script')

html = f"""<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SSC HR & KPI — ภูเก็ตศรีสุชาติขนส่ง</title>
<link rel="icon" href="data:image/png;base64,{logo}">
<style>
{css}
</style>
</head>
<body>
<div id="app"></div>
<script>
const LOGO = 'data:image/png;base64,{logo}';
{js}
</script>
</body>
</html>
"""
OUT.write_text(html, encoding='utf-8')
print(f'wrote {OUT} ({OUT.stat().st_size // 1024} KB)')
