"""Import the official Open English WordNet 2024 WN-LMF gzip release."""
import argparse
from collections import Counter, defaultdict
from functools import cache
import gzip
import hashlib
import json
from pathlib import Path
import re
from xml.etree import ElementTree as ET

RELEASE = "oewn-2024"
ROOT = "oewn-00001740-n"
SOURCE_SHA256 = "e1f633b0a93758cae34ea27c44c4dad310a8af2467b155f99dd6673af697e875"
POS = dict(n="Noun", v="Verb", a="Adjective", s="Adjective", r="Adverb")
RELATIONS = {
    "attribute": "attributes", "causes": "causes", "entails": "entailments",
    "similar": "similar_tos", "also": "also_sees",
    "domain_topic": "topic_domains", "has_domain_topic": "in_topic_domains",
    "exemplifies": "usage_domains", "is_exemplified_by": "in_usage_domains",
    "domain_region": "region_domains", "has_domain_region": "in_region_domains",
    "holo_member": "member_holonyms", "mero_member": "member_meronyms",
    "holo_part": "part_holonyms", "mero_part": "part_meronyms",
    "holo_substance": "substance_holonyms", "mero_substance": "substance_meronyms",
    "instance_hypernym": "instance_hypernyms", "instance_hyponym": "instance_hyponyms",
    "hypernym": "hypernyms", "hyponym": "hyponyms",
}


def normalize(word):
    return " ".join(re.split(r"[\s_]+", word.strip())).strip().lower()


def index_bucket(word):
    return "-".join(format(ord(char), "x") for char in word[:2])


def write(output, path, data):
    target = output / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def convert(source, output):
    digest = hashlib.sha256()
    with source.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != SOURCE_SHA256:
        raise ValueError("The archive checksum does not match the pinned release")
    with gzip.open(source) as stream:
        lexicon = ET.parse(stream).getroot().find("Lexicon")
    if lexicon is None or (lexicon.get("id"), lexicon.get("version")) != ("oewn", "2024"):
        raise ValueError("Expected the Open English WordNet 2024 release")
    entries = {}
    lexical_senses = {}
    antonym_edges = []
    index = defaultdict(dict)
    for entry in lexicon.findall("LexicalEntry"):
        spelling = entry.find("Lemma").attrib["writtenForm"]
        entries[entry.attrib["id"]] = spelling
        term = normalize(spelling)
        for sense in entry.findall("Sense"):
            sense_id, synset_id = sense.attrib["id"], sense.attrib["synset"]
            lexical_senses[sense_id] = (spelling, synset_id)
            index[term][synset_id] = None
            for relation in sense.findall("SenseRelation"):
                if relation.get("relType") == "antonym":
                    antonym_edges.append((sense_id, relation.attrib["target"]))

    records = {}
    counts = Counter()
    heads = {}
    for synset in lexicon.findall("Synset"):
        data = synset.attrib
        sense_id, pos = data["id"], data["partOfSpeech"]
        lemmas = list(dict.fromkeys(entries[member] for member in data["members"].split()))
        lemma = lemmas[0]
        heads.setdefault(normalize(lemma), lemma)
        record = dict(name=sense_id, lemma=lemma, pos=POS[pos], lemmas=lemmas,
                      definition=synset.findtext("Definition", ""),
                      examples=[example.text or "" for example in synset.findall("Example")])
        record.update({field: [] for field in RELATIONS.values()})
        for relation in synset.findall("SynsetRelation"):
            field = RELATIONS.get(relation.get("relType"))
            target = relation.attrib["target"]
            if field and target not in record[field]:
                record[field].append(target)
        records[sense_id] = record
        counts[pos] += 1
    if ROOT not in records or not all(counts[pos] for pos in POS):
        raise ValueError("The release is missing the root or a part of speech")

    missing = Counter(target for record in records.values() for field in RELATIONS.values()
                      for target in record[field] if target not in records)

    antonyms = defaultdict(dict)
    for source_id, target_id in antonym_edges:
        if target_id not in lexical_senses:
            missing[target_id] += 1
            continue
        source_word, source_synset = lexical_senses[source_id]
        target_word, target_synset = lexical_senses[target_id]
        if target_synset not in records:
            missing[target_synset] += 1
            continue
        antonyms[source_synset][(source_word, target_word, target_synset)] = None
    for sense_id, pairs in antonyms.items():
        records[sense_id]["antonyms"] = list(pairs)

    @cache
    def hierarchy(sense_id):
        record = records[sense_id]
        parents = [target for target in record["hypernyms"] + record["instance_hypernyms"] if target in records]
        if not parents:
            return (), 0, 0
        paths = [hierarchy(parent) for parent in parents]
        order = min(range(len(paths)), key=lambda i: paths[i][1])
        return (*paths[order][0], parents[order]), 1 + paths[order][1], 1 + max(path[2] for path in paths)

    shards = defaultdict(dict)
    for sense_id, record in records.items():
        path, minimum, maximum = hierarchy(sense_id)
        record.update(ancestors=path, min_depth=minimum, max_depth=maximum)
        linked_ids = dict.fromkeys([*path, *(target for field in RELATIONS.values() for target in record[field])])
        record["link_labels"] = {target: records[target]["lemma"] for target in linked_ids if target in records}
        for field in RELATIONS.values():
            if not record[field]:
                del record[field]
        shards[sense_id.split("-")[1][:4]][sense_id] = record
    for bucket, shard in shards.items():
        write(output, f"senses/{bucket}.json", shard)

    search = defaultdict(dict)
    for term, ids in sorted(index.items()):
        if term:
            first_id = next(iter(ids))
            original = next(word for word in records[first_id]["lemmas"] if normalize(word) == term)
            search[index_bucket(term)][term] = [original, list(ids)]
    for bucket, terms in search.items():
        write(output, f"search/{bucket}.json", terms)
    write(output, "headwords.json", list(heads.values()))
    size = sum(path.stat().st_size for path in output.rglob("*.json") if path.name != "manifest.json")
    write(output, "manifest.json", dict(release=RELEASE, counts=counts, size=size,
          unresolved=sum(missing.values()), senseBuckets=sorted(shards), searchBuckets=sorted(search)))
    print(f"{RELEASE}: {len(records):,} senses, {len(index):,} indexed lemmas, "
          f"{sum(missing.values()):,} unresolved relation occurrences")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=Path("public/dictionary") / RELEASE)
    args = parser.parse_args()
    convert(args.source, args.output)
