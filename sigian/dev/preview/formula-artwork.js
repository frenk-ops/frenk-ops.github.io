(function(A){
"use strict";
const manifest={
  "schemaVersion": 1,
  "artworks": {
    "ART-000001": {
      "path": "assets/formula-art/lot01/P01.png",
      "revision": 1
    },
    "ART-000002": {
      "path": "assets/formula-art/lot01/U01.png",
      "revision": 1
    },
    "ART-000003": {
      "path": "assets/formula-art/lot01/V06.png",
      "revision": 1
    },
    "ART-000004": {
      "path": "assets/formula-art/lot01/G01.png",
      "revision": 1
    },
    "ART-000005": {
      "path": "assets/formula-art/lot01/N08.png",
      "revision": 1
    }
  },
  "defaults": {
    "SIG-000001": "ART-000001",
    "SIG-000014": "ART-000002",
    "SIG-000032": "ART-000003",
    "SIG-000040": "ART-000004",
    "SIG-000060": "ART-000005"
  },
  "runtimeToCanonical": {
    "sigian-experimental:first-five-dev:p01": "SIG-000001",
    "sigian-experimental:first-five-dev:p09": "SIG-000009",
    "sigian-experimental:first-five-dev:u01": "SIG-000014",
    "sigian-experimental:first-five-dev:u02": "SIG-000015",
    "sigian-experimental:first-five-dev:u06": "SIG-000019",
    "sigian-experimental:first-five-dev:u08": "SIG-000021",
    "sigian-experimental:first-five-dev:v02": "SIG-000028",
    "sigian-experimental:first-five-dev:v06": "SIG-000032",
    "sigian-experimental:first-five-dev:v10": "SIG-000036",
    "sigian-experimental:first-five-dev:v12": "SIG-000038",
    "sigian-experimental:first-five-dev:g01": "SIG-000040",
    "sigian-experimental:first-five-dev:g07": "SIG-000046",
    "sigian-experimental:first-five-dev:n02": "SIG-000054",
    "sigian-experimental:first-five-dev:n05": "SIG-000057",
    "sigian-experimental:first-five-dev:n08": "SIG-000060"
  }
};
(function install(A,manifest){const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);const validPath=p=>typeof p==="string"&&/^assets\/formula-art\/(?:ART-\d{6}\.webp|lot01\/[PUVGN](?:0[1-9]|1[0-3])\.png)$/.test(p);A.resolveSigianFormulaArtwork=function(card){const runtime=card?.id;if(typeof runtime!=="string"||!own(manifest.runtimeToCanonical,runtime))return null;const canonical=manifest.runtimeToCanonical[runtime];const id=own(manifest.defaults,canonical)?manifest.defaults[canonical]:null;const entry=id&&own(manifest.artworks,id)?manifest.artworks[id]:null;return entry&&validPath(entry.path)?{id,path:entry.path,revision:entry.revision}:null;};})(A,manifest);
})(window.Arcane=window.Arcane||{});
