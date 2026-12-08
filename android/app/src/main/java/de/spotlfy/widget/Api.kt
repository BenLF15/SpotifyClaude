package de.spotlfy.widget

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class ApiException(val code: String) : Exception(code)

/** Spricht nur mit den Widget-Endpunkten von Spotlfy (/api/widget/…), angemeldet per Geräte-Schlüssel. */
object Api {
    private fun call(server: String, token: String, path: String, method: String): JSONObject {
        try {
            val c = URL(server.trimEnd('/') + path).openConnection() as HttpURLConnection
            c.requestMethod = method
            c.connectTimeout = 8000
            c.readTimeout = 10000
            c.useCaches = false
            c.setRequestProperty("Authorization", "Bearer $token")
            c.setRequestProperty("Accept", "application/json")
            if (method == "POST") {
                c.doOutput = true
                c.setFixedLengthStreamingMode(0)
            }
            try {
                val status = c.responseCode
                val stream = if (status in 200..299) c.inputStream else c.errorStream
                val body = stream?.bufferedReader()?.use { it.readText() } ?: ""
                val json = runCatching { JSONObject(body) }.getOrDefault(JSONObject())
                if (status in 200..299) return json
                throw ApiException(codeFor(status, json.optString("key")))
            } finally {
                c.disconnect()
            }
        } catch (e: ApiException) {
            throw e
        } catch (e: IOException) {
            throw ApiException("offline")
        } catch (e: RuntimeException) {
            throw ApiException("failed")
        }
    }

    private fun codeFor(status: Int, key: String): String = when {
        status == 401 || key == "widgetUnpaired" -> "unpaired"
        key == "needsReauth" || key == "notConnected" -> "reauth"
        key == "playerPremium" -> "premium"
        key == "playerNoDevice" || status == 404 -> "nodevice"
        key == "playerBusy" || status == 429 -> "busy"
        else -> "failed"
    }

    private fun creds(store: Store): Pair<String, String> {
        val s = store.server ?: throw ApiException("unpaired")
        val t = store.token ?: throw ApiException("unpaired")
        return s to t
    }

    suspend fun now(store: Store, fresh: Boolean): NowState = withContext(Dispatchers.IO) {
        val (s, t) = creds(store)
        val o = call(s, t, "/api/widget/now" + if (fresh) "?fresh=1" else "", "GET")
        NowState.parse(o, System.currentTimeMillis())
    }

    /** action: next | previous | play | pause */
    suspend fun control(store: Store, action: String) = withContext(Dispatchers.IO) {
        val (s, t) = creds(store)
        call(s, t, "/api/widget/player/$action", "POST")
    }

    /** Beim Koppeln: Server und Code prüfen, bevor sie gespeichert werden. */
    suspend fun test(server: String, token: String): NowState = withContext(Dispatchers.IO) {
        NowState.parse(call(server, token, "/api/widget/now", "GET"), System.currentTimeMillis())
    }
}
