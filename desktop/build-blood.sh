#!/bin/sh
# Builds the Blood window: desktop/build-blood.sh <output directory> [test]
# Needs Blood v0.0.19, Clang 19+, wgpu-native v29 ($WGPU_NATIVE) and the libraries in
# pkg/ui/README.md. `ui` is built from a workspace of its own sources, because Blood compiles a
# fetched package without the inline assembly and outside headers that `ui` needs on Linux.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=$1
: "${WGPU_NATIVE:?set WGPU_NATIVE to an unpacked wgpu-native v29 release}"
export WGPU_NATIVE
mkdir -p "$out"
out=$(cd "$out" && pwd)
src="$out/blood-src"
[ -d "$src" ] || git clone -q --depth 1 --branch v0.0.19 https://github.com/anomalyco/blood.git "$src"
stage="$out/stage"
rm -rf "$stage"
mkdir -p "$stage/pkg" "$stage/app"
cp -R "$src/pkg/." "$stage/pkg/"
# Releases up to v0.0.20 stub out stdin watching on Linux: `ui` then polls and redraws every frame,
# using a tenth of a core while idle. Take upstream's fix until a release has it.
fix=41baa1c936a72866a49ec415e667473a18c62909
git -C "$src" fetch -q --depth 2 origin "$fix"
git -C "$src" diff "$fix^" "$fix" -- pkg/ui ':!*_tests.blood' ':!*.md' |
  patch -s -p1 -d "$stage"
cp -R "$here/blood-host" "$stage/app/readthrough"
mkdir -p "$out/fonts"
for face in inter/400Regular/Inter_400Regular inter/500Medium/Inter_500Medium \
  inter/600SemiBold/Inter_600SemiBold inter/700Bold/Inter_700Bold \
  jetbrains-mono/400Regular/JetBrainsMono_400Regular; do
  cp "$here/../node_modules/@expo-google-fonts/$face.ttf" "$out/fonts/"
done
sed "s|@FONTS@|$out/fonts|" "$here/blood-host/main.blood" > "$stage/app/readthrough/main.blood"
printf 'Workspace { members: ["pkg/**", "app/*"] }\n' > "$stage/workspace.blood"
cat > "$out/cc" <<'CC'
#!/bin/sh
exec clang -DUI_LINUX_HAS_WGPU=1 -I"$WGPU_NATIVE/include" -L"$WGPU_NATIVE/lib" \
  -Wl,-rpath,"$WGPU_NATIVE/lib" "$@"
CC
chmod +x "$out/cc"
cd "$stage"
BLOOD_CC="$out/cc" blood build readthrough.main -o "$out/readthrough-blood"
if [ "${2:-}" = test ]; then BLOOD_CC="$out/cc" blood test readthrough.draw_tests; fi
