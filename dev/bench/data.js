window.BENCHMARK_DATA = {
  "lastUpdate": 1798891340068,
  "repoUrl": "https://github.com/Smertig/autoangel-rs",
  "entries": {
    "Rust Benchmark (Time)": [
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5d762f6aeb6dcf0b5ca5fef2a4fb72c312a9509f",
          "message": "Initial commit",
          "timestamp": "2026-04-04T22:13:26+03:00",
          "tree_id": "1e02ec7cdbb7389e0af26349382bd0b581ebdfd5",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5d762f6aeb6dcf0b5ca5fef2a4fb72c312a9509f"
        },
        "date": 1775330166425,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 29499,
            "range": "± 1582",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 94,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 131,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16786,
            "range": "± 80",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1639,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 15,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 269357,
            "range": "± 685",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 305,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3166,
            "range": "± 5",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "e5aaab87c4b09eb1edac6721c718d83c151c71e5",
          "message": "docs [pck]: show errors in a dismissible banner below header\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T12:19:46+03:00",
          "tree_id": "091b91d0755855acc213514e2d7138f511335e50",
          "url": "https://github.com/Smertig/autoangel-rs/commit/e5aaab87c4b09eb1edac6721c718d83c151c71e5"
        },
        "date": 1775382094928,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 28693,
            "range": "± 239",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 129,
            "range": "± 7",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22903,
            "range": "± 70",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1510,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 15,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 304408,
            "range": "± 739",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3581,
            "range": "± 5",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "bc2c681f4f261f055842904e0e833bfde82e8f9d",
          "message": "docs: add custom config panel and error banner to elements viewer\n\n* Config panel supports paste, file picker, and drag-drop of .cfg files\n\n* Parse errors shown in a dismissible banner below header (both viewers)\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T14:51:22+03:00",
          "tree_id": "09a4705252ce218120e59a3c147331c94804e7a6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/bc2c681f4f261f055842904e0e833bfde82e8f9d"
        },
        "date": 1775390428633,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30400,
            "range": "± 1558",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 68,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 129,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21094,
            "range": "± 42",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1502,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 302695,
            "range": "± 10666",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3604,
            "range": "± 7",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5e7bf98183709d98bec2a12419b5b85d3ec86d4b",
          "message": "bump version to 0.8.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T15:32:02+03:00",
          "tree_id": "8470eb49ef8786a4db4c066a6e439e5799a7f65c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5e7bf98183709d98bec2a12419b5b85d3ec86d4b"
        },
        "date": 1775392594590,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31505,
            "range": "± 187",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 60,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 128,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21336,
            "range": "± 972",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1541,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 302259,
            "range": "± 598",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 307,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3581,
            "range": "± 12",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "8172fd2152efc85034fb671e3163d966f2f1f1ab",
          "message": "misc: fix formatting",
          "timestamp": "2026-04-05T19:55:06+03:00",
          "tree_id": "aecdab46ae6b98be5462f8cf7502c208bbcc2145",
          "url": "https://github.com/Smertig/autoangel-rs/commit/8172fd2152efc85034fb671e3163d966f2f1f1ab"
        },
        "date": 1775409485949,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 28940,
            "range": "± 531",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 60,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 129,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 25588,
            "range": "± 340",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1524,
            "range": "± 8",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 302960,
            "range": "± 1574",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 307,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3605,
            "range": "± 6",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "fb6082741808dce069c8f839d216c6e543813e38",
          "message": "bump version to 0.8.2\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T21:58:36+03:00",
          "tree_id": "0d55a5f3177792f1cdc1f0fe277cde1ea718b7b9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/fb6082741808dce069c8f839d216c6e543813e38"
        },
        "date": 1775415683919,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32702,
            "range": "± 164",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 69,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 128,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 25801,
            "range": "± 65",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1519,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 15,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 281826,
            "range": "± 361",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3332,
            "range": "± 8",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "c8893ae848c17cb33815d96a2b8ef74a9a0b4878",
          "message": "docs: add no-cache dev server for local WASM testing\n\nReplaces `python -m http.server` which uses heuristic caching,\ncausing stale WASM files to be served after rebuilds.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T09:24:50+03:00",
          "tree_id": "332065e5e61b10c72f90717a7164867579bc54ad",
          "url": "https://github.com/Smertig/autoangel-rs/commit/c8893ae848c17cb33815d96a2b8ef74a9a0b4878"
        },
        "date": 1775468154124,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 29785,
            "range": "± 174",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 131,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22956,
            "range": "± 54",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1541,
            "range": "± 14",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 280648,
            "range": "± 3582",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 307,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3441,
            "range": "± 4",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "bd75c451ea1261daf577b49ca60e1b84a0b0c255",
          "message": "multi-pkx [wasm, docs]: merge open/open2, update demos\n\nCloses #2\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T21:33:45+03:00",
          "tree_id": "281ac7778cb230df88b794841625c40dc1714d1d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/bd75c451ea1261daf577b49ca60e1b84a0b0c255"
        },
        "date": 1775500631175,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32852,
            "range": "± 226",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 185,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20960,
            "range": "± 44",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1498,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 281747,
            "range": "± 155",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 307,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3395,
            "range": "± 14",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "7e25b12864452a78187096bc7421cce0480108d5",
          "message": "docs: add stale .venv troubleshooting note to CLAUDE.md\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T21:49:31+03:00",
          "tree_id": "6e5f1d5e2de598ec042dac9af6b62d522b02b8fa",
          "url": "https://github.com/Smertig/autoangel-rs/commit/7e25b12864452a78187096bc7421cce0480108d5"
        },
        "date": 1775501591771,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 33048,
            "range": "± 374",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 185,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21091,
            "range": "± 47",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1513,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 15,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 282078,
            "range": "± 667",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 307,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3342,
            "range": "± 49",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "abbd72dbf8b5a762c319a36b257ff643200317d3",
          "message": "bump version to 0.8.4\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T21:49:31+03:00",
          "tree_id": "cab2fe92a83425646f0fc9bb864b325ffe69bbe9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/abbd72dbf8b5a762c319a36b257ff643200317d3"
        },
        "date": 1775501711857,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 29907,
            "range": "± 392",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 66,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 130,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20326,
            "range": "± 51",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1538,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 283999,
            "range": "± 469",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3382,
            "range": "± 1",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "7dd96f8ccdd18e50689f06bdcb1134f518b55180",
          "message": "pck: add on_progress callback with throttling for package parsing\n\n* Callback reports (index, total) for each file entry during parse, with optional time-based throttling via progress_interval_ms (default 0 = no throttling); first and last entries always reported\n\n* Exposed in Python (read_pck/read_pck_bytes on_progress + progress_interval_ms kwargs) and WASM (onProgress + progressIntervalMs in options bag)\n\n* Added web-time dependency for cross-platform Instant (native + WASM)\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T00:50:33+03:00",
          "tree_id": "84308aacb4c83ab03acf1f406604f6909af61146",
          "url": "https://github.com/Smertig/autoangel-rs/commit/7dd96f8ccdd18e50689f06bdcb1134f518b55180"
        },
        "date": 1775547693095,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30732,
            "range": "± 1367",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 60,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 131,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 23143,
            "range": "± 537",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1521,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 15,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 292750,
            "range": "± 725",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3336,
            "range": "± 2",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "19b17cba0a0ee70fb50b7afbf293756180c5cbad",
          "message": "bump version to 0.8.5",
          "timestamp": "2026-04-07T00:53:05+03:00",
          "tree_id": "5903cecff41b5558b58c19714eff1c2c14a4f8d4",
          "url": "https://github.com/Smertig/autoangel-rs/commit/19b17cba0a0ee70fb50b7afbf293756180c5cbad"
        },
        "date": 1775547827759,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32515,
            "range": "± 231",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 13,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 129,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 24182,
            "range": "± 925",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 1569,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 14,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 303858,
            "range": "± 402",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3623,
            "range": "± 5",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "a923ff3705073499ca99b743b80791698a426851",
          "message": "async: make DataReader async and DataSource generic\n\n* DataReader::read_at is now async fn, DataSource<R> uses static dispatch via generics\n\n* New BufferedFileReader reads JS File objects with 4MB read-ahead buffer\n\n* Python API stays sync via pollster::block_on at pyo3 boundaries\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T15:09:42+03:00",
          "tree_id": "7da151cb98773335931ed16426a4beddfa44dfd4",
          "url": "https://github.com/Smertig/autoangel-rs/commit/a923ff3705073499ca99b743b80791698a426851"
        },
        "date": 1775565128318,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 35651,
            "range": "± 118",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 117,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 71,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 23120,
            "range": "± 64",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12730,
            "range": "± 244",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 354989,
            "range": "± 3841",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3377,
            "range": "± 4",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "bd48d7882f03867e027b2c96a29ffdcde7b0cb0d",
          "message": "async: make DataReader async and DataSource generic\n\n* DataReader::read_at is now async fn, DataSource<R> uses static dispatch via generics\n\n* New BufferedFileReader reads JS File objects with 4MB read-ahead buffer\n\n* Python API stays sync via pollster::block_on at pyo3 boundaries\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T15:35:02+03:00",
          "tree_id": "5090ca97a4e4cc5e6d3521320dae732643340118",
          "url": "https://github.com/Smertig/autoangel-rs/commit/bd48d7882f03867e027b2c96a29ffdcde7b0cb0d"
        },
        "date": 1775565666875,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 36170,
            "range": "± 286",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 72,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 162,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21047,
            "range": "± 257",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13778,
            "range": "± 298",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 48,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 303340,
            "range": "± 1600",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 334,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3478,
            "range": "± 15",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "44dffbb6fb07fda30335402f5aa9003791da8089",
          "message": "bump version to 0.8.6",
          "timestamp": "2026-04-07T07:21:53+03:00",
          "tree_id": "cfb453d441f7d02c213e74a0372d67a0f2204601",
          "url": "https://github.com/Smertig/autoangel-rs/commit/44dffbb6fb07fda30335402f5aa9003791da8089"
        },
        "date": 1775565877162,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31966,
            "range": "± 1346",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 133,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 71,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 159,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20458,
            "range": "± 46",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13443,
            "range": "± 223",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 295644,
            "range": "± 184",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3452,
            "range": "± 23",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "82ed66d6ec39c4c3931e137dc18d6d5216a95287",
          "message": "docs: accept .pkx1-.pkx5 extensions in file pickers\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T09:44:00+03:00",
          "tree_id": "a21afe2aec0c7af2e5f7e8cea9b0c36988adb6a6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/82ed66d6ec39c4c3931e137dc18d6d5216a95287"
        },
        "date": 1775570799185,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 33913,
            "range": "± 1023",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 118,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 71,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22757,
            "range": "± 81",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13281,
            "range": "± 123",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 49,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 290100,
            "range": "± 334",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3363,
            "range": "± 8",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "f3091e72c0705a7b4f6583205237f4bb8c621784",
          "message": "bump version to 0.8.7\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T09:46:00+03:00",
          "tree_id": "f85a4d0023505fc1955597d30f52ad79eb33e8da",
          "url": "https://github.com/Smertig/autoangel-rs/commit/f3091e72c0705a7b4f6583205237f4bb8c621784"
        },
        "date": 1775571389396,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 35561,
            "range": "± 227",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 71,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 162,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20085,
            "range": "± 52",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13500,
            "range": "± 102",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 290954,
            "range": "± 338",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3385,
            "range": "± 7",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "2170701a3ce8b3b729b47d5645b8310d6bf6cc7a",
          "message": "pck: hash compressed data in file_entries instead of decompressing\n\n* Avoids decompressing every file just to compute CRC32 hashes\n* Diff consumers can compare compressed hashes first and only\n  decompress on mismatch\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T18:00:39+03:00",
          "tree_id": "10bf3ce4328df561abda7796e41bd43b2076813f",
          "url": "https://github.com/Smertig/autoangel-rs/commit/2170701a3ce8b3b729b47d5645b8310d6bf6cc7a"
        },
        "date": 1775575176020,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 35486,
            "range": "± 118",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 71,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 161,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21040,
            "range": "± 109",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13510,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 293873,
            "range": "± 8770",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3416,
            "range": "± 18",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "07c3007e7b5fcb162b5751133884495e986b7e6c",
          "message": "bump version to 0.8.8\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T18:01:58+03:00",
          "tree_id": "098c4abc3f3702e9405cbcc043485644b424bc39",
          "url": "https://github.com/Smertig/autoangel-rs/commit/07c3007e7b5fcb162b5751133884495e986b7e6c"
        },
        "date": 1775575379465,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31481,
            "range": "± 186",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 115,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 71,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 159,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20355,
            "range": "± 126",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13349,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 310106,
            "range": "± 265",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3629,
            "range": "± 2",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "87e32086b6c30f710655c0d8cdee5fd9632fd7f4",
          "message": "async: callback-based DataReader, zero-alloc hot paths\n\n* DataReader::read_at now takes a FnOnce callback instead of &mut [u8],\n  enabling zero-copy processing (hash, write, decompress) directly on\n  the backing store without intermediate allocations\n* Blanket impl for AsRef<[u8]> covers Vec, Mmap, and any contiguous buffer\n* BufferedFileReader calls callback on cached chunk via RefCell::borrow\n* Removes Cow<[u8]>, as_slice, read_bytes_at, get_raw_file_bytes\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T12:38:33+03:00",
          "tree_id": "4e5a9ed24c4804853395b0e282b50373dfafebfd",
          "url": "https://github.com/Smertig/autoangel-rs/commit/87e32086b6c30f710655c0d8cdee5fd9632fd7f4"
        },
        "date": 1775641311625,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31758,
            "range": "± 47",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 148,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 108,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 222,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16516,
            "range": "± 44",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28615,
            "range": "± 53",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 66,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 249758,
            "range": "± 334",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6066,
            "range": "± 14",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2831,
            "range": "± 1",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d03a19f0fd012af89aa09c72201e4ea103c17c31",
          "message": "pck: replace file_entries with streaming scan_entries\n\n* scan_entries(paths, on_chunk, interval_ms) streams chunks of\n  FileEntrySummary via callback. Hashes compressed (on-disk) data\n  via CRC32 without decompression\n* paths argument is required (no scan-all mode)\n* Update Python bindings, WASM bindings, type stubs, tests, docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T07:02:00+03:00",
          "tree_id": "0358b96caf8b1786a128cea97bccffc6aff7b28b",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d03a19f0fd012af89aa09c72201e4ea103c17c31"
        },
        "date": 1775642817440,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30811,
            "range": "± 322",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 167,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21668,
            "range": "± 57",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13698,
            "range": "± 208",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 283210,
            "range": "± 627",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 308,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3402,
            "range": "± 4",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5d7fb99b867b4dc3bf29f0f5c6644c7c939a6f14",
          "message": "pck: replace file_entries with streaming scan_entries\n\n* scan_entries(paths, on_chunk, interval_ms) streams chunks of\n  FileEntrySummary via callback. Hashes compressed (on-disk) data\n  via CRC32 without decompression\n* paths argument is required (no scan-all mode)\n* Update Python bindings, WASM bindings, type stubs, tests, docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T13:13:08+03:00",
          "tree_id": "4ebc29458e424f0b8d913bc4356f347a1f5f8376",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5d7fb99b867b4dc3bf29f0f5c6644c7c939a6f14"
        },
        "date": 1775643613191,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32145,
            "range": "± 92",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 157,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 108,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 225,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16427,
            "range": "± 49",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28527,
            "range": "± 604",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 67,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 249667,
            "range": "± 229",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6073,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2921,
            "range": "± 7",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d52ec4c85d685422cb093ea6e289c27b00084ea3",
          "message": "bump version to 0.8.9",
          "timestamp": "2026-04-08T13:13:09+03:00",
          "tree_id": "1599ced8d8da1b1a04a53888eb73dea1598121ec",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d52ec4c85d685422cb093ea6e289c27b00084ea3"
        },
        "date": 1775644098550,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31616,
            "range": "± 371",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 125,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 163,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 24571,
            "range": "± 261",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13470,
            "range": "± 209",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 296592,
            "range": "± 1608",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 308,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3405,
            "range": "± 14",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": false,
          "id": "d727d6cd4d317dc3358710202c70522f4254c95d",
          "message": "misc: bump version to 0.9.0\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T21:44:02+03:00",
          "tree_id": "e6446c9c58b5cd0134991cedcd1ab6af7087048e",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d727d6cd4d317dc3358710202c70522f4254c95d"
        },
        "date": 1775736722725,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 34791,
            "range": "± 190",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 163,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21413,
            "range": "± 40",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12967,
            "range": "± 180",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 295651,
            "range": "± 227",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3447,
            "range": "± 20",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "376f793a4db2683fb6651ba2ef026f255436f4cb",
          "message": "ci: add pipefail to bench.yml so benchmark panics fail the workflow\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-10T22:56:56+03:00",
          "tree_id": "fc338740bc5762629ce5517e623a8989bf92686a",
          "url": "https://github.com/Smertig/autoangel-rs/commit/376f793a4db2683fb6651ba2ef026f255436f4cb"
        },
        "date": 1775851196919,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 35277,
            "range": "± 308",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 161,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 23820,
            "range": "± 1845",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13145,
            "range": "± 230",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 291988,
            "range": "± 692",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3353,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10106910,
            "range": "± 24146",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 756153,
            "range": "± 1531",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "1079e0a1c60542ec5916c6c0f7d785939698e56a",
          "message": "tests: add gold-based package metadata tests for WASM and Python\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-11T21:48:34+03:00",
          "tree_id": "1c44c7d89b4fb2d8e6e64baedf01f2b6fe8bf6e8",
          "url": "https://github.com/Smertig/autoangel-rs/commit/1079e0a1c60542ec5916c6c0f7d785939698e56a"
        },
        "date": 1775933488172,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32470,
            "range": "± 904",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 161,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22367,
            "range": "± 40",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13453,
            "range": "± 59",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 301582,
            "range": "± 1065",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3359,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9975918,
            "range": "± 20468",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 766594,
            "range": "± 819",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "f75325c95e8c418274cd5399c8c3aafb5f9a1639",
          "message": "refactor: add STCK parser, ECM bone scaling, and WASM model bindings\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-13T20:17:43+03:00",
          "tree_id": "312315603672b1ee34d23f9c8b5b29ddc5b6a6b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/f75325c95e8c418274cd5399c8c3aafb5f9a1639"
        },
        "date": 1776162938951,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32401,
            "range": "± 185",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 121,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 166,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 19489,
            "range": "± 21",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13004,
            "range": "± 8",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 45,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 270990,
            "range": "± 113",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 280,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3193,
            "range": "± 16",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10781534,
            "range": "± 9021",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1521527,
            "range": "± 4483",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "966af9ed94448bd0b846a33bce2cfab6d07f419c",
          "message": "bump version to 0.10.0\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-13T20:48:11+03:00",
          "tree_id": "3795c5227b9f4b31b4fadfdccc2c749c20390363",
          "url": "https://github.com/Smertig/autoangel-rs/commit/966af9ed94448bd0b846a33bce2cfab6d07f419c"
        },
        "date": 1776163249919,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30788,
            "range": "± 287",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 167,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21469,
            "range": "± 112",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13005,
            "range": "± 109",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 293877,
            "range": "± 134",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3373,
            "range": "± 34",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9928287,
            "range": "± 29621",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 814849,
            "range": "± 4657",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "1acac3339a6cc9d1e80ee7ed3f4be54a0507cf4a",
          "message": "cleanup: bump version to 0.10.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-14T22:07:56+03:00",
          "tree_id": "4ab603639185a2e929ddbb5a6d7ebace94795533",
          "url": "https://github.com/Smertig/autoangel-rs/commit/1acac3339a6cc9d1e80ee7ed3f4be54a0507cf4a"
        },
        "date": 1776193955044,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 24642,
            "range": "± 147",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 97,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 49,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 134,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15592,
            "range": "± 20",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 9930,
            "range": "± 46",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 35,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 282964,
            "range": "± 2409",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 3545,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2813,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8483809,
            "range": "± 34676",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1219905,
            "range": "± 943",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "10c1db4b12bf6717733fa080a990f92765b9dc89",
          "message": "cleanup: bump version to 0.10.2",
          "timestamp": "2026-04-15T09:18:00+03:00",
          "tree_id": "8cdce080a65609335e7adf207d246e8dd3a6b2b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/10c1db4b12bf6717733fa080a990f92765b9dc89"
        },
        "date": 1776257191379,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 27534,
            "range": "± 156",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 96,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 49,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 130,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15375,
            "range": "± 29",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 9903,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 35,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 230637,
            "range": "± 3434",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 3551,
            "range": "± 21",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2581,
            "range": "± 8",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8349246,
            "range": "± 51772",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1182535,
            "range": "± 1651",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "790a5a724a1f241d3739ee334c4181d1ad95d116",
          "message": "feat: add GFX parser, ECM event parsing, WASM/Python bindings\n\n* New gfx.rs: parse .gfx effect files (text format, GBK-encoded) —\n  container header + per-element base headers with body preserved as\n  raw text lines\n\n* Extend ecm.rs to parse CoGfx entries and CombineAct event blocks\n  instead of skipping them. Handles all version gates from v13 to v71+\n  (tested against 5688 real ECM files with 100% pass rate)\n\n* WASM: GfxEffect + EcmModel event/combineAction/coGfx accessors\n* Python: read_gfx() + GfxEffect class, EcmModel event accessors\n* Regenerated docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-15T18:09:46+03:00",
          "tree_id": "079bb43ac26b5c4ab643c361d3c8a8347ee71e9c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/790a5a724a1f241d3739ee334c4181d1ad95d116"
        },
        "date": 1776266078365,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 34183,
            "range": "± 221",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 132,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 161,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 23561,
            "range": "± 128",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12699,
            "range": "± 206",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 291552,
            "range": "± 338",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 309,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3380,
            "range": "± 8",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10062326,
            "range": "± 47878",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 764680,
            "range": "± 2011",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "97e20b7a8fcda3d91ad805494d2bd90786105395",
          "message": "feat: add GFX parser, ECM event parsing, WASM/Python bindings\n\n* New gfx.rs: parse .gfx effect files (text format, GBK-encoded) —\n  container header + per-element base headers with body preserved as\n  raw text lines\n\n* Extend ecm.rs to parse CoGfx entries and CombineAct event blocks\n  instead of skipping them. Handles all version gates from v13 to v71+\n  (tested against 5688 real ECM files with 100% pass rate)\n\n* WASM: GfxEffect + EcmModel event/combineAction/coGfx accessors\n* Python: read_gfx() + GfxEffect class, EcmModel event accessors\n* Regenerated docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-15T18:28:31+03:00",
          "tree_id": "0fc689f35728b9c010b837b5b041888baa522ff7",
          "url": "https://github.com/Smertig/autoangel-rs/commit/97e20b7a8fcda3d91ad805494d2bd90786105395"
        },
        "date": 1776267427079,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30616,
            "range": "± 187",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 64,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 166,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22357,
            "range": "± 159",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12887,
            "range": "± 24",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 296301,
            "range": "± 520",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3374,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10065228,
            "range": "± 59794",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 789072,
            "range": "± 1343",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "2849bcb35ab8a8a9b52d9ca9a478cdf90775247b",
          "message": "cleanup: bump version to 0.10.3\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-15T18:28:51+03:00",
          "tree_id": "09c643951faf3780afb944ce523ffc559bc681ab",
          "url": "https://github.com/Smertig/autoangel-rs/commit/2849bcb35ab8a8a9b52d9ca9a478cdf90775247b"
        },
        "date": 1776267782848,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 34958,
            "range": "± 179",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 119,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 165,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 18042,
            "range": "± 266",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12816,
            "range": "± 13",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 44,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 305880,
            "range": "± 145",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 335,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3576,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10789583,
            "range": "± 19177",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1568536,
            "range": "± 2392",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "11e93305674f86ff806c3fd426d7d00e755a7f47",
          "message": "feat [gfx]: tolerate engine-variant key renames and optional SkipTime\n\n* DedaultScale / DefaultScale — later engines fixed the typo; accept\n  both spellings via new read_value_alt helper.\n\n* SkipTime — 1.5.2 gates it at v>=112, but some variants emit\n  it earlier. Peek-and-read instead of strict gate; matches engine's\n  sscanf-silent-fail behavior.\n\n* Raises parse rate from 79.7% to 99.11% on a 35k-file archive.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-16T23:15:00+03:00",
          "tree_id": "065bf53ad4b747711ccb5e257e1a41fd6de958f7",
          "url": "https://github.com/Smertig/autoangel-rs/commit/11e93305674f86ff806c3fd426d7d00e755a7f47"
        },
        "date": 1776432213352,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31102,
            "range": "± 1000",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 166,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20830,
            "range": "± 585",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13698,
            "range": "± 383",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 305428,
            "range": "± 170",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3538,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10352317,
            "range": "± 19609",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 908693,
            "range": "± 8847",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "25ecb987407c8439bb35c6fcde4bbf6a7b7176cd",
          "message": "feat [gfx]: typed Python + TypeScript bindings for GFX\n\nAdd `python` / `wasm` optional features on `autoangel-core` that stamp\nevery GFX data type (`GfxEffect`, `GfxElement`, `ElementBody`, `Emitter`,\n...) with the appropriate derives via `#[apply(bindable)]`:\n\n* Python: `#[pyclass(get_all, frozen)]`. Consumers read\n  `gfx.elements[i].body.width` etc. directly; `read_gfx(data)` returns\n  the core pyclass. `ElementBody` is a PyO3 complex enum — narrow with\n  `isinstance(body, ElementBody.Decal)`. The `PyGfxEffect` wrapper is\n  gone.\n* WASM: `#[derive(Tsify)] + #[tsify(into_wasm_abi)]`. `parseGfx(bytes)`\n  returns a plain JS object typed via the auto-generated discriminated\n  union. The wrapper `GfxEffect` class is gone.\n\n`GfxElement.element_type: GfxElementType` is replaced by `type_id: u32`\nso `GfxElementType` stays a clean parse-time helper (its mix of unit +\ntuple variants isn't compatible with PyO3 complex enums). Callers use\n`GfxElementType::from_id(elem.type_id)`.\n\nGold tests (`test_data/gfx/*.gfx` + `.gfx.json`) verify both bindings\nexpose every field end-to-end. Goldens are produced by\n`scripts/update_gfx_goldens.py` via a recursive pyclass walker; the\nWASM test reads the same goldens and compares via `deepStrictEqual`.\n\n`scripts/rebuild_docs.py` pins pdoc to ravenexp's fix for pdoc#868\n(upstream 16.0.0 infinite-recurses on PyO3 complex-enum hierarchies).\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-18T15:11:37+03:00",
          "tree_id": "ec01a8c13337b278b98a1a996ee325cbbd9b4036",
          "url": "https://github.com/Smertig/autoangel-rs/commit/25ecb987407c8439bb35c6fcde4bbf6a7b7176cd"
        },
        "date": 1776515783966,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32719,
            "range": "± 610",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21125,
            "range": "± 132",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13084,
            "range": "± 10",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 327955,
            "range": "± 1283",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 4968,
            "range": "± 20",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10422933,
            "range": "± 72144",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 941822,
            "range": "± 2264",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "cf0985a0c60dd92b9235eb7358d2661a39fd24ae",
          "message": "feat [gfx]: typed Python + TypeScript bindings for GFX\n\nAdd `python` / `wasm` optional features on `autoangel-core` that stamp\nevery GFX data type (`GfxEffect`, `GfxElement`, `ElementBody`, `Emitter`,\n...) with the appropriate derives via `#[apply(bindable)]`:\n\n* Python: `#[pyclass(get_all, frozen)]`. Consumers read\n  `gfx.elements[i].body.width` etc. directly; `read_gfx(data)` returns\n  the core pyclass. `ElementBody` is a PyO3 complex enum — narrow with\n  `isinstance(body, ElementBody.Decal)`. The `PyGfxEffect` wrapper is\n  gone.\n* WASM: `#[derive(Tsify)] + #[tsify(into_wasm_abi)]`. `parseGfx(bytes)`\n  returns a plain JS object typed via the auto-generated discriminated\n  union. The wrapper `GfxEffect` class is gone.\n\n`GfxElement.element_type: GfxElementType` is replaced by `type_id: u32`\nso `GfxElementType` stays a clean parse-time helper (its mix of unit +\ntuple variants isn't compatible with PyO3 complex enums). Callers use\n`GfxElementType::from_id(elem.type_id)`.\n\nGold tests (`test_data/gfx/*.gfx` + `.gfx.json`) verify both bindings\nexpose every field end-to-end. Goldens are produced by\n`scripts/update_gfx_goldens.py` via a recursive pyclass walker; the\nWASM test reads the same goldens and compares via `deepStrictEqual`.\n\n`scripts/rebuild_docs.py` pins pdoc to ravenexp's fix for pdoc#868\n(upstream 16.0.0 infinite-recurses on PyO3 complex-enum hierarchies).\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-18T15:48:32+03:00",
          "tree_id": "00eca532c76b73cdd0c24206ea6f3630bb154349",
          "url": "https://github.com/Smertig/autoangel-rs/commit/cf0985a0c60dd92b9235eb7358d2661a39fd24ae"
        },
        "date": 1776516730919,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32094,
            "range": "± 274",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 119,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 167,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 17168,
            "range": "± 272",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13289,
            "range": "± 46",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 43,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 314941,
            "range": "± 587",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 282,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3697,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10954266,
            "range": "± 114885",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1541297,
            "range": "± 1361",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "af327cdbef3702864b6c07cc822153432ae256b6",
          "message": "ci: run demos build + e2e on core / wasm changes\n\nDemos resolve `autoangel` imports against the locally-built WASM via\n`demos/tsconfig.json`'s `paths` alias + `vite.config.ts`, so the\nexisting type-check + E2E already test local WASM — but the job only\ntriggered on `demos/` or `ci` changes. A regression in core / wasm\nbindings was invisible until the next demos update landed.\n\nWiden the trigger to also fire on core / wasm changes. E2E adds a few\nminutes to those PRs but catches runtime drift (broken imports,\nAPI shape changes, etc.) at the commit that introduces them.",
          "timestamp": "2026-04-18T15:59:02+03:00",
          "tree_id": "23dd423edb14a596671cea8dcda2419b00c1c231",
          "url": "https://github.com/Smertig/autoangel-rs/commit/af327cdbef3702864b6c07cc822153432ae256b6"
        },
        "date": 1776517484356,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32202,
            "range": "± 186",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 149,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 105,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 223,
            "range": "± 8",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16622,
            "range": "± 60",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28416,
            "range": "± 8",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 67,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 287593,
            "range": "± 330",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6076,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3697,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10632836,
            "range": "± 17878",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 859624,
            "range": "± 3374",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "aa8a7372bd46a722753592c42e9c98fd7688f732",
          "message": "cleanup: bump version to 0.11.0",
          "timestamp": "2026-04-18T22:17:12+03:00",
          "tree_id": "680ce88cc773e1f1cd03521cc88984ef3d3b84b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/aa8a7372bd46a722753592c42e9c98fd7688f732"
        },
        "date": 1776540430808,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32419,
            "range": "± 290",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 157,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20650,
            "range": "± 76",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 14353,
            "range": "± 198",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 325852,
            "range": "± 1263",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 308,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3825,
            "range": "± 10",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10411675,
            "range": "± 42733",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 913246,
            "range": "± 2103",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "ba431acefe1afadd624f69efe713ac002ff97540",
          "message": "feat [gfx]: wire affectors + KeyPointSet into GfxElement\n\nTasks 20 and 21 of the GFX KeyPointSet plan.\n\n* Drop `tail_lines: Vec<String>` from the eleven typed `ElementBody`\n  variants (`Decal`, `Trail`, `Light`, `Ring`, `Model`, `Container`,\n  `Particle`, `GridDecal3D`, `Lightning`, `LtnBolt`, `LightningEx`,\n  `Sound`). `ElementBody::Unknown { lines }` is unchanged — it remains\n  the fallback for element types without a typed parser\n  (180/190/211/220/221/230/240).\n\n* Promote affector list + `KeyPointSet` from raw tail lines to typed\n  fields on `GfxElement`:\n\n  - `affectors: Vec<KpController>` is non-empty only for particle\n    element types (120–125), mirroring where\n    `A3DParticleSystemEx::Load` emits the `AffectorCount:` block.\n\n  - `key_point_set: Option<KeyPointSet>` is consumed when a\n    `StartTime:` line is pending. About 0.6% of real-world archive\n    elements lack the block, so the field is optional rather than\n    required.\n\n* `ElementBody::raw_text()` simplifies to returning `String::new()`\n  for typed variants; only `Unknown` emits text.\n\n* Register `KeyPointSet`, `KeyPoint`, `KpController`, `KpCtrlBody`,\n  and `TrailPerturbSpreading` as Python classes. Update\n  `autoangel.pyi` stubs to drop `tail_lines` from the body variants\n  and add the new types + `GfxElement.affectors` /\n  `GfxElement.key_point_set` attributes.\n\n* Rebuild `docs/autoangel.html` to match the new stub surface.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-21T10:41:22+04:00",
          "tree_id": "abe80f99d4214ae95ab58ad27588af1f2fc54fc8",
          "url": "https://github.com/Smertig/autoangel-rs/commit/ba431acefe1afadd624f69efe713ac002ff97540"
        },
        "date": 1776753869846,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31241,
            "range": "± 104",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 112,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 170,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20915,
            "range": "± 25",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13645,
            "range": "± 79",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 313093,
            "range": "± 212",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 308,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3532,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10275599,
            "range": "± 38812",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 919897,
            "range": "± 2108",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0f156ee1422c72a839d1823fbdde787eb9ec125b",
          "message": "cleanup: bump version to 0.12.0",
          "timestamp": "2026-04-21T10:04:34+03:00",
          "tree_id": "7c3be7f671d62f8aaa9f6d6b066504978e685c25",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0f156ee1422c72a839d1823fbdde787eb9ec125b"
        },
        "date": 1776755276640,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32679,
            "range": "± 45",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 148,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 106,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 231,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16438,
            "range": "± 49",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28523,
            "range": "± 20",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 67,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 285347,
            "range": "± 144",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6087,
            "range": "± 17",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3302,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10757538,
            "range": "± 31306",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 854457,
            "range": "± 3461",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "51ab9c78d96327b42e222b7d5be9be584e60d7d7",
          "message": "feat [ecm]: bindable EcmEvent / BoneScaleEntry / ChildModel; drop legacy accessors\n\n* Apply #[apply(bindable)] to EcmEvent, BoneScaleEntry, and ChildModel\n  in autoangel-core. Auto-derives pyo3::pyclass(get_all) + tsify_next\n  bindings, mirroring the pattern already used on every type in gfx/.\n\n* Register the three classes in the Python module; delete the\n  hand-rolled PyBoneScaleEntry / PyChildModel wrappers.\n\n* Add getEvent / getBoneScale / getChild accessors on both Python and\n  WASM EcmModel. Delete the per-field event_*, bone_scale_*, child_*\n  accessors on both bindings — demos pin to a published WASM version,\n  so the unpublished API can be reshaped freely; demos migrate after\n  the next version bump.\n\n* CombineAction and BaseAction stay hand-rolled — their bindable\n  conversion is deferred until the scheduler wires in.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-21T18:06:15+03:00",
          "tree_id": "1be1fc78c24a1fa5e6a7327457627284add684e2",
          "url": "https://github.com/Smertig/autoangel-rs/commit/51ab9c78d96327b42e222b7d5be9be584e60d7d7"
        },
        "date": 1776784566925,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32238,
            "range": "± 162",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 148,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 106,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 220,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16529,
            "range": "± 58",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28701,
            "range": "± 237",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 70,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 284064,
            "range": "± 1623",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6085,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3351,
            "range": "± 97",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10658550,
            "range": "± 20774",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 857771,
            "range": "± 732",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "62db10be87a901b04936d145a41320e771e87614",
          "message": "cleanup: bump version to 0.12.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-21T18:16:12+03:00",
          "tree_id": "77a4626506fd4698856d3a12ba1babf600a8575f",
          "url": "https://github.com/Smertig/autoangel-rs/commit/62db10be87a901b04936d145a41320e771e87614"
        },
        "date": 1776784798579,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 34092,
            "range": "± 177",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 159,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21380,
            "range": "± 81",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13244,
            "range": "± 50",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 311210,
            "range": "± 1731",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3591,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10319211,
            "range": "± 31859",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 932952,
            "range": "± 2187",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "1b82fe835ddb45e907904475f250491fc5c4d811",
          "message": "feat [skeleton]: expose Hook, Skeleton, Bone via bindable\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T08:28:50+03:00",
          "tree_id": "eff986dc8b91e4d8c74005d5c4bf0bbb231a4094",
          "url": "https://github.com/Smertig/autoangel-rs/commit/1b82fe835ddb45e907904475f250491fc5c4d811"
        },
        "date": 1776835938991,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32090,
            "range": "± 1249",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 165,
            "range": "± 11",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 20651,
            "range": "± 320",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13358,
            "range": "± 215",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 307651,
            "range": "± 2362",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3548,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10184152,
            "range": "± 13870",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 940147,
            "range": "± 2658",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5ea721d2821bb715374b97217ce3937d42c40b44",
          "message": "feat [skeleton]: expose Hook, Skeleton, Bone via bindable\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T09:55:01+03:00",
          "tree_id": "6ec24d51293f5eb7aa5f955e7543580dc17894af",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5ea721d2821bb715374b97217ce3937d42c40b44"
        },
        "date": 1776841094079,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30669,
            "range": "± 191",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 112,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21964,
            "range": "± 132",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13224,
            "range": "± 231",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 306620,
            "range": "± 233",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3561,
            "range": "± 111",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10244839,
            "range": "± 15754",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 949303,
            "range": "± 1101",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "8d64448c584d63cf155af3cfd2a3a2af08eed46c",
          "message": "cleanup: bump version to 0.12.2\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T10:12:14+03:00",
          "tree_id": "b0ea09aaaa7bf030d2e2bdfa235b4a637b03da14",
          "url": "https://github.com/Smertig/autoangel-rs/commit/8d64448c584d63cf155af3cfd2a3a2af08eed46c"
        },
        "date": 1776842161446,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31968,
            "range": "± 168",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21257,
            "range": "± 47",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13919,
            "range": "± 233",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 325079,
            "range": "± 495",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3770,
            "range": "± 60",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10419859,
            "range": "± 6200",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 947490,
            "range": "± 2684",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0d59d3f58b8466530bf75c3d9e6c2ba95623693d",
          "message": "cleanup [pck]: clarify key-header parse error for missing pkx parts\n\n* Previously the error was a generic \"neither narrow (u32) nor wide (u64)\n  offset yielded a valid version\", which gave users no way to tell the\n  common \"archive split across .pck + .pkx/.pkx1/... and only .pck was\n  provided\" case apart from genuine corruption.\n\n* Replace the bool probe with a VersionProbe enum carrying the reason\n  (PastEof / TooSmall / BadVersion(u32)) and surface per-attempt detail\n  plus a targeted hint suggesting the missing .pkx companions when at\n  least one candidate offset lands past end-of-data.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T21:43:14+03:00",
          "tree_id": "ee0a7ba5fde112e1920fafbfe07070fc4d3cfc5d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0d59d3f58b8466530bf75c3d9e6c2ba95623693d"
        },
        "date": 1776883654983,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 33710,
            "range": "± 425",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 147,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 107,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 227,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16005,
            "range": "± 20",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28435,
            "range": "± 14",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 67,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 268101,
            "range": "± 839",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6069,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2984,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10805947,
            "range": "± 145641",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 895261,
            "range": "± 3793",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9ed5aa2c40142bbdc6c2c7641503cad57ee1f893",
          "message": "fix [demos]: gfx-runtime scheduler fires events at startTime=0\n\nThe strict-less-than guard `last < startSec` with `last` initialized to 0\nsilently dropped events whose startTime was exactly 0 — they never crossed\nthe threshold on the first tick. Production ECMs put GFX events at t=0,\nwhich is why no decals/particles appeared in the model viewer for those\nclips even though the scheduler was built and the timeline tooltip listed\nthe events.\n\nInitialize `last` to -1 (sentinel `< 0`) at construction and on `onLoop`.\nTwo regression tests added.",
          "timestamp": "2026-04-26T10:42:44+03:00",
          "tree_id": "f2adcf82b00bdb6cc3c3a876a87766869b34afa0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9ed5aa2c40142bbdc6c2c7641503cad57ee1f893"
        },
        "date": 1777199772139,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31456,
            "range": "± 644",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 122,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 60,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 163,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 17226,
            "range": "± 18",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12894,
            "range": "± 65",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 43,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 314911,
            "range": "± 284",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 282,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3674,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10933486,
            "range": "± 16756",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1537327,
            "range": "± 3391",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "abdc5fd2bb478979ca95300f98759f96103efb0d",
          "message": "feat [demos]: log-scale playback speed slider (0.25× – 4×)\n\nReplaces the three preset buttons with a compact slider:\n\n* Logarithmic mapping centres 1× and gives equal visual room to\n  slowing down and speeding up; tick dots mark 0.25 / 0.5 / 1 / 2 / 4\n  with the centre dot brighter so 1× is easy to find at a glance.\n\n* Snap-to-preset within 2% so the user can land exactly on a common\n  speed without pixel-perfect aim. Double-click resets to 1×.\n  Mouse-wheel nudges by half an octave per notch.\n\n* Numeric label (`1.00×`) uses tabular numerals; the accent colour\n  drops back to neutral grey at the default speed so deviations are\n  visible at a glance.",
          "timestamp": "2026-04-26T18:44:10+03:00",
          "tree_id": "dccf1a4b412ec5e1f0733508dda1d6d1d85d43b0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/abdc5fd2bb478979ca95300f98759f96103efb0d"
        },
        "date": 1777218436784,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31900,
            "range": "± 289",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 147,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 105,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 222,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16389,
            "range": "± 26",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28636,
            "range": "± 17",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 67,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 283822,
            "range": "± 476",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6064,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3374,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10605448,
            "range": "± 4936",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 857784,
            "range": "± 2058",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "937f259ecb11f73063498684f0d9677780e4b2ee",
          "message": "feat: wasm BmdModel bindings\n\nMirrors Skin's flat-array shape (positions/normals/uvs/indices) so the\ndemo can reuse the existing buildMesh helper. Day-colour and material\naccessors deliberately omitted in v1 — renderer doesn't consume them.",
          "timestamp": "2026-04-28T12:05:21+03:00",
          "tree_id": "c33ecebe58e4e982d7de2c2c0d2d0a79949a5a3c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/937f259ecb11f73063498684f0d9677780e4b2ee"
        },
        "date": 1777367366998,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31677,
            "range": "± 172",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 162,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22693,
            "range": "± 110",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13237,
            "range": "± 254",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 325328,
            "range": "± 861",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3821,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10521329,
            "range": "± 112235",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 927901,
            "range": "± 1853",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0d4e39868283c9ca3bdcfdb3c5abeba7d0ea55c9",
          "message": "chore: bump version to 0.13.0\n\nNew public API: BmdModel parser exposed via wasm bindings.",
          "timestamp": "2026-04-28T12:05:21+03:00",
          "tree_id": "e2e5c41b72c34efd76385e2a834952790a9db94a",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0d4e39868283c9ca3bdcfdb3c5abeba7d0ea55c9"
        },
        "date": 1777370397159,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31611,
            "range": "± 145",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 64,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 163,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 23096,
            "range": "± 76",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13405,
            "range": "± 13",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 52,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 304943,
            "range": "± 997",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3508,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10458465,
            "range": "± 52738",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 969588,
            "range": "± 4153",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d94e3d2b529108f5e9ac304998e64d9118aaf95f",
          "message": "feat [demos]: render BMD models in pck viewer\n\nAdds BmdViewer + render-bmd renderer + format descriptor. Loads V4/V5/V6\nA3DLitModel meshes (texture-only; day-color tint deferred), resolves\ntextures via the engine path index, applies the model's scale/dir/up/pos\ntransform. mountScene gracefully degrades to static mode when no\nanimation args are passed.",
          "timestamp": "2026-04-27T22:29:06+03:00",
          "tree_id": "990fe8c9049259ffb52c92d3ea55c6cd8b9b1515",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d94e3d2b529108f5e9ac304998e64d9118aaf95f"
        },
        "date": 1777377569797,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31941,
            "range": "± 208",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 120,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 72,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 163,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 18415,
            "range": "± 244",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12806,
            "range": "± 11",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 45,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 284626,
            "range": "± 11652",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 282,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3291,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10852846,
            "range": "± 4384",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1543255,
            "range": "± 6102",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "64bb3e7a4957d5ee478c366451c198cc42a3b0e9",
          "message": "test [core]: BON anim_end matches SMD last-action end_frame on carnivore plant\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T17:49:32+03:00",
          "tree_id": "f5e5ca1c31d9af9f83f3275ef089525de20ec4cd",
          "url": "https://github.com/Smertig/autoangel-rs/commit/64bb3e7a4957d5ee478c366451c198cc42a3b0e9"
        },
        "date": 1777821493534,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30874,
            "range": "± 1471",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 7",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21645,
            "range": "± 46",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13241,
            "range": "± 178",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 290666,
            "range": "± 419",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 310,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3407,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10274565,
            "range": "± 7626",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 959207,
            "range": "± 1103",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9c9bf279cb92d665505ab2fe82854182a4065d80",
          "message": "chore: bump version to 0.14.0\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T17:49:32+03:00",
          "tree_id": "448503e32982203c4ad30e35fe17854643dc98d2",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9c9bf279cb92d665505ab2fe82854182a4065d80"
        },
        "date": 1777821855595,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 34695,
            "range": "± 178",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 166,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21086,
            "range": "± 59",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13224,
            "range": "± 209",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 324213,
            "range": "± 1014",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 308,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3803,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10498108,
            "range": "± 49410",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 908643,
            "range": "± 1401",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "c0d14beb36a9128d93de6dd157268209c96a39d7",
          "message": "fix [core]: derive key_frame_ids from segments in v1 track parser\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T21:56:26+03:00",
          "tree_id": "d9277f7375dce931abfaf6eb1f6e9408c25445a9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/c0d14beb36a9128d93de6dd157268209c96a39d7"
        },
        "date": 1777834809432,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 35302,
            "range": "± 1357",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 165,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22260,
            "range": "± 24",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13669,
            "range": "± 286",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 324014,
            "range": "± 436",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3791,
            "range": "± 32",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10418735,
            "range": "± 28170",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 943837,
            "range": "± 2606",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9f25bdc0678a8326c94b88dc0b8633c7322356f0",
          "message": "fix [core]: derive key_frame_ids from segments in v1 track parser\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T22:00:38+03:00",
          "tree_id": "7d7fb20c1e6719e1f6a96bcd520f84bf4104cf40",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9f25bdc0678a8326c94b88dc0b8633c7322356f0"
        },
        "date": 1777835053217,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 35013,
            "range": "± 225",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 117,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 163,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 17827,
            "range": "± 58",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12772,
            "range": "± 21",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 313181,
            "range": "± 690",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 305,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 4415,
            "range": "± 12",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10933984,
            "range": "± 9351",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1515668,
            "range": "± 2406",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "680f32a9f57352f16e4819357aec9a01a60495aa",
          "message": "chore: bump version to 0.14.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T22:00:38+03:00",
          "tree_id": "f45bfb4f09e2a68186bc64e9cfaae3f189984afb",
          "url": "https://github.com/Smertig/autoangel-rs/commit/680f32a9f57352f16e4819357aec9a01a60495aa"
        },
        "date": 1777835115527,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32204,
            "range": "± 401",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 165,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 23647,
            "range": "± 118",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13456,
            "range": "± 22",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 306637,
            "range": "± 273",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 15",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3585,
            "range": "± 27",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10292206,
            "range": "± 83393",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 949022,
            "range": "± 9292",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0c110d4bf4cc77e9bd96a8966e5467798459024e",
          "message": "chore: bump version to 0.14.2\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-21T22:33:34+02:00",
          "tree_id": "0058a74225b06b1a7f02948a7cb7ba8d2bf686b0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0c110d4bf4cc77e9bd96a8966e5467798459024e"
        },
        "date": 1797885382478,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 21432,
            "range": "± 473",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 108,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 74,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 159,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9517,
            "range": "± 410",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 20842,
            "range": "± 651",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 52,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 159421,
            "range": "± 3896",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5768,
            "range": "± 234",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1787,
            "range": "± 36",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7747050,
            "range": "± 174728",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 389301,
            "range": "± 2606",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5f90ba0b369651a582cc5eb4f5089f409d60053d",
          "message": "chore: bump version to 0.14.3\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T14:30:14+02:00",
          "tree_id": "acdaf1fcd38ae64d4c57f947caf27c8787e10838",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5f90ba0b369651a582cc5eb4f5089f409d60053d"
        },
        "date": 1797942791236,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 24105,
            "range": "± 230",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 118,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 90,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 174,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 14993,
            "range": "± 46",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 23689,
            "range": "± 29",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 57,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 258181,
            "range": "± 773",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5713,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3158,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8982957,
            "range": "± 12798",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 764413,
            "range": "± 1266",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "e4d7847cad39cec1a3673bbba80e41ec499a61a2",
          "message": "feat [core]: parse the curve particle emitter\n\nEmitterShape::Curve now carries radius, even-generation settings and the\ncurve's key point instead of raw_lines.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T17:04:57+02:00",
          "tree_id": "5ec6f97beeba2a5fdcf0d16f8138a5358679b308",
          "url": "https://github.com/Smertig/autoangel-rs/commit/e4d7847cad39cec1a3673bbba80e41ec499a61a2"
        },
        "date": 1797952087263,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 34320,
            "range": "± 402",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 153,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21123,
            "range": "± 44",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13267,
            "range": "± 23",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 314618,
            "range": "± 671",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 308,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3826,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9755973,
            "range": "± 8747",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 817510,
            "range": "± 1740",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "53276d272b2dd57195efe900e97433c0148f57f2",
          "message": "chore: bump version to 0.15.0\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T17:10:08+02:00",
          "tree_id": "1145f8ab47da3cf12e7b2b068e62d2374f7d8a22",
          "url": "https://github.com/Smertig/autoangel-rs/commit/53276d272b2dd57195efe900e97433c0148f57f2"
        },
        "date": 1797952393099,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30438,
            "range": "± 859",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 115,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 154,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21630,
            "range": "± 53",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13199,
            "range": "± 105",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 320830,
            "range": "± 942",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 308,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3841,
            "range": "± 14",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9756732,
            "range": "± 31291",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 826543,
            "range": "± 2894",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "78de2aa276944cc5f40afc5972a4ca8cfe1b91e0",
          "message": "chore: bump version to 0.15.1\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T17:29:18+02:00",
          "tree_id": "fc5abe2ee344c81db173fd2710da3fa83b9c9a90",
          "url": "https://github.com/Smertig/autoangel-rs/commit/78de2aa276944cc5f40afc5972a4ca8cfe1b91e0"
        },
        "date": 1797953520489,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 21883,
            "range": "± 140",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 111,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 76,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 164,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9769,
            "range": "± 403",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 21488,
            "range": "± 952",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 53,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 159097,
            "range": "± 2168",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5701,
            "range": "± 46",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1801,
            "range": "± 63",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7769987,
            "range": "± 158262",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 391588,
            "range": "± 4455",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "57d701da3be0ca144da05c88271a7820c800521f",
          "message": "chore [demos]: add changelog entry for glow and particle colors\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T19:30:29+02:00",
          "tree_id": "17cb5a1b8626b2bdd869d9334e9bc170754d9cad",
          "url": "https://github.com/Smertig/autoangel-rs/commit/57d701da3be0ca144da05c88271a7820c800521f"
        },
        "date": 1797960826170,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 23877,
            "range": "± 173",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 118,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 88,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 175,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 14724,
            "range": "± 43",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 23697,
            "range": "± 20",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 55,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 236739,
            "range": "± 546",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5684,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2798,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8855556,
            "range": "± 10198",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 760236,
            "range": "± 690",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "2ff141a9454e5654fe0ef4d0b5b0e43f476136b0",
          "message": "chore [demos]: condense the changelog of 2026-12-22\n\nMerge 23 entries into 6.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T23:20:17+02:00",
          "tree_id": "c082b018d5f2f8d1c4aa3952d4bb571218e6ccb9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/2ff141a9454e5654fe0ef4d0b5b0e43f476136b0"
        },
        "date": 1797974580240,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 21728,
            "range": "± 247",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 109,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 74,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 158,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9733,
            "range": "± 731",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 21504,
            "range": "± 705",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 52,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 162562,
            "range": "± 1304",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6005,
            "range": "± 33",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1918,
            "range": "± 14",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7588055,
            "range": "± 216215",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 403389,
            "range": "± 6659",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "fcc9357badea7b892cc57ffb4239146390ec9863",
          "message": "ci: drop the cargo check job\n\nClippy, the Rust tests and the Python build already compile the same crates.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T09:23:18+02:00",
          "tree_id": "09f831182d5c2c427b6cb6ad66b2807fd1dc6808",
          "url": "https://github.com/Smertig/autoangel-rs/commit/fcc9357badea7b892cc57ffb4239146390ec9863"
        },
        "date": 1798010764921,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 26043,
            "range": "± 120",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 97,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 124,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 14896,
            "range": "± 15",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 9944,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 34,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 214777,
            "range": "± 540",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 3517,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2539,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8179532,
            "range": "± 12538",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1190481,
            "range": "± 119607",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "4c5d4e50ce4512c0b80fb90651331f83a36b8c32",
          "message": "ci: run benchmarks when shared actions change\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T13:54:30+02:00",
          "tree_id": "3ab034fc016067173ac7acf68669ba5eb416faec",
          "url": "https://github.com/Smertig/autoangel-rs/commit/4c5d4e50ce4512c0b80fb90651331f83a36b8c32"
        },
        "date": 1798027031082,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 30157,
            "range": "± 142",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 116,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 61,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 155,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 26053,
            "range": "± 419",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13643,
            "range": "± 55",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 301538,
            "range": "± 695",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 307,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3592,
            "range": "± 15",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9734568,
            "range": "± 19345",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 769789,
            "range": "± 2328",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9397199ece4ad1125c1dc095c1329df85e27f271",
          "message": "chore: bump version to 0.15.5\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T16:37:50+02:00",
          "tree_id": "0294a398b34bf69fe546beca1edbb7b28b885960",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9397199ece4ad1125c1dc095c1329df85e27f271"
        },
        "date": 1798036828390,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 29408,
            "range": "± 130",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 149,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 105,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 216,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16447,
            "range": "± 29",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 28594,
            "range": "± 115",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 67,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 285274,
            "range": "± 935",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6091,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3374,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10602573,
            "range": "± 81268",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 857660,
            "range": "± 1896",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "35c2e100cf8d964121e27e7ad4f5bd7f6dd4ddac",
          "message": "chore: bump version to 0.15.6\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T19:12:17+02:00",
          "tree_id": "03c475f21f9172c140a6bab5cae0a0fd60a4519c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/35c2e100cf8d964121e27e7ad4f5bd7f6dd4ddac"
        },
        "date": 1798046108094,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 24043,
            "range": "± 67",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 119,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 89,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 175,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 14574,
            "range": "± 32",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 23790,
            "range": "± 29",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 56,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 238785,
            "range": "± 575",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5691,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2906,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8949583,
            "range": "± 4589",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 755513,
            "range": "± 950",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d9767cf5679e77a6df554d5558fddcfbcb2cfff6",
          "message": "chore: bump version to 0.15.7\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T15:05:50+02:00",
          "tree_id": "0d34837f1dbb162a740158cbb95a274ef663a2eb",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d9767cf5679e77a6df554d5558fddcfbcb2cfff6"
        },
        "date": 1798636122215,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 20724,
            "range": "± 372",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 103,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 73,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 158,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9204,
            "range": "± 35",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 20304,
            "range": "± 469",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 51,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 151004,
            "range": "± 1076",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5556,
            "range": "± 67",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1739,
            "range": "± 11",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7134846,
            "range": "± 92042",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 374956,
            "range": "± 980",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "af79ef1a6265515cfa0f093615d21f93b9b0d529",
          "message": "ci: keep the Rust version in rust-toolchain.toml\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T16:58:51+02:00",
          "tree_id": "1163a31281d5065a54d7087a4394067f0276447c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/af79ef1a6265515cfa0f093615d21f93b9b0d529"
        },
        "date": 1798642912685,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 26264,
            "range": "± 179",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 124,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 91,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 187,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 16005,
            "range": "± 28",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 24068,
            "range": "± 37",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 57,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 244231,
            "range": "± 7203",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5762,
            "range": "± 6",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2762,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9311451,
            "range": "± 22810",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 762024,
            "range": "± 1121",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "99a63cc25dbdc11d956cab033252debc6b2e89ff",
          "message": "chore: bump version to 0.15.8\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T16:59:06+02:00",
          "tree_id": "19667ca52e318988cf2619750ea514507d0a9f9b",
          "url": "https://github.com/Smertig/autoangel-rs/commit/99a63cc25dbdc11d956cab033252debc6b2e89ff"
        },
        "date": 1798642917380,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 22989,
            "range": "± 119",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 103,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 71,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 159,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 10455,
            "range": "± 1195",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 20962,
            "range": "± 336",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 50,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 150637,
            "range": "± 2217",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5931,
            "range": "± 195",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1604,
            "range": "± 24",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7586452,
            "range": "± 195056",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 375484,
            "range": "± 4282",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "14d189b4bf351a6779160a3bf9f561be5856d00c",
          "message": "chore: bump version to 0.15.9\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T18:49:49+02:00",
          "tree_id": "afa98247f9566c840cc6f47112065db165974bd9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/14d189b4bf351a6779160a3bf9f561be5856d00c"
        },
        "date": 1798649550329,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 27387,
            "range": "± 156",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 96,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 49,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 133,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15214,
            "range": "± 309",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 9955,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 35,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 218718,
            "range": "± 1102",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 3544,
            "range": "± 22",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2553,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8504336,
            "range": "± 39471",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1197238,
            "range": "± 3280",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "873492dda4f9ff51f7fff85f45dd64edaa08edab",
          "message": "chore: bump version to 0.15.10\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T21:12:12+02:00",
          "tree_id": "4d4031080eee071bc4df653a3c8f6b30f29b304d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/873492dda4f9ff51f7fff85f45dd64edaa08edab"
        },
        "date": 1798658104203,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 35764,
            "range": "± 410",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 112,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 159,
            "range": "± 5",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 22034,
            "range": "± 65",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 12898,
            "range": "± 69",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 292010,
            "range": "± 1713",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3362,
            "range": "± 15",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10022470,
            "range": "± 32487",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 778450,
            "range": "± 14743",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "a42d6ec14336fe792de9f09d1a439a2759e34b2d",
          "message": "chore: bump version to 0.15.11\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T22:10:38+02:00",
          "tree_id": "7d52f08c8a6759ac0ea8f697aee81f141209b731",
          "url": "https://github.com/Smertig/autoangel-rs/commit/a42d6ec14336fe792de9f09d1a439a2759e34b2d"
        },
        "date": 1798661589253,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 22611,
            "range": "± 338",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 112,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 73,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 155,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9066,
            "range": "± 151",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 20564,
            "range": "± 436",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 52,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 144112,
            "range": "± 2520",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5700,
            "range": "± 120",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1679,
            "range": "± 70",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7426029,
            "range": "± 162789",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 403518,
            "range": "± 7713",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "3fbf0c19862aa7a3db4007aaf3becb22c996b1e8",
          "message": "chore: bump version to 0.15.12\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T22:49:27+02:00",
          "tree_id": "15e29ee45e7609a66d9dd588543fb0513eec9ab8",
          "url": "https://github.com/Smertig/autoangel-rs/commit/3fbf0c19862aa7a3db4007aaf3becb22c996b1e8"
        },
        "date": 1798663934041,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 29777,
            "range": "± 156",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 136,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 101,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 214,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15779,
            "range": "± 101",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 26857,
            "range": "± 123",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 239126,
            "range": "± 2788",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6163,
            "range": "± 24",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2830,
            "range": "± 9",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9990269,
            "range": "± 12022",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 824099,
            "range": "± 7317",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d85c12c3a9ab862660ba8a5e9a7ac98e8780365b",
          "message": "chore: bump version to 0.15.13\n\nAdds maps of newer clients.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T14:50:49+02:00",
          "tree_id": "83f7e449b5e06f5552fa67ae935cb8a76892b6b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d85c12c3a9ab862660ba8a5e9a7ac98e8780365b"
        },
        "date": 1798721607585,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 26876,
            "range": "± 1563",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 106,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 76,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 164,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9526,
            "range": "± 219",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 20495,
            "range": "± 2366",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 55,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 147256,
            "range": "± 3768",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6262,
            "range": "± 82",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1677,
            "range": "± 13",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7814369,
            "range": "± 162152",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 388321,
            "range": "± 11839",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0863ec4b0d7db3cc84af1d9caf044603f9e2e678",
          "message": "chore: bump version to 0.15.14\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T15:31:28+02:00",
          "tree_id": "8de70e7e4457fb6dfd89e0912d272fa18d07dd56",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0863ec4b0d7db3cc84af1d9caf044603f9e2e678"
        },
        "date": 1798724047522,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 25817,
            "range": "± 37",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 119,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 90,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 185,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15265,
            "range": "± 61",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 23906,
            "range": "± 28",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 56,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 228587,
            "range": "± 768",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5700,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2744,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9017970,
            "range": "± 8891",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 767863,
            "range": "± 990",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5afadf726948f5ea1a6e8a432f653cdc1e50e62d",
          "message": "fix [demos]: ground of maps with textures on all planes\n\nIt was not drawn, as its shader did not compile. The newer client has such ground on a118.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T16:18:08+02:00",
          "tree_id": "384286a63241b505887eabb12aaa9c420935b31d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5afadf726948f5ea1a6e8a432f653cdc1e50e62d"
        },
        "date": 1798726833720,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 22429,
            "range": "± 328",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 102,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 74,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9997,
            "range": "± 123",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 20933,
            "range": "± 404",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 53,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 151058,
            "range": "± 2463",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5867,
            "range": "± 31",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1596,
            "range": "± 12",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7372009,
            "range": "± 98646",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 372562,
            "range": "± 11787",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "3d633eaace6b637574a4641ebdb7f1e87e47a6d9",
          "message": "chore: bump version to 0.15.15\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T09:31:37+02:00",
          "tree_id": "a1a12216a3a68037124af71a81eec7b24b91f1f5",
          "url": "https://github.com/Smertig/autoangel-rs/commit/3d633eaace6b637574a4641ebdb7f1e87e47a6d9"
        },
        "date": 1798788865148,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 29124,
            "range": "± 239",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 133,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 95,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 202,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 11960,
            "range": "± 47",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 25634,
            "range": "± 396",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 74,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 197631,
            "range": "± 1420",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 7275,
            "range": "± 76",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2195,
            "range": "± 17",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9727741,
            "range": "± 196328",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1527152,
            "range": "± 17847",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "c697d349200edd11ca76991515f8b87938f43220",
          "message": "chore: bump version to 0.15.16\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T10:15:57+02:00",
          "tree_id": "f5499a590e4639917c258da9fd12b26c5d6680e4",
          "url": "https://github.com/Smertig/autoangel-rs/commit/c697d349200edd11ca76991515f8b87938f43220"
        },
        "date": 1798791513415,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 23479,
            "range": "± 501",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 105,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 75,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 163,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9700,
            "range": "± 44",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 21169,
            "range": "± 210",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 54,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 156322,
            "range": "± 6855",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6165,
            "range": "± 233",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1738,
            "range": "± 46",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7443654,
            "range": "± 62263",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1188099,
            "range": "± 11930",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "452d0f6af93e42961b848a02643cd49f9c3d1325",
          "message": "chore: bump version to 0.15.17\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T10:50:41+02:00",
          "tree_id": "48678e39ffd556355fa10c195b566223f14d7745",
          "url": "https://github.com/Smertig/autoangel-rs/commit/452d0f6af93e42961b848a02643cd49f9c3d1325"
        },
        "date": 1798793604619,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 25487,
            "range": "± 667",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 117,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 82,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 176,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 10171,
            "range": "± 58",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 21988,
            "range": "± 320",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 57,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 164165,
            "range": "± 1105",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6742,
            "range": "± 107",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1804,
            "range": "± 24",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8222759,
            "range": "± 316747",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1276579,
            "range": "± 10903",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "959c8215f71c94da09a974dba4b0895e89d9add7",
          "message": "chore: bump version to 0.15.18\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T20:08:14+02:00",
          "tree_id": "e67cf5798574cb5867fdf41659e049055ed3cabc",
          "url": "https://github.com/Smertig/autoangel-rs/commit/959c8215f71c94da09a974dba4b0895e89d9add7"
        },
        "date": 1798827058749,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 27298,
            "range": "± 1042",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 107,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 49,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 146,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15552,
            "range": "± 308",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 9998,
            "range": "± 29",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 35,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 229338,
            "range": "± 598",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 3561,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2560,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8373406,
            "range": "± 17893",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 2090499,
            "range": "± 4759",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "dab5cd0aafb98d44df310499939cefdd69dfcb6e",
          "message": "feat [wasm]: convert .gfx files to older versions\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T23:48:35+02:00",
          "tree_id": "5ff0d6b80ca367bcba54559737e05e3285f234f0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/dab5cd0aafb98d44df310499939cefdd69dfcb6e"
        },
        "date": 1798840282673,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 25852,
            "range": "± 362",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 120,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 91,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 186,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15408,
            "range": "± 71",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 23733,
            "range": "± 30",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 57,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 229363,
            "range": "± 866",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5693,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2827,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9101069,
            "range": "± 8311",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1346860,
            "range": "± 1440",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "01f7c20938397a5dc3ab699f88bd9a6879de5281",
          "message": "fix [model]: keep edges of thin wedges when rebuilding building hulls\n\nCo-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T06:53:39+02:00",
          "tree_id": "acc5a9235cd4ba2a356fe1ef73ea90c90a258edc",
          "url": "https://github.com/Smertig/autoangel-rs/commit/01f7c20938397a5dc3ab699f88bd9a6879de5281"
        },
        "date": 1798865793295,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 32185,
            "range": "± 138",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 120,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 162,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21870,
            "range": "± 72",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13277,
            "range": "± 236",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 290829,
            "range": "± 859",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 307,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3394,
            "range": "± 4",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9936130,
            "range": "± 17747",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1795964,
            "range": "± 4480",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5d5a95517b6d9ab0f3faf1c56014e36917f294af",
          "message": "chore: bump version to 0.15.19\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T06:55:57+02:00",
          "tree_id": "89afd1b3f6b3af5abf3983daefc0e9379c0b09b7",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5d5a95517b6d9ab0f3faf1c56014e36917f294af"
        },
        "date": 1798865918752,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 25721,
            "range": "± 55",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 117,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 91,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 185,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15754,
            "range": "± 559",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 23715,
            "range": "± 51",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 56,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 228374,
            "range": "± 548",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 5691,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2730,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9215993,
            "range": "± 9727",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1371517,
            "range": "± 1569",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "f17da6b6fc642b4b59723072058b9b8877074ae8",
          "message": "fix [model]: keep the ends of open hulls after turning\n\nSome hulls have no planes at their ends. Turning closed them with bevels, which are not read back,\nso the next change took the larger bounds of the turned hull instead.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T12:44:19+02:00",
          "tree_id": "4e1918391606959c9b730f7bdf3850f65f95d7b2",
          "url": "https://github.com/Smertig/autoangel-rs/commit/f17da6b6fc642b4b59723072058b9b8877074ae8"
        },
        "date": 1798886833252,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31120,
            "range": "± 1977",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 114,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 63,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 160,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 23507,
            "range": "± 333",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13377,
            "range": "± 60",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 46,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 310527,
            "range": "± 4174",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 332,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3601,
            "range": "± 34",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 10050639,
            "range": "± 29993",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1797657,
            "range": "± 7002",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "757a47834f6a5b3d9d6ca2a29cb3d72c68ac849d",
          "message": "chore: bump version to 0.15.20\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T12:47:29+02:00",
          "tree_id": "2097023142e83c81ad9551bc04ace2077787713d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/757a47834f6a5b3d9d6ca2a29cb3d72c68ac849d"
        },
        "date": 1798887015887,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 27729,
            "range": "± 200",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 99,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 49,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 132,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 15359,
            "range": "± 20",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 9924,
            "range": "± 47",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 34,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 241524,
            "range": "± 827",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 3555,
            "range": "± 38",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 2824,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8551855,
            "range": "± 15082",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 2115717,
            "range": "± 8283",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "8eafc855a62910a8214ff29ab78066ae7f15f154",
          "message": "feat [map, wasm]: add, change and remove effects on maps\n\nEffects get their `export_id` and the attenuation flag, so that a copy of an\neffect keeps everything that the map stores about it.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:07:40+02:00",
          "tree_id": "fad6e2a9e4f52242e3915a9b6150cf789dfbeffd",
          "url": "https://github.com/Smertig/autoangel-rs/commit/8eafc855a62910a8214ff29ab78066ae7f15f154"
        },
        "date": 1798888233264,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 31139,
            "range": "± 259",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 113,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 62,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 161,
            "range": "± 2",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 21114,
            "range": "± 71",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 13454,
            "range": "± 275",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 47,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 291628,
            "range": "± 734",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 331,
            "range": "± 8",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 3379,
            "range": "± 27",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9999606,
            "range": "± 52701",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1951573,
            "range": "± 11048",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "798afe28fd464a06e2f3eec74519fa523c7c1fb4",
          "message": "feat [model]: make building models from triangles\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:45:34+02:00",
          "tree_id": "0e127a33bdf79dc65b0a9b0975502fe718fcfd11",
          "url": "https://github.com/Smertig/autoangel-rs/commit/798afe28fd464a06e2f3eec74519fa523c7c1fb4"
        },
        "date": 1798890495586,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 24508,
            "range": "± 124",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 115,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 80,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 176,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 10213,
            "range": "± 87",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 22500,
            "range": "± 219",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 58,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 160021,
            "range": "± 1825",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6618,
            "range": "± 78",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1768,
            "range": "± 30",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8119247,
            "range": "± 83875",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1278536,
            "range": "± 8754",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "dab76d3c82545dd4d2a69537e6bbed7583896363",
          "message": "chore: bump version to 0.15.21\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:45:55+02:00",
          "tree_id": "eeccc30f6463bb3848f8bbd7aaee18b2ffbcce2f",
          "url": "https://github.com/Smertig/autoangel-rs/commit/dab76d3c82545dd4d2a69537e6bbed7583896363"
        },
        "date": 1798890515556,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 24347,
            "range": "± 601",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 112,
            "range": "± 3",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 82,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 172,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 9802,
            "range": "± 156",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 22058,
            "range": "± 162",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 56,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 158622,
            "range": "± 819",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 6147,
            "range": "± 58",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1739,
            "range": "± 42",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 8072194,
            "range": "± 154077",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1284013,
            "range": "± 15387",
            "unit": "ns/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "164aaa756313fc4b3aace9c6f6d39ab60c255e05",
          "message": "test [demos]: give every E2E test a minute\n\nA test of map handles ran out of its 30 s while another map was drawn next to it. 14 tests had a minute already.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:59:31+02:00",
          "tree_id": "fa114c3a0dca53d26aae9024e8692ef327c59899",
          "url": "https://github.com/Smertig/autoangel-rs/commit/164aaa756313fc4b3aace9c6f6d39ab60c255e05"
        },
        "date": 1798891337210,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 28183,
            "range": "± 588",
            "unit": "ns/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 131,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::access_fields",
            "value": 90,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 202,
            "range": "± 1",
            "unit": "ns/iter"
          },
          {
            "name": "Data::write",
            "value": 12509,
            "range": "± 121",
            "unit": "ns/iter"
          },
          {
            "name": "Data::iterate_lists",
            "value": 25541,
            "range": "± 254",
            "unit": "ns/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 66,
            "range": "± 0",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 184260,
            "range": "± 1762",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::find_prefix",
            "value": 7097,
            "range": "± 44",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 1978,
            "range": "± 13",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 9080385,
            "range": "± 68628",
            "unit": "ns/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 1444758,
            "range": "± 5228",
            "unit": "ns/iter"
          }
        ]
      }
    ],
    "Rust Benchmark (Memory)": [
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5d762f6aeb6dcf0b5ca5fef2a4fb72c312a9509f",
          "message": "Initial commit",
          "timestamp": "2026-04-04T22:13:26+03:00",
          "tree_id": "1e02ec7cdbb7389e0af26349382bd0b581ebdfd5",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5d762f6aeb6dcf0b5ca5fef2a4fb72c312a9509f"
        },
        "date": 1775330167322,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "e5aaab87c4b09eb1edac6721c718d83c151c71e5",
          "message": "docs [pck]: show errors in a dismissible banner below header\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T12:19:46+03:00",
          "tree_id": "091b91d0755855acc213514e2d7138f511335e50",
          "url": "https://github.com/Smertig/autoangel-rs/commit/e5aaab87c4b09eb1edac6721c718d83c151c71e5"
        },
        "date": 1775382096203,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "bc2c681f4f261f055842904e0e833bfde82e8f9d",
          "message": "docs: add custom config panel and error banner to elements viewer\n\n* Config panel supports paste, file picker, and drag-drop of .cfg files\n\n* Parse errors shown in a dismissible banner below header (both viewers)\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T14:51:22+03:00",
          "tree_id": "09a4705252ce218120e59a3c147331c94804e7a6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/bc2c681f4f261f055842904e0e833bfde82e8f9d"
        },
        "date": 1775390429577,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5e7bf98183709d98bec2a12419b5b85d3ec86d4b",
          "message": "bump version to 0.8.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T15:32:02+03:00",
          "tree_id": "8470eb49ef8786a4db4c066a6e439e5799a7f65c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5e7bf98183709d98bec2a12419b5b85d3ec86d4b"
        },
        "date": 1775392595589,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "8172fd2152efc85034fb671e3163d966f2f1f1ab",
          "message": "misc: fix formatting",
          "timestamp": "2026-04-05T19:55:06+03:00",
          "tree_id": "aecdab46ae6b98be5462f8cf7502c208bbcc2145",
          "url": "https://github.com/Smertig/autoangel-rs/commit/8172fd2152efc85034fb671e3163d966f2f1f1ab"
        },
        "date": 1775409487228,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "fb6082741808dce069c8f839d216c6e543813e38",
          "message": "bump version to 0.8.2\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-05T21:58:36+03:00",
          "tree_id": "0d55a5f3177792f1cdc1f0fe277cde1ea718b7b9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/fb6082741808dce069c8f839d216c6e543813e38"
        },
        "date": 1775415684937,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "c8893ae848c17cb33815d96a2b8ef74a9a0b4878",
          "message": "docs: add no-cache dev server for local WASM testing\n\nReplaces `python -m http.server` which uses heuristic caching,\ncausing stale WASM files to be served after rebuilds.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T09:24:50+03:00",
          "tree_id": "332065e5e61b10c72f90717a7164867579bc54ad",
          "url": "https://github.com/Smertig/autoangel-rs/commit/c8893ae848c17cb33815d96a2b8ef74a9a0b4878"
        },
        "date": 1775468154993,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "bd75c451ea1261daf577b49ca60e1b84a0b0c255",
          "message": "multi-pkx [wasm, docs]: merge open/open2, update demos\n\nCloses #2\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T21:33:45+03:00",
          "tree_id": "281ac7778cb230df88b794841625c40dc1714d1d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/bd75c451ea1261daf577b49ca60e1b84a0b0c255"
        },
        "date": 1775500632645,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "7e25b12864452a78187096bc7421cce0480108d5",
          "message": "docs: add stale .venv troubleshooting note to CLAUDE.md\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T21:49:31+03:00",
          "tree_id": "6e5f1d5e2de598ec042dac9af6b62d522b02b8fa",
          "url": "https://github.com/Smertig/autoangel-rs/commit/7e25b12864452a78187096bc7421cce0480108d5"
        },
        "date": 1775501593206,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "abbd72dbf8b5a762c319a36b257ff643200317d3",
          "message": "bump version to 0.8.4\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-06T21:49:31+03:00",
          "tree_id": "cab2fe92a83425646f0fc9bb864b325ffe69bbe9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/abbd72dbf8b5a762c319a36b257ff643200317d3"
        },
        "date": 1775501712946,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "7dd96f8ccdd18e50689f06bdcb1134f518b55180",
          "message": "pck: add on_progress callback with throttling for package parsing\n\n* Callback reports (index, total) for each file entry during parse, with optional time-based throttling via progress_interval_ms (default 0 = no throttling); first and last entries always reported\n\n* Exposed in Python (read_pck/read_pck_bytes on_progress + progress_interval_ms kwargs) and WASM (onProgress + progressIntervalMs in options bag)\n\n* Added web-time dependency for cross-platform Instant (native + WASM)\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T00:50:33+03:00",
          "tree_id": "84308aacb4c83ab03acf1f406604f6909af61146",
          "url": "https://github.com/Smertig/autoangel-rs/commit/7dd96f8ccdd18e50689f06bdcb1134f518b55180"
        },
        "date": 1775547693939,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "19b17cba0a0ee70fb50b7afbf293756180c5cbad",
          "message": "bump version to 0.8.5",
          "timestamp": "2026-04-07T00:53:05+03:00",
          "tree_id": "5903cecff41b5558b58c19714eff1c2c14a4f8d4",
          "url": "https://github.com/Smertig/autoangel-rs/commit/19b17cba0a0ee70fb50b7afbf293756180c5cbad"
        },
        "date": 1775547829187,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 32,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 204,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501248,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 4,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71607,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1166599,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 76343,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 864922,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10776,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "a923ff3705073499ca99b743b80791698a426851",
          "message": "async: make DataReader async and DataSource generic\n\n* DataReader::read_at is now async fn, DataSource<R> uses static dispatch via generics\n\n* New BufferedFileReader reads JS File objects with 4MB read-ahead buffer\n\n* Python API stays sync via pollster::block_on at pyo3 boundaries\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T15:09:42+03:00",
          "tree_id": "7da151cb98773335931ed16426a4beddfa44dfd4",
          "url": "https://github.com/Smertig/autoangel-rs/commit/a923ff3705073499ca99b743b80791698a426851"
        },
        "date": 1775565129200,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1726823,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75655,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 861690,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "bd48d7882f03867e027b2c96a29ffdcde7b0cb0d",
          "message": "async: make DataReader async and DataSource generic\n\n* DataReader::read_at is now async fn, DataSource<R> uses static dispatch via generics\n\n* New BufferedFileReader reads JS File objects with 4MB read-ahead buffer\n\n* Python API stays sync via pollster::block_on at pyo3 boundaries\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T15:35:02+03:00",
          "tree_id": "5090ca97a4e4cc5e6d3521320dae732643340118",
          "url": "https://github.com/Smertig/autoangel-rs/commit/bd48d7882f03867e027b2c96a29ffdcde7b0cb0d"
        },
        "date": 1775565667795,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1726823,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75655,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 861690,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "44dffbb6fb07fda30335402f5aa9003791da8089",
          "message": "bump version to 0.8.6",
          "timestamp": "2026-04-07T07:21:53+03:00",
          "tree_id": "cfb453d441f7d02c213e74a0372d67a0f2204601",
          "url": "https://github.com/Smertig/autoangel-rs/commit/44dffbb6fb07fda30335402f5aa9003791da8089"
        },
        "date": 1775565878041,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1726823,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75655,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 861690,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "82ed66d6ec39c4c3931e137dc18d6d5216a95287",
          "message": "docs: accept .pkx1-.pkx5 extensions in file pickers\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T09:44:00+03:00",
          "tree_id": "a21afe2aec0c7af2e5f7e8cea9b0c36988adb6a6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/82ed66d6ec39c4c3931e137dc18d6d5216a95287"
        },
        "date": 1775570800206,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1726823,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75655,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 861690,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "f3091e72c0705a7b4f6583205237f4bb8c621784",
          "message": "bump version to 0.8.7\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T09:46:00+03:00",
          "tree_id": "f85a4d0023505fc1955597d30f52ad79eb33e8da",
          "url": "https://github.com/Smertig/autoangel-rs/commit/f3091e72c0705a7b4f6583205237f4bb8c621784"
        },
        "date": 1775571390844,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1726823,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75655,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 861690,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "2170701a3ce8b3b729b47d5645b8310d6bf6cc7a",
          "message": "pck: hash compressed data in file_entries instead of decompressing\n\n* Avoids decompressing every file just to compute CRC32 hashes\n* Diff consumers can compare compressed hashes first and only\n  decompress on mismatch\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T18:00:39+03:00",
          "tree_id": "10bf3ce4328df561abda7796e41bd43b2076813f",
          "url": "https://github.com/Smertig/autoangel-rs/commit/2170701a3ce8b3b729b47d5645b8310d6bf6cc7a"
        },
        "date": 1775575177540,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1726823,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75655,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 861690,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "07c3007e7b5fcb162b5751133884495e986b7e6c",
          "message": "bump version to 0.8.8\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-07T18:01:58+03:00",
          "tree_id": "098c4abc3f3702e9405cbcc043485644b424bc39",
          "url": "https://github.com/Smertig/autoangel-rs/commit/07c3007e7b5fcb162b5751133884495e986b7e6c"
        },
        "date": 1775575380381,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 1726823,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75655,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 861690,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "87e32086b6c30f710655c0d8cdee5fd9632fd7f4",
          "message": "async: callback-based DataReader, zero-alloc hot paths\n\n* DataReader::read_at now takes a FnOnce callback instead of &mut [u8],\n  enabling zero-copy processing (hash, write, decompress) directly on\n  the backing store without intermediate allocations\n* Blanket impl for AsRef<[u8]> covers Vec, Mmap, and any contiguous buffer\n* BufferedFileReader calls callback on cached chunk via RefCell::borrow\n* Removes Cow<[u8]>, as_slice, read_bytes_at, get_raw_file_bytes\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T12:38:33+03:00",
          "tree_id": "4e5a9ed24c4804853395b0e282b50373dfafebfd",
          "url": "https://github.com/Smertig/autoangel-rs/commit/87e32086b6c30f710655c0d8cdee5fd9632fd7f4"
        },
        "date": 1775641312998,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d03a19f0fd012af89aa09c72201e4ea103c17c31",
          "message": "pck: replace file_entries with streaming scan_entries\n\n* scan_entries(paths, on_chunk, interval_ms) streams chunks of\n  FileEntrySummary via callback. Hashes compressed (on-disk) data\n  via CRC32 without decompression\n* paths argument is required (no scan-all mode)\n* Update Python bindings, WASM bindings, type stubs, tests, docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T07:02:00+03:00",
          "tree_id": "0358b96caf8b1786a128cea97bccffc6aff7b28b",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d03a19f0fd012af89aa09c72201e4ea103c17c31"
        },
        "date": 1775642818767,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5d7fb99b867b4dc3bf29f0f5c6644c7c939a6f14",
          "message": "pck: replace file_entries with streaming scan_entries\n\n* scan_entries(paths, on_chunk, interval_ms) streams chunks of\n  FileEntrySummary via callback. Hashes compressed (on-disk) data\n  via CRC32 without decompression\n* paths argument is required (no scan-all mode)\n* Update Python bindings, WASM bindings, type stubs, tests, docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T13:13:08+03:00",
          "tree_id": "4ebc29458e424f0b8d913bc4356f347a1f5f8376",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5d7fb99b867b4dc3bf29f0f5c6644c7c939a6f14"
        },
        "date": 1775643614649,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d52ec4c85d685422cb093ea6e289c27b00084ea3",
          "message": "bump version to 0.8.9",
          "timestamp": "2026-04-08T13:13:09+03:00",
          "tree_id": "1599ced8d8da1b1a04a53888eb73dea1598121ec",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d52ec4c85d685422cb093ea6e289c27b00084ea3"
        },
        "date": 1775644099600,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": false,
          "id": "d727d6cd4d317dc3358710202c70522f4254c95d",
          "message": "misc: bump version to 0.9.0\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-08T21:44:02+03:00",
          "tree_id": "e6446c9c58b5cd0134991cedcd1ab6af7087048e",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d727d6cd4d317dc3358710202c70522f4254c95d"
        },
        "date": 1775736723696,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "376f793a4db2683fb6651ba2ef026f255436f4cb",
          "message": "ci: add pipefail to bench.yml so benchmark panics fail the workflow\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-10T22:56:56+03:00",
          "tree_id": "fc338740bc5762629ce5517e623a8989bf92686a",
          "url": "https://github.com/Smertig/autoangel-rs/commit/376f793a4db2683fb6651ba2ef026f255436f4cb"
        },
        "date": 1775851198003,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "1079e0a1c60542ec5916c6c0f7d785939698e56a",
          "message": "tests: add gold-based package metadata tests for WASM and Python\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-11T21:48:34+03:00",
          "tree_id": "1c44c7d89b4fb2d8e6e64baedf01f2b6fe8bf6e8",
          "url": "https://github.com/Smertig/autoangel-rs/commit/1079e0a1c60542ec5916c6c0f7d785939698e56a"
        },
        "date": 1775933489628,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "f75325c95e8c418274cd5399c8c3aafb5f9a1639",
          "message": "refactor: add STCK parser, ECM bone scaling, and WASM model bindings\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-13T20:17:43+03:00",
          "tree_id": "312315603672b1ee34d23f9c8b5b29ddc5b6a6b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/f75325c95e8c418274cd5399c8c3aafb5f9a1639"
        },
        "date": 1776162939912,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "966af9ed94448bd0b846a33bce2cfab6d07f419c",
          "message": "bump version to 0.10.0\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-13T20:48:11+03:00",
          "tree_id": "3795c5227b9f4b31b4fadfdccc2c749c20390363",
          "url": "https://github.com/Smertig/autoangel-rs/commit/966af9ed94448bd0b846a33bce2cfab6d07f419c"
        },
        "date": 1776163250869,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "1acac3339a6cc9d1e80ee7ed3f4be54a0507cf4a",
          "message": "cleanup: bump version to 0.10.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-14T22:07:56+03:00",
          "tree_id": "4ab603639185a2e929ddbb5a6d7ebace94795533",
          "url": "https://github.com/Smertig/autoangel-rs/commit/1acac3339a6cc9d1e80ee7ed3f4be54a0507cf4a"
        },
        "date": 1776193956506,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "10c1db4b12bf6717733fa080a990f92765b9dc89",
          "message": "cleanup: bump version to 0.10.2",
          "timestamp": "2026-04-15T09:18:00+03:00",
          "tree_id": "8cdce080a65609335e7adf207d246e8dd3a6b2b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/10c1db4b12bf6717733fa080a990f92765b9dc89"
        },
        "date": 1776257192451,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "790a5a724a1f241d3739ee334c4181d1ad95d116",
          "message": "feat: add GFX parser, ECM event parsing, WASM/Python bindings\n\n* New gfx.rs: parse .gfx effect files (text format, GBK-encoded) —\n  container header + per-element base headers with body preserved as\n  raw text lines\n\n* Extend ecm.rs to parse CoGfx entries and CombineAct event blocks\n  instead of skipping them. Handles all version gates from v13 to v71+\n  (tested against 5688 real ECM files with 100% pass rate)\n\n* WASM: GfxEffect + EcmModel event/combineAction/coGfx accessors\n* Python: read_gfx() + GfxEffect class, EcmModel event accessors\n* Regenerated docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-15T18:09:46+03:00",
          "tree_id": "079bb43ac26b5c4ab643c361d3c8a8347ee71e9c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/790a5a724a1f241d3739ee334c4181d1ad95d116"
        },
        "date": 1776266079694,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "97e20b7a8fcda3d91ad805494d2bd90786105395",
          "message": "feat: add GFX parser, ECM event parsing, WASM/Python bindings\n\n* New gfx.rs: parse .gfx effect files (text format, GBK-encoded) —\n  container header + per-element base headers with body preserved as\n  raw text lines\n\n* Extend ecm.rs to parse CoGfx entries and CombineAct event blocks\n  instead of skipping them. Handles all version gates from v13 to v71+\n  (tested against 5688 real ECM files with 100% pass rate)\n\n* WASM: GfxEffect + EcmModel event/combineAction/coGfx accessors\n* Python: read_gfx() + GfxEffect class, EcmModel event accessors\n* Regenerated docs\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-15T18:28:31+03:00",
          "tree_id": "0fc689f35728b9c010b837b5b041888baa522ff7",
          "url": "https://github.com/Smertig/autoangel-rs/commit/97e20b7a8fcda3d91ad805494d2bd90786105395"
        },
        "date": 1776267428225,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "2849bcb35ab8a8a9b52d9ca9a478cdf90775247b",
          "message": "cleanup: bump version to 0.10.3\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-15T18:28:51+03:00",
          "tree_id": "09c643951faf3780afb944ce523ffc559bc681ab",
          "url": "https://github.com/Smertig/autoangel-rs/commit/2849bcb35ab8a8a9b52d9ca9a478cdf90775247b"
        },
        "date": 1776267784394,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "11e93305674f86ff806c3fd426d7d00e755a7f47",
          "message": "feat [gfx]: tolerate engine-variant key renames and optional SkipTime\n\n* DedaultScale / DefaultScale — later engines fixed the typo; accept\n  both spellings via new read_value_alt helper.\n\n* SkipTime — 1.5.2 gates it at v>=112, but some variants emit\n  it earlier. Peek-and-read instead of strict gate; matches engine's\n  sscanf-silent-fail behavior.\n\n* Raises parse rate from 79.7% to 99.11% on a 35k-file archive.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-16T23:15:00+03:00",
          "tree_id": "065bf53ad4b747711ccb5e257e1a41fd6de958f7",
          "url": "https://github.com/Smertig/autoangel-rs/commit/11e93305674f86ff806c3fd426d7d00e755a7f47"
        },
        "date": 1776432214842,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "25ecb987407c8439bb35c6fcde4bbf6a7b7176cd",
          "message": "feat [gfx]: typed Python + TypeScript bindings for GFX\n\nAdd `python` / `wasm` optional features on `autoangel-core` that stamp\nevery GFX data type (`GfxEffect`, `GfxElement`, `ElementBody`, `Emitter`,\n...) with the appropriate derives via `#[apply(bindable)]`:\n\n* Python: `#[pyclass(get_all, frozen)]`. Consumers read\n  `gfx.elements[i].body.width` etc. directly; `read_gfx(data)` returns\n  the core pyclass. `ElementBody` is a PyO3 complex enum — narrow with\n  `isinstance(body, ElementBody.Decal)`. The `PyGfxEffect` wrapper is\n  gone.\n* WASM: `#[derive(Tsify)] + #[tsify(into_wasm_abi)]`. `parseGfx(bytes)`\n  returns a plain JS object typed via the auto-generated discriminated\n  union. The wrapper `GfxEffect` class is gone.\n\n`GfxElement.element_type: GfxElementType` is replaced by `type_id: u32`\nso `GfxElementType` stays a clean parse-time helper (its mix of unit +\ntuple variants isn't compatible with PyO3 complex enums). Callers use\n`GfxElementType::from_id(elem.type_id)`.\n\nGold tests (`test_data/gfx/*.gfx` + `.gfx.json`) verify both bindings\nexpose every field end-to-end. Goldens are produced by\n`scripts/update_gfx_goldens.py` via a recursive pyclass walker; the\nWASM test reads the same goldens and compares via `deepStrictEqual`.\n\n`scripts/rebuild_docs.py` pins pdoc to ravenexp's fix for pdoc#868\n(upstream 16.0.0 infinite-recurses on PyO3 complex-enum hierarchies).\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-18T15:11:37+03:00",
          "tree_id": "ec01a8c13337b278b98a1a996ee325cbbd9b4036",
          "url": "https://github.com/Smertig/autoangel-rs/commit/25ecb987407c8439bb35c6fcde4bbf6a7b7176cd"
        },
        "date": 1776515785658,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "cf0985a0c60dd92b9235eb7358d2661a39fd24ae",
          "message": "feat [gfx]: typed Python + TypeScript bindings for GFX\n\nAdd `python` / `wasm` optional features on `autoangel-core` that stamp\nevery GFX data type (`GfxEffect`, `GfxElement`, `ElementBody`, `Emitter`,\n...) with the appropriate derives via `#[apply(bindable)]`:\n\n* Python: `#[pyclass(get_all, frozen)]`. Consumers read\n  `gfx.elements[i].body.width` etc. directly; `read_gfx(data)` returns\n  the core pyclass. `ElementBody` is a PyO3 complex enum — narrow with\n  `isinstance(body, ElementBody.Decal)`. The `PyGfxEffect` wrapper is\n  gone.\n* WASM: `#[derive(Tsify)] + #[tsify(into_wasm_abi)]`. `parseGfx(bytes)`\n  returns a plain JS object typed via the auto-generated discriminated\n  union. The wrapper `GfxEffect` class is gone.\n\n`GfxElement.element_type: GfxElementType` is replaced by `type_id: u32`\nso `GfxElementType` stays a clean parse-time helper (its mix of unit +\ntuple variants isn't compatible with PyO3 complex enums). Callers use\n`GfxElementType::from_id(elem.type_id)`.\n\nGold tests (`test_data/gfx/*.gfx` + `.gfx.json`) verify both bindings\nexpose every field end-to-end. Goldens are produced by\n`scripts/update_gfx_goldens.py` via a recursive pyclass walker; the\nWASM test reads the same goldens and compares via `deepStrictEqual`.\n\n`scripts/rebuild_docs.py` pins pdoc to ravenexp's fix for pdoc#868\n(upstream 16.0.0 infinite-recurses on PyO3 complex-enum hierarchies).\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-18T15:48:32+03:00",
          "tree_id": "00eca532c76b73cdd0c24206ea6f3630bb154349",
          "url": "https://github.com/Smertig/autoangel-rs/commit/cf0985a0c60dd92b9235eb7358d2661a39fd24ae"
        },
        "date": 1776516731965,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "af327cdbef3702864b6c07cc822153432ae256b6",
          "message": "ci: run demos build + e2e on core / wasm changes\n\nDemos resolve `autoangel` imports against the locally-built WASM via\n`demos/tsconfig.json`'s `paths` alias + `vite.config.ts`, so the\nexisting type-check + E2E already test local WASM — but the job only\ntriggered on `demos/` or `ci` changes. A regression in core / wasm\nbindings was invisible until the next demos update landed.\n\nWiden the trigger to also fire on core / wasm changes. E2E adds a few\nminutes to those PRs but catches runtime drift (broken imports,\nAPI shape changes, etc.) at the commit that introduces them.",
          "timestamp": "2026-04-18T15:59:02+03:00",
          "tree_id": "23dd423edb14a596671cea8dcda2419b00c1c231",
          "url": "https://github.com/Smertig/autoangel-rs/commit/af327cdbef3702864b6c07cc822153432ae256b6"
        },
        "date": 1776517486038,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "aa8a7372bd46a722753592c42e9c98fd7688f732",
          "message": "cleanup: bump version to 0.11.0",
          "timestamp": "2026-04-18T22:17:12+03:00",
          "tree_id": "680ce88cc773e1f1cd03521cc88984ef3d3b84b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/aa8a7372bd46a722753592c42e9c98fd7688f732"
        },
        "date": 1776540431877,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "ba431acefe1afadd624f69efe713ac002ff97540",
          "message": "feat [gfx]: wire affectors + KeyPointSet into GfxElement\n\nTasks 20 and 21 of the GFX KeyPointSet plan.\n\n* Drop `tail_lines: Vec<String>` from the eleven typed `ElementBody`\n  variants (`Decal`, `Trail`, `Light`, `Ring`, `Model`, `Container`,\n  `Particle`, `GridDecal3D`, `Lightning`, `LtnBolt`, `LightningEx`,\n  `Sound`). `ElementBody::Unknown { lines }` is unchanged — it remains\n  the fallback for element types without a typed parser\n  (180/190/211/220/221/230/240).\n\n* Promote affector list + `KeyPointSet` from raw tail lines to typed\n  fields on `GfxElement`:\n\n  - `affectors: Vec<KpController>` is non-empty only for particle\n    element types (120–125), mirroring where\n    `A3DParticleSystemEx::Load` emits the `AffectorCount:` block.\n\n  - `key_point_set: Option<KeyPointSet>` is consumed when a\n    `StartTime:` line is pending. About 0.6% of real-world archive\n    elements lack the block, so the field is optional rather than\n    required.\n\n* `ElementBody::raw_text()` simplifies to returning `String::new()`\n  for typed variants; only `Unknown` emits text.\n\n* Register `KeyPointSet`, `KeyPoint`, `KpController`, `KpCtrlBody`,\n  and `TrailPerturbSpreading` as Python classes. Update\n  `autoangel.pyi` stubs to drop `tail_lines` from the body variants\n  and add the new types + `GfxElement.affectors` /\n  `GfxElement.key_point_set` attributes.\n\n* Rebuild `docs/autoangel.html` to match the new stub surface.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-21T10:41:22+04:00",
          "tree_id": "abe80f99d4214ae95ab58ad27588af1f2fc54fc8",
          "url": "https://github.com/Smertig/autoangel-rs/commit/ba431acefe1afadd624f69efe713ac002ff97540"
        },
        "date": 1776753870966,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0f156ee1422c72a839d1823fbdde787eb9ec125b",
          "message": "cleanup: bump version to 0.12.0",
          "timestamp": "2026-04-21T10:04:34+03:00",
          "tree_id": "7c3be7f671d62f8aaa9f6d6b066504978e685c25",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0f156ee1422c72a839d1823fbdde787eb9ec125b"
        },
        "date": 1776755277910,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "51ab9c78d96327b42e222b7d5be9be584e60d7d7",
          "message": "feat [ecm]: bindable EcmEvent / BoneScaleEntry / ChildModel; drop legacy accessors\n\n* Apply #[apply(bindable)] to EcmEvent, BoneScaleEntry, and ChildModel\n  in autoangel-core. Auto-derives pyo3::pyclass(get_all) + tsify_next\n  bindings, mirroring the pattern already used on every type in gfx/.\n\n* Register the three classes in the Python module; delete the\n  hand-rolled PyBoneScaleEntry / PyChildModel wrappers.\n\n* Add getEvent / getBoneScale / getChild accessors on both Python and\n  WASM EcmModel. Delete the per-field event_*, bone_scale_*, child_*\n  accessors on both bindings — demos pin to a published WASM version,\n  so the unpublished API can be reshaped freely; demos migrate after\n  the next version bump.\n\n* CombineAction and BaseAction stay hand-rolled — their bindable\n  conversion is deferred until the scheduler wires in.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-21T18:06:15+03:00",
          "tree_id": "1be1fc78c24a1fa5e6a7327457627284add684e2",
          "url": "https://github.com/Smertig/autoangel-rs/commit/51ab9c78d96327b42e222b7d5be9be584e60d7d7"
        },
        "date": 1776784568318,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "62db10be87a901b04936d145a41320e771e87614",
          "message": "cleanup: bump version to 0.12.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-21T18:16:12+03:00",
          "tree_id": "77a4626506fd4698856d3a12ba1babf600a8575f",
          "url": "https://github.com/Smertig/autoangel-rs/commit/62db10be87a901b04936d145a41320e771e87614"
        },
        "date": 1776784799768,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "1b82fe835ddb45e907904475f250491fc5c4d811",
          "message": "feat [skeleton]: expose Hook, Skeleton, Bone via bindable\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T08:28:50+03:00",
          "tree_id": "eff986dc8b91e4d8c74005d5c4bf0bbb231a4094",
          "url": "https://github.com/Smertig/autoangel-rs/commit/1b82fe835ddb45e907904475f250491fc5c4d811"
        },
        "date": 1776835940175,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5ea721d2821bb715374b97217ce3937d42c40b44",
          "message": "feat [skeleton]: expose Hook, Skeleton, Bone via bindable\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T09:55:01+03:00",
          "tree_id": "6ec24d51293f5eb7aa5f955e7543580dc17894af",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5ea721d2821bb715374b97217ce3937d42c40b44"
        },
        "date": 1776841095136,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "8d64448c584d63cf155af3cfd2a3a2af08eed46c",
          "message": "cleanup: bump version to 0.12.2\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T10:12:14+03:00",
          "tree_id": "b0ea09aaaa7bf030d2e2bdfa235b4a637b03da14",
          "url": "https://github.com/Smertig/autoangel-rs/commit/8d64448c584d63cf155af3cfd2a3a2af08eed46c"
        },
        "date": 1776842162531,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0d59d3f58b8466530bf75c3d9e6c2ba95623693d",
          "message": "cleanup [pck]: clarify key-header parse error for missing pkx parts\n\n* Previously the error was a generic \"neither narrow (u32) nor wide (u64)\n  offset yielded a valid version\", which gave users no way to tell the\n  common \"archive split across .pck + .pkx/.pkx1/... and only .pck was\n  provided\" case apart from genuine corruption.\n\n* Replace the bool probe with a VersionProbe enum carrying the reason\n  (PastEof / TooSmall / BadVersion(u32)) and surface per-attempt detail\n  plus a targeted hint suggesting the missing .pkx companions when at\n  least one candidate offset lands past end-of-data.\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-04-22T21:43:14+03:00",
          "tree_id": "ee0a7ba5fde112e1920fafbfe07070fc4d3cfc5d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0d59d3f58b8466530bf75c3d9e6c2ba95623693d"
        },
        "date": 1776883657120,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9ed5aa2c40142bbdc6c2c7641503cad57ee1f893",
          "message": "fix [demos]: gfx-runtime scheduler fires events at startTime=0\n\nThe strict-less-than guard `last < startSec` with `last` initialized to 0\nsilently dropped events whose startTime was exactly 0 — they never crossed\nthe threshold on the first tick. Production ECMs put GFX events at t=0,\nwhich is why no decals/particles appeared in the model viewer for those\nclips even though the scheduler was built and the timeline tooltip listed\nthe events.\n\nInitialize `last` to -1 (sentinel `< 0`) at construction and on `onLoop`.\nTwo regression tests added.",
          "timestamp": "2026-04-26T10:42:44+03:00",
          "tree_id": "f2adcf82b00bdb6cc3c3a876a87766869b34afa0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9ed5aa2c40142bbdc6c2c7641503cad57ee1f893"
        },
        "date": 1777199773361,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "abdc5fd2bb478979ca95300f98759f96103efb0d",
          "message": "feat [demos]: log-scale playback speed slider (0.25× – 4×)\n\nReplaces the three preset buttons with a compact slider:\n\n* Logarithmic mapping centres 1× and gives equal visual room to\n  slowing down and speeding up; tick dots mark 0.25 / 0.5 / 1 / 2 / 4\n  with the centre dot brighter so 1× is easy to find at a glance.\n\n* Snap-to-preset within 2% so the user can land exactly on a common\n  speed without pixel-perfect aim. Double-click resets to 1×.\n  Mouse-wheel nudges by half an octave per notch.\n\n* Numeric label (`1.00×`) uses tabular numerals; the accent colour\n  drops back to neutral grey at the default speed so deviations are\n  visible at a glance.",
          "timestamp": "2026-04-26T18:44:10+03:00",
          "tree_id": "dccf1a4b412ec5e1f0733508dda1d6d1d85d43b0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/abdc5fd2bb478979ca95300f98759f96103efb0d"
        },
        "date": 1777218438853,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "937f259ecb11f73063498684f0d9677780e4b2ee",
          "message": "feat: wasm BmdModel bindings\n\nMirrors Skin's flat-array shape (positions/normals/uvs/indices) so the\ndemo can reuse the existing buildMesh helper. Day-colour and material\naccessors deliberately omitted in v1 — renderer doesn't consume them.",
          "timestamp": "2026-04-28T12:05:21+03:00",
          "tree_id": "c33ecebe58e4e982d7de2c2c0d2d0a79949a5a3c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/937f259ecb11f73063498684f0d9677780e4b2ee"
        },
        "date": 1777367369375,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0d4e39868283c9ca3bdcfdb3c5abeba7d0ea55c9",
          "message": "chore: bump version to 0.13.0\n\nNew public API: BmdModel parser exposed via wasm bindings.",
          "timestamp": "2026-04-28T12:05:21+03:00",
          "tree_id": "e2e5c41b72c34efd76385e2a834952790a9db94a",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0d4e39868283c9ca3bdcfdb3c5abeba7d0ea55c9"
        },
        "date": 1777370398378,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d94e3d2b529108f5e9ac304998e64d9118aaf95f",
          "message": "feat [demos]: render BMD models in pck viewer\n\nAdds BmdViewer + render-bmd renderer + format descriptor. Loads V4/V5/V6\nA3DLitModel meshes (texture-only; day-color tint deferred), resolves\ntextures via the engine path index, applies the model's scale/dir/up/pos\ntransform. mountScene gracefully degrades to static mode when no\nanimation args are passed.",
          "timestamp": "2026-04-27T22:29:06+03:00",
          "tree_id": "990fe8c9049259ffb52c92d3ea55c6cd8b9b1515",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d94e3d2b529108f5e9ac304998e64d9118aaf95f"
        },
        "date": 1777377571328,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "64bb3e7a4957d5ee478c366451c198cc42a3b0e9",
          "message": "test [core]: BON anim_end matches SMD last-action end_frame on carnivore plant\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T17:49:32+03:00",
          "tree_id": "f5e5ca1c31d9af9f83f3275ef089525de20ec4cd",
          "url": "https://github.com/Smertig/autoangel-rs/commit/64bb3e7a4957d5ee478c366451c198cc42a3b0e9"
        },
        "date": 1777821495435,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9c9bf279cb92d665505ab2fe82854182a4065d80",
          "message": "chore: bump version to 0.14.0\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T17:49:32+03:00",
          "tree_id": "448503e32982203c4ad30e35fe17854643dc98d2",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9c9bf279cb92d665505ab2fe82854182a4065d80"
        },
        "date": 1777821857528,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "c0d14beb36a9128d93de6dd157268209c96a39d7",
          "message": "fix [core]: derive key_frame_ids from segments in v1 track parser\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T21:56:26+03:00",
          "tree_id": "d9277f7375dce931abfaf6eb1f6e9408c25445a9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/c0d14beb36a9128d93de6dd157268209c96a39d7"
        },
        "date": 1777834810776,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9f25bdc0678a8326c94b88dc0b8633c7322356f0",
          "message": "fix [core]: derive key_frame_ids from segments in v1 track parser\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T22:00:38+03:00",
          "tree_id": "7d7fb20c1e6719e1f6a96bcd520f84bf4104cf40",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9f25bdc0678a8326c94b88dc0b8633c7322356f0"
        },
        "date": 1777835055428,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "committer": {
            "email": "akaraevz@mail.ru",
            "name": "Smertig",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "680f32a9f57352f16e4819357aec9a01a60495aa",
          "message": "chore: bump version to 0.14.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
          "timestamp": "2026-05-03T22:00:38+03:00",
          "tree_id": "f45bfb4f09e2a68186bc64e9cfaae3f189984afb",
          "url": "https://github.com/Smertig/autoangel-rs/commit/680f32a9f57352f16e4819357aec9a01a60495aa"
        },
        "date": 1777835117521,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0c110d4bf4cc77e9bd96a8966e5467798459024e",
          "message": "chore: bump version to 0.14.2\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-21T22:33:34+02:00",
          "tree_id": "0058a74225b06b1a7f02948a7cb7ba8d2bf686b0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0c110d4bf4cc77e9bd96a8966e5467798459024e"
        },
        "date": 1797885384358,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5f90ba0b369651a582cc5eb4f5089f409d60053d",
          "message": "chore: bump version to 0.14.3\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T14:30:14+02:00",
          "tree_id": "acdaf1fcd38ae64d4c57f947caf27c8787e10838",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5f90ba0b369651a582cc5eb4f5089f409d60053d"
        },
        "date": 1797942792292,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "e4d7847cad39cec1a3673bbba80e41ec499a61a2",
          "message": "feat [core]: parse the curve particle emitter\n\nEmitterShape::Curve now carries radius, even-generation settings and the\ncurve's key point instead of raw_lines.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T17:04:57+02:00",
          "tree_id": "5ec6f97beeba2a5fdcf0d16f8138a5358679b308",
          "url": "https://github.com/Smertig/autoangel-rs/commit/e4d7847cad39cec1a3673bbba80e41ec499a61a2"
        },
        "date": 1797952089351,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "53276d272b2dd57195efe900e97433c0148f57f2",
          "message": "chore: bump version to 0.15.0\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T17:10:08+02:00",
          "tree_id": "1145f8ab47da3cf12e7b2b068e62d2374f7d8a22",
          "url": "https://github.com/Smertig/autoangel-rs/commit/53276d272b2dd57195efe900e97433c0148f57f2"
        },
        "date": 1797952394755,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "78de2aa276944cc5f40afc5972a4ca8cfe1b91e0",
          "message": "chore: bump version to 0.15.1\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T17:29:18+02:00",
          "tree_id": "fc5abe2ee344c81db173fd2710da3fa83b9c9a90",
          "url": "https://github.com/Smertig/autoangel-rs/commit/78de2aa276944cc5f40afc5972a4ca8cfe1b91e0"
        },
        "date": 1797953522312,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "57d701da3be0ca144da05c88271a7820c800521f",
          "message": "chore [demos]: add changelog entry for glow and particle colors\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T19:30:29+02:00",
          "tree_id": "17cb5a1b8626b2bdd869d9334e9bc170754d9cad",
          "url": "https://github.com/Smertig/autoangel-rs/commit/57d701da3be0ca144da05c88271a7820c800521f"
        },
        "date": 1797960827747,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "2ff141a9454e5654fe0ef4d0b5b0e43f476136b0",
          "message": "chore [demos]: condense the changelog of 2026-12-22\n\nMerge 23 entries into 6.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-22T23:20:17+02:00",
          "tree_id": "c082b018d5f2f8d1c4aa3952d4bb571218e6ccb9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/2ff141a9454e5654fe0ef4d0b5b0e43f476136b0"
        },
        "date": 1797974582157,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "fcc9357badea7b892cc57ffb4239146390ec9863",
          "message": "ci: drop the cargo check job\n\nClippy, the Rust tests and the Python build already compile the same crates.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T09:23:18+02:00",
          "tree_id": "09f831182d5c2c427b6cb6ad66b2807fd1dc6808",
          "url": "https://github.com/Smertig/autoangel-rs/commit/fcc9357badea7b892cc57ffb4239146390ec9863"
        },
        "date": 1798010767056,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "4c5d4e50ce4512c0b80fb90651331f83a36b8c32",
          "message": "ci: run benchmarks when shared actions change\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T13:54:30+02:00",
          "tree_id": "3ab034fc016067173ac7acf68669ba5eb416faec",
          "url": "https://github.com/Smertig/autoangel-rs/commit/4c5d4e50ce4512c0b80fb90651331f83a36b8c32"
        },
        "date": 1798027033162,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "9397199ece4ad1125c1dc095c1329df85e27f271",
          "message": "chore: bump version to 0.15.5\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T16:37:50+02:00",
          "tree_id": "0294a398b34bf69fe546beca1edbb7b28b885960",
          "url": "https://github.com/Smertig/autoangel-rs/commit/9397199ece4ad1125c1dc095c1329df85e27f271"
        },
        "date": 1798036830465,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "35c2e100cf8d964121e27e7ad4f5bd7f6dd4ddac",
          "message": "chore: bump version to 0.15.6\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-23T19:12:17+02:00",
          "tree_id": "03c475f21f9172c140a6bab5cae0a0fd60a4519c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/35c2e100cf8d964121e27e7ad4f5bd7f6dd4ddac"
        },
        "date": 1798046110240,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d9767cf5679e77a6df554d5558fddcfbcb2cfff6",
          "message": "chore: bump version to 0.15.7\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T15:05:50+02:00",
          "tree_id": "0d34837f1dbb162a740158cbb95a274ef663a2eb",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d9767cf5679e77a6df554d5558fddcfbcb2cfff6"
        },
        "date": 1798636124004,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "af79ef1a6265515cfa0f093615d21f93b9b0d529",
          "message": "ci: keep the Rust version in rust-toolchain.toml\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T16:58:51+02:00",
          "tree_id": "1163a31281d5065a54d7087a4394067f0276447c",
          "url": "https://github.com/Smertig/autoangel-rs/commit/af79ef1a6265515cfa0f093615d21f93b9b0d529"
        },
        "date": 1798642914295,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "99a63cc25dbdc11d956cab033252debc6b2e89ff",
          "message": "chore: bump version to 0.15.8\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T16:59:06+02:00",
          "tree_id": "19667ca52e318988cf2619750ea514507d0a9f9b",
          "url": "https://github.com/Smertig/autoangel-rs/commit/99a63cc25dbdc11d956cab033252debc6b2e89ff"
        },
        "date": 1798642919282,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "14d189b4bf351a6779160a3bf9f561be5856d00c",
          "message": "chore: bump version to 0.15.9\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T18:49:49+02:00",
          "tree_id": "afa98247f9566c840cc6f47112065db165974bd9",
          "url": "https://github.com/Smertig/autoangel-rs/commit/14d189b4bf351a6779160a3bf9f561be5856d00c"
        },
        "date": 1798649552064,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "873492dda4f9ff51f7fff85f45dd64edaa08edab",
          "message": "chore: bump version to 0.15.10\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T21:12:12+02:00",
          "tree_id": "4d4031080eee071bc4df653a3c8f6b30f29b304d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/873492dda4f9ff51f7fff85f45dd64edaa08edab"
        },
        "date": 1798658106130,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "a42d6ec14336fe792de9f09d1a439a2759e34b2d",
          "message": "chore: bump version to 0.15.11\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T22:10:38+02:00",
          "tree_id": "7d52f08c8a6759ac0ea8f697aee81f141209b731",
          "url": "https://github.com/Smertig/autoangel-rs/commit/a42d6ec14336fe792de9f09d1a439a2759e34b2d"
        },
        "date": 1798661591147,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "3fbf0c19862aa7a3db4007aaf3becb22c996b1e8",
          "message": "chore: bump version to 0.15.12\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-30T22:49:27+02:00",
          "tree_id": "15e29ee45e7609a66d9dd588543fb0513eec9ab8",
          "url": "https://github.com/Smertig/autoangel-rs/commit/3fbf0c19862aa7a3db4007aaf3becb22c996b1e8"
        },
        "date": 1798663936331,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "d85c12c3a9ab862660ba8a5e9a7ac98e8780365b",
          "message": "chore: bump version to 0.15.13\n\nAdds maps of newer clients.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T14:50:49+02:00",
          "tree_id": "83f7e449b5e06f5552fa67ae935cb8a76892b6b6",
          "url": "https://github.com/Smertig/autoangel-rs/commit/d85c12c3a9ab862660ba8a5e9a7ac98e8780365b"
        },
        "date": 1798721609870,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "0863ec4b0d7db3cc84af1d9caf044603f9e2e678",
          "message": "chore: bump version to 0.15.14\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T15:31:28+02:00",
          "tree_id": "8de70e7e4457fb6dfd89e0912d272fa18d07dd56",
          "url": "https://github.com/Smertig/autoangel-rs/commit/0863ec4b0d7db3cc84af1d9caf044603f9e2e678"
        },
        "date": 1798724049141,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5afadf726948f5ea1a6e8a432f653cdc1e50e62d",
          "message": "fix [demos]: ground of maps with textures on all planes\n\nIt was not drawn, as its shader did not compile. The newer client has such ground on a118.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2026-12-31T16:18:08+02:00",
          "tree_id": "384286a63241b505887eabb12aaa9c420935b31d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5afadf726948f5ea1a6e8a432f653cdc1e50e62d"
        },
        "date": 1798726836145,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 21570066,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "3d633eaace6b637574a4641ebdb7f1e87e47a6d9",
          "message": "chore: bump version to 0.15.15\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T09:31:37+02:00",
          "tree_id": "a1a12216a3a68037124af71a81eec7b24b91f1f5",
          "url": "https://github.com/Smertig/autoangel-rs/commit/3d633eaace6b637574a4641ebdb7f1e87e47a6d9"
        },
        "date": 1798788867233,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "c697d349200edd11ca76991515f8b87938f43220",
          "message": "chore: bump version to 0.15.16\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T10:15:57+02:00",
          "tree_id": "f5499a590e4639917c258da9fd12b26c5d6680e4",
          "url": "https://github.com/Smertig/autoangel-rs/commit/c697d349200edd11ca76991515f8b87938f43220"
        },
        "date": 1798791515314,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "452d0f6af93e42961b848a02643cd49f9c3d1325",
          "message": "chore: bump version to 0.15.17\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T10:50:41+02:00",
          "tree_id": "48678e39ffd556355fa10c195b566223f14d7745",
          "url": "https://github.com/Smertig/autoangel-rs/commit/452d0f6af93e42961b848a02643cd49f9c3d1325"
        },
        "date": 1798793606673,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "959c8215f71c94da09a974dba4b0895e89d9add7",
          "message": "chore: bump version to 0.15.18\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T20:08:14+02:00",
          "tree_id": "e67cf5798574cb5867fdf41659e049055ed3cabc",
          "url": "https://github.com/Smertig/autoangel-rs/commit/959c8215f71c94da09a974dba4b0895e89d9add7"
        },
        "date": 1798827061380,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "dab5cd0aafb98d44df310499939cefdd69dfcb6e",
          "message": "feat [wasm]: convert .gfx files to older versions\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-01T23:48:35+02:00",
          "tree_id": "5ff0d6b80ca367bcba54559737e05e3285f234f0",
          "url": "https://github.com/Smertig/autoangel-rs/commit/dab5cd0aafb98d44df310499939cefdd69dfcb6e"
        },
        "date": 1798840284755,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "01f7c20938397a5dc3ab699f88bd9a6879de5281",
          "message": "fix [model]: keep edges of thin wedges when rebuilding building hulls\n\nCo-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T06:53:39+02:00",
          "tree_id": "acc5a9235cd4ba2a356fe1ef73ea90c90a258edc",
          "url": "https://github.com/Smertig/autoangel-rs/commit/01f7c20938397a5dc3ab699f88bd9a6879de5281"
        },
        "date": 1798865795560,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "5d5a95517b6d9ab0f3faf1c56014e36917f294af",
          "message": "chore: bump version to 0.15.19\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T06:55:57+02:00",
          "tree_id": "89afd1b3f6b3af5abf3983daefc0e9379c0b09b7",
          "url": "https://github.com/Smertig/autoangel-rs/commit/5d5a95517b6d9ab0f3faf1c56014e36917f294af"
        },
        "date": 1798865920393,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "f17da6b6fc642b4b59723072058b9b8877074ae8",
          "message": "fix [model]: keep the ends of open hulls after turning\n\nSome hulls have no planes at their ends. Turning closed them with bevels, which are not read back,\nso the next change took the larger bounds of the turned hull instead.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T12:44:19+02:00",
          "tree_id": "4e1918391606959c9b730f7bdf3850f65f95d7b2",
          "url": "https://github.com/Smertig/autoangel-rs/commit/f17da6b6fc642b4b59723072058b9b8877074ae8"
        },
        "date": 1798886836388,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "757a47834f6a5b3d9d6ca2a29cb3d72c68ac849d",
          "message": "chore: bump version to 0.15.20\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T12:47:29+02:00",
          "tree_id": "2097023142e83c81ad9551bc04ace2077787713d",
          "url": "https://github.com/Smertig/autoangel-rs/commit/757a47834f6a5b3d9d6ca2a29cb3d72c68ac849d"
        },
        "date": 1798887018502,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "8eafc855a62910a8214ff29ab78066ae7f15f154",
          "message": "feat [map, wasm]: add, change and remove effects on maps\n\nEffects get their `export_id` and the attenuation flag, so that a copy of an\neffect keeps everything that the map stores about it.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:07:40+02:00",
          "tree_id": "fad6e2a9e4f52242e3915a9b6150cf789dfbeffd",
          "url": "https://github.com/Smertig/autoangel-rs/commit/8eafc855a62910a8214ff29ab78066ae7f15f154"
        },
        "date": 1798888235606,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "798afe28fd464a06e2f3eec74519fa523c7c1fb4",
          "message": "feat [model]: make building models from triangles\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:45:34+02:00",
          "tree_id": "0e127a33bdf79dc65b0a9b0975502fe718fcfd11",
          "url": "https://github.com/Smertig/autoangel-rs/commit/798afe28fd464a06e2f3eec74519fa523c7c1fb4"
        },
        "date": 1798890497974,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "dab76d3c82545dd4d2a69537e6bbed7583896363",
          "message": "chore: bump version to 0.15.21\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:45:55+02:00",
          "tree_id": "eeccc30f6463bb3848f8bbd7aaee18b2ffbcce2f",
          "url": "https://github.com/Smertig/autoangel-rs/commit/dab76d3c82545dd4d2a69537e6bbed7583896363"
        },
        "date": 1798890517847,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "noreply@anthropic.com",
            "name": "Claude",
            "username": "claude"
          },
          "committer": {
            "email": "Smertig@users.noreply.github.com",
            "name": "Alexander Karaev",
            "username": "Smertig"
          },
          "distinct": true,
          "id": "164aaa756313fc4b3aace9c6f6d39ab60c255e05",
          "message": "test [demos]: give every E2E test a minute\n\nA test of map handles ran out of its 30 s while another map was drawn next to it. 14 tests had a minute already.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>",
          "timestamp": "2027-01-02T13:59:31+02:00",
          "tree_id": "fa114c3a0dca53d26aae9024e8692ef327c59899",
          "url": "https://github.com/Smertig/autoangel-rs/commit/164aaa756313fc4b3aace9c6f6d39ab60c255e05"
        },
        "date": 1798891339638,
        "tool": "cargo",
        "benches": [
          {
            "name": "DataView::parse",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::find_entry",
            "value": 64,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::deep_clone",
            "value": 236,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data::write",
            "value": 501280,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "DataEntry::modify_field",
            "value": 36,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/allocated",
            "value": 71639,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [just parsed]/retained",
            "value": 58279,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/allocated",
            "value": 2038239,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + iterated]/retained",
            "value": 774647,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/allocated",
            "value": 75723,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "Data [parsed + 3 searches]/retained",
            "value": 62103,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::parse",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_file",
            "value": 10808,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::get_all_files",
            "value": 7444164,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo::save_to",
            "value": 23807406,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/allocated",
            "value": 865807,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [just parsed]/retained",
            "value": 11268,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/allocated",
            "value": 8311819,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + all files]/retained",
            "value": 6651260,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/allocated",
            "value": 906369,
            "range": "± 0",
            "unit": "bytes/iter"
          },
          {
            "name": "PackageInfo [parsed + 3 files]/retained",
            "value": 20070,
            "range": "± 0",
            "unit": "bytes/iter"
          }
        ]
      }
    ]
  }
}