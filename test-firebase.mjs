import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import fs from "fs";

const config = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
console.log("Config apiKey:", config.apiKey);
try {
  const app = initializeApp(config);
  const auth = getAuth(app);
  console.log("Firebase initialized successfully");
} catch (err) {
  console.error("Error initializing:", err);
}
