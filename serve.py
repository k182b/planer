#!/usr/bin/env python3
"""Lokalny serwer do testowania aplikacji na Macu.

Uruchom w folderze projektu:  python3 serve.py
Potem otwórz:                 http://localhost:8000

Różnica względem `python3 -m http.server`: przeglądarka nie trzyma starych
wersji plików (zawsze widzisz najnowszy kod) i strona jest widoczna tylko na tym Macu.
"""

import functools
import http.server
import os

PORT = 8000
HOST = "127.0.0.1"


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".webmanifest": "application/manifest+json",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    folder = os.path.dirname(os.path.abspath(__file__))
    handler = functools.partial(NoCacheHandler, directory=folder)
    with http.server.ThreadingHTTPServer((HOST, PORT), handler) as server:
        print(f"Planer działa: http://localhost:{PORT}  (zatrzymanie: Ctrl + C)")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nZatrzymano.")
