(function (A) {
  "use strict";

  // Registry identities and the compositions certified by the normal Forge pilot.
  A.sigianStarterFormulaId = slot => `formula:sigian-starter-${String(slot).toLowerCase()}`;
  A.SIGIAN_STARTER_FORMULAS = [
  {
    "slot": "P01",
    "name": "Schegge del Crogiolo",
    "school": "fire",
    "type": "spell",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-p01",
      "school": "fire",
      "type": "spell",
      "stats": {},
      "presentation": {
        "name": "Schegge del Crogiolo",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-wave-field-g1",
          "collectibleId": "wave-field-g1",
          "sigilId": "wave",
          "grade": 1,
          "intensity": 3,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "onDeploy",
            "scope": "field"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "P02",
    "name": "Apprendista della Forgia",
    "school": "fire",
    "type": "creature"
  },
  {
    "slot": "P03",
    "name": "Rito della Prima Fiamma",
    "school": "fire",
    "type": "spell",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-p03",
      "school": "fire",
      "type": "spell",
      "stats": {},
      "presentation": {
        "name": "Rito della Prima Fiamma",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-infusion-fire-g2",
          "collectibleId": "infusion-fire-g2",
          "sigilId": "infusion",
          "grade": 2,
          "intensity": 5,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ]
          },
          "config": {
            "when": "onDeploy",
            "schools": [
              "fire"
            ]
          },
          "modifiers": []
        }
      ],
      "constraint": {
        "definitionId": "v2-constraint-tribute-school",
        "grade": 1,
        "school": "water",
        "intensity": 1,
        "threshold": null,
        "damage": null,
        "percent": null,
        "multiplier": null,
        "affinity": {
          "mode": "universal",
          "schools": [
            "fire",
            "water",
            "air",
            "nature",
            "death"
          ]
        },
        "detail": "Dopo i Sigilli perde 1–5 Potere della Scuola; fallback casuale solo se quella Scuola era già a 0, senza residuo."
      },
      "metadata": {}
    }
  },
  {
    "slot": "P04",
    "name": "Gusciocorno",
    "school": "fire",
    "type": "creature"
  },
  {
    "slot": "P05",
    "name": "Maestro Forgiatore",
    "school": "fire",
    "type": "creature"
  },
  {
    "slot": "P06",
    "name": "Marea Fiammante",
    "school": "fire",
    "type": "spell"
  },
  {
    "slot": "P07",
    "name": "Simbionte Incisore",
    "school": "fire",
    "type": "creature"
  },
  {
    "slot": "P08",
    "name": "Fenditure Ardenti",
    "school": "fire",
    "type": "spell"
  },
  {
    "slot": "P09",
    "name": "Risonanza del Conflitto",
    "school": "fire",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-p09",
      "school": "fire",
      "type": "creature",
      "stats": {
        "attack": 3,
        "health": 14
      },
      "presentation": {
        "name": "Risonanza del Conflitto",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-combat-fury-x15-g1",
          "collectibleId": "combat-fury-x15-g1",
          "sigilId": "combat-fury",
          "grade": 1,
          "intensity": null,
          "affinity": {
            "mode": "dual",
            "schools": [
              "fire",
              "water"
            ],
            "status": "provisional"
          },
          "config": {
            "mode": "multiplier",
            "numerator": 3,
            "denominator": 2,
            "stacking": "presence"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "P10",
    "name": "Custode delle Braci",
    "school": "fire",
    "type": "creature"
  },
  {
    "slot": "P11",
    "name": "Collasso Risonante",
    "school": "fire",
    "type": "spell"
  },
  {
    "slot": "P12",
    "name": "Congegno della Conflagrazione",
    "school": "fire",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-p12",
      "school": "fire",
      "type": "creature",
      "stats": {
        "attack": 6,
        "health": 15
      },
      "presentation": {
        "name": "Congegno della Conflagrazione",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-arcane-amplification-x15-g1",
          "collectibleId": "arcane-amplification-x15-g1",
          "sigilId": "arcane-amplification",
          "grade": 1,
          "intensity": null,
          "affinity": {
            "mode": "triple",
            "schools": [
              "fire",
              "nature",
              "death"
            ],
            "status": "crafted"
          },
          "config": {
            "mode": "multiplier",
            "numerator": 3,
            "denominator": 2,
            "stacking": "presence"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "P13",
    "name": "Il Sovrano delle Ceneri",
    "school": "fire",
    "type": "creature"
  },
  {
    "slot": "U01",
    "name": "Richiamo della Sorgente",
    "school": "water",
    "type": "spell",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-u01",
      "school": "water",
      "type": "spell",
      "stats": {},
      "presentation": {
        "name": "Richiamo della Sorgente",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-restoration-front-g1",
          "collectibleId": "restoration-front-g1",
          "sigilId": "restoration",
          "grade": 1,
          "intensity": 3,
          "affinity": {
            "mode": "dual",
            "schools": [
              "fire",
              "water"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "onDeploy",
            "scope": "front"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "U02",
    "name": "Intessitore degli Abissi",
    "school": "water",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-u02",
      "school": "water",
      "type": "creature",
      "stats": {
        "attack": 1,
        "health": 6
      },
      "presentation": {
        "name": "Intessitore degli Abissi",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-channeling-nature-g1",
          "collectibleId": "channeling-nature-g1",
          "sigilId": "channeling",
          "grade": 1,
          "intensity": 1,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "whileAlive",
            "scope": "power",
            "school": "nature"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "U03",
    "name": "Specchio delle Maree",
    "school": "water",
    "type": "spell"
  },
  {
    "slot": "U04",
    "name": "Guardiano delle Acque Quiete",
    "school": "water",
    "type": "creature"
  },
  {
    "slot": "U05",
    "name": "Marchio Glaciale",
    "school": "water",
    "type": "spell"
  },
  {
    "slot": "U06",
    "name": "Discepolo delle Maree",
    "school": "water",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-u06",
      "school": "water",
      "type": "creature",
      "stats": {
        "attack": 1,
        "health": 12
      },
      "presentation": {
        "name": "Discepolo delle Maree",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-protection-hero-half-g1",
          "collectibleId": "protection-hero-half-g1",
          "sigilId": "protection",
          "grade": 1,
          "intensity": null,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "mode": "halve",
            "targetScope": "hero",
            "stacking": "presence"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "U07",
    "name": "Silenzio!",
    "school": "water",
    "type": "spell"
  },
  {
    "slot": "U08",
    "name": "Pioggia del Disfacimento",
    "school": "water",
    "type": "spell",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-u08",
      "school": "water",
      "type": "spell",
      "stats": {},
      "presentation": {
        "name": "Pioggia del Disfacimento",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-wave-field-g4",
          "collectibleId": "wave-field-g4",
          "sigilId": "wave",
          "grade": 4,
          "intensity": 15,
          "affinity": {
            "mode": "mono",
            "schools": [
              "water"
            ]
          },
          "config": {
            "when": "onDeploy",
            "scope": "field"
          },
          "modifiers": []
        },
        {
          "slotId": "forge-2-subtraction-all-g1",
          "collectibleId": "subtraction-all-g1",
          "sigilId": "subtraction",
          "grade": 1,
          "intensity": 1,
          "affinity": {
            "mode": "mono",
            "schools": [
              "water"
            ]
          },
          "config": {
            "when": "onDeploy",
            "scope": "all-powers",
            "school": "fire"
          },
          "modifiers": []
        }
      ],
      "constraint": {
        "definitionId": "v2-constraint-friendly-fire",
        "grade": null,
        "school": null,
        "intensity": null,
        "threshold": null,
        "damage": null,
        "percent": null,
        "multiplier": null,
        "affinity": {
          "mode": "universal",
          "schools": []
        },
        "detail": "Il danno ad area compatibile colpisce anche le creature alleate; non il proprio Incantatore."
      },
      "metadata": {}
    }
  },
  {
    "slot": "U09",
    "name": "Maestro delle Correnti",
    "school": "water",
    "type": "creature"
  },
  {
    "slot": "U10",
    "name": "Marea Vivente",
    "school": "water",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-u10",
      "school": "water",
      "type": "creature",
      "stats": {
        "attack": 0,
        "health": 20
      },
      "presentation": {
        "name": "Marea Vivente",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-arcane-attack-water-g1",
          "collectibleId": "arcane-attack-water-g1",
          "sigilId": "arcane-attack",
          "grade": 1,
          "intensity": null,
          "affinity": {
            "mode": "dual",
            "schools": [
              "fire",
              "water"
            ]
          },
          "config": {
            "school": "water"
          },
          "modifiers": []
        },
        {
          "slotId": "forge-2-channeling-water-g1",
          "collectibleId": "channeling-water-g1",
          "sigilId": "channeling",
          "grade": 1,
          "intensity": 1,
          "affinity": {
            "mode": "triple",
            "schools": [
              "water",
              "air",
              "nature"
            ]
          },
          "config": {
            "when": "whileAlive",
            "scope": "power",
            "school": "water"
          },
          "modifiers": []
        },
        {
          "slotId": "forge-3-heal-power-offset-hero-water-g3",
          "collectibleId": "heal-power-offset-hero-water-g3",
          "sigilId": "heal",
          "grade": 3,
          "intensity": 8,
          "affinity": {
            "mode": "universal",
            "schools": []
          },
          "config": {
            "when": "onDeploy",
            "target": "self-hero"
          },
          "modifiers": [
            {
              "id": "scale-power",
              "params": {
                "school": "water"
              }
            }
          ]
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "U11",
    "name": "Cartografo delle Risonanze",
    "school": "water",
    "type": "creature"
  },
  {
    "slot": "U12",
    "name": "Interdittore delle Correnti",
    "school": "water",
    "type": "creature"
  },
  {
    "slot": "U13",
    "name": "Leviatano dei Relitti",
    "school": "water",
    "type": "creature"
  },
  {
    "slot": "V01",
    "name": "Tagliavento",
    "school": "air",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-v01",
      "school": "air",
      "type": "creature",
      "stats": {
        "attack": 4,
        "health": 9
      },
      "presentation": {
        "name": "Tagliavento",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-damage-hero-g2",
          "collectibleId": "damage-hero-g2",
          "sigilId": "damage",
          "grade": 2,
          "intensity": 5,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ]
          },
          "config": {
            "when": "onDeploy",
            "target": "enemy-hero"
          },
          "modifiers": []
        }
      ],
      "constraint": {
        "definitionId": "v2-constraint-threshold-school",
        "grade": 3,
        "school": "air",
        "intensity": null,
        "threshold": 7,
        "damage": null,
        "percent": null,
        "multiplier": null,
        "affinity": {
          "mode": "universal",
          "schools": [
            "fire",
            "water",
            "air",
            "nature",
            "death"
          ]
        },
        "detail": "Gate globale: tutti i Sigilli attivi solo se P ≥ N; il Body resta attivo."
      },
      "metadata": {}
    }
  },
  {
    "slot": "V02",
    "name": "Antilope alata",
    "school": "air",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-v02",
      "school": "air",
      "type": "creature",
      "stats": { "attack": 3, "health": 8 },
      "presentation": { "name": "Antilope alata", "text": "", "keyword": "", "art": "", "imageKey": null },
      "sigils": [{
        "slotId": "forge-move-first-free-lane-v1-g1",
        "collectibleId": "move-first-free-lane-v1-g1",
        "sigilId": "move-first-free-lane-v1",
        "grade": null,
        "intensity": null,
        "affinity": { "mode": "mono", "schools": ["air"] },
        "config": { "capabilityVersion": 1 },
        "modifiers": []
      }],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "V03",
    "name": "Allieva all'Orizzonte",
    "school": "air",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-v03",
      "school": "air",
      "type": "creature",
      "stats": {
        "attack": 2,
        "health": 6
      },
      "presentation": {
        "name": "Allieva all'Orizzonte",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-channeling-air-g1",
          "collectibleId": "channeling-air-g1",
          "sigilId": "channeling",
          "grade": 1,
          "intensity": 1,
          "affinity": {
            "mode": "dual",
            "schools": [
              "water",
              "air"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "whileAlive",
            "scope": "power",
            "school": "air"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "V04",
    "name": "Ricognitore d'Altura",
    "school": "air",
    "type": "creature"
  },
  {
    "slot": "V05",
    "name": "Inversione dei Venti",
    "school": "air",
    "type": "spell"
  },
  {
    "slot": "V06",
    "name": "Scarica elettrica",
    "school": "air",
    "type": "spell",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-v06",
      "school": "air",
      "type": "spell",
      "stats": {},
      "presentation": {
        "name": "Scarica elettrica",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-damage-power-hero-g2",
          "collectibleId": "damage-power-hero-g2",
          "sigilId": "damage",
          "grade": 2,
          "intensity": 5,
          "affinity": {
            "mode": "triple",
            "schools": [
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "onDeploy",
            "target": "enemy-hero"
          },
          "modifiers": [
            {
              "id": "scale-power",
              "params": {
                "school": "air"
              }
            }
          ]
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "V07",
    "name": "Rapace delle Torri",
    "school": "air",
    "type": "creature"
  },
  {
    "slot": "V08",
    "name": "Reticolo elettrico",
    "school": "air",
    "type": "spell"
  },
  {
    "slot": "V09",
    "name": "Spirale dei cinque venti",
    "school": "air",
    "type": "spell"
  },
  {
    "slot": "V10",
    "name": "Essenza di Vailis",
    "school": "air",
    "type": "creature"
  },
  {
    "slot": "V11",
    "name": "Manta della Bufera",
    "school": "air",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-v11",
      "school": "air",
      "type": "creature",
      "stats": {
        "attack": 3,
        "health": 11
      },
      "presentation": {
        "name": "Manta della Bufera",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-total-assault-g1",
          "collectibleId": "total-assault-g1",
          "sigilId": "total-assault",
          "grade": 1,
          "intensity": null,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {},
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "V12",
    "name": "Spirito Atmosferico",
    "school": "air",
    "type": "creature"
  },
  {
    "slot": "V13",
    "name": "Colosso dei Nembi",
    "school": "air",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-v13",
      "school": "air",
      "type": "creature",
      "stats": {
        "attack": 7,
        "health": 18
      },
      "presentation": {
        "name": "Colosso dei Nembi",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-damage-hero-g4",
          "collectibleId": "damage-hero-g4",
          "sigilId": "damage",
          "grade": 4,
          "intensity": 15,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "onDeploy",
            "target": "enemy-hero"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "G01",
    "name": "Custode delle Radici",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G02",
    "name": "Spirito delle Faglie",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G03",
    "name": "Sentinella del Sottobosco",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G04",
    "name": "Rito delle Tre Germinazioni",
    "school": "nature",
    "type": "spell"
  },
  {
    "slot": "G05",
    "name": "Testuggine del Bosco Antico",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G06",
    "name": "Yggdrasil",
    "school": "nature",
    "type": "spell"
  },
  {
    "slot": "G07",
    "name": "Viandante del Crepuscolo",
    "school": "nature",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-g07",
      "school": "nature",
      "type": "creature",
      "stats": {
        "attack": 4,
        "health": 11
      },
      "presentation": {
        "name": "Viandante del Crepuscolo",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-channeling-death-g2",
          "collectibleId": "channeling-death-g2",
          "sigilId": "channeling",
          "grade": 2,
          "intensity": 2,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "crafted"
          },
          "config": {
            "when": "whileAlive",
            "scope": "power",
            "school": "death"
          },
          "modifiers": []
        }
      ],
      "constraint": {
        "definitionId": "v2-constraint-erosion-school",
        "grade": 1,
        "school": "nature",
        "intensity": 1,
        "threshold": null,
        "damage": null,
        "percent": null,
        "multiplier": null,
        "affinity": {
          "mode": "mono",
          "schools": [
            "nature"
          ],
          "status": "provisional"
        },
        "detail": "Riduce di 1–5 la crescita del proprio Potere della Scuola."
      },
      "metadata": {}
    }
  },
  {
    "slot": "G08",
    "name": "Troll della Selva Fossile",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G09",
    "name": "Maestra della Linfa",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G10",
    "name": "Il Peso della Scelta",
    "school": "nature",
    "type": "spell",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-g10",
      "school": "nature",
      "type": "spell",
      "stats": {},
      "presentation": {
        "name": "Il Peso della Scelta",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-wave-field-g5",
          "collectibleId": "wave-field-g5",
          "sigilId": "wave",
          "grade": 5,
          "intensity": 20,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "onDeploy",
            "scope": "field"
          },
          "modifiers": []
        }
      ],
      "constraint": {
        "definitionId": "v2-constraint-friendly-fire-limit",
        "grade": 4,
        "school": "nature",
        "intensity": null,
        "threshold": 12,
        "damage": null,
        "percent": null,
        "multiplier": null,
        "affinity": {
          "mode": "universal",
          "schools": [
            "fire",
            "water",
            "air",
            "nature",
            "death"
          ],
          "status": "provisional"
        },
        "detail": "Fuoco Amico attivo solo se P < N; non spegne mai i Sigilli. Stone Rain: Terra IV / 12."
      },
      "metadata": {}
    }
  },
  {
    "slot": "G11",
    "name": "Custode della Foresta",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G12",
    "name": "Squadra d'emergenza",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "G13",
    "name": "Ariete di Basalto",
    "school": "nature",
    "type": "creature"
  },
  {
    "slot": "N01",
    "name": "Sentinella dell'Oblio",
    "school": "death",
    "type": "creature"
  },
  {
    "slot": "N02",
    "name": "Memoria Incarnata",
    "school": "death",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-n02",
      "school": "death",
      "type": "creature",
      "stats": {
        "attack": 2,
        "health": 8
      },
      "presentation": {
        "name": "Memoria Incarnata",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-regeneration-g2",
          "collectibleId": "regeneration-g2",
          "sigilId": "regeneration",
          "grade": 2,
          "intensity": 2,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "crafted"
          },
          "config": {
            "when": "onBeforeAttack",
            "target": "source"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "N03",
    "name": "Condanna",
    "school": "death",
    "type": "spell"
  },
  {
    "slot": "N04",
    "name": "Traghettatore del Passaggio",
    "school": "death",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-n04",
      "school": "death",
      "type": "creature",
      "stats": {
        "attack": 2,
        "health": 7
      },
      "presentation": {
        "name": "Traghettatore del Passaggio",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-infusion-death-g1",
          "collectibleId": "infusion-death-g1",
          "sigilId": "infusion",
          "grade": 1,
          "intensity": 1,
          "affinity": {
            "mode": "dual",
            "schools": [
              "fire",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "onDeploy",
            "schools": [
              "death"
            ]
          },
          "modifiers": [
            {
              "id": "activation-on-any-death",
              "params": {}
            }
          ]
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "N05",
    "name": "Adepto della Cenere Eterna",
    "school": "death",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-n05",
      "school": "death",
      "type": "creature",
      "stats": {
        "attack": 3,
        "health": 8
      },
      "presentation": {
        "name": "Adepto della Cenere Eterna",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-channeling-fire-g1",
          "collectibleId": "channeling-fire-g1",
          "sigilId": "channeling",
          "grade": 1,
          "intensity": 1,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "whileAlive",
            "scope": "power",
            "school": "fire"
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "N06",
    "name": "Ombra Vorace",
    "school": "death",
    "type": "creature"
  },
  {
    "slot": "N07",
    "name": "Fenice del Firmamento",
    "school": "death",
    "type": "creature",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-n07",
      "school": "death",
      "type": "creature",
      "stats": {
        "attack": 5,
        "health": 10
      },
      "presentation": {
        "name": "Fenice del Firmamento",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-eternal-rebirth-g1",
          "collectibleId": "eternal-rebirth-g1",
          "sigilId": "eternal-rebirth",
          "grade": 1,
          "intensity": null,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "when": "onSelfDeath",
            "target": "source"
          },
          "modifiers": [
            {
              "id": "activation-power-threshold",
              "params": {
                "side": "self",
                "school": "fire",
                "op": "gt",
                "value": 9
              }
            }
          ]
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "N08",
    "name": "Fauce Spirituale",
    "school": "death",
    "type": "spell",
    "recipe": {
      "schemaVersion": 3,
      "id": "sigian-starter-n08",
      "school": "death",
      "type": "spell",
      "stats": {},
      "presentation": {
        "name": "Fauce Spirituale",
        "text": "",
        "keyword": "",
        "art": "",
        "imageKey": null
      },
      "sigils": [
        {
          "slotId": "forge-1-damage-power-hero-g2",
          "collectibleId": "damage-power-hero-g2",
          "sigilId": "damage",
          "grade": 2,
          "intensity": 5,
          "affinity": {
            "mode": "universal",
            "schools": [
              "fire",
              "water",
              "air",
              "nature",
              "death"
            ],
            "status": "crafted"
          },
          "config": {
            "when": "onDeploy",
            "target": "enemy-hero"
          },
          "modifiers": [
            {
              "id": "scale-power",
              "params": {
                "school": "death"
              }
            }
          ]
        },
        {
          "slotId": "forge-2-absorption-hero-full-g1",
          "collectibleId": "absorption-hero-full-g1",
          "sigilId": "absorption",
          "grade": 1,
          "intensity": null,
          "affinity": {
            "mode": "triple",
            "schools": [
              "fire",
              "nature",
              "death"
            ],
            "status": "provisional"
          },
          "config": {
            "sourceTarget": "any",
            "healTarget": "self-hero",
            "numerator": 1,
            "denominator": 1
          },
          "modifiers": []
        }
      ],
      "constraint": null,
      "metadata": {}
    }
  },
  {
    "slot": "N09",
    "name": "Bastione delle Ultime Luci",
    "school": "death",
    "type": "creature"
  },
  {
    "slot": "N10",
    "name": "Magister delle Ceneri",
    "school": "death",
    "type": "creature"
  },
  {
    "slot": "N11",
    "name": "Predatore delle Sabbie Eterne",
    "school": "death",
    "type": "creature"
  },
  {
    "slot": "N12",
    "name": "Il Raccolto degli Echi",
    "school": "death",
    "type": "spell"
  },
  {
    "slot": "N13",
    "name": "Ricettacolo degli Echi",
    "school": "death",
    "type": "creature"
  }
];
})(window.Arcane = window.Arcane || {});
