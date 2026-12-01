"use strict";

const crypto = require("node:crypto");
const { google } = require("googleapis");
const admin = require("firebase-admin");
const { defineString } = require("firebase-functions/params");
const { setGlobalOptions } = require("firebase-functions/v2");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onMessagePublished } = require("firebase-functions/v2/pubsub");
const logger = require("firebase-functions/logger");

admin.initializeApp();
setGlobalOptions({ region: "europe-west1", maxInstances: 4 });

const db = admin.firestore();
const PLAY_PACKAGE_NAME = defineString("PLAY_PACKAGE_NAME");
const PLAY_SUBSCRIPTION_PRODUCT_IDS = defineString("PLAY_SUBSCRIPTION_PRODUCT_IDS");

const MAX_CLOUD_SAVE_BYTES = 700 * 1024;
const PREMIUM_DOC = "premium";
const PLAY_TOPIC = "play-subscription-events";
let publisherPromise;

function requireUser(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError("unauthenticated", "Sign in to your Aethoria account first.");
  }
  return request.auth.uid;
}

function getPackageName() {
  const value = String(PLAY_PACKAGE_NAME.value() || "").trim();
  if (!/^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(value)) {
    throw new HttpsError("failed-precondition", "Set PLAY_PACKAGE_NAME to the exact Android application ID.");
  }
  return value;
}

function getAllowedProductIds() {
  const raw = String(PLAY_SUBSCRIPTION_PRODUCT_IDS.value() || "");
  const ids = raw.split(",").map((value) => value.trim()).filter(Boolean);
  if (!ids.length || ids.some((value) => !/^[A-Za-z0-9._-]{3,100}$/.test(value))) {
    throw new HttpsError("failed-precondition", "Set PLAY_SUBSCRIPTION_PRODUCT_IDS to valid Play Console subscription product IDs.");
  }
  return new Set(ids);
}

function hashPurchaseToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Must match android-integration/AethoriaPlayBillingBridge.kt exactly.
// It is an irreversible identifier, not an email address or other personal information.
function obfuscatedAccountId(uid) {
  return crypto.createHash("sha256").update("aethoria-account:" + uid).digest("hex");
}

async function getPublisher() {
  if (!publisherPromise) {
    publisherPromise = (async () => {
      const auth = new google.auth.GoogleAuth({
        scopes: ["https://www.googleapis.com/auth/androidpublisher"]
      });
      const authClient = await auth.getClient();
      return google.androidpublisher({ version: "v3", auth: authClient });
    })();
  }
  return publisherPromise;
}

function parseSubscriptionState(purchase, productId) {
  const lineItems = Array.isArray(purchase.lineItems) ? purchase.lineItems : [];
  const matching = lineItems.filter((item) => item && item.productId === productId);
  if (!matching.length) {
    throw new HttpsError("permission-denied", "The token does not contain the expected subscription product.");
  }

  const expiryMs = matching.reduce((latest, item) => {
    const value = Date.parse(item.expiryTime || "");
    return Number.isFinite(value) ? Math.max(latest, value) : latest;
  }, 0);

  const state = String(purchase.subscriptionState || "SUBSCRIPTION_STATE_UNSPECIFIED");
  const stateAllowsAccess = [
    "SUBSCRIPTION_STATE_ACTIVE",
    "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
    "SUBSCRIPTION_STATE_CANCELED"
  ].includes(state);
  const active = stateAllowsAccess && expiryMs > Date.now();

  return {
    active,
    state,
    expiryMs,
    productId,
    latestOrderId: matching.map((item) => item.latestSuccessfulOrderId).filter(Boolean).sort().pop() || null,
    autoRenewEnabled: matching.some((item) => item.autoRenewingPlan && item.autoRenewingPlan.autoRenewEnabled === true)
  };
}

async function fetchPlaySubscription(purchaseToken, productId) {
  const publisher = await getPublisher();
  const response = await publisher.purchases.subscriptionsv2.get({
    packageName: getPackageName(),
    token: purchaseToken
  });
  const purchase = response.data || {};
  const status = parseSubscriptionState(purchase, productId);
  return { purchase, status };
}

