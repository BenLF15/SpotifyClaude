package de.spotlfy.widget

import android.content.Context
import org.json.JSONObject

data class Track(
    val id: String,
    val name: String,
    val artists: String,
    val image: String?,
    val durationMs: Long = 0,
) {
    fun toJson(): JSONObject = JSONObject()
        .put("id", id).put("name", name).put("artists", artists)
        .put("image", image ?: JSONObject.NULL).put("duration_ms", durationMs)

    companion object {
        fun from(o: JSONObject?, durationMs: Long? = null): Track? {
            if (o == null) return null
            val id = o.optString("id").takeIf { it.isNotBlank() } ?: return null
            return Track(
                id = id,
                name = o.optString("name"),
                artists = o.optString("artists"),
                image = if (o.isNull("image")) null else o.optString("image").takeIf { it.isNotBlank() },
                durationMs = durationMs ?: o.optLong("duration_ms"),
            )
        }
    }
}

/** Wiedergabestand; [progressMs] galt zum Zeitpunkt [at] (Uhr des Geräts). */
data class NowState(
    val playing: Boolean,
    val isPlaying: Boolean,
    val progressMs: Long,
    val durationMs: Long,
    val track: Track?,
    val next: Track?,
    val at: Long,
    val needsReauth: Boolean = false,
) {
    fun progressNow(now: Long = System.currentTimeMillis()): Long =
        if (playing && isPlaying) minOf(durationMs, progressMs + (now - at)) else progressMs

    fun toJson(): String = JSONObject()
        .put("playing", playing).put("is_playing", isPlaying)
        .put("progress_ms", progressMs).put("duration_ms", durationMs)
        .put("track", track?.toJson() ?: JSONObject.NULL)
        .put("next", next?.toJson() ?: JSONObject.NULL)
        .put("at", at).put("needsReauth", needsReauth)
        .toString()

    companion object {
        fun parse(o: JSONObject, at: Long): NowState = NowState(
            playing = o.optBoolean("playing"),
            isPlaying = o.optBoolean("is_playing"),
            progressMs = o.optLong("progress_ms"),
            durationMs = o.optLong("duration_ms"),
            track = Track.from(o.optJSONObject("track"), o.optLong("duration_ms")),
            next = Track.from(o.optJSONObject("next")),
            at = at,
            needsReauth = o.optBoolean("needsReauth"),
        )

        fun fromJson(s: String): NowState {
            val o = JSONObject(s)
            return parse(o, o.optLong("at"))
        }
    }
}

/** Ein Befehl läuft noch: alte Stände von Spotify in diesem Zeitfenster ignorieren. */
data class Pending(val from: String?, val want: Boolean?, val until: Long)

class Store(context: Context) {
    private val p = context.applicationContext.getSharedPreferences("spotlfy", Context.MODE_PRIVATE)

    var server: String?
        get() = p.getString("server", null)
        set(v) = p.edit().putString("server", v).apply()
    var token: String?
        get() = p.getString("token", null)
        set(v) = p.edit().putString("token", v).apply()
    val paired: Boolean get() = !server.isNullOrBlank() && !token.isNullOrBlank()

    var state: NowState?
        get() = p.getString("state", null)?.let { runCatching { NowState.fromJson(it) }.getOrNull() }
        set(v) = p.edit().putString("state", v?.toJson()).apply()

    /** Fehlercode: unpaired, reauth, premium, nodevice, busy, failed, offline */
    var error: String?
        get() = p.getString("error", null)
        set(v) = p.edit().putString("error", v).apply()

    var pending: Pending?
        get() {
            val until = p.getLong("pUntil", 0)
            if (until < System.currentTimeMillis()) return null
            val want = if (p.contains("pWant")) p.getBoolean("pWant", false) else null
            return Pending(p.getString("pFrom", null), want, until)
        }
        set(v) {
            val e = p.edit().remove("pFrom").remove("pWant").putLong("pUntil", v?.until ?: 0)
            if (v?.from != null) e.putString("pFrom", v.from)
            if (v?.want != null) e.putBoolean("pWant", v.want)
            e.apply()
        }

    fun clear() = p.edit().clear().apply()
}
