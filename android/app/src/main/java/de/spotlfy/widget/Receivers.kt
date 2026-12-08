package de.spotlfy.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver

/** Ein Widget, vier Startgrößen in der Widget-Auswahl (alle frei in der Größe änderbar). */
abstract class BaseReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = SpotlfyWidget()

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        Updater.ensurePeriodic(context)
        Updater.refreshSoon(context, 0, fresh = false)
    }

    override fun onDisabled(context: Context) {
        super.onDisabled(context)
        if (!anyWidgets(context)) Updater.cancel(context)
    }

    companion object {
        val ALL = listOf(SmallReceiver::class.java, StripReceiver::class.java, WideReceiver::class.java, LargeReceiver::class.java)
        fun anyWidgets(context: Context): Boolean {
            val m = AppWidgetManager.getInstance(context)
            return ALL.any { m.getAppWidgetIds(ComponentName(context, it)).isNotEmpty() }
        }
    }
}

class SmallReceiver : BaseReceiver()
class StripReceiver : BaseReceiver()
class WideReceiver : BaseReceiver()
class LargeReceiver : BaseReceiver()