function cleanCloudSlotId(value) {
  const slotId = String(value || "main");
  if (!/^(main|slot[1-5])$/.test(slotId)) {
    throw new HttpsError("invalid-argument", "Cloud slot must be main or slot1 through slot5.");
  }
  return slotId;
}

/**
 * Saves a player-controlled, single-player game snapshot to the signed-in user's cloud.
 * This data is a convenience backup only; it is not trusted for competitive rankings,
 * paid currency, subscription access, or any other server-authoritative value.
 */
exports.saveCloudGame = onCall(async (request) => {
  const uid = requireUser(request);
  const slotId = cleanCloudSlotId(request.data && request.data.slotId);
  const saveData = request.data && request.data.saveData;

  if (!saveData || typeof saveData !== "object" || Array.isArray(saveData)) {
    throw new HttpsError("invalid-argument", "A valid game save object is required.");
  }

  let serialized;
  try {
    serialized = JSON.stringify(saveData);
  } catch (error) {
    throw new HttpsError("invalid-argument", "The game save cannot be serialized.");
  }

  const sizeBytes = Buffer.byteLength(serialized, "utf8");
  if (sizeBytes > MAX_CLOUD_SAVE_BYTES) {
    throw new HttpsError("resource-exhausted", "The cloud save is too large. Reduce the map size or save data.");
  }

  const ref = db.collection("users").doc(uid).collection("cloudSaves").doc(slotId);
  await ref.set({
    schema: 1,
    saveData,
    sizeBytes,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  return { ok: true, slotId, sizeBytes };
});

exports.loadCloudGame = onCall(async (request) => {
  const uid = requireUser(request);
  const slotId = cleanCloudSlotId(request.data && request.data.slotId);
  const ref = db.collection("users").doc(uid).collection("cloudSaves").doc(slotId);
  const snap = await ref.get();

  if (!snap.exists) {
    return { ok: false, missing: true, slotId };
  }

  const record = snap.data() || {};
  if (record.schema !== 1 || !record.saveData || typeof record.saveData !== "object") {
    throw new HttpsError("data-loss", "The cloud save is damaged or uses an unsupported format.");
  }

  return {
    ok: true,
    slotId,
    saveData: record.saveData,
    sizeBytes: record.sizeBytes || 0,
    updatedAt: record.updatedAt ? record.updatedAt.toMillis() : null
  };
});

exports.deleteCloudGame = onCall(async (request) => {
  const uid = requireUser(request);
  const slotId = cleanCloudSlotId(request.data && request.data.slotId);
  await db.collection("users").doc(uid).collection("cloudSaves").doc(slotId).delete();
  return { ok: true, slotId };
});

/**
 * Verifies the token with Google Play before granting Premium.
 * A client-supplied "purchased" flag is never trusted.
 */
exports.verifyPlaySubscription = onCall(async (request) => {
  const uid = requireUser(request);
  const data = request.data || {};
  const purchaseToken = typeof data.purchaseToken === "string" ? data.purchaseToken.trim() : "";
  const productId = typeof data.productId === "string" ? data.productId.trim() : "";

  if (purchaseToken.length < 20 || purchaseToken.length > 4096 || /\s/.test(purchaseToken)) {
    throw new HttpsError("invalid-argument", "A valid Google Play purchase token is required.");
  }

  const allowedProductIds = getAllowedProductIds();
  if (!allowedProductIds.has(productId)) {
    throw new HttpsError("permission-denied", "This subscription product is not configured for this game.");
  }

  let result;
  try {
    result = await fetchPlaySubscription(purchaseToken, productId);
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    logger.error("Google Play subscription verification failed", {
      code: error && error.code,
      message: error && error.message
    });
    throw new HttpsError("unavailable", "Google Play could not verify this purchase. Please try again.");
  }

  const { purchase, status } = result;
  const externalId = purchase.externalAccountIdentifiers &&
    purchase.externalAccountIdentifiers.obfuscatedExternalAccountId;
  if (!externalId || externalId !== obfuscatedAccountId(uid)) {
    throw new HttpsError("permission-denied", "This purchase is not linked to the signed-in Aethoria account.");
  }

  if (status.state === "SUBSCRIPTION_STATE_PENDING" ||
      status.state === "SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED") {
    throw new HttpsError("failed-precondition", "The payment is still pending. Premium is not active yet.");
  }

  if (!status.active) {
    throw new HttpsError("failed-precondition", "Google Play reports that this subscription is not currently active.");
  }

  // Acknowledge only after Google has confirmed the paid subscription.
  if (purchase.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED") {
    try {
      const publisher = await getPublisher();
      await publisher.purchases.subscriptions.acknowledge({
        packageName: getPackageName(),
        subscriptionId: productId,
        token: purchaseToken,
        requestBody: {}
      });
    } catch (error) {
      logger.error("Could not acknowledge Google Play subscription", {
        code: error && error.code,
        message: error && error.message
      });
      throw new HttpsError("unavailable", "The purchase was verified, but Google Play acknowledgement failed. Please retry.");
    }
  }

  const tokenHash = hashPurchaseToken(purchaseToken);
  const tokenRef = db.collection("playPurchaseTokens").doc(tokenHash);
  const entitlementRef = db.collection("users").doc(uid).collection("entitlements").doc(PREMIUM_DOC);
  const linkedToken = typeof purchase.linkedPurchaseToken === "string" ? purchase.linkedPurchaseToken : "";
  const linkedRef = linkedToken
    ? db.collection("playPurchaseTokens").doc(hashPurchaseToken(linkedToken))
    : null;

  await db.runTransaction(async (transaction) => {
    const existingToken = await transaction.get(tokenRef);
    if (existingToken.exists && existingToken.data().uid !== uid) {
      throw new HttpsError("already-exists", "This Google Play purchase is already linked to another game account.");
    }

    if (linkedRef) {
      const linkedSnap = await transaction.get(linkedRef);
      if (linkedSnap.exists && linkedSnap.data().uid !== uid) {
        throw new HttpsError("already-exists", "The replaced subscription belongs to another game account.");
      }
    }

    transaction.set(tokenRef, {
      uid,
      productId,
      purchaseToken,
      active: status.active,
      state: status.state,
      expiryTime: admin.firestore.Timestamp.fromMillis(status.expiryMs),
      latestOrderId: status.latestOrderId,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    transaction.set(entitlementRef, {
      premium: true,
      active: true,
      productId,
      state: status.state,
      expiryTime: admin.firestore.Timestamp.fromMillis(status.expiryMs),
      currentTokenHash: tokenHash,
      autoRenewEnabled: status.autoRenewEnabled,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  });

  return {
    ok: true,
    premium: true,
    active: true,
    productId,
    subscriptionState: status.state,
    expiryTime: new Date(status.expiryMs).toISOString(),
    autoRenewEnabled: status.autoRenewEnabled
  };
});

/**
 * Permanently delete the signed-in Aethoria account and the user records created by this app.
 * Google Play subscriptions are external billing agreements: the player must separately manage
 * or cancel them in Google Play before deleting the game account if they want to stop renewal.
 */
exports.deleteAethoriaAccount = onCall(async (request) => {
  const uid = requireUser(request);
  const userRef = db.collection("users").doc(uid);

  const [saves, entitlements, purchaseTokens] = await Promise.all([
    userRef.collection("cloudSaves").get(),
    userRef.collection("entitlements").get(),
    db.collection("playPurchaseTokens").where("uid", "==", uid).get()
  ]);

  const docs = [
    ...saves.docs,
    ...entitlements.docs,
    ...purchaseTokens.docs
  ];

  // Firestore batches allow up to 500 writes; use a lower chunk size for headroom.
  for (let offset = 0; offset < docs.length; offset += 400) {
    const batch = db.batch();
    for (const doc of docs.slice(offset, offset + 400)) batch.delete(doc.ref);
    await batch.commit();
  }

  await userRef.delete();
  await admin.auth().deleteUser(uid);

  return { ok: true, deleted: true };
});

exports.getPremiumAccess = onCall(async (request) => {
  const uid = requireUser(request);
  const ref = db.collection("users").doc(uid).collection("entitlements").doc(PREMIUM_DOC);
  const snap = await ref.get();
  if (!snap.exists) return { premium: false, active: false };

  const data = snap.data() || {};
  const expiryMs = data.expiryTime && typeof data.expiryTime.toMillis === "function"
    ? data.expiryTime.toMillis()
    : 0;
  const active = data.active === true && expiryMs > Date.now();

  return {
    premium: active,
    active,
    productId: data.productId || null,
    subscriptionState: data.state || null,
    expiryTime: expiryMs ? new Date(expiryMs).toISOString() : null,
    autoRenewEnabled: data.autoRenewEnabled === true
  };
});

/**
 * Real-time Developer Notifications. The event only signals a change; this function
 * calls subscriptionsv2.get again and uses Google's response as the source of truth.
 */
exports.playSubscriptionRtdn = onMessagePublished(PLAY_TOPIC, async (event) => {
  const message = event.data && event.data.message ? event.data.message : {};
  let payload = message.json;

  if (!payload && message.data) {
    try {
      payload = JSON.parse(Buffer.from(message.data, "base64").toString("utf8"));
    } catch (error) {
      logger.error("Could not decode Play RTDN message", { messageId: message.messageId });
      throw error;
    }
  }

  if (!payload || payload.testNotification) {
    logger.info("Received Play test notification or empty notification.");
    return;
  }

  if (payload.packageName !== getPackageName()) {
    logger.warn("Ignoring RTDN for a different Android package.", {
      receivedPackage: payload.packageName
    });
    return;
  }

  const messageId = String(message.messageId || event.id || "");
  const processedRef = messageId
    ? db.collection("processedPlayNotifications").doc(hashPurchaseToken(messageId))
    : null;
  if (processedRef) {
    const alreadyProcessed = await processedRef.get();
    if (alreadyProcessed.exists) return;
  }

  const notification = payload.subscriptionNotification;
  if (!notification || !notification.purchaseToken) {
    logger.info("Ignoring non-subscription Play notification.");
    return;
  }

  const purchaseToken = notification.purchaseToken;
  const tokenHash = hashPurchaseToken(purchaseToken);
  const tokenRef = db.collection("playPurchaseTokens").doc(tokenHash);
  const tokenSnap = await tokenRef.get();

  if (!tokenSnap.exists) {
    // The purchase flow may still be waiting for the client to submit its token.
    // verifyPlaySubscription will fetch the latest state before granting access.
    logger.info("RTDN arrived before token was linked to an account.", {
      notificationType: notification.notificationType
    });
    return;
  }

  const tokenData = tokenSnap.data() || {};
  const uid = tokenData.uid;
  const productId = tokenData.productId;
  const userEntitlementRef = db.collection("users").doc(uid).collection("entitlements").doc(PREMIUM_DOC);

  let status;
  try {
    const fresh = await fetchPlaySubscription(purchaseToken, productId);
    status = fresh.status;
  } catch (error) {
    // A 404/410 means that Google no longer recognizes this token. Other API
    // errors are retried by Pub/Sub instead of incorrectly revoking a subscriber.
    const code = Number(error && (error.code || error.response && error.response.status));
    if (code !== 404 && code !== 410) throw error;
    status = {
      active: false,
      state: "SUBSCRIPTION_STATE_EXPIRED",
      expiryMs: 0,
      productId,
      latestOrderId: null,
      autoRenewEnabled: false
    };
  }

  await tokenRef.set({
    active: status.active,
    state: status.state,
    expiryTime: status.expiryMs > 0 ? admin.firestore.Timestamp.fromMillis(status.expiryMs) : null,
    latestOrderId: status.latestOrderId,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  await db.runTransaction(async (transaction) => {
    const entitlementSnap = await transaction.get(userEntitlementRef);
    if (!entitlementSnap.exists) return;
    const entitlement = entitlementSnap.data() || {};

    // An old token must not revoke a newer replacement subscription.
    if (entitlement.currentTokenHash !== tokenHash) return;

    transaction.set(userEntitlementRef, {
      premium: status.active,
      active: status.active,
      productId,
      state: status.state,
      expiryTime: status.expiryMs > 0 ? admin.firestore.Timestamp.fromMillis(status.expiryMs) : null,
      autoRenewEnabled: status.autoRenewEnabled,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  });

  if (processedRef) {
    await processedRef.set({
      processedAt: admin.firestore.FieldValue.serverTimestamp(),
      notificationType: notification.notificationType || null
    }, { merge: true });
  }
});
