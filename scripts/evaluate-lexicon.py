"""Reproduce the search and similarity studies for WN-20 and WN-22."""
import argparse
from collections import deque
import json
from math import isclose, log
from pathlib import Path
import re
from tempfile import TemporaryDirectory


def evaluate_search():
    rows = [
        ("lemma", "amber", "a color", "warm light", 3),
        ("definition", "glow", "an amber glow", "", None),
        ("example", "flicker", "unsteady light", "an amber lantern", 7),
        ("overlap", "amber", "amber resin", "an amber jewel", 3),
    ]

    def find(query, fields, ranked=False):
        pattern = r"[^\W_]+"
        hits = []
        for sense, *values, frequency in rows:
            matched = tuple(field for field, value in zip(("lemma", "definition", "example"), values)
                            if field in fields and query in re.findall(pattern, value.lower()))
            if matched:
                hits.append((sense, matched, frequency))
        if ranked:
            hits.sort(key=lambda entry: (entry[2] is None, -(entry[2] or 0)))
        return [(sense, matched) for sense, matched, _ in hits]

    lemma = find("amber", {"lemma"})
    definitions = find("amber", {"lemma", "definition"})
    full = find("amber", {"lemma", "definition", "example"})
    ranked = find("amber", {"lemma", "definition", "example"}, ranked=True)
    assert [sense for sense, _ in lemma] == ["lemma", "overlap"]
    assert [sense for sense, _ in definitions] == ["lemma", "definition", "overlap"]
    assert full[-1] == ("overlap", ("lemma", "definition", "example"))
    assert [sense for sense, _ in ranked] == ["example", "lemma", "overlap", "definition"]
    print("Search comparison", dict(lemma=lemma, definition_enabled=definitions, full=full, ranked=ranked))


def distances(records, source):
    pending = deque([(source, 0)])
    steps = {}
    while pending:
        node, distance = pending.popleft()
        if node in steps:
            continue
        if node not in records:
            return None
        steps[node] = distance
        record = records[node]
        for parent in record.get("hypernyms", []) + record.get("instance_hypernyms", []):
            pending.append((parent, distance + 1))
    return steps


def compare(records, left, right, max_depth):
    if left not in records or right not in records:
        return "unavailable", None
    left_pos, right_pos = records[left]["pos"], records[right]["pos"]
    if left_pos != right_pos or left_pos not in {"Noun", "Verb"}:
        return "unsupported", None
    first, second = distances(records, left), distances(records, right)
    if first is None or second is None:
        return "unavailable", None
    common = first.keys() & second.keys()
    if not common:
        return "disconnected", None
    path = min(first[node] + second[node] for node in common)
    depth = max(records[node]["max_depth"] for node in common)
    candidates = sorted(node for node in common if records[node]["max_depth"] == depth)
    lowest = min(candidates, key=lambda node: first[node] + second[node])
    k = depth + 1
    return "connected", (path, 2 * k / (first[lowest] + second[lowest] + 2 * k),
                         -log((path + 1) / (2 * max_depth)), candidates)


def evaluate_paths(archive):
    fixture = {
        node: dict(pos="Noun", max_depth=depth, hypernyms=parents)
        for node, depth, parents in [
            ("root", 0, []), ("a", 1, ["root"]), ("b", 1, ["root"]),
            ("x", 2, ["a", "b"]), ("y", 2, ["a", "b"]), ("other", 0, []),
        ]
    }
    assert compare(fixture, "x", "y", 2) == ("connected", (2, 2 / 3, -log(3 / 4), ["a", "b"]))
    assert compare(fixture, "x", "other", 2)[0] == "disconnected"
    incomplete = {key: value for key, value in fixture.items() if key != "b"}
    assert compare(incomplete, "x", "other", 2)[0] == "unavailable"
    assert compare({**fixture, "a": dict(pos="Verb")}, "x", "a", 2)[0] == "unsupported"

    records = {}
    for shard in Path("public/dictionary/oewn-2024/senses").glob("*.json"):
        records.update(json.loads(shard.read_text(encoding="utf-8")))
    noun_depth = max(record["max_depth"] for record in records.values() if record["pos"] == "Noun")
    dog, canine, domestic = "oewn-02086723-n", "oewn-02085998-n", "oewn-01320032-n"
    assert compare(records, dog, dog, noun_depth)[1][0] == 0
    assert compare(records, dog, canine, noun_depth)[1][0] == 1
    assert compare(records, canine, dog, noun_depth) == compare(records, dog, canine, noun_depth)

    if archive is None:
        print("Local graph assertions passed. Pass the release archive to compare with Wn 0.13.0.")
        return
    import wn
    from wn.similarity import lch, wup
    from wn.taxonomy import taxonomy_depth
    with TemporaryDirectory(prefix="spiderword-reference-") as data_directory:
        wn.config.data_directory = Path(data_directory)
        wn.add(archive, progress_handler=None)
        lexicon = wn.Wordnet("oewn:2024")
        reference_depth = taxonomy_depth(lexicon, "n")
        print(f"Noun depth: Spiderword {noun_depth}, Wn {reference_depth}")
        for left, right in [(dog, dog), (dog, canine), (canine, dog), (dog, domestic), (canine, domestic)]:
            a, b = lexicon.synset(left), lexicon.synset(right)
            _, (distance, local_wup, local_lch, _) = compare(records, left, right, noun_depth)
            reference_wup = wup(a, b, simulate_root=False)
            reference_lch = lch(a, b, reference_depth, simulate_root=False)
            assert distance == len(a.shortest_path(b, simulate_root=False))
            assert isclose(local_wup, reference_wup, abs_tol=1e-9)
            assert isclose(local_lch, reference_lch, abs_tol=1e-9)
            print(a.lemmas()[0], b.lemmas()[0], distance, round(local_wup, 6), round(local_lch, 6))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path)
    arguments = parser.parse_args()
    evaluate_search()
    evaluate_paths(arguments.archive)
