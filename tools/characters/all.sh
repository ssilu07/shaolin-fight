#!/bin/sh
# Rebuild the characters named (default all): sh all.sh monk dead boss  (GEO=1 in front: shape only, much faster)
cd "$(dirname "$0")"; BL="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
for k in ${@:-monk dead boss}; do ( PYTHONPATH=. python build.py $k && "$BL" -b --factory-startup -P pack.py -- $k 2>&1 | grep -E "PACK|Error|error" ) & [ $k = dead ] && PYTHONPATH=. python build.py dead alt & done; wait
