#!/usr/bin/env bash
# Generates the android/ platform folder for a CafeOS Flutter app (once) and applies the
# security/network settings every release build needs.
#
#   infrastructure/scripts/flutter-android-setup.sh apps/admin_mobile  com.cafeos.admin    "CafeOS Staff"
#   infrastructure/scripts/flutter-android-setup.sh apps/customer_mobile com.cafeos.customer "CafeOS"
#
# Why a script: `flutter create` generates Gradle files whose exact layout changes between Flutter
# versions, so we do not commit a copy that would go stale. What we always need on top of it:
#   * INTERNET permission in the MAIN manifest (the template only adds it to debug/profile builds,
#     so a release APK would have no network at all),
#   * android:allowBackup="false" (tokens must never be restored from a cloud backup onto another phone),
#   * cleartext HTTP off (HTTPS only; the debug manifest may allow it for the emulator),
#   * minSdk >= 23 (required by flutter_secure_storage 10).
# The script fails loudly if any patch did not apply, so a Flutter template change cannot silently
# ship an app without them.
set -euo pipefail

APP_DIR="${1:?usage: $0 <app dir> <application id> <app label>}"
APP_ID="${2:?application id missing, e.g. com.cafeos.admin}"
APP_LABEL="${3:?app label missing, e.g. \"CafeOS Staff\"}"
MIN_SDK=23

cd "$APP_DIR"
PROJECT_NAME="$(sed -n 's/^name: *//p' pubspec.yaml | head -n1 | tr -d '[:space:]')"
[ -n "$PROJECT_NAME" ] || { echo "cannot read project name from pubspec.yaml" >&2; exit 1; }

if [ ! -d android ]; then
  echo "Generating android/ for $PROJECT_NAME ($APP_ID)"
  flutter create --platforms=android --org "${APP_ID%.*}" --project-name "$PROJECT_NAME" .
fi

MANIFEST="android/app/src/main/AndroidManifest.xml"
[ -f "$MANIFEST" ] || { echo "missing $MANIFEST after flutter create" >&2; exit 1; }

python3 - "$MANIFEST" "$APP_LABEL" <<'PY'
import re, sys
path, label = sys.argv[1], sys.argv[2]
s = open(path, encoding="utf-8").read()

if "android.permission.INTERNET" not in s:
    s = s.replace("<application", '<uses-permission android:name="android.permission.INTERNET"/>\n    <application', 1)

def set_attr(src, name, value):
    pat = re.compile(r'(<application\b[^>]*?)\s%s="[^"]*"' % re.escape(name), re.S)
    if pat.search(src):
        return pat.sub(lambda m: '%s %s="%s"' % (m.group(1), name, value), src, count=1)
    return src.replace("<application", '<application\n        %s="%s"' % (name, value), 1)

s = set_attr(s, "android:allowBackup", "false")
s = set_attr(s, "android:usesCleartextTraffic", "false")
s = set_attr(s, "android:label", label)
open(path, "w", encoding="utf-8").write(s)
PY

grep -q 'android.permission.INTERNET' "$MANIFEST"          || { echo "INTERNET permission patch failed" >&2; exit 1; }
grep -q 'android:allowBackup="false"' "$MANIFEST"          || { echo "allowBackup patch failed" >&2; exit 1; }
grep -q 'android:usesCleartextTraffic="false"' "$MANIFEST" || { echo "cleartext patch failed" >&2; exit 1; }
grep -q "android:label=\"$APP_LABEL\"" "$MANIFEST"         || { echo "label patch failed" >&2; exit 1; }

# minSdk: Kotlin DSL (build.gradle.kts) or Groovy (build.gradle), whichever this Flutter version generated.
GRADLE="android/app/build.gradle.kts"
[ -f "$GRADLE" ] || GRADLE="android/app/build.gradle"
[ -f "$GRADLE" ] || { echo "no android/app/build.gradle(.kts)" >&2; exit 1; }
# Replace "flutter.minSdkVersion" or an existing number with the minimum we need (never lower an existing higher value).
python3 - "$GRADLE" "$MIN_SDK" "$APP_ID" <<'PY'
import re, sys
path, minsdk, app_id = sys.argv[1], int(sys.argv[2]), sys.argv[3]
s = open(path, encoding="utf-8").read()

m = re.search(r'minSdk(?:Version)?\s*=?\s*(\d+)', s)
if m:
    if int(m.group(1)) < minsdk:
        s = s[:m.start(1)] + str(minsdk) + s[m.end(1):]
else:
    # flutter.minSdkVersion (the template default): make it explicit if the Flutter default is below our minimum.
    s = re.sub(r'minSdk(Version)?(\s*=?\s*)flutter\.minSdkVersion',
               lambda mm: 'minSdk%s%smaxOf(flutter.minSdkVersion, %d)' % (mm.group(1) or '', mm.group(2), minsdk)
               if path.endswith('.kts') else 'minSdkVersion%sMath.max(flutter.minSdkVersion, %d)' % (mm.group(2), minsdk),
               s, count=1)

s = re.sub(r'applicationId\s*=?\s*"[^"]*"', lambda mm: mm.group(0).split('"')[0] + '"%s"' % app_id, s, count=1)
open(path, "w", encoding="utf-8").write(s)
PY
grep -q "$APP_ID" "$GRADLE" || { echo "applicationId patch failed in $GRADLE" >&2; exit 1; }

echo "OK: $APP_DIR is ready (applicationId $APP_ID, minSdk >= $MIN_SDK)."
