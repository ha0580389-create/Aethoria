/*
 * Add this class to your Android app module and expose it to the trusted WebView
 * with: webView.addJavascriptInterface(AethoriaPlayBillingBridge(activity, webView),
 *                                      "AethoriaPlayBilling")
 *
 * Keep this bridge attached only while the WebView displays your own game.
 * Do not expose it to arbitrary websites or external frames.
 *
 * Requires com.android.billingclient:billing:9.1.0.
 * Firebase verification and acknowledgement happen on the server, not in this class.
 */

import android.app.Activity
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest

class AethoriaPlayBillingBridge(
    private val activity: Activity,
    private val webView: WebView
) : PurchasesUpdatedListener {

    private val billingClient: BillingClient = BillingClient.newBuilder(activity)
        .setListener(this)
        .enablePendingPurchases(
            PendingPurchasesParams.newBuilder()
                .enableOneTimeProducts()
                .build()
        )
        .enableAutoServiceReconnection()
        .build()

    private val pendingConnectionActions = mutableListOf<() -> Unit>()
    private var connecting = false
    private var destroyed = false

    private fun onMain(action: () -> Unit) {
        if (!destroyed) activity.runOnUiThread { if (!destroyed) action() }
    }

    private fun withConnection(action: () -> Unit) {
        onMain {
            if (billingClient.isReady) {
                action()
                return@onMain
            }

            pendingConnectionActions.add(action)
            if (connecting) return@onMain

            connecting = true
            billingClient.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    connecting = false
                    if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                        val queued = pendingConnectionActions.toList()
                        pendingConnectionActions.clear()
                        queued.forEach { it.invoke() }
                    } else {
                        pendingConnectionActions.clear()
                        reportError("Google Play connection failed: " + result.debugMessage)
                    }
                }

                override fun onBillingServiceDisconnected() {
                    connecting = false
                    // Billing 9 automatic reconnection retries on the next API call.
                }
            })
        }
    }

    /**
     * Called by firebase-client.js:
     * AethoriaPlayBilling.querySubscriptions(JSON.stringify(["aethoria_premium"]))
     */
    @JavascriptInterface
    fun querySubscriptions(productIdsJson: String) {
        val ids = try {
            val json = JSONArray(productIdsJson)
            (0 until json.length()).map { json.getString(it) }
                .filter { it.matches(Regex("[A-Za-z0-9._-]{3,100}")) }
                .distinct()
        } catch (_: Exception) {
            emptyList()
        }

        if (ids.isEmpty()) {
            reportError("No valid subscription product IDs were configured.")
            return
        }

        withConnection { queryProductDetails(ids) { details ->
            val products = JSONArray()
            details.forEach { product ->
                val offers = product.subscriptionOfferDetails.orEmpty()
                offers.forEach { offer ->
                    val recurring = offer.pricingPhases.pricingPhaseList.lastOrNull()
                    val item = JSONObject()
                        .put("productId", product.productId)
                        .put("title", product.title)
                        .put("description", product.description)
                        .put("basePlanId", offer.basePlanId)
                        .put("offerId", offer.offerId ?: JSONObject.NULL)
                        .put("offerToken", offer.offerToken)
                        .put("formattedPrice", recurring?.formattedPrice ?: "")
                        .put("billingPeriod", recurring?.billingPeriod ?: "")
                    products.put(item)
                }
            }
            sendJs("onProducts", products.toString())
        } }
    }

    /**
     * The Firebase UID is hashed before it is sent to Google Play.
     * No email address or other personal information is sent as the obfuscated ID.
     */
    @JavascriptInterface
    fun purchaseSubscription(
        productId: String,
        firebaseUid: String,
        basePlanId: String,
        requestedOfferToken: String
    ) {
        if (!productId.matches(Regex("[A-Za-z0-9._-]{3,100}")) ||
            firebaseUid.isBlank() || firebaseUid.length > 256) {
            reportError("Subscription request is incomplete.")
            return
        }

        withConnection {
            // Query fresh ProductDetails immediately before launching the flow.
            queryProductDetails(listOf(productId)) { details ->
                val product = details.firstOrNull { it.productId == productId }
                if (product == null) {
                    reportError("This subscription is not available from Google Play.")
                    return@queryProductDetails
                }

                val offers = product.subscriptionOfferDetails.orEmpty()
                val offer = if (requestedOfferToken.isNotBlank()) {
                    offers.firstOrNull { it.offerToken == requestedOfferToken }
                } else {
                    offers.firstOrNull { it.basePlanId == basePlanId }
                }

                if (offer == null) {
                    reportError("This subscription offer is no longer available. Refresh the offers and try again.")
                    return@queryProductDetails
                }

                val accountHash = sha256("aethoria-account:" + firebaseUid)
                val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
                    .setProductDetails(product)
                    .setOfferToken(offer.offerToken)
                    .build()

                val flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(listOf(productParams))
                    .setObfuscatedAccountId(accountHash)
                    .build()

                val result = billingClient.launchBillingFlow(activity, flowParams)
                if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                    reportError("Google Play could not start the purchase: " + result.debugMessage)
                }
            }
        }
    }

    /**
     * Re-check existing purchases after sign-in/app launch. Every token goes through
     * server verification again before the game enables Premium.
     */
    @JavascriptInterface
    fun queryOwnedSubscriptions() {
        withConnection {
            val params = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.SUBS)
                .build()

            billingClient.queryPurchasesAsync(params) { result, purchases ->
                if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                    reportError("Could not restore subscriptions: " + result.debugMessage)
                    return@queryPurchasesAsync
                }
                purchases.forEach { sendPurchaseToWeb(it) }
            }
        }
    }

    private fun queryProductDetails(
        productIds: List<String>,
        callback: (List<ProductDetails>) -> Unit
    ) {
        val products = productIds.map { id ->
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(id)
                .setProductType(BillingClient.ProductType.SUBS)
                .build()
        }

        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(products)
            .build()

        billingClient.queryProductDetailsAsync(params) { result, queryResult ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                reportError("Could not load subscription products: " + result.debugMessage)
                callback(emptyList())
                return@queryProductDetailsAsync
            }
            callback(queryResult.productDetailsList)
        }
    }

    override fun onPurchasesUpdated(
        billingResult: BillingResult,
        purchases: List<Purchase>?
    ) {
        when (billingResult.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                purchases.orEmpty().forEach { sendPurchaseToWeb(it) }
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                sendJs("onError", JSONObject.quote("Purchase cancelled.").toString())
            }
            else -> reportError(
                "Google Play purchase error (" + billingResult.responseCode + "): " +
                    billingResult.debugMessage
            )
        }
    }

    private fun sendPurchaseToWeb(purchase: Purchase) {
        val productId = purchase.products.firstOrNull() ?: return
        val state = when (purchase.purchaseState) {
            Purchase.PurchaseState.PURCHASED -> "PURCHASED"
            Purchase.PurchaseState.PENDING -> "PENDING"
            else -> "UNSPECIFIED"
        }

        val payload = JSONObject()
            .put("productId", productId)
            .put("purchaseToken", purchase.purchaseToken)
            .put("purchaseState", state)
            .put("orderId", purchase.orderId ?: JSONObject.NULL)

        sendJs("onPurchase", payload.toString())
    }

    private fun reportError(message: String) {
        sendJs("onError", JSONObject.quote(message).toString())
    }

    private fun sendJs(method: String, jsonArgument: String) {
        onMain {
            // jsonArgument is generated by org.json, not interpolated user text.
            webView.evaluateJavascript(
                "window.AethoriaBilling && window.AethoriaBilling.$method($jsonArgument);",
                null
            )
        }
    }

    private fun sha256(value: String): String {
        val bytes = MessageDigest.getInstance("SHA-256")
            .digest(value.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }

    fun release() {
        destroyed = true
        pendingConnectionActions.clear()
        if (billingClient.isReady) billingClient.endConnection()
    }
}
