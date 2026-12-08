package de.spotlfy.widget

import android.app.AlertDialog
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

/** Einrichtung: koppeln (per Link aus der Web-App oder Server + Code), Widget hinzufügen, trennen. */
class MainActivity : ComponentActivity() {
    private lateinit var store: Store
    private lateinit var status: TextView
    private lateinit var server: EditText
    private lateinit var code: EditText
    private lateinit var connect: Button
    private lateinit var addWidget: Button
    private lateinit var openWeb: Button
    private lateinit var unpair: Button

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        store = Store(this)
        buildUi()
        render()
        handle(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    private fun buildUi() {
        val pad = dp(24)
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad, pad, pad, pad) }
        val root = ScrollView(this).apply { setBackgroundColor(0xFF0A0C0B.toInt()); isFillViewport = true; addView(col) }
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val s = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            col.setPadding(pad + s.left, pad + s.top, pad + s.right, pad + s.bottom)
            insets
        }

        col.addView(TextView(this).apply {
            text = getString(R.string.app_name); textSize = 28f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD
        })
        col.addView(TextView(this).apply {
            text = getString(R.string.setup_intro); textSize = 15f; setTextColor(0xB3FFFFFF.toInt()); setLineSpacing(0f, 1.2f)
            setPadding(0, dp(8), 0, dp(16))
        })
        status = TextView(this).apply {
            textSize = 14f; setTextColor(Color.WHITE); setPadding(dp(14), dp(10), dp(14), dp(10))
            background = GradientDrawable().apply { cornerRadius = dp(12).toFloat(); setColor(0x22FFFFFF) }
        }
        col.addView(status)

        server = field(getString(R.string.server), InputType.TYPE_TEXT_VARIATION_URI)
        code = field(getString(R.string.code), InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD)
        col.addView(server); col.addView(code)

        connect = button(getString(R.string.connect), primary = true) { doConnect(server.text.toString(), code.text.toString()) }
        addWidget = button(getString(R.string.add_widget), primary = true) { pickWidget() }
        openWeb = button(getString(R.string.open_web)) {
            store.server?.let { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("${it.trimEnd('/')}/"))) }
        }
        unpair = button(getString(R.string.unpair)) { doUnpair() }
        listOf(connect, addWidget, openWeb, unpair).forEach { col.addView(it) }
        setContentView(root)
    }

    private fun field(hint: String, variation: Int) = EditText(this).apply {
        this.hint = hint
        inputType = InputType.TYPE_CLASS_TEXT or variation
        setSingleLine(true)
        setTextColor(Color.WHITE); setHintTextColor(0x80FFFFFF.toInt())
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(12) }
    }

    private fun button(label: String, primary: Boolean = false, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 15f
        setTextColor(if (primary) 0xFF0A0C0B.toInt() else Color.WHITE)
        background = GradientDrawable().apply { cornerRadius = dp(24).toFloat(); setColor(if (primary) 0xFF1ED760.toInt() else 0x26FFFFFF) }
        gravity = Gravity.CENTER
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(48)).apply { topMargin = dp(12) }
        setOnClickListener { onClick() }
    }

    private fun render() {
        val paired = store.paired
        val host = store.server?.let { Uri.parse(it).host } ?: ""
        val err = store.error?.takeIf { paired }?.let { "\n" + getString(R.string.last_error, describe(it)) } ?: ""
        status.text = if (paired) getString(R.string.paired_with, host) + err else getString(R.string.not_paired)
        server.visibility = if (paired) View.GONE else View.VISIBLE
        code.visibility = if (paired) View.GONE else View.VISIBLE
        connect.visibility = if (paired) View.GONE else View.VISIBLE
        addWidget.visibility = if (paired) View.VISIBLE else View.GONE
        openWeb.visibility = if (paired) View.VISIBLE else View.GONE
        unpair.visibility = if (paired) View.VISIBLE else View.GONE
    }

    private fun describe(code: String): String = getString(
        when (code) {
            "unpaired" -> R.string.err_unpaired
            "reauth" -> R.string.err_reauth
            "premium" -> R.string.err_premium
            "nodevice" -> R.string.err_nodevice
            "busy" -> R.string.err_busy
            "offline" -> R.string.err_offline
            else -> R.string.err_failed
        },
    )

    // spotlfy://pair?u=<server>&t=<code> – vorher nachfragen, damit kein fremder Link das Widget umleitet
    private fun handle(i: Intent?) {
        val d = i?.data ?: return
        if (d.scheme != "spotlfy" || d.host != "pair") return
        val u = d.getQueryParameter("u") ?: return
        val t = d.getQueryParameter("t") ?: return
        setIntent(Intent(this, MainActivity::class.java))
        val host = Uri.parse(u).host ?: u
        AlertDialog.Builder(this)
            .setMessage(getString(R.string.confirm_pair, host))
            .setPositiveButton(R.string.connect) { _, _ -> doConnect(u, t) }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun doConnect(rawServer: String, rawCode: String) {
        val u = rawServer.trim().trimEnd('/')
        val t = rawCode.trim()
        if (!u.startsWith("https://") || Uri.parse(u).host.isNullOrBlank()) { status.text = getString(R.string.err_https); return }
        if (!Regex("^slw_[A-Za-z0-9_-]{40,60}$").matches(t)) { status.text = getString(R.string.err_code); return }
        status.text = getString(R.string.connecting)
        connect.isEnabled = false
        lifecycleScope.launch {
            try {
                Api.test(u, t)
                store.server = u
                store.token = t
                store.error = null
                store.state = null
                Covers.clear(this@MainActivity)
                Updater.ensurePeriodic(this@MainActivity)
                Updater.fetch(this@MainActivity, true)
                render()
                Toast.makeText(this@MainActivity, R.string.paired_ok, Toast.LENGTH_LONG).show()
            } catch (e: ApiException) {
                status.text = getString(R.string.err_pair, describe(e.code))
            } finally {
                connect.isEnabled = true
            }
        }
    }

    private fun doUnpair() {
        store.clear()
        Covers.clear(this)
        Updater.cancel(this)
        lifecycleScope.launch { SpotlfyWidget.refreshAll(this@MainActivity) }
        render()
    }

    // Widget direkt auf den Startbildschirm legen (Android 8+, wenn der Launcher es unterstützt)
    private fun pickWidget() {
        val m = AppWidgetManager.getInstance(this)
        if (!m.isRequestPinAppWidgetSupported) {
            AlertDialog.Builder(this).setMessage(R.string.pin_unsupported).setPositiveButton(android.R.string.ok, null).show()
            return
        }
        val options = listOf(
            R.string.widget_small to SmallReceiver::class.java,
            R.string.widget_strip to StripReceiver::class.java,
            R.string.widget_wide to WideReceiver::class.java,
            R.string.widget_large to LargeReceiver::class.java,
        )
        AlertDialog.Builder(this)
            .setTitle(R.string.pick_size)
            .setItems(options.map { getString(it.first) }.toTypedArray()) { _, i ->
                m.requestPinAppWidget(ComponentName(this, options[i].second), null, null)
            }
            .show()
    }

    override fun onResume() {
        super.onResume()
        if (::status.isInitialized) render()
    }
}
