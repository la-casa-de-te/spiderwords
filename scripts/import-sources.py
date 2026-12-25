"""Join three OMW 1.4 lexical sources to Open English WordNet 2024 by ILI."""
import argparse
from collections import defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import re
import tarfile
from xml.etree import ElementTree as ET

ARCHIVES = {
    "es": ("omw-es", "cbf8a93a4d4f79703875c1c4388902539ff4830f427a4129f34e84479410f27f"),
    "fi": ("omw-fi", "7cdc61f55770daddcf32904c0c02c45876af9edd03acb4c7163e1b9a2cfe631d"),
    "it": ("omw-iwn", "dd217aa9d8e78bcee9e6cd6b510381561d791e4ad5f934f3a6c7c70bc6843008"),
}
ENGLISH_SHA256 = "e1f633b0a93758cae34ea27c44c4dad310a8af2467b155f99dd6673af697e875"
RELEASE = "1.4"
LANGUAGES = {"es": "Spanish", "fi": "Finnish", "it": "Italian"}


def verify(path, expected):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != expected:
        raise ValueError(f"Archive checksum mismatch: {path}")


def read_english(path):
    verify(path, ENGLISH_SHA256)
    concepts = defaultdict(list)
    with gzip.open(path) as stream:
        for _, element in ET.iterparse(stream, events=("end",)):
            if element.tag == "Synset" and re.fullmatch(r"i[0-9]+", element.get("ili", "")):
                concepts[element.attrib["ili"]].append(element.attrib["id"])
            element.clear()
    return concepts


def normalize(term):
    return " ".join(re.split(r"[\s_]+", term.lower())).strip()


def bucket(term):
    return "-".join(format(ord(char), "x") for char in term[:2])


def convert(english_archive, archive_dir, output):
    concepts = read_english(english_archive)
    by_sense = defaultdict(dict)
    catalog = {}
    files = []
    output.mkdir(parents=True, exist_ok=True)

    def write(path, data):
        target = output / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        files.append(path)

    for language, (source, checksum) in ARCHIVES.items():
        archive = archive_dir / f"{source}-{RELEASE}.tar.xz"
        verify(archive, checksum)
        with tarfile.open(archive) as bundle:
            lexicon = ET.parse(bundle.extractfile(f"{source}/{source}.xml")).getroot().find("Lexicon")
            for name in ("LICENSE", "citation.bib"):
                path = f"attribution/{source}/{name}"
                target = output / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(bundle.extractfile(f"{source}/{name}").read())
                files.append(path)
        if (lexicon.get("id"), lexicon.get("version"), lexicon.get("language")) != (source, RELEASE, language):
            raise ValueError(f"Unexpected lexicon metadata: {archive}")

        lemmas = defaultdict(dict)
        for entry in lexicon.findall("LexicalEntry"):
            word = entry.find("Lemma").attrib["writtenForm"]
            for sense in entry.findall("Sense"):
                lemmas[sense.attrib["synset"]][word] = None
        index = defaultdict(dict)
        matched = set()
        unmapped = 0
        for synset in lexicon.findall("Synset"):
            targets = concepts.get(synset.get("ili"), ())
            words = list(lemmas.get(synset.attrib["id"], ()))
            if not targets or not words:
                unmapped += 1
                continue
            source_id = synset.attrib["id"]
            for target in targets:
                matched.add(target)
                by_sense[target[5:8]].setdefault(target, {}).setdefault(language, []).append([source_id, words])
            for word in words:
                term = normalize(word)
                if not term:
                    continue
                _, ids = index[bucket(term)].setdefault(term, (word, {}))
                for target in targets:
                    ids[target] = None

        for key, terms in sorted(index.items()):
            write(f"search/{language}/{key}.json", {
                term: [word, list(ids)] for term, (word, ids) in sorted(terms.items())
            })

        catalog[language] = {
            "name": LANGUAGES[language], "id": source, "label": lexicon.attrib["label"],
            "release": RELEASE, "license": lexicon.attrib["license"], "citation": lexicon.attrib["citation"],
            "archive": f"https://github.com/omwn/omw-data/releases/download/v{RELEASE}/{archive.name}",
            "coverage": len(matched), "unmapped": unmapped, "searchBuckets": sorted(index),
        }
        print(f"{language}: {len(matched):,} English senses matched, {unmapped:,} source synsets skipped")

    for key, records in sorted(by_sense.items()):
        write(f"senses/{key}.json", records)
    size = sum((output / file).stat().st_size for file in files)
    write("manifest.json", {"release": RELEASE, "sources": catalog, "senseBuckets": sorted(by_sense),
                            "files": files[:], "size": size})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("english_archive", type=Path)
    parser.add_argument("archive_dir", type=Path)
    parser.add_argument("--output", type=Path, default=Path("public/dictionary/oewn-2024/sources"))
    arguments = parser.parse_args()
    convert(arguments.english_archive, arguments.archive_dir, arguments.output)
