"""Render store artwork from the extension's real HTML/CSS/JS.

Requires Python, Playwright (with Chromium), and Pillow. Install Noto Sans SC
locally for Chinese typography. No real API requests or credentials are used.
Run from anywhere: python assets/source/generate-screenshots.py
"""

from base64 import b64encode
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets"
EXT = ROOT / "paper-translator"


def data_uri(path):
    return "data:image/png;base64," + b64encode(Path(path).read_bytes()).decode()


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


COMMON = """
*{box-sizing:border-box}html,body{margin:0;width:1280px;height:800px;overflow:hidden}
body{font-family:'Noto Sans SC',sans-serif;background:#f4f5ed;color:#183f30}
.brand{position:absolute;top:30px;left:50px;display:flex;align-items:center;gap:10px}
.brand img{width:44px;height:44px}.brand strong{font-size:17px;font-weight:600}
.brand small{display:block;font-size:9px;letter-spacing:2px;color:#789080;margin-top:2px}
.index{position:absolute;top:43px;right:52px;font-size:11px;letter-spacing:1.6px;color:#768778}
.foot{position:absolute;bottom:24px;left:52px;right:52px;display:flex;justify-content:space-between;font-size:11px;color:#738274}
h1{font-size:44px;line-height:1.4;letter-spacing:-1.5px;margin:0;font-weight:650}
.subtitle{font-size:15px;line-height:1.8;color:#687c6d;margin:10px 0 0}
.browser{background:white;border:1px solid #d8dfd4;border-radius:13px;overflow:hidden;box-shadow:0 16px 38px #213d2b0d}
.bar{height:35px;border-bottom:1px solid #e7ebe4;background:#fafbf7;display:flex;align-items:center;padding:0 15px;gap:6px}
.dot{width:7px;height:7px;border-radius:50%;background:#d0d8cd}
.url{font:10px 'Noto Sans SC',sans-serif;letter-spacing:.1px;color:#7c8a7c;margin-left:20px;background:#edf0e9;border-radius:4px;padding:3px 28px}
"""


def brand(index):
    return f"""<div class="brand"><img src="{data_uri(ASSETS / 'store-icon-128.png')}"><div><strong>论文中文阅读助手</strong><small>PAPER TRANSLATOR</small></div></div><div class="index">{index}</div>"""


