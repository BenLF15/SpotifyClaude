package de.spotlfy.widget

import android.content.Context
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.action.ActionCallback

val ACTION_KEY = ActionParameters.Key<String>("action")

/**
 * ⏮ ⏯ ⏭: Das Widget schaltet sofort um (nächster Song ist vorgeladen, Pause/Play sofort),
 * der Befehl an Spotify läuft danach; schlägt er fehl, kommt der alte Stand zurück.
 */
class ControlAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        val action = parameters[ACTION_KEY] ?: return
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
            }
        } else if (action == "toggle") {
            command = "play"
        }
        store.error = null
        SpotlfyWidget.refreshAll(context)
        try {
            Api.control(store, command)
            Updater.refreshSoon(context, 1200)
        } catch (e: ApiException) {
            store.pending = null
            store.state = before
            if (action == "next") Covers.clear(context, "cur")
            store.error = e.code
            SpotlfyWidget.refreshAll(context)
            Updater.refreshSoon(context, 0)
        }
    }
}

class RefreshAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        Updater.fetch(context, true)
    }
}
