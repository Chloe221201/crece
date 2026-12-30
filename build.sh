#!/bin/bash
# Compila Crece.app (universal: Apple Silicon + Intel) y crea Crece.zip para compartir.
set -euo pipefail
cd "$(dirname "$0")"
OUT="Crece.app"; TMP="$(mktemp -d)"
rm -rf "$OUT" Crece.zip
mkdir -p "$OUT/Contents/MacOS" "$OUT/Contents/Resources"
cp mac/Info.plist "$OUT/Contents/Info.plist"
cp -R web "$OUT/Contents/Resources/web"

# Icono
swiftc -O mac/make_icon.swift -o "$TMP/make_icon" -framework Cocoa
"$TMP/make_icon" "$TMP/icon.png"
mkdir -p "$TMP/AppIcon.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s "$TMP/icon.png" --out "$TMP/AppIcon.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) "$TMP/icon.png" --out "$TMP/AppIcon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$TMP/AppIcon.iconset" -o "$OUT/Contents/Resources/AppIcon.icns"

# Ejecutable universal
for arch in arm64 x86_64; do
  swiftc -O -swift-version 5 -target $arch-apple-macos11 mac/main.swift -o "$TMP/Crece-$arch" \
    -framework Cocoa -framework WebKit -lsqlite3
done
lipo -create "$TMP/Crece-arm64" "$TMP/Crece-x86_64" -output "$OUT/Contents/MacOS/Crece"

xattr -cr "$OUT"
codesign --force --deep --sign - "$OUT"
ditto -c -k --keepParent "$OUT" Crece.zip
rm -rf "$TMP"
echo "Listo: $(pwd)/$OUT y Crece.zip"
