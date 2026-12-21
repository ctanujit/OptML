"""Render TeX to local MathML, keeping Python listings and interactive data intact."""
from copy import deepcopy
import json
import re
import subprocess

from lxml import html


DELIMITERS = re.compile(r"\\\[(.*?)\\\]|\\\((.*?)\\\)|\$\$(.*?)\$\$", re.S)
LITERAL_ELEMENTS = {"code", "pre", "script", "style", "math", "svg", "textarea"}


def math_key(match):
    display, inline, dollars = match.groups()
    if inline is not None:
        return "InlineMath", inline.strip()
    return "DisplayMath", (display if display is not None else dollars).strip()


def text_slots(node):
    """Yield text nodes and tails separately to preserve the surrounding HTML."""
    if not isinstance(node.tag, str) or node.tag in LITERAL_ELEMENTS:
        return
    if node.text and DELIMITERS.search(node.text):
        yield node, "text", node.text
    for child in node:
        yield from text_slots(child)
        if child.tail and DELIMITERS.search(child.tail):
            yield child, "tail", child.tail


class Renderer:
    """Reuse each typeset expression across chapters."""

    def __init__(self):
        self.cache = {}

    def typeset(self, expressions):
        # Ask the installed Pandoc for its document format version.
        document = json.loads(subprocess.check_output(
            ["pandoc", "-f", "markdown", "-t", "json"], input=b""
        ))
        document["blocks"] = [
            {"t": "Para", "c": [{"t": "Math", "c": [{"t": kind}, expression]}]}
            for kind, expression in expressions
        ]
        result = subprocess.run(
            ["pandoc", "-f", "json", "-t", "html5", "--mathml", "--wrap=none"],
            input=json.dumps(document).encode("utf-8"),
            capture_output=True,
            check=True,
        )
        rows = html.fragments_fromstring(result.stdout.decode("utf-8"))
        if len(rows) != len(expressions):
            raise ValueError("Pandoc returned an unexpected number of math expressions.")
        for row, key in zip(rows, expressions):
            math = row.find("math")
            if math is None:
                raise ValueError("Cannot typeset expression: " + key[1])
            if key[0] == "DisplayMath":
                wrapper = html.Element("span", {"class": "display-equation"})
                wrapper.append(math)
                math = wrapper
            self.cache[key] = math

    def render(self, root):
        slots = list(text_slots(root))
        expressions = dict.fromkeys(
            math_key(match)
            for _, _, text in slots
            for match in DELIMITERS.finditer(text)
        )
        missing = [key for key in expressions if key not in self.cache]
        if missing:
            self.typeset(missing)
        for node, attr, text in slots:
            if attr == "text":
                parent, index = node, 0
            else:
                parent = node.getparent()
                index = parent.index(node) + 1
            last = None
            position = 0
            for match in DELIMITERS.finditer(text):
                preceding = text[position:match.start()]
                if last is None:
                    setattr(node, attr, preceding)
                else:
                    last.tail = preceding
                last = deepcopy(self.cache[math_key(match)])
                parent.insert(index, last)
                index += 1
                position = match.end()
            last.tail = text[position:]
