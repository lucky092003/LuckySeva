import os
import subprocess
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


PROBE = Path(__file__).with_name("check_render_health.sh")


class RenderHealthTest(unittest.TestCase):
    def run_probe(self, status, body, expected_attempts=1):
        requests = []

        class HealthHandler(BaseHTTPRequestHandler):
            def do_GET(self):
                requests.append(self.path)
                self.send_response(status)
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *_):
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), HealthHandler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                result = subprocess.run(
                    ["bash", str(PROBE)],
                    env={**os.environ, "BASE_URL": f"http://127.0.0.1:{server.server_port}/"},
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
            finally:
                server.shutdown()
                thread.join()
        self.assertEqual(len(requests), expected_attempts)
        self.assertTrue(all(path == "/health" for path in requests))
        return result

    def test_healthy_json_passes(self):
        result = self.run_probe(200, b'{"status":"healthy", "ok":true}')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), "Alive.")

    def test_rate_limit_fails_after_retries_without_logging_response_body(self):
        result = self.run_probe(429, b'<html>synthetic challenge</html>', expected_attempts=4)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("HTTP 429", result.stderr)
        self.assertNotIn("synthetic challenge", result.stdout + result.stderr)

    def test_wrong_responses_do_not_pass(self):
        for status, body in [
            (200, b'<html>{"ok": true}</html>'),
            (200, b'{"ok":"true"}'),
            (200, b'{"ok":false}'),
            (302, b'{"ok":true}'),
        ]:
            with self.subTest(status=status, body=body):
                result = self.run_probe(status, body)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
