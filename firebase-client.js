import {
  firebaseConfig,
  firebaseIsConfigured,
  playSubscriptionProductIds
} from "./firebase-config.js";

const FIREBASE_SDK_VERSION = "13.4.0";
const FIREBASE_CDN = "https://www.gstatic.com/firebasejs/" + FIREBASE_SDK_VERSION + "/";
const FUNCTIONS_REGION = "europe-west1";

function emit(name, detail) {
  try {
    globalThis.dispatchEvent(new CustomEvent(name, { detail }));
  } catch (_) {
    // Older WebViews may not support CustomEvent constructors in workers.
  }
}

function readableError(error) {
  const code = error && error.code ? String(error.code) : "";
  const message = error && error.message ? String(error.message) : "Unknown error";
  return { code, message: message.replace(/^Firebase:\s*/i, "") };
}

let singleton;

export async function createAethoriaCloud() {
  if (singleton) return singleton;

  if (!firebaseIsConfigured) {
    singleton = {
      enabled: false,
      user: null,
      ready: false,
      error: "Firebase is not configured yet. Edit firebase-config.js with your Firebase Web App settings.",
      onAuthStateChanged: () => () => {},
      signUp: async () => { throw new Error("Firebase is not configured."); },
      signIn: async () => { throw new Error("Firebase is not configured."); },
      signOut: async () => { throw new Error("Firebase is not configured."); },
      deleteAccount: async () => { throw new Error("Firebase is not configured."); },
      sendPasswordReset: async () => { throw new Error("Firebase is not configured."); },
      saveGame: async () => { throw new Error("Firebase is not configured."); },
      loadGame: async () => { throw new Error("Firebase is not configured."); },
      deleteGame: async () => { throw new Error("Firebase is not configured."); },
      verifyPurchase: async () => { throw new Error("Firebase is not configured."); },
      getPremiumAccess: async () => ({ premium: false, active: false }),
      buySubscription: async () => { throw new Error("Firebase is not configured."); },
      queryProducts: () => false
    };
    globalThis.AethoriaCloud = singleton;
    return singleton;
  }

  try {
    const [appSdk, authSdk, functionsSdk] = await Promise.all([
      import(FIREBASE_CDN + "firebase-app.js"),
      import(FIREBASE_CDN + "firebase-auth.js"),
      import(FIREBASE_CDN + "firebase-functions.js")
    ]);

    const app = appSdk.getApps().length
      ? appSdk.getApp()
      : appSdk.initializeApp(firebaseConfig);

    const auth = authSdk.getAuth(app);
    await authSdk.setPersistence(auth, authSdk.browserLocalPersistence);

    const functions = functionsSdk.getFunctions(app, FUNCTIONS_REGION);
    const call = (name) => functionsSdk.httpsCallable(functions, name);

    const api = {
      enabled: true,
      ready: true,
      app,
      auth,
      get user() { return auth.currentUser; },

      onAuthStateChanged(callback) {
        return authSdk.onAuthStateChanged(auth, callback);
      },

      async signUp(email, password) {
        const credential = await authSdk.createUserWithEmailAndPassword(
          auth, String(email || "").trim(), String(password || "")
        );
        emit("aethoria:auth", { signedIn: true, uid: credential.user.uid, email: credential.user.email });
        return credential.user;
      },

      async signIn(email, password) {
        const credential = await authSdk.signInWithEmailAndPassword(
          auth, String(email || "").trim(), String(password || "")
        );
        emit("aethoria:auth", { signedIn: true, uid: credential.user.uid, email: credential.user.email });
        return credential.user;
      },

      async signOut() {
        await authSdk.signOut(auth);
        emit("aethoria:auth", { signedIn: false });
      },

      async sendPasswordReset(email) {
        await authSdk.sendPasswordResetEmail(auth, String(email || "").trim());
      },

      async deleteAccount() {
        if (!auth.currentUser) throw new Error("Sign in before deleting your Aethoria account.");
        const response = await call("deleteAethoriaAccount")({});
        await authSdk.signOut(auth);
        emit("aethoria:auth", { signedIn: false });
        return response.data;
      },

      async saveGame(slotId, saveData) {
        if (!auth.currentUser) throw new Error("Sign in before saving to the cloud.");
        const response = await call("saveCloudGame")({
          slotId: slotId || "main",
          saveData
        });
        return response.data;
      },

      async loadGame(slotId) {
        if (!auth.currentUser) throw new Error("Sign in before loading a cloud save.");
        const response = await call("loadCloudGame")({ slotId: slotId || "main" });
        return response.data;
      },

      async deleteGame(slotId) {
        if (!auth.currentUser) throw new Error("Sign in before deleting a cloud save.");
        const response = await call("deleteCloudGame")({ slotId: slotId || "main" });
        return response.data;
      },

      async verifyPurchase(purchaseToken, productId) {
        if (!auth.currentUser) throw new Error("Sign in before verifying a purchase.");
        const response = await call("verifyPlaySubscription")({
          purchaseToken,
          productId
        });
        return response.data;
      },

      async getPremiumAccess() {
        if (!auth.currentUser) return { premium: false, active: false };
        const response = await call("getPremiumAccess")({});
        return response.data;
      },

      queryProducts() {
        const bridge = globalThis.AethoriaPlayBilling;
        if (!bridge || typeof bridge.querySubscriptions !== "function") return false;
        bridge.querySubscriptions(JSON.stringify(playSubscriptionProductIds));
        return true;
      },

      async buySubscription(productId, basePlanId = "", offerToken = "") {
        if (!auth.currentUser) throw new Error("Create an Aethoria account or sign in before subscribing.");
        const bridge = globalThis.AethoriaPlayBilling;
        if (!bridge || typeof bridge.purchaseSubscription !== "function") {
          throw new Error("Google Play Billing is not connected. This button works inside the Android app after the native billing bridge is installed.");
        }
        bridge.purchaseSubscription(
          String(productId),
          auth.currentUser.uid,
          String(basePlanId || ""),
          String(offerToken || "")
        );
      }
    };

    // Native Android Billing sends purchased tokens here. A token is never trusted
    // until verifyPlaySubscription has checked it directly with Google Play.
    globalThis.AethoriaBilling = {
      onProducts(products) {
        emit("aethoria:billing-products", Array.isArray(products) ? products : []);
      },

      async onPurchase(purchase) {
        if (!purchase || purchase.purchaseState !== "PURCHASED" ||
            typeof purchase.purchaseToken !== "string" ||
            typeof purchase.productId !== "string") {
          emit("aethoria:billing-purchase", {
            ok: false,
            message: "The purchase is pending or incomplete. Premium is not active yet."
          });
          return;
        }

        try {
          const result = await api.verifyPurchase(purchase.purchaseToken, purchase.productId);
          emit("aethoria:billing-purchase", { ok: true, result });
        } catch (error) {
          emit("aethoria:billing-purchase", { ok: false, error: readableError(error) });
        }
      },

      onError(message) {
        emit("aethoria:billing-error", { message: String(message || "Google Play Billing error") });
      }
    };

    authSdk.onAuthStateChanged(auth, (user) => {
      emit("aethoria:auth", {
        signedIn: !!user,
        uid: user ? user.uid : null,
        email: user ? user.email : null
      });
      if (user && globalThis.AethoriaPlayBilling &&
          typeof globalThis.AethoriaPlayBilling.queryOwnedSubscriptions === "function") {
        globalThis.AethoriaPlayBilling.queryOwnedSubscriptions();
      }
    });

    globalThis.AethoriaCloud = api;
    singleton = api;
    return api;
  } catch (error) {
    const details = readableError(error);
    emit("aethoria:cloud-error", details);
    singleton = {
      enabled: false,
      ready: false,
      user: null,
      error: details.message,
      onAuthStateChanged: () => () => {},
      signUp: async () => { throw error; },
      signIn: async () => { throw error; },
      signOut: async () => { throw error; },
      deleteAccount: async () => { throw error; },
      sendPasswordReset: async () => { throw error; },
      saveGame: async () => { throw error; },
      loadGame: async () => { throw error; },
      deleteGame: async () => { throw error; },
      verifyPurchase: async () => { throw error; },
      getPremiumAccess: async () => ({ premium: false, active: false }),
      buySubscription: async () => { throw error; },
      queryProducts: () => false
    };
    globalThis.AethoriaCloud = singleton;
    return singleton;
  }
}
