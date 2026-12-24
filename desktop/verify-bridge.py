#!/usr/bin/env python3
"""Verify the bundled React inbox and a Rune-shaped native press event."""

import json
import selectors
import subprocess
import sys
import tempfile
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


def press(process, selector, name):
    """Press the button with this label, or a row containing this text; return the settled texts."""
    for node in flatten(press.tree):
        inside = " ".join(n.get("props", {}).get("text", "") for n in flatten(node))
        label = node.get("props", {}).get("label")
        if node.get("props", {}).get("on_press") and (label == name or name in inside):
            break
    else:
        raise AssertionError(f"nothing to press: {name}")
    process.stdin.write(json.dumps({"type": "press", "id": node["id"]}) + "\n")
    process.stdin.flush()
    line = read_line(process, selector)
    while selector.select(1):
        line = process.stdout.readline()
    press.tree, _, texts = snapshot(line)
    return texts


def main():
    package = Path(sys.argv[1]).resolve()
    process = subprocess.Popen(
        [str(package / "qjs"), str(package / "helper.mjs")],
        cwd="/",
        # No saved token or keyring, so it stays on demo data.
        env={"PATH": "/usr/bin", "XDG_CONFIG_HOME": tempfile.mkdtemp(),
             "DBUS_SESSION_BUS_ADDRESS": "disabled:"},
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
        line = read_line(process, selector)
        _, nodes, texts = snapshot(line)
        rows = sum(
            node.get("kind") == "text"
            and node.get("props", {}).get("text", "")[:2].isdigit()
            and " · " in node.get("props", {}).get("text", "")
            for node in nodes
        )
        if rows != 24 or not any("24 to read." == text for text in texts):
            raise AssertionError(f"after press: rows={rows}, texts={texts[:8]}")
        press.tree = snapshot(line)[0]
        inbox = texts
        if "Start reading" not in press(process, selector, "· #12"):
            raise AssertionError("pull request overview did not open")
        diff = press(process, selector, "Changes 5")
        if not any(text.startswith("@@") for text in diff):
            raise AssertionError(f"no diff hunks: {diff[:20]}")
        if press(process, selector, "Back to pull requests") != inbox:
            raise AssertionError("the inbox differs after returning to it")
        print("PASS: 20 inbox rows, 24 after Load more, a PR diff offline, and back to the inbox.")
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
