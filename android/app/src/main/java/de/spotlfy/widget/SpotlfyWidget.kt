package de.spotlfy.widget

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.Action
import androidx.glance.action.actionParametersOf
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.background
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ContentScale
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxHeight
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.state.GlanceStateDefinition
import androidx.glance.state.PreferencesGlanceStateDefinition
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import androidx.glance.appwidget.action.actionStartActivity as startIntent

private val White = ColorProvider(Color.White)
private val Dim = ColorProvider(Color(0xB3FFFFFF))
private val Dark = ColorProvider(Color(0xFF0A0C0B))
private val Warn = ColorProvider(Color(0xFFFFB4A9))

/**
 * „Läuft gerade“ mit Cover, Titel, Interpret und ⏮ ⏯ ⏭. Das Layout richtet sich nach der echten Größe
 * (4×1, 2×1, 2×2, 4×2, 4×3 …); Hintergrund = weichgezeichnetes Cover wie auf der Stage.
 */
class SpotlfyWidget : GlanceAppWidget() {
    override val sizeMode: SizeMode = SizeMode.Exact
    override val stateDefinition: GlanceStateDefinition<*> = PreferencesGlanceStateDefinition

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            // Versionszähler lesen → refreshAll() löst ein Neuzeichnen aus
            currentState(VERSION)
            WidgetContent(context)
        }
    }

    companion object {
        val VERSION = longPreferencesKey("v")

        suspend fun refreshAll(context: Context) {
            val ids = runCatching { GlanceAppWidgetManager(context).getGlanceIds(SpotlfyWidget::class.java) }.getOrDefault(emptyList())
            val v = System.currentTimeMillis()
            for (id in ids) {
                updateAppWidgetState(context, id) { it[VERSION] = v }
                SpotlfyWidget().update(context, id)
            }
        }
    }
}

private fun errorText(context: Context, code: String?): String? = when (code) {
    null -> null
    "unpaired" -> context.getString(R.string.err_unpaired)
    "reauth" -> context.getString(R.string.err_reauth)
    "premium" -> context.getString(R.string.err_premium)
    "nodevice" -> context.getString(R.string.err_nodevice)
    "busy" -> context.getString(R.string.err_busy)
    "offline" -> context.getString(R.string.err_offline)
    else -> context.getString(R.string.err_failed)
}

/** Tippen auf Cover/Titel: Spotlfy öffnen (bei laufendem Song direkt die Now Playing Stage). */
private fun openApp(store: Store, stage: Boolean): Action {
    val server = store.server?.trimEnd('/') ?: return actionStartActivity<MainActivity>()
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(if (stage) "$server/?open=stage" else "$server/"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return startIntent(intent)
}

@Composable
private fun WidgetContent(context: Context) {
    val store = Store(context)
    val st = store.state
    val track = st?.track
    val bg = if (track != null) Covers.background(context) else null
    val base = GlanceModifier.fillMaxSize().appWidgetBackground().cornerRadius(22.dp)
    val mod = if (bg != null) base.background(ImageProvider(bg), ContentScale.Crop)
    else base.background(ImageProvider(R.drawable.widget_bg), ContentScale.FillBounds)
    Box(modifier = mod) {
        when {
            !store.paired -> Message(context, context.getString(R.string.tap_to_pair), actionStartActivity<MainActivity>(), false)
            st == null || track == null || !st.playing ->
                Message(context, errorText(context, store.error) ?: context.getString(R.string.nothing), openApp(store, false), true)
            else -> Player(context, store, st, track)
        }
    }
}

@Composable
private fun Player(context: Context, store: Store, st: NowState, track: Track) {
    val size = LocalSize.current
    val w = size.width
    val h = size.height
    val cover = Covers.cover(context)
    val accent = Covers.accent(context) ?: 0xFF1ED760.toInt()
    val err = errorText(context, store.error)
    val open = openApp(store, true)
    val playing = st.isPlaying

    when {
        h < 95.dp -> Row( // 2×1 und 4×1: eine Zeile
            modifier = GlanceModifier.fillMaxSize().padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Cover(cover, minOf(h - 14.dp, 52.dp), open)
            Spacer(GlanceModifier.width(10.dp))
            if (w >= 150.dp) Titles(track, err, 14, 1, open, GlanceModifier.defaultWeight())
            else Spacer(GlanceModifier.defaultWeight())
            Controls(context, playing, if (w >= 200.dp) 32.dp else 30.dp, 4.dp, showSkip = w >= 200.dp)
        }

        w < 180.dp && h < 135.dp -> Column( // kleines 2×2
            modifier = GlanceModifier.fillMaxSize().padding(10.dp),
        ) {
            Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Cover(cover, 42.dp, open)
                Spacer(GlanceModifier.width(8.dp))
                Titles(track, err, 12, 2, open, GlanceModifier.defaultWeight())
            }
            Spacer(GlanceModifier.defaultWeight())
            Controls(context, playing, 30.dp, 4.dp, GlanceModifier.fillMaxWidth())
        }

        w < 180.dp -> Column( // großes 2×2 / 2×3
            modifier = GlanceModifier.fillMaxSize().padding(12.dp),
        ) {
            Cover(cover, minOf(w * 0.5f, h * 0.38f, 84.dp), open)
            Spacer(GlanceModifier.height(8.dp))
            Titles(track, err, 13, 1, open, GlanceModifier.fillMaxWidth())
            Spacer(GlanceModifier.defaultWeight())
            Controls(context, playing, 32.dp, 6.dp, GlanceModifier.fillMaxWidth())
        }

        h < 165.dp -> Row( // 4×2
            modifier = GlanceModifier.fillMaxSize().padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Cover(cover, minOf(h - 24.dp, 124.dp), open)
            Spacer(GlanceModifier.width(14.dp))
            Column(modifier = GlanceModifier.defaultWeight().fillMaxHeight()) {
                Titles(track, err, 16, 2, open, GlanceModifier.fillMaxWidth())
                Spacer(GlanceModifier.defaultWeight())
                Controls(context, playing, 36.dp, 12.dp, align = Alignment.Start)
            }
        }

        else -> Column( // 4×3 und größer
            modifier = GlanceModifier.fillMaxSize().padding(16.dp),
        ) {
            Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Cover(cover, minOf(h * 0.42f, w * 0.4f, 120.dp), open)
                Spacer(GlanceModifier.width(14.dp))
                Titles(track, err, 18, 2, open, GlanceModifier.defaultWeight())
            }
            Spacer(GlanceModifier.defaultWeight())
            val p = if (st.durationMs > 0) st.progressNow().toFloat() / st.durationMs else 0f
            LinearProgressIndicator(
                progress = p.coerceIn(0f, 1f),
                modifier = GlanceModifier.fillMaxWidth().height(4.dp),
                color = ColorProvider(Color(accent)),
                backgroundColor = ColorProvider(Color(0x33FFFFFF)),
            )
            Spacer(GlanceModifier.height(12.dp))
            Controls(context, playing, 44.dp, 20.dp, GlanceModifier.fillMaxWidth())
        }
    }
}