def render_art(page, html, output):
    page.set_viewport_size({"width": 1280, "height": 800})
    page.set_content(html, wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.screenshot(path=str(output), animations="disabled")
    # Chrome Web Store screenshots must have no alpha channel.
    with Image.open(output) as im:
        assert im.size == (1280, 800)
        im.convert("RGB").save(output, optimize=True)


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        with TemporaryDirectory(prefix="paper-translator-art-") as temp, sync_playwright() as p:
            temp = Path(temp)
            browser = p.chromium.launch(headless=True, executable_path=p.chromium.executable_path, args=["--no-sandbox"])
            page = browser.new_page(viewport={"width": 1180, "height": 506}, device_scale_factor=1)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.set_content("""<!doctype html><html lang="en"><meta charset="utf-8"><style>
            *{box-sizing:border-box}body{margin:0;background:#fff;color:#28322d;font:16px/1.65 'Noto Sans SC',sans-serif}
            header{padding:17px 40px 12px;border-bottom:1px solid #edf0e9}header small{font:10px/1.6 'Noto Sans SC',sans-serif;color:#879083;letter-spacing:1.8px}
            h1{font-size:27px;line-height:1.3;margin:7px 0 0;font-weight:600;color:#253c30}article{width:802px;padding:10px 40px}
            p{margin:12px 0 8px;font-size:15px}math{font-size:18px}code{font-size:13px}
            .pt-translation{font-size:14px!important}aside{position:absolute;right:24px;top:21px;width:260px;padding:15px 19px;border-left:1px solid #e5eae1;font-size:12px;color:#899284}
            </style><header><small>EXAMPLE PAPER · HTML</small><h1>Understanding Attention in Language Models</h1></header>
            <article class="ltx_document">
            <p>Attention allows a model to focus on relevant parts of an input sequence. Instead of compressing every token into one representation, it learns which relationships matter for the current prediction.</p>
            <p>For a query <math id="query"><mi>q</mi></math> and keys <math id="keys"><msub><mi>k</mi><mi>i</mi></msub></math>, the attention weights are computed by <math id="weights"><msub><mi>α</mi><mi>i</mi></msub><mo>=</mo><mfrac><mrow><mi>exp</mi><mo>(</mo><msup><mi>q</mi><mi>T</mi></msup><msub><mi>k</mi><mi>i</mi></msub><mo>)</mo></mrow><mrow><munder><mo>∑</mo><mi>j</mi></munder><mi>exp</mi><mo>(</mo><msup><mi>q</mi><mi>T</mi></msup><msub><mi>k</mi><mi>j</mi></msub><mo>)</mo></mrow></mfrac></math>.</p>
            <p>The resulting representation combines information from different positions. This makes attention useful for capturing long-range dependencies in scientific text.</p>
            </article><aside>示例内容<br>用于展示中英对照与公式保留。<br><br>逐段翻译 · 保留原文<br>随时暂停 · 本地缓存</aside></html>""")
            page.evaluate("""() => {
              const replies = [
                '注意力机制让模型聚焦于输入序列中的相关部分。它不会将所有词元压缩为同一个表示，而是学习哪些关联对当前预测更为重要。',
                '对于查询 ⟦KEEP0⟧ 和键 ⟦KEEP1⟧，注意力权重的计算方式为 ⟦KEEP2⟧。',
                '最终的表示融合了不同位置的信息。这使得注意力机制能够有效捕捉科学文本中的长距离依赖关系。'
              ];
              let listener, count = 0;
              globalThis.chrome = {runtime:{id:'store-demo',onMessage:{addListener:fn=>listener=fn},sendMessage:async message=>
                message.type==='cancel' ? {ok:true} : {ok:true,text:replies[count++],cached:false}}};
              globalThis.demoAction = action => listener({action},{id:'store-demo'},()=>{});
            }""")
            page.add_script_tag(content=(EXT / "content.js").read_text(encoding="utf-8"))
            page.evaluate("demoAction('start')")
            page.wait_for_function("document.querySelectorAll('.pt-translation:not(.pt-failure)').length === 3")
            assert page.locator(".pt-translation math").count() == 3
            page.evaluate("document.fonts.ready")
            page.screenshot(path=str(temp / "reading.png"))

            # Capture the unchanged options page with a visibly masked, fake key.
            options = browser.new_page(viewport={"width": 900, "height": 1200}, device_scale_factor=1)
            options.on("pageerror", lambda error: errors.append(str(error)))
            options.add_init_script("""(() => {
              const config={base_url:'https://api.example.com/v1',api_key:'demo-key-not-a-real-secret',model:'your-model-id'};
              globalThis.chrome={storage:{local:{get:async()=>({config}),set:async()=>{}}},permissions:{request:async()=>true},runtime:{sendMessage:async()=>({ok:true})}};
            })();""")
            options.goto(base + "/paper-translator/options.html")
            options.wait_for_function("document.querySelector('#model').value === 'your-model-id'")
            options.locator("button[type=submit]").click()
            options.wait_for_function("document.querySelector('#status').textContent.includes('已保存')")
            options.evaluate("document.fonts.ready")
            box = options.locator("main").bounding_box()
            options.locator("main").screenshot(path=str(temp / "settings.png"))
            assert options.locator("#api_key").get_attribute("type") == "password"

            artwork = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            render_art(artwork, f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>{COMMON}
            .headline{{position:absolute;left:52px;top:93px}}.browser{{position:absolute;left:50px;top:201px;width:1180px;height:543px}}.reading{{display:block;width:1180px;height:506px}}
            .chip{{position:absolute;right:52px;top:136px;background:#e5eddf;border:1px solid #d6e2d0;border-radius:20px;padding:7px 14px;font-size:12px;color:#476143}}
            </style>{brand('01 / 中英对照阅读')}<div class="headline"><h1>原文在上，中文紧随。</h1><p class="subtitle">英文逐段读，中文随时看。公式与引用，保留在语境里。</p></div><span class="chip">适用于 arXiv HTML 与技术文章</span>
            <div class="browser"><div class="bar"><i class="dot"></i><i class="dot"></i><i class="dot"></i><span class="url">示例论文 / HTML 阅读视图</span></div><img class="reading" src="{data_uri(temp / 'reading.png')}"></div>
            <div class="foot"><span>保留原文与公式 · 暂停 / 继续 · 显隐中文</span><span>示例论文与演示译文</span></div></html>""", ASSETS / "screenshot-01-bilingual-1280x800.png")

            card_width = 590
            card_height = box["height"] * card_width / box["width"]
            card_top = (800 - card_height) / 2
            render_art(artwork, f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>{COMMON}
            .headline{{position:absolute;left:59px;top:177px;width:460px}}h1{{font-size:47px;line-height:1.48;letter-spacing:-2px}}
            .subtitle{{font-size:15px;margin-top:19px;line-height:1.95}}.line{{width:37px;height:3px;background:#8aa47a;margin:29px 0}}
            .features{{font-size:14px;line-height:2.5;color:#42634c}}.features span{{display:block}}.features b{{display:inline-block;color:#7d9d72;margin-right:10px;font-size:12px}}
            .note{{font-size:11px;line-height:1.9;color:#84917e;margin-top:22px}}
            .settings{{position:absolute;left:626px;top:{card_top}px;width:{card_width}px;height:{card_height}px;box-shadow:0 18px 42px #1a3d2a0c;border-radius:16px}}
            </style>{brand('02 / 自定义 API')}<div class="headline"><h1>用自己的模型，<br>读懂论文。</h1><p class="subtitle">连接 OpenAI Chat Completions 兼容 API，<br>选择服务商与模型，开始中英对照阅读。</p><div class="line"></div>
            <div class="features"><span><b>01</b> 自定义 Base URL、API Key 与 Model</span><span><b>02</b> 密钥与翻译缓存保存在本机</span><span><b>03</b> 复用本地译文，减少重复请求</span></div><div class="note">需自行配置 API；服务商可能按调用计费。<br>未命中缓存的正文会发送至所配置的服务商。</div></div><img class="settings" src="{data_uri(temp / 'settings.png')}">
            <div class="foot"><span>参数为演示值 · 真实设置界面</span><span>论文中文阅读助手</span></div></html>""", ASSETS / "screenshot-02-api-settings-1280x800.png")
            assert not errors, errors
            print("PASS: real content script rendered three bilingual paragraphs and preserved three formulas")
            print("PASS: actual options page loaded and saved demo configuration; API key stays masked")
            print("PASS: two 1280x800 RGB PNG screenshots; no real API called")
            print(f"Options capture: {box['width']} x {box['height']}")
            browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
