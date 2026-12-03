"""Contract test for model adapters. No real model, GPU, or network other than loopback."""
import base64
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import xuong

DEMO=json.loads((Path(__file__).parent/"examples"/"200k-storyboard.json").read_text(encoding="utf-8"))
PNG=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XbkUAAAAASUVORK5CYII=")

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def respond(self, obj, mime="application/json"):
        data=json.dumps(obj).encode() if mime=="application/json" else obj
        self.send_response(200)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path=="/api/tags":
            return self.respond({"models":[{"name":"example:local"},{"name":"remote:test","remote_host":"external.invalid"}]})
        if self.path=="/history/12345678":
            return self.respond({"12345678":{"outputs":{"7":{"images":[{"filename":"shot_00001_.png","subfolder":"XuongClip","type":"output"}]}}}})
        if self.path.startswith("/view?"):
            return self.respond(PNG,"image/png")
        if self.path=="/redirect":
            self.send_response(302)
            self.send_header("Location","http://127.0.0.1:8888/no")
            self.end_headers()
            return
        self.send_error(404)

    def do_POST(self):
        obj=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.received[self.path]=obj
        if self.path=="/prompt":
            return self.respond({"prompt_id":"12345678"})
        if self.path=="/api/chat":
            return self.respond({"message":{"content":json.dumps(DEMO)}})
        self.send_error(404)

class LocalClipTest(unittest.TestCase):
    def test_adapters_use_loopback_api_and_fixed_workflow(self):
        with ThreadingHTTPServer(("127.0.0.1",0),Handler) as server:
            server.received={}
            t=threading.Thread(target=server.serve_forever,daemon=True)
            t.start()
            port=server.server_address[1]
            try:
                plan=xuong.draft("Tài khoản trừ $200k","phim đêm",5,"example:local",port)
                self.assertEqual(plan["shots"][0]["label"],"01:03 • TÀI KHOẢN −$200.000")
                request=server.received["/api/chat"]
                self.assertFalse(request["stream"])
                self.assertEqual(request["format"]["properties"]["shots"]["minItems"],5)
                self.assertIn("$200k",request["messages"][1]["content"])
                image=xuong.draw_image(port,"local.safetensors",plan,plan["shots"][0],"cinematic",42,576,1024,18,20)
                self.assertEqual(image,PNG)
                workflow=server.received["/prompt"]["prompt"]
                self.assertEqual(workflow["1"]["inputs"]["ckpt_name"],"local.safetensors")
                self.assertEqual(workflow["5"]["inputs"]["seed"],42)
                self.assertIn(plan["cast"],workflow["2"]["inputs"]["text"])
                self.assertEqual(len(workflow),7)
                with self.assertRaises(ValueError):
                    xuong.draft("prompt","style",5,"remote:test",port)
                with self.assertRaises(ValueError):
                    xuong.read_http(port,"/redirect")
            finally:
                server.shutdown()
                t.join(timeout=2)

    def test_validation_and_caption_safety(self):
        self.assertEqual(xuong.clean_plan(DEMO)["title"],DEMO["title"])
        with self.assertRaises(ValueError):
            xuong.clean_plan({"title":"x","cast":"y","shots":[{"role":"C","motion":"exec"}]})
        self.assertNotIn("{",xuong.ass("{\\fad(0,1)}"))
        self.assertEqual(xuong.timestamp(12.44),"0:00:12.44")

if __name__=="__main__":
    unittest.main()
