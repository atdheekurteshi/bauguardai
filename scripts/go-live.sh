#!/usr/bin/env bash
# Sets up and deploys BauGuardAI on Google Cloud. Run it in Google Cloud Shell:
#   bash scripts/go-live.sh
# It is safe to run again: finished steps are kept, and the app is deployed anew.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

SERVICE=bauguardai
REGION=${REGION:-europe-west3}
SETTINGS=${SETTINGS:-$HOME/.bauguardai-launch}
WORK=$(mktemp -d)
finish() {
  local code=$?
  rm -rf "$WORK"
  if [[ $code != 0 && -z ${EXPLAINED:-} ]]; then printf '\nThe last step did not finish. The message above says why. Fix it, then run the same command again.\n' >&2; fi
}
trap finish EXIT
umask 077

step() { printf '\n\033[1m%s\033[0m\n' "$*"; }
note() { printf '  %s\n' "$*"; }
stop() { EXPLAINED=1; printf '\n\033[31mStopped: %s\033[0m\nFix this, then run the same command again.\n' "$*" >&2; exit 1; }
# New accounts and permissions take a moment to become visible everywhere.
retry() { local try; for try in 1 2 3 4 5 6; do "$@" && return 0; sleep "${RETRY_SECONDS:-10}"; done; return 1; }

# Answers are kept in a private file so a second run only asks for confirmation. No secrets go in it.
if [[ -f $SETTINGS ]]; then source "$SETTINGS"; fi
save() { local name; for name in PROJECT OPERATOR_NAME OPERATOR_ADDRESS OPERATOR_EMAIL OPERATOR_BUSINESS OPERATOR_PHONE OPERATOR_MANAGERS OPERATOR_REGISTER OPERATOR_VAT_ID OPERATOR_AUTHORITY USER_LIMIT GLOBAL_LIMIT BUDGET; do printf '%s=%q\n' "$name" "${!name:-}"; done > "$SETTINGS"; }
ask() { # name, question, required
  local answer current=${!1:-}
  while true; do
    read -rp "$2${current:+ [$current]}: " answer || stop "no answer was given"
    answer=${answer:-$current}
    [[ -n $answer || $3 != required ]] && break
    note "This one is required."
  done
  printf -v "$1" '%s' "$answer"
  save
}

command -v gcloud >/dev/null || stop "gcloud is missing. Please run this in https://shell.cloud.google.com"
ACCOUNT=$(gcloud config get-value account 2>/dev/null || true)
[[ -n $ACCOUNT && $ACCOUNT != "(unset)" ]] || stop "you are not signed in to Google Cloud. Run: gcloud auth login"

