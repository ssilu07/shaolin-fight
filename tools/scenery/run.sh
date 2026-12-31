# bash run.sh <width> <samples> [out]
(python terrain.py near & python terrain.py far & wait); "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P render.py -- $1 $2 2>&1 | grep -E "TREES|DONE|rror"; python compose.py "$3"
