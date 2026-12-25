# Go-live guide

BauGuardAI (RiskBau in the interface) runs as one container on Google Cloud Run. Firebase provides sign-in, Firestore keeps the daily AI limits, and Gemini does the analysis. One command sets all of it up.

## Before you start

- A Google account and an open [billing account](https://console.cloud.google.com/billing). Google bills hosting and AI use.
- Your company name, address, contact email and business purpose. They are published in the Impressum.

## 1. Run the setup

Open [Google Cloud Shell](https://shell.cloud.google.com/?show=terminal). It works in a phone browser too. Paste this line and press Enter:

```bash
[ -d bauguardai ] || git clone https://github.com/atdheekurteshi/bauguardai && git -C bauguardai pull && bash bauguardai/scripts/go-live.sh
```

It asks for the details above and shows a summary. Nothing in Google Cloud changes until you type `yes`. Then it takes roughly ten minutes to:

1. create the project if needed, and link billing
2. turn on email sign-in with confirmed addresses, in German
3. create the database for the daily limits and close it to browsers
4. create the Gemini key and store it in Secret Manager
5. build the app and put it online in an EU region
6. set a cost warning, check the live address, and send a sample tender to the real Gemini

It ends with your address. If a step fails, it says what to do. Fix that and run the same line again. Finished steps are kept.

Google may ask you to accept the Firebase terms once. The script waits and gives you the link.

## 2. Before you invite customers

- Register with your own email, confirm it, and check a real, anonymised PDF.
- Have a construction professional review several results.
- Have a lawyer review `/impressum`, `/datenschutz` and the wording around AI results.
- Accept Google's data processing terms in the Cloud console, and check in [AI Studio](https://aistudio.google.com) that the project is on the paid Gemini tier. Customer contracts should not go through a free tier.
- Map your own domain in Cloud Run if you want one.

## 3. Later

Use these in Cloud Shell. Set the project first with `gcloud config set project YOUR-PROJECT-ID`.

- **Update the app, a limit or your company details:** run the setup line again. This also turns AI back on.
- **Stop AI spending at once:** `gcloud run services update bauguardai --region europe-west3 --update-env-vars BAUGUARD_AI_ENABLED=false`
- **See errors:** `gcloud run services logs read bauguardai --region europe-west3`. AI failures appear as `ai_provider_failed` with the provider status and no document content.
- **Replace the Gemini key:** `gcloud secrets versions add gemini-api-key --data-file=-`, paste the key, press Ctrl+D twice, then run the setup line again.
- **Go back to an earlier version:** `gcloud run revisions list --service bauguardai --region europe-west3`, then `gcloud run services update-traffic bauguardai --region europe-west3 --to-revisions REVISION=100`
- **Check a live address:** `npm run check:launch -- https://your-address`

## Known limits

- Reports are stored only in the browser where they were created.
- Everyone has the same free daily limit. Paid plans are shown as not yet available because there is no payment provider.
- Anyone can create an account. The total daily limit caps AI use, and the cost warning is an alert, not a cap.
