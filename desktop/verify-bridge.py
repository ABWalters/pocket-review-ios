#!/usr/bin/env python3
"""Verify the bundled React inbox and a Rune-shaped native press event."""

import json
import selectors
import subprocess
import sys
from pathlib import Path


def flatten(node):
    yield node
    for child in node.get("children", []):
        yield from flatten(child)


def snapshot(line):
    tree = json.loads(line)["tree"]
    nodes = list(flatten(tree))
    texts = [node.get("props", {}).get("text", "") for node in nodes]
    return tree, nodes, texts


def read_line(process, selector, timeout=8):
    if not selector.select(timeout):
        raise TimeoutError("React helper did not publish a Rune tree")
    return process.stdout.readline()


def main():
    package = Path(sys.argv[1]).resolve()
    process = subprocess.Popen(
        [str(package / "node"), str(package / "helper.cjs")],
        cwd="/",
        env={"PATH": "/usr/bin"},
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
    )
    selector = selectors.DefaultSelector()
    selector.register(process.stdout, selectors.EVENT_READ)
    try:
        # Drive the phone layout: from 900 wide, a press on a row only previews it.
        process.stdin.write(json.dumps({"type": "resize", "width": 800, "height": 760}) + "\n")
        process.stdin.flush()
        line = read_line(process, selector)
        while selector.select(1):
            line = process.stdout.readline()
        tree, nodes, texts = snapshot(line)
        rows = sum(
            node.get("kind") == "text"
            and node.get("props", {}).get("text", "")[:2].isdigit()
            and " · " in node.get("props", {}).get("text", "")
            for node in nodes
        )
        if rows != 20 or "Load more" not in texts:
            raise AssertionError(f"initial inbox: rows={rows}, load-more present")
        button = next(
            node for node in nodes
            if node.get("props", {}).get("label") == "Load more"
            and node.get("props", {}).get("on_press")
        )
        process.stdin.write(json.dumps({"type": "press", "id": button["id"]}) + "\n")
        process.stdin.flush()
        _, nodes, texts = snapshot(read_line(process, selector))
        rows = sum(
            node.get("kind") == "text"
            and node.get("props", {}).get("text", "")[:2].isdigit()
            and " · " in node.get("props", {}).get("text", "")
            for node in nodes
        )
        if rows != 24 or not any("24 to read." == text for text in texts):
            raise AssertionError(f"after press: rows={rows}, texts={texts[:8]}")
        print("PASS: real InboxScreen rendered 20 rows; press event rendered 24.")
    finally:
        selector.close()
        process.terminate()
        try:
            process.wait(timeout=2)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


if __name__ == "__main__":
    main()
