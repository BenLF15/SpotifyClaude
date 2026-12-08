package de.spotlfy.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import androidx.core.graphics.ColorUtils
import androidx.palette.graphics.Palette
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Cover-Bilder fürs Widget: abgerundetes Cover, weichgezeichneter dunkler Hintergrund aus den Cover-Farben
 * (wie die Stage) und eine helle Akzentfarbe. Zwei Plätze: "cur" (läuft) und "next" (vorgeladen fürs Skippen).
 */
object Covers {
    private const val SIZE = 240

    private fun f(ctx: Context, name: String) = File(ctx.filesDir, "covers").apply { mkdirs() }.let { File(it, name) }

    fun cover(ctx: Context, slot: String = "cur"): Bitmap? = load(f(ctx, "$slot-cover.png"))
    fun background(ctx: Context, slot: String = "cur"): Bitmap? = load(f(ctx, "$slot-bg.png"))
    fun accent(ctx: Context, slot: String = "cur"): Int? =
        f(ctx, "$slot.accent").takeIf { it.exists() }?.readText()?.toIntOrNull()
    private fun idOf(ctx: Context, slot: String): String? = f(ctx, "$slot.id").takeIf { it.exists() }?.readText()

    private fun load(file: File): Bitmap? =
        if (file.exists()) runCatching { BitmapFactory.decodeFile(file.path) }.getOrNull() else null

    fun clear(ctx: Context, slot: String? = null) {
        val dir = File(ctx.filesDir, "covers")
        dir.listFiles()?.filter { slot == null || it.name.startsWith(slot) }?.forEach { it.delete() }
    }

    /** Optimistisches Skippen: vorgeladenes Cover des nächsten Songs wird sofort zum aktuellen. */
    fun promote(ctx: Context, nextId: String?) {
        if (nextId == null || idOf(ctx, "next") != nextId) { clear(ctx, "cur"); return }
        for (suffix in listOf("-cover.png", "-bg.png", ".accent", ".id")) {
            val src = f(ctx, "next$suffix")
            if (src.exists()) src.copyTo(f(ctx, "cur$suffix"), overwrite = true)
        }
    }

    suspend fun ensure(ctx: Context, slot: String, track: Track?) = withContext(Dispatchers.IO) {
        if (track?.image == null) { clear(ctx, slot); return@withContext }
        if (idOf(ctx, slot) == track.id && f(ctx, "$slot-cover.png").exists()) return@withContext
        val raw = download(track.image) ?: return@withContext
        val src = BitmapFactory.decodeByteArray(raw, 0, raw.size) ?: return@withContext
        val square = Bitmap.createScaledBitmap(src, SIZE, SIZE, true)
        save(rounded(square, SIZE * 0.1f), f(ctx, "$slot-cover.png"))
        save(blurred(src), f(ctx, "$slot-bg.png"))
        f(ctx, "$slot.accent").writeText(accentOf(src).toString())
        f(ctx, "$slot.id").writeText(track.id)
    }

    private fun download(url: String): ByteArray? = runCatching {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 8000
        c.readTimeout = 10000
        try { c.inputStream.use { it.readBytes() } } finally { c.disconnect() }
    }.getOrNull()

    private fun save(b: Bitmap, file: File) = file.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }

    private fun rounded(b: Bitmap, r: Float): Bitmap {
        val out = Bitmap.createBitmap(b.width, b.height, Bitmap.Config.ARGB_8888)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }
        Canvas(out).drawRoundRect(RectF(0f, 0f, b.width.toFloat(), b.height.toFloat()), r, r, paint)
        return out
    }

    // Stark verkleinern und wieder vergrößern = weiche Farbflächen; dann abdunkeln, damit weiße Schrift lesbar bleibt
    private fun blurred(src: Bitmap): Bitmap {
        val tiny = Bitmap.createScaledBitmap(src, 6, 6, true)
        val big = Bitmap.createScaledBitmap(tiny, 192, 192, true).copy(Bitmap.Config.ARGB_8888, true)
        val c = Canvas(big)
        c.drawColor(Color.argb(105, 0, 0, 0))
        val shade = Paint().apply {
            shader = LinearGradient(0f, 0f, 0f, 192f, Color.argb(0, 0, 0, 0), Color.argb(90, 0, 0, 0), Shader.TileMode.CLAMP)
        }
        c.drawRect(0f, 0f, 192f, 192f, shade)
        return big
    }

    private fun accentOf(src: Bitmap): Int {
        val p = Palette.from(src).generate()
        var col = p.getLightVibrantColor(p.getVibrantColor(p.getDominantColor(0xFF1ED760.toInt())))
        // zu dunkel für den dunklen Hintergrund → aufhellen
        if (ColorUtils.calculateLuminance(col) < 0.35) col = ColorUtils.blendARGB(col, Color.WHITE, 0.45f)
        return col
    }
}
