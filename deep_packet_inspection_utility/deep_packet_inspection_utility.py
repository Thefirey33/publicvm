import sys

from mitmproxy import http
from logging import getLogger, basicConfig, INFO
from html.parser import HTMLParser
import tempfile
import logging
import subprocess
import mimetypes
import json
import uuid
import re

logger = getLogger(__name__)
basicConfig(level=INFO)
blocked_page_html = open("index.html", "rb").read()

matches = ["json", "javascript", "x-chrome-extension", "xml", "vnd.yt-ump"]
"""These are the matches that are ignored for everyday web browsing.
"""

blocked_keywords = json.load(open("words.json", "r"))


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text_parts = []

    def handle_data(self, data):
        self.text_parts.append(data)


class HTTPRequestInspector:
    def response(self, flow: http.HTTPFlow):
        content_header: str = flow.response.headers.get("content-type", "")

        logging.info(
            f"MIME content header with {content_header} received, determining to do a virus scan or not"
        )
        lowered_content_header = content_header.lower()

        if "text/html" in lowered_content_header:
            content = flow.response.text.lower()
            for keyword in blocked_keywords:
                html_parser = TextExtractor()
                html_parser.feed(content)
                visible_text = "".join(html_parser.text_parts)

                logging.info(visible_text)
                if re.search(rf"\b{re.escape(keyword)}\b", visible_text):
                    flow.response.set_content(blocked_page_html)

        if "application" in lowered_content_header and not any(
            x in lowered_content_header for x in matches
        ):
            with tempfile.NamedTemporaryFile(
                suffix=content_header == "application/octet-stream"
                and ".exe"
                or mimetypes.guess_extension(content_header, True)
            ) as fp:
                logging.info(f"Start scanning file {fp.name} with ClamAV...")
                fp.write(flow.response.content)

                if fp.read().__len__() < 0:
                    logging.warning("Server returned no bytes, ignoring")
                    flow.resume()
                    return

                command = ["clamscan", "--recursive", fp.name]
                flow.intercept()

                result = subprocess.run(
                    command, capture_output=True, text=True, check=False
                )

                logging.info(
                    f"ClamAV scan result: {result.stdout.strip()}\n STDERR: {result.stderr.strip()}\n exit code {result.returncode}"
                )
                if result.returncode == 1:
                    logging.warning(
                        f"file was scanned and found as a potential virus, blocking file from {flow.request.url}"
                    )
                    flow.response.status_code = 403

                flow.resume()
                fp.close()


addons = [HTTPRequestInspector()]
