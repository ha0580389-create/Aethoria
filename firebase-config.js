// Public Firebase Web App configuration.
// These values identify the Firebase project; they are not server credentials.
// Replace them with the config shown in Firebase Console > Project settings > Your apps.
export const firebaseConfig = Object.freeze({
  apiKey: "REPLACE_WITH_FIREBASE_WEB_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
  projectId: "REPLACE_WITH_PROJECT_ID",
  storageBucket: "REPLACE_WITH_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "REPLACE_WITH_SENDER_ID",
  appId: "REPLACE_WITH_WEB_APP_ID"
});

// Exact Subscription product ID(s) created in Google Play Console.
// The monthly/yearly choices may be base plans inside one subscription product.
export const playSubscriptionProductIds = Object.freeze([
  "aethoria_premium"
]);

export const firebaseIsConfigured =
  !!firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.startsWith("REPLACE_") &&
  !!firebaseConfig.projectId &&
  !firebaseConfig.projectId.startsWith("REPLACE_") &&
  !!firebaseConfig.appId &&
  !firebaseConfig.appId.startsWith("REPLACE_");