step "1/7  Your details"
note "Signed in as $ACCOUNT. Press Enter to keep a value shown in brackets."
note "The company details are published in the Impressum."
: "${PROJECT:=bauguardai-$(date +%s | tail -c 7)}" "${USER_LIMIT:=10}" "${GLOBAL_LIMIT:=200}" "${BUDGET:=50}"
ask PROJECT "Google Cloud project ID (an existing one, or keep the suggestion to create it)" required
ask OPERATOR_NAME "Company or owner name" required
ask OPERATOR_ADDRESS "Address on one line" required
ask OPERATOR_EMAIL "Public contact email" required
ask OPERATOR_BUSINESS "Business purpose (Unternehmensgegenstand)" required
ask OPERATOR_PHONE "Phone (optional)" optional
ask OPERATOR_MANAGERS "Managing directors (optional)" optional
ask OPERATOR_REGISTER "Company register number and court (optional)" optional
ask OPERATOR_VAT_ID "UID number (optional)" optional
ask OPERATOR_AUTHORITY "Trade authority and chamber (optional)" optional
ask USER_LIMIT "AI requests per person per day, 1 to 20" required
ask GLOBAL_LIMIT "AI requests in total per day, 1 to 1000" required
ask BUDGET "Send a cost warning at this monthly amount, in your billing currency" required
[[ $PROJECT =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || stop "\"$PROJECT\" is not a valid project ID"
[[ $USER_LIMIT =~ ^[1-9][0-9]*$ && $USER_LIMIT -le 20 ]] || stop "the limit per person must be 1 to 20"
[[ $GLOBAL_LIMIT =~ ^[1-9][0-9]*$ && $GLOBAL_LIMIT -le 1000 ]] || stop "the total limit must be 1 to 1000"
[[ $BUDGET =~ ^[1-9][0-9]*$ ]] || stop "the warning amount must be a whole number"

echo
note "This puts the app online in project $PROJECT, region $REGION, with AI switched on."
note "Google bills you for hosting and AI use. The warning amount is an alert, not a cap."
read -rp "Type yes to continue: " answer || true
[[ ${answer:-} == yes ]] || stop "nothing was changed"

step "2/7  Project and billing"
if ! gcloud projects describe "$PROJECT" >/dev/null 2>&1; then
  gcloud projects create "$PROJECT" --name=BauGuardAI || stop "the project could not be created. The ID may be taken"
fi
BILLING=$(gcloud billing projects describe "$PROJECT" --format='value(billingEnabled)' 2>/dev/null || true)
if [[ $BILLING != True ]]; then
  mapfile -t accounts < <(gcloud billing accounts list --filter=open=true --format='value(name.basename())')
  [[ ${#accounts[@]} -gt 0 ]] || stop "there is no billing account yet. Create one at https://console.cloud.google.com/billing/create"
  gcloud billing accounts list --filter=open=true
  CHOSEN=${accounts[0]}
  if [[ ${#accounts[@]} -gt 1 ]]; then
    read -rp "Billing account ID to use: " CHOSEN || true
    [[ " ${accounts[*]} " == *" ${CHOSEN:-none} "* ]] || stop "that billing account is not in the list"
  fi
  gcloud billing projects link "$PROJECT" --billing-account="$CHOSEN" >/dev/null
fi
gcloud config set project "$PROJECT" --quiet 2>/dev/null
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
note "Project $PROJECT is ready."

step "3/7  Google services (about two minutes)"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com firestore.googleapis.com \
  secretmanager.googleapis.com identitytoolkit.googleapis.com securetoken.googleapis.com firebase.googleapis.com firebaserules.googleapis.com \
  apikeys.googleapis.com generativelanguage.googleapis.com billingbudgets.googleapis.com --project="$PROJECT"

SA=$SERVICE@$PROJECT.iam.gserviceaccount.com
# The Gemini key acts as an account without any role, so a leaked key opens nothing else.
KEY_SA=$SERVICE-gemini@$PROJECT.iam.gserviceaccount.com
for name in "$SERVICE" "$SERVICE-gemini"; do
  gcloud iam service-accounts describe "$name@$PROJECT.iam.gserviceaccount.com" --project="$PROJECT" >/dev/null 2>&1 ||
    gcloud iam service-accounts create "$name" --project="$PROJECT"
done
grant() { retry gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$1" --role="$2" --condition=None --quiet >/dev/null || stop "could not grant $2 to $1"; }
grant "$SA" roles/datastore.user
grant "$SA" roles/firebaseauth.viewer
grant "$NUMBER-compute@developer.gserviceaccount.com" roles/run.builder

# Calls a Google API as the signed-in person. The token is passed through a file, never on the command line.
api() { # method, url, body
  printf 'Authorization: Bearer %s\nX-Goog-User-Project: %s\nContent-Type: application/json\n' "$(gcloud auth print-access-token)" "$PROJECT" > "$WORK/headers"
  curl -sS --fail-with-body -X "$1" -H "@$WORK/headers" -o "$WORK/answer" "$2" ${3:+--data-binary "$3"} 2>"$WORK/error"
}
api_message() { python3 -I -c 'import json,sys
try: print(json.load(open(sys.argv[1]))["error"]["message"])
except Exception: print("no details")' "$WORK/answer"; }

step "4/7  Sign-in"
if ! api GET "https://firebase.googleapis.com/v1beta1/projects/$PROJECT"; then
  if ! api POST "https://firebase.googleapis.com/v1beta1/projects/$PROJECT:addFirebase" '{}'; then
    note "Google asks you to accept the Firebase terms once ($(api_message))."
    note "Open https://console.firebase.google.com, choose \"Add project\", pick $PROJECT and finish."
    read -rp "Press Enter when that is done: " _ || true
  fi
  retry api GET "https://firebase.googleapis.com/v1beta1/projects/$PROJECT" || stop "Firebase is not active in $PROJECT yet"
fi
IDENTITY=https://identitytoolkit.googleapis.com/v2/projects/$PROJECT
# Answers with an error when sign-in was set up before. The next call shows whether it really works.
api POST "$IDENTITY/identityPlatform:initializeAuth" '{}' || true
SIGN_IN='{"signIn":{"email":{"enabled":true,"passwordRequired":true}},"emailPrivacyConfig":{"enableImprovedEmailPrivacy":true},"notification":{"defaultLocale":"de"},"passwordPolicyConfig":{"passwordPolicyEnforcementState":"ENFORCE","passwordPolicyVersions":[{"customStrengthOptions":{"minPasswordLength":10}}]}}'
retry api PATCH "$IDENTITY/config?updateMask=signIn.email,emailPrivacyConfig,notification.defaultLocale,passwordPolicyConfig" "$SIGN_IN" || stop "sign-in could not be set up: $(api_message)"
if ! gcloud services api-keys describe "$SERVICE-web" --project="$PROJECT" >/dev/null 2>&1; then
  gcloud services api-keys create --key-id="$SERVICE-web" --display-name="BauGuardAI sign-in (public)" --project="$PROJECT" \
    --api-target=service=identitytoolkit.googleapis.com --api-target=service=securetoken.googleapis.com >/dev/null
fi
WEB_KEY=$(gcloud services api-keys get-key-string "$SERVICE-web" --project="$PROJECT" --format='value(keyString)')
note "Email sign-in is on."

step "5/7  Database for the daily limits"
gcloud firestore databases describe --database='(default)' --project="$PROJECT" >/dev/null 2>&1 ||
  gcloud firestore databases create --location=eur3 --project="$PROJECT" >/dev/null
RULES=$(python3 -I -c 'import json; print(json.dumps({"source": {"files": [{"name": "firestore.rules", "content": open("firestore.rules").read()}]}}))')
retry api POST "https://firebaserules.googleapis.com/v1/projects/$PROJECT/rulesets" "$RULES" || stop "database rules were refused: $(api_message)"
RULESET=$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["name"])' "$WORK/answer")
RELEASE="projects/$PROJECT/releases/cloud.firestore"
api POST "https://firebaserules.googleapis.com/v1/projects/$PROJECT/releases" "{\"name\":\"$RELEASE\",\"rulesetName\":\"$RULESET\"}" ||
  api PATCH "https://firebaserules.googleapis.com/v1/$RELEASE" "{\"release\":{\"name\":\"$RELEASE\",\"rulesetName\":\"$RULESET\"}}" ||
  stop "database rules could not be activated: $(api_message)"
gcloud firestore fields ttls update expiresAt --collection-group=bauguard_ai_usage --enable-ttl --async --project="$PROJECT" --quiet >/dev/null 2>&1 ||
  note "Old counters are not deleted automatically yet. Run this script again later."
note "Database is ready and closed to browsers."

step "6/7  Gemini key"
if ! gcloud secrets versions access latest --secret=gemini-api-key --project="$PROJECT" > "$WORK/gemini" 2>/dev/null; then
  if gcloud services api-keys describe "$SERVICE-gemini" --project="$PROJECT" >/dev/null 2>&1 ||
     retry gcloud services api-keys create --key-id="$SERVICE-gemini" --display-name="BauGuardAI Gemini (secret)" --project="$PROJECT" \
       --service-account="$KEY_SA" --api-target=service=generativelanguage.googleapis.com >/dev/null 2>"$WORK/error"; then
    gcloud services api-keys get-key-string "$SERVICE-gemini" --project="$PROJECT" --format='value(keyString)' | tr -d '\n' > "$WORK/gemini"
  else
    note "The key could not be created here. Create one at https://aistudio.google.com/apikey for project $PROJECT."
    read -rsp "Paste it (it stays hidden): " key || true; echo
    [[ -n ${key:-} ]] || stop "no Gemini key was entered"
    printf %s "$key" > "$WORK/gemini"; unset key
  fi
  gcloud secrets describe gemini-api-key --project="$PROJECT" >/dev/null 2>&1 ||
    gcloud secrets create gemini-api-key --replication-policy=automatic --project="$PROJECT"
  gcloud secrets versions add gemini-api-key --data-file="$WORK/gemini" --project="$PROJECT" >/dev/null
fi
retry gcloud secrets add-iam-policy-binding gemini-api-key --member="serviceAccount:$SA" --role=roles/secretmanager.secretAccessor --project="$PROJECT" --quiet >/dev/null ||
  stop "the app could not get access to the Gemini key"
note "The key is stored in Secret Manager."

step "7/7  Put the app online (about five minutes)"
AI_USER=$USER_LIMIT AI_GLOBAL=$GLOBAL_LIMIT WEB_KEY=$WEB_KEY PROJECT=$PROJECT \
OPERATOR_NAME=$OPERATOR_NAME OPERATOR_ADDRESS=$OPERATOR_ADDRESS OPERATOR_EMAIL=$OPERATOR_EMAIL OPERATOR_BUSINESS=$OPERATOR_BUSINESS \
OPERATOR_PHONE=${OPERATOR_PHONE:-} OPERATOR_MANAGERS=${OPERATOR_MANAGERS:-} OPERATOR_REGISTER=${OPERATOR_REGISTER:-} \
OPERATOR_VAT_ID=${OPERATOR_VAT_ID:-} OPERATOR_AUTHORITY=${OPERATOR_AUTHORITY:-} python3 -I - "$WORK/env.yaml" <<'PY'
import json, os, sys
env = {
    "BAUGUARD_AI_ENABLED": "true",
    "BAUGUARD_AI_USER_DAILY_LIMIT": os.environ["AI_USER"],
    "BAUGUARD_AI_GLOBAL_DAILY_LIMIT": os.environ["AI_GLOBAL"],
    "FIREBASE_PROJECT_ID": os.environ["PROJECT"],
    "FIREBASE_WEB_API_KEY": os.environ["WEB_KEY"],
}
env.update({key: value for key, value in os.environ.items() if key.startswith("OPERATOR_") and value})
# JSON is valid YAML and handles quotes and umlauts in company names.
with open(sys.argv[1], "w") as file:
    json.dump(env, file, indent=1)
PY
# The app checks sign-in itself, so Cloud Run lets everyone reach it.
gcloud run deploy "$SERVICE" --source=. --region="$REGION" --project="$PROJECT" --no-invoker-iam-check \
  --service-account="$SA" --env-vars-file="$WORK/env.yaml" --set-secrets=GEMINI_API_KEY=gemini-api-key:latest \
  --memory=1Gi --timeout=120 --concurrency=20 --max-instances=3 --quiet
URL=$(gcloud run services describe "$SERVICE" --region="$REGION" --project="$PROJECT" --format='value(status.url)')

BILLING_ACCOUNT=$(gcloud billing projects describe "$PROJECT" --format='value(billingAccountName.basename())')
if [[ -z $(gcloud billing budgets list --billing-account="$BILLING_ACCOUNT" --filter="displayName='BauGuardAI $PROJECT'" --format='value(name)' 2>/dev/null) ]]; then
  gcloud billing budgets create --billing-account="$BILLING_ACCOUNT" --display-name="BauGuardAI $PROJECT" --budget-amount="$BUDGET" \
    --filter-projects="projects/$PROJECT" --threshold-rule=percent=0.5 --threshold-rule=percent=1.0 >/dev/null 2>&1 ||
    note "The cost warning could not be created. Set it at https://console.cloud.google.com/billing/budgets"
fi

step "Checks"
RESULT=0
node scripts/check-launch.mjs "$URL" || RESULT=1
note "Sending a sample document to the real Gemini. This can take a minute."
npm ci --silent --no-audit --no-fund && GEMINI_API_KEY=$(<"$WORK/gemini") node scripts/check-ai.mjs || RESULT=1

step "Your app: $URL"
[[ $RESULT == 0 ]] || stop "the app is online, but a check above failed"
note "Next: register there with your own email and check a real document."
