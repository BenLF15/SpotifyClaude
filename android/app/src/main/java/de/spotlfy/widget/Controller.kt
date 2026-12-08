package de.spotlfy.widget

import android.content.Context
import kotlinx.coroutines.delay

/**
 * ⏮ ⏯ ⏭: Das Widget schaltet sofort um (nächster Song ist vorgeladen, Pause/Play sofort), der Befehl an
 * Spotify läuft direkt danach; kurz darauf wird der echte Stand geholt. Schlägt der Befehl fehl, kommt der
 * alte Stand zurück und ein Hinweis erscheint.
 */
object Controller {
    suspend fun handle(context: Context, action: String) {
        val store = Store(context)
        if (!store.paired) return
        val before = store.state
        val now = System.currentTimeMillis()
        var command = action
        val track = before?.track
        if (before != null && track != null) {
            when (action) {
                "toggle" -> {
                    command = if (before.isPlaying) "pause" else "play"
                    store.state = before.copy(isPlaying = !before.isPlaying, progressMs = before.progressNow(now), at = now)
                    store.pending = Pending(null, !before.isPlaying, now + 4000)
                }
                "next" -> {
                    val nx = before.next
                    if (nx != null) {
                        Covers.promote(context, nx.id)
                        store.state = NowState(true, true, 0, nx.durationMs, nx, null, now)
                    }
                    store.pending = Pending(track.id, null, now + 6000)
                }
                "previous" -> {
                    // Wie Spotify: nach 3,5 s springt ⏮ an den Anfang des Songs
                    if (before.progressNow(now) > 3500) store.state = before.copy(progressMs = 0, at = now)
                    else store.pending = Pending(track.id, null, now + 6000)
                }
                else -> return
            }
        } else if (action == "toggle") {
            command = "play"
        } else if (action != "next" && action != "previous") {
            return
        }
        store.error = null
        Updater.renderAll(context)
        try {
            Api.control(store, command)
        } catch (e: ApiException) {
            store.pending = null
            store.state = before
            if (action == "next") Covers.clear(context, "cur")
            store.error = e.code
            Updater.renderAll(context)
            return
        }
        delay(800)
        Updater.fetch(context, true, tries = 4)
    }
}