@Composable
private fun Cover(bmp: Bitmap?, size: Dp, open: Action) {
    val mod = GlanceModifier.size(size).clickable(open)
    if (bmp != null) {
        Image(ImageProvider(bmp), contentDescription = null, modifier = mod, contentScale = ContentScale.Crop)
    } else {
        Box(modifier = mod.background(ImageProvider(R.drawable.cover_placeholder)), contentAlignment = Alignment.Center) {
            Image(ImageProvider(R.drawable.ic_note), contentDescription = null, modifier = GlanceModifier.size(size * 0.45f), colorFilter = ColorFilter.tint(White))
        }
    }
}

@Composable
private fun Titles(track: Track, err: String?, titleSp: Int, lines: Int, open: Action, modifier: GlanceModifier) {
    Column(modifier = modifier.clickable(open)) {
        Text(track.name, style = TextStyle(color = White, fontSize = titleSp.sp, fontWeight = FontWeight.Bold), maxLines = lines)
        Text(track.artists, style = TextStyle(color = Dim, fontSize = (titleSp - 2).sp), maxLines = 1)
        if (err != null) Text(err, style = TextStyle(color = Warn, fontSize = 11.sp), maxLines = 2)
    }
}

@Composable
private fun Controls(
    context: Context,
    playing: Boolean,
    btn: Dp,
    gap: Dp,
    modifier: GlanceModifier = GlanceModifier,
    showSkip: Boolean = true,
    align: Alignment.Horizontal = Alignment.CenterHorizontally,
) {
    Row(modifier = modifier, horizontalAlignment = align, verticalAlignment = Alignment.CenterVertically) {
        if (showSkip) {
            CtrlButton(R.drawable.ic_prev, "previous", context.getString(R.string.cd_prev), btn, false)
            Spacer(GlanceModifier.width(gap))
        }
        CtrlButton(
            if (playing) R.drawable.ic_pause else R.drawable.ic_play, "toggle",
            context.getString(if (playing) R.string.cd_pause else R.string.cd_play), btn * 1.15f, true,
        )
        if (showSkip) {
            Spacer(GlanceModifier.width(gap))
            CtrlButton(R.drawable.ic_next, "next", context.getString(R.string.cd_next), btn, false)
        }
    }
}

@Composable
private fun CtrlButton(icon: Int, action: String, desc: String, size: Dp, primary: Boolean) {
    Box(
        modifier = GlanceModifier.size(size)
            .background(ImageProvider(if (primary) R.drawable.btn_circle else R.drawable.btn_ghost))
            .clickable(actionRunCallback<ControlAction>(actionParametersOf(ACTION_KEY to action))),
        contentAlignment = Alignment.Center,
    ) {
        Image(ImageProvider(icon), contentDescription = desc, modifier = GlanceModifier.size(size * 0.55f), colorFilter = ColorFilter.tint(if (primary) Dark else White))
    }
}

@Composable
private fun Message(context: Context, text: String, open: Action, refresh: Boolean) {
    Row(
        modifier = GlanceModifier.fillMaxSize().padding(14.dp).clickable(open),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(modifier = GlanceModifier.size(40.dp).background(ImageProvider(R.drawable.cover_placeholder)), contentAlignment = Alignment.Center) {
            Image(ImageProvider(R.drawable.ic_note), contentDescription = null, modifier = GlanceModifier.size(20.dp), colorFilter = ColorFilter.tint(White))
        }
        Spacer(GlanceModifier.width(10.dp))
        Text(text, modifier = GlanceModifier.defaultWeight(), style = TextStyle(color = White, fontSize = 13.sp), maxLines = 3)
        if (refresh) {
            Spacer(GlanceModifier.width(6.dp))
            Box(
                modifier = GlanceModifier.size(32.dp).background(ImageProvider(R.drawable.btn_ghost)).clickable(actionRunCallback<RefreshAction>()),
                contentAlignment = Alignment.Center,
            ) {
                Image(ImageProvider(R.drawable.ic_refresh), contentDescription = context.getString(R.string.cd_refresh), modifier = GlanceModifier.size(18.dp), colorFilter = ColorFilter.tint(White))
            }
        }
    }
}
