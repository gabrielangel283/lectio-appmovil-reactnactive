package expo.modules.lectioreadingnotification

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL_ID = "lectio_reading_timer"
private const val NOTIFICATION_ID = 1
private const val EXTRA_DRAFT_ID = "lectio.reading_timer.draft_id"
private const val EXTRA_EXPIRY = "lectio.reading_timer.expiry"
private const val OPEN_EVENT = "onOpenReadingTimer"

class LectioReadingNotificationModule : Module() {
  private var pendingOpen: String? = null

  override fun definition() = ModuleDefinition {
    Name("LectioReadingNotification")
    Events(OPEN_EVENT)

    OnNewIntent { intent ->
      intent.takeDraftId()?.let {
        pendingOpen = it
        sendEvent(OPEN_EVENT, Bundle())
      }
    }

    AsyncFunction("consumeOpenRequest") {
      val initial = appContext.currentActivity?.intent?.takeDraftId()
      val requested = pendingOpen ?: initial
      pendingOpen = null
      requested
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("show") { draftId: String, countdown: Boolean, whenMs: Long, pausedClock: String? ->
      val context = appContext.reactContext?.applicationContext ?: return@AsyncFunction true
      showNotification(context, draftId, countdown, whenMs, pausedClock)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("clear") {
      appContext.reactContext?.applicationContext?.let { context ->
        cancelLegacyExpiry(context)
        context.getSystemService(NotificationManager::class.java)?.cancel(CHANNEL_ID, NOTIFICATION_ID)
      }
    }.runOnQueue(Queues.MAIN)
  }
}

private fun Intent.takeDraftId(): String? {
  val draftId = getStringExtra(EXTRA_DRAFT_ID)
  removeExtra(EXTRA_DRAFT_ID)
  return draftId
}

@Suppress("DEPRECATION")
private fun showNotification(
  context: Context,
  draftId: String,
  countdown: Boolean,
  whenMs: Long,
  pausedClock: String?
): Boolean {
  val manager = context.getSystemService(NotificationManager::class.java) ?: return true
  cancelLegacyExpiry(context)
  val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "Temporizador de lectura", NotificationManager.IMPORTANCE_LOW)
    )
    if (manager.getNotificationChannel(CHANNEL_ID)?.importance == NotificationManager.IMPORTANCE_NONE) return false
    Notification.Builder(context, CHANNEL_ID)
  } else {
    Notification.Builder(context).setPriority(Notification.PRIORITY_LOW)
  }
  if (!manager.areNotificationsEnabled()) return false
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
    context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
  ) return false

  val running = pausedClock == null
  val expires = running && countdown
  val remaining = if (expires) whenMs - System.currentTimeMillis() else 0L
  if (expires && remaining <= 0) {
    manager.cancel(CHANNEL_ID, NOTIFICATION_ID)
    return true
  }

  val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    ?.putExtra(EXTRA_DRAFT_ID, draftId) ?: return true
  val open = PendingIntent.getActivity(
    context, NOTIFICATION_ID, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )
  builder
    .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
    .setContentTitle(if (countdown) "Pomodoro de lectura" else "Cronómetro de lectura")
    .setContentText(pausedClock?.let { "En pausa · $it" } ?: "Toca para abrir Lectiio")
    .setContentIntent(open)
    .setVisibility(Notification.VISIBILITY_PRIVATE)
    .setOnlyAlertOnce(true)
    .setOngoing(true)
    .setShowWhen(running)

  if (running) {
    builder.setWhen(whenMs).setUsesChronometer(true).setChronometerCountDown(countdown)
  }
  if (expires && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
    builder.setTimeoutAfter(remaining)
  }

  val legacyExpiry = if (expires && Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
    SystemClock.elapsedRealtime() + remaining
  } else null
  if (legacyExpiry != null) {
    builder.addExtras(Bundle().apply { putLong(EXTRA_EXPIRY, legacyExpiry) })
  }

  manager.notify(CHANNEL_ID, NOTIFICATION_ID, builder.build())
  if (legacyExpiry != null) {
    val expiry = expiryIntent(context).putExtra(EXTRA_EXPIRY, legacyExpiry)
    val pending = PendingIntent.getBroadcast(
      context, NOTIFICATION_ID, expiry, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    context.getSystemService(AlarmManager::class.java)
      ?.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, legacyExpiry, pending)
  }
  return true
}

private fun expiryIntent(context: Context) = Intent(context, ReadingNotificationExpiryReceiver::class.java)

private fun cancelLegacyExpiry(context: Context) {
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) return
  val pending = PendingIntent.getBroadcast(
    context, NOTIFICATION_ID, expiryIntent(context), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
  ) ?: return
  context.getSystemService(AlarmManager::class.java)?.cancel(pending)
  pending.cancel()
}

class ReadingNotificationExpiryReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val deadline = intent.getLongExtra(EXTRA_EXPIRY, 0)
    if (deadline <= 0 || SystemClock.elapsedRealtime() < deadline) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    val active = manager.activeNotifications.firstOrNull { it.id == NOTIFICATION_ID && it.tag == CHANNEL_ID }
    if (active?.notification?.extras?.getLong(EXTRA_EXPIRY) == deadline) {
      manager.cancel(CHANNEL_ID, NOTIFICATION_ID)
    }
  }
}
