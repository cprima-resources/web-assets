# /// script
# requires-python = ">=3.10"
# dependencies = ["jsonschema>=4.20,<5"]
# ///
"""Checks the default footer against its schema, and both schemas against the cases of footer-cases.json.

Run: uv run tests/footer.py
How changes are put onto the default is tested by footer.mjs, with the same cases.
"""

import json
import pathlib
import sys

import jsonschema

ROOT = pathlib.Path(__file__).resolve().parent.parent


def read(name):
    return json.loads((ROOT / name).read_text("utf-8"))


def validator(name):
    schema = read(f"public/site/{name}")
    jsonschema.Draft202012Validator.check_schema(schema)
    return jsonschema.Draft202012Validator(schema)


complete, change = validator("footer.schema.json"), validator("footer-override.schema.json")
default = read("public/site/footer.json")
problems = [f"footer.json: {error.json_path}: {error.message}" for error in complete.iter_errors(default)]
cases = read("tests/footer-cases.json")
for case in cases:
    if change.is_valid(case["change"]) != case["valid"]:
        problems.append(f"{case['name']}: the schema should {'accept' if case['valid'] else 'refuse'} it")
for broken in ({**default, "license": {"name": "L", "href": "https://a.example/"}}, {**default, "groups": {}}, {key: value for key, value in default.items() if key != "identity"}, [], None):
    if complete.is_valid(broken):
        problems.append("the schema of the default accepts something that is not complete, or claims a licence for all websites")
for path in default["required"]:
    group, link = path.split(".")
    if link not in default["groups"][group]["links"]:
        problems.append(f"footer.json: {path} is required and not there")
print(*problems, sep="\n")
print("FAILED" if problems else f"footer.json and {len(cases)} changes agree with the schemas")
sys.exit(bool(problems))
