const { initializeApp } = require("firebase/app");
const { getAuth, signInWithEmailAndPassword } = require("firebase/auth");
const config = require("./firebase-applet-config.json");
console.log(config);
try {
  const app = initializeApp(config);
  const auth = getAuth(app);
  console.log("Firebase initialized successfully");
} catch (err) {
  console.error("Error initializing:", err);
}
