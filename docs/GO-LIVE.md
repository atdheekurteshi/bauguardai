# Go-live guide

BauGuardAI (RiskBau in the interface) runs as one container on Google Cloud Run. Firebase provides sign-in, Firestore keeps the daily AI limits, and Gemini does the analysis. Without the Firebase settings the app stays a local demo and every AI route is closed.

## 1. Create the project

1. Create a Google Cloud project with billing at https://console.firebase.google.com and add a **Web app** to it. Note the project ID and the web API key.
2. In **Authentication > Sign-in method**, turn on **Email/Password**.
3. In **Authentication > Settings**, keep email enumeration protection on and set a password policy of at least 10 characters.
4. In **Authentication > Templates**, set the language to German and the sender name.
5. Create a Gemini API key at https://aistudio.google.com/apikey in the same billed project. Check Google's current terms for paid use: customer contracts should not go through a free tier.
6. Set a budget alert in **Billing > Budgets & alerts**.

## 2. Prepare the services

```bash
export PROJECT=your-project-id REGION=europe-west3
gcloud config set project $PROJECT
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com firestore.googleapis.com secretmanager.googleapis.com identitytoolkit.googleapis.com
gcloud firestore databases create --location=eur3
npx firebase-tools deploy --only firestore --project $PROJECT   # closes browser access, sets counter expiry

gcloud iam service-accounts create bauguardai
export SA=bauguardai@$PROJECT.iam.gserviceaccount.com
gcloud projects add-iam-policy-binding $PROJECT --member=serviceAccount:$SA --role=roles/datastore.user
gcloud projects add-iam-policy-binding $PROJECT --member=serviceAccount:$SA --role=roles/firebaseauth.viewer

read -rs GEMINI && printf %s "$GEMINI" | gcloud secrets create gemini-api-key --data-file=- && unset GEMINI
gcloud secrets add-iam-policy-binding gemini-api-key --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor
```

## 3. Deploy

Write the settings from `.env.example`, without `GEMINI_API_KEY`, to `env.yaml` outside the repository, one `NAME: "value"` per line. Set `BAUGUARD_AI_ENABLED: "true"`. The four required operator values are the name, address, email and business purpose. Fill in the others where they apply to your company.

```bash
gcloud run deploy bauguardai --source . --region $REGION --allow-unauthenticated \
  --service-account $SA --env-vars-file ../env.yaml \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest \
  --memory 1Gi --timeout 120 --concurrency 20 --max-instances 3
```

Each upload can be about 20 MB in memory, which is why concurrency is limited.

## 4. Check before telling anyone

```bash
npm run check:launch -- https://your-address
```

Every line must say `OK`. Then, by hand:

- Register with a real address, confirm the email and run one analysis of a real, anonymised PDF. The automatic tests replace Gemini, so this is the first proof that the real AI answers correctly.
- Have a construction professional review several results.
- Have a lawyer review `/impressum`, `/datenschutz` and the wording around AI results, and accept Google's data processing terms.
- Map your domain in Cloud Run. Then restrict the web API key to that domain and to the Identity Toolkit and Token Service APIs.

## 5. Run it

- **Errors:** `gcloud run services logs read bauguardai --region $REGION`. AI failures appear as `ai_provider_failed` with the provider status and no document content.
- **Uptime:** point a Cloud Monitoring uptime check at `/health`.
- **Stop AI spending at once:** `gcloud run services update bauguardai --region $REGION --update-env-vars BAUGUARD_AI_ENABLED=false`
- **Roll back:** `gcloud run revisions list --service bauguardai --region $REGION`, then `gcloud run services update-traffic bauguardai --region $REGION --to-revisions REVISION=100`

## Known limits

- Reports are stored only in the browser where they were created.
- Everyone has the same free daily limit. Paid plans are shown as not yet available because there is no payment provider.
- Accounts can be created by anyone. The global daily limit caps the cost.
