package de.spotlfy.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/** Ein Widget, vier Startgrößen in der Widget-Auswahl (alle frei in der Größe änderbar). */
abstract class BaseReceiver : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) appWidgetManager.updateAppWidget(id, Render.views(context, appWidgetManager, id))
        Updater.ensurePeriodic(context)
        Updater.refreshSoon(context, 0, fresh = false)
    }

    override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
        appWidgetManager.updateAppWidget(appWidgetId, Render.views(context, appWidgetManager, appWidgetId))
    }

    override fun onDisabled(context: Context) {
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

/**
 * Knöpfe im Widget: kommt direkt als Broadcast an (kein WorkManager), zeichnet sofort neu und schickt
 * den Befehl gleich danach an Spotlfy.
 */
class ControlReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val cmd = intent.action?.substringAfterLast('.') ?: return
        val app = context.applicationContext
        val result = goAsync()
        scope.launch {
            try {
                withTimeoutOrNull(9_000) {
                    if (cmd == "refresh") Updater.fetch(app, true) else Controller.handle(app, cmd)
                }
            } finally {
                result.finish()
            }
        }
    }

    companion object {
        private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    }
}
