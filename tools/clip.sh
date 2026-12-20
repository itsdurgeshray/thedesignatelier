#!/bin/zsh
# save the PNG on the clipboard to assets-raw/<name>.png
out="$(cd "$(dirname $0)/.." && pwd)/assets-raw/$1.png"
osascript -e "set f to open for access POSIX file \"$out\" with write permission" -e "set eof f to 0" -e "write (the clipboard as «class PNGf») to f" -e "close access f" && python3 -I -c "from PIL import Image; im=Image.open('$out'); print('$1', im.size)"
