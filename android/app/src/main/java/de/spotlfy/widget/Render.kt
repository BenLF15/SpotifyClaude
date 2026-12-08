package de.spotlfy.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews

/**
 * Baut die Widget-Ansicht direkt als RemoteViews – ohne WorkManager-Umweg, damit Tippen sofort sichtbar wird.
 * Ab Android 12 liefert es eine Ansicht je Größenstufe und der Launcher wählt die passende; davor nach den
 * gemeldeten Maßen des Widgets.
 */
object Render {
    private data class Step(val layout: Int, val w: Float, val h: Float)

    private val STEPS = listOf(
        Step(R.layout.w_mini, 100f, 40f),
        Step(R.layout.w_strip, 190f, 40f),
        Step(R.layout.w_compact, 100f, 95f),
        Step(R.layout.w_square, 100f, 135f),
        Step(R.layout.w_wide, 190f, 95f),
        Step(R.layout.w_large, 190f, 165f),
    )

    private fun pick(w: Int, h: Int): Int = when {
        h < 95 -> if (w < 180) R.layout.w_mini else R.layout.w_strip
        w < 180 -> if (h < 135) R.layout.w_compact else R.layout.w_square
        h < 165 -> R.layout.w_wide
        else -> R.layout.w_large
    }

    private class Data(val store: Store, val st: NowState, val track: Track, val cover: Bitmap?, val bg: Bitmap?, val accent: Int)

    fun views(ctx: Context, mgr: AppWidgetManager, id: Int): RemoteViews {
        val store = Store(ctx)
        if (!store.paired) return message(ctx, ctx.getString(R.string.tap_to_pair), setupIntent(ctx), false)
        val st = store.state
        val track = st?.track
        if (st == null || track == null || !st.playing) {
            return message(ctx, errorText(ctx, store.error) ?: ctx.getString(R.string.nothing), openIntent(ctx, store, false), true)
        }
        val d = Data(store, st, track, Covers.cover(ctx), Covers.background(ctx), Covers.accent(ctx) ?: 0xFF1ED760.toInt())
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return RemoteViews(STEPS.associate { SizeF(it.w, it.h) to build(ctx, it.layout, d) })
        }
        val o = mgr.getAppWidgetOptions(id)
        val w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
        val h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110)
        return build(ctx, pick(w, h), d)
    }

    private fun build(ctx: Context, layout: Int, d: Data): RemoteViews {
        val v = RemoteViews(ctx.packageName, layout)
        if (d.bg != null) v.setImageViewBitmap(R.id.bg, d.bg)
        if (d.cover != null) {
            v.setImageViewBitmap(R.id.cover, d.cover)
            v.setViewVisibility(R.id.note, View.GONE)
        } else {
            v.setViewVisibility(R.id.cover, View.GONE)
        }
        val open = openIntent(ctx, d.store, true)
        v.setOnClickPendingIntent(R.id.open, open)
        if (layout != R.layout.w_mini) {
            v.setTextViewText(R.id.title, d.track.name)
            v.setTextViewText(R.id.artist, d.track.artists)
            val err = errorText(ctx, d.store.error)
            v.setViewVisibility(R.id.err, if (err != null) View.VISIBLE else View.GONE)
            if (err != null) v.setTextViewText(R.id.err, err)
            v.setOnClickPendingIntent(R.id.texts, open)
            v.setOnClickPendingIntent(R.id.prev, control(ctx, "previous"))
            v.setOnClickPendingIntent(R.id.next, control(ctx, "next"))
            v.setContentDescription(R.id.prev, ctx.getString(R.string.cd_prev))
            v.setContentDescription(R.id.next, ctx.getString(R.string.cd_next))
        }
        val playing = d.st.isPlaying
        v.setImageViewResource(R.id.toggle, if (playing) R.drawable.ic_pause else R.drawable.ic_play)
        v.setContentDescription(R.id.toggle, ctx.getString(if (playing) R.string.cd_pause else R.string.cd_play))
        v.setOnClickPendingIntent(R.id.toggle, control(ctx, "toggle"))
        if (layout == R.layout.w_large) {
            val p = if (d.st.durationMs > 0) (d.st.progressNow() * 1000 / d.st.durationMs).toInt() else 0
            v.setProgressBar(R.id.progress, 1000, p.coerceIn(0, 1000), false)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                v.setColorStateList(R.id.progress, "setProgressTintList", ColorStateList.valueOf(d.accent))
            }
        }
        return v
    }

    private fun message(ctx: Context, text: String, open: PendingIntent, refresh: Boolean): RemoteViews {
        val v = RemoteViews(ctx.packageName, R.layout.w_message)
        v.setTextViewText(R.id.title, text)
        v.setOnClickPendingIntent(R.id.open, open)
        v.setViewVisibility(R.id.refresh, if (refresh) View.VISIBLE else View.GONE)
        v.setOnClickPendingIntent(R.id.refresh, control(ctx, "refresh"))
        v.setContentDescription(R.id.refresh, ctx.getString(R.string.cd_refresh))
        return v
    }

    fun errorText(ctx: Context, code: String?): String? = when (code) {
        null -> null
        "unpaired" -> ctx.getString(R.string.err_unpaired)
        "reauth" -> ctx.getString(R.string.err_reauth)
        "premium" -> ctx.getString(R.string.err_premium)
        "nodevice" -> ctx.getString(R.string.err_nodevice)
        "busy" -> ctx.getString(R.string.err_busy)
        "offline" -> ctx.getString(R.string.err_offline)
        else -> ctx.getString(R.string.err_failed)
    }

    private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    private fun control(ctx: Context, cmd: String): PendingIntent {
        val i = Intent(ctx, ControlReceiver::class.java).setAction("${ctx.packageName}.$cmd")
        return PendingIntent.getBroadcast(ctx, cmd.hashCode(), i, FLAGS)
    }

    /** Spotlfy öffnen – bei laufendem Song direkt die Now Playing Stage. */
    private fun openIntent(ctx: Context, store: Store, stage: Boolean): PendingIntent {
        val server = store.server?.trimEnd('/') ?: return setupIntent(ctx)
        val i = Intent(Intent.ACTION_VIEW, Uri.parse(if (stage) "$server/?open=stage" else "$server/")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return PendingIntent.getActivity(ctx, if (stage) 11 else 10, i, FLAGS)
    }

    private fun setupIntent(ctx: Context): PendingIntent =
        PendingIntent.getActivity(ctx, 12, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS)
}
