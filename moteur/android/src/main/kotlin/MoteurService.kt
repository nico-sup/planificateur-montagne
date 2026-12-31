package upfar.moteur.android

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

// Tant qu'il tourne, Android ne ferme pas l'app et laisse le GPS mesurer écran éteint. Sa notification est obligatoire.
class MoteurService : Service() {
    override fun onBind(i: Intent?): IBinder? = null
    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        val tel = MoteurTelephone.de(this); if (i == null) tel.moteur.reprendre() // relancé par Android après un arrêt
        if (!tel.moteur.gpsVoulu) { stopSelf(); return START_NOT_STICKY }
        try { if (Build.VERSION.SDK_INT >= 29) startForeground(NUMERO, notification(tel), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION) else startForeground(NUMERO, notification(tel)) } catch (_: Exception) { stopSelf(); return START_NOT_STICKY }
        return if (tel.moteur.activite) START_STICKY else START_NOT_STICKY
    }
    // App balayée : une activité continue, un simple guidage s'arrête.
    override fun onTaskRemoved(i: Intent?) { MoteurTelephone.de(this).moteur.arreter(0) }
    private fun notification(tel: MoteurTelephone): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CANAL, tel.lire("canal", false).ifEmpty { "Suivi de la trace" }, NotificationManager.IMPORTANCE_LOW))
        val ouvrir = packageManager.getLaunchIntentForPackage(packageName)?.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)?.let { PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_CANCEL_CURRENT or PendingIntent.FLAG_IMMUTABLE) }
        val picto = resources.getIdentifier("ic_suivi", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
        return Notification.Builder(this, CANAL).setContentTitle(tel.lire("titre", false)).setContentText(tel.lire("texte", false)).setSmallIcon(picto).setOngoing(true).setContentIntent(ouvrir).build()
    }
    private companion object { const val NUMERO = 28352; const val CANAL = "upfar.moteur" }
}
