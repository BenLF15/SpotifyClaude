package de.spotlfy.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.delay
import java.util.concurrent.TimeUnit

class RefreshWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        Updater.fetch(applicationContext, inputData.getBoolean("fresh", false))
        return Result.success()
    }
}

/**
 * Aktualisieren: alle 15 Minuten im Hintergrund, während Musik läuft zusätzlich kurz nach Songende
 * (höchstens alle 90 s) und nach jedem Tipp auf ⏮ ⏯ ⏭ (das läuft direkt im ControlReceiver).
 */
object Updater {
    private const val ONCE = "spotlfy-refresh"
    private const val PERIODIC = "spotlfy-periodic"
    private val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

    fun refreshSoon(ctx: Context, delayMs: Long, fresh: Boolean = true) {
        val req = OneTimeWorkRequestBuilder<RefreshWorker>()
            .setInitialDelay(delayMs, TimeUnit.MILLISECONDS)
            .setInputData(workDataOf("fresh" to fresh))
            .setConstraints(net)
            .build()
        WorkManager.getInstance(ctx).enqueueUniqueWork(ONCE, ExistingWorkPolicy.REPLACE, req)
    }

    fun ensurePeriodic(ctx: Context) {
        val req = PeriodicWorkRequestBuilder<RefreshWorker>(15, TimeUnit.MINUTES).setConstraints(net).build()
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.KEEP, req)
    }

    fun cancel(ctx: Context) {
        WorkManager.getInstance(ctx).cancelUniqueWork(ONCE)
        WorkManager.getInstance(ctx).cancelUniqueWork(PERIODIC)
    }

    /** Alle Widgets sofort neu zeichnen (direkt über den AppWidgetManager). */
    fun renderAll(ctx: Context) {
        val m = AppWidgetManager.getInstance(ctx)
        for (c in BaseReceiver.ALL) {
            for (id in m.getAppWidgetIds(ComponentName(ctx, c))) {
                runCatching { m.updateAppWidget(id, Render.views(ctx, m, id)) }
            }
        }
    }

    /** [tries] > 1: meldet Spotify noch den alten Stand, direkt hier nochmal fragen statt über WorkManager. */
    suspend fun fetch(ctx: Context, fresh: Boolean, tries: Int = 1) {
        val store = Store(ctx)
        if (!store.paired) { renderAll(ctx); return }
        try {
            var st = Api.now(store, fresh)
            var left = tries - 1
            while (true) {
                val pend = store.pending ?: break
                val stale = (pend.from != null && st.track?.id == pend.from) || (pend.want != null && st.isPlaying != pend.want)
                if (!stale) { store.pending = null; break }
                if (left-- <= 0) { refreshSoon(ctx, 1500); return } // Spotify meldet noch den alten Stand
                delay(1000)
                st = Api.now(store, true)
            }
            Covers.ensure(ctx, "cur", st.track)
            Covers.ensure(ctx, "next", st.next)
            store.state = st
            store.error = if (st.needsReauth) "reauth" else null
            renderAll(ctx)
            if (st.playing && st.isPlaying) {
                val rest = st.durationMs - st.progressMs
                refreshSoon(ctx, (rest + 1500).coerceIn(5_000, 90_000))
            }
        } catch (e: ApiException) {
            store.error = e.code
            if (e.code == "unpaired") store.state = null
            renderAll(ctx)
        }
    }
}
