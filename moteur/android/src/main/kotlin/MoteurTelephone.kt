package upfar.moteur.android

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Base64
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import upfar.moteur.Moteur
import upfar.moteur.Telephone

// Le téléphone Android du moteur : GPS, baromètre, fichier et réseau. Tout passe par le fil principal, sauf le réseau.
class MoteurTelephone private constructor(private val app: Context) : Telephone {
    val moteur = Moteur(this); val main = Handler(Looper.getMainLooper())
    var surMesure: ((String) -> Unit)? = null; var surRefus: ((Int) -> Unit)? = null; var surPartage: ((String) -> Unit)? = null
    private val gps = LocationServices.getFusedLocationProviderClient(app); private var ecoute: LocationCallback? = null
    private val capteurs = app.getSystemService(Context.SENSOR_SERVICE) as SensorManager; private var baro: SensorEventListener? = null
    private val reveil = (app.getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "upfar:envoi").apply { setReferenceCounted(false) }
    private val reseau = Executors.newSingleThreadExecutor()
    private val dossier = File(app.noBackupFilesDir, "moteur").apply { mkdirs() }; private val journal = File(dossier, "mesures.txt"); private var fichier: FileOutputStream? = null
    private val battre = object : Runnable { override fun run() { if (ecoute == null) return; if (moteur.tic()) relancer(); if (ecoute != null) main.postDelayed(this, 30000) } }

    fun permis() = ContextCompat.checkSelfPermission(app, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED || ContextCompat.checkSelfPermission(app, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    // ---- Position ----
    @SuppressLint("MissingPermission")
    private fun ouvrir(): LocationCallback {
        val c = object : LocationCallback() {
            // L'heure du téléphone, pas celle du satellite : une horloge en avance ferait jeter le début de la sortie.
            override fun onLocationResult(r: LocationResult) { for (x in r.locations) moteur.position(x.longitude, x.latitude, if (x.hasAccuracy()) x.accuracy.toDouble() else 50.0, if (x.hasAltitude()) x.altitude else Double.NaN, if (x.hasVerticalAccuracy()) x.verticalAccuracyMeters.toDouble() else Double.NaN, System.currentTimeMillis() - (SystemClock.elapsedRealtimeNanos() - x.elapsedRealtimeNanos) / 1000000)?.let { surMesure?.invoke(it.ligne()) } }
        }
        gps.requestLocationUpdates(LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 2000).setMinUpdateIntervalMillis(1000).setMinUpdateDistanceMeters(5f).setMaxUpdateDelayMillis(0).build(), c, Looper.getMainLooper()); return c
    }
    override fun regler() {
        if (!moteur.gpsVoulu) { ecoute?.let { gps.removeLocationUpdates(it) }; ecoute = null; main.removeCallbacks(battre); app.stopService(Intent(app, MoteurService::class.java)); barometre(); return }
        if (!permis()) { surRefus?.invoke(1); return }
        // Le service garde l'app en vie écran éteint, avec sa notification. Demandé app affichée ; sinon Android refuse, et le GPS continue tant qu'il peut.
        try { app.startService(Intent(app, MoteurService::class.java)) } catch (_: Exception) { }
        if (ecoute == null) { ecoute = try { ouvrir() } catch (_: SecurityException) { surRefus?.invoke(1); return }; main.postDelayed(battre, 30000) }
        barometre()
    }
    fun relancer() { val avant = ecoute ?: return; ecoute = try { ouvrir() } catch (_: SecurityException) { return }; main.postDelayed({ gps.removeLocationUpdates(avant) }, 2000) }

    // ---- Baromètre : une valeur par seconde, livrées par paquets pour laisser dormir le téléphone ----
    private fun barometre() {
        val oui = moteur.activite; if (oui == (baro != null)) return
        if (!oui) { baro?.let { capteurs.unregisterListener(it) }; baro = null; return }
        val s = capteurs.getDefaultSensor(Sensor.TYPE_PRESSURE) ?: return
        baro = object : SensorEventListener { override fun onSensorChanged(e: SensorEvent) { moteur.pression(e.values[0].toDouble()) }; override fun onAccuracyChanged(s: Sensor?, a: Int) {} }.also { capteurs.registerListener(it, s, 1000000, 5000000, main) }
    }

    // ---- Journal et réglages, dans l'espace privé de l'app, hors sauvegarde ----
    override fun maintenant() = System.currentTimeMillis()
    override fun ajouterLigne(ligne: String) { for (i in 0..1) try { val f = fichier ?: FileOutputStream(journal, true).also { fichier = it }; f.write(((if (i == 0) "" else "\n") + ligne + "\n").toByteArray()); return } catch (_: Exception) { fichier = null } }
    override fun viderJournal() { try { fichier?.close() } catch (_: Exception) { }; fichier = null; journal.delete() }
    override fun lireJournal() = try { journal.readText() } catch (_: Exception) { "" }
    override fun garder(nom: String, valeur: String, secret: Boolean) { val f = File(dossier, "$nom.txt"); if (valeur.isEmpty()) f.delete() else try { val n = File(dossier, "$nom.neuf"); n.writeText(valeur); n.renameTo(f) } catch (_: Exception) { } }
    override fun lire(nom: String, secret: Boolean) = try { File(dossier, "$nom.txt").readText() } catch (_: Exception) { "" }

    // ---- Chiffrement : le même que src/coffre.js ----
    private fun gcm(mode: Int, cle: String, contexte: String, iv: ByteArray?) = Cipher.getInstance("AES/GCM/NoPadding").apply { val k = SecretKeySpec(Base64.decode(cle, Base64.URL_SAFE or Base64.NO_PADDING), "AES"); if (iv == null) init(mode, k) else init(mode, k, GCMParameterSpec(128, iv)); updateAAD(contexte.toByteArray()) }
    override fun chiffrer(cle: String, contexte: String, texte: String) = try { val c = gcm(Cipher.ENCRYPT_MODE, cle, contexte, null); val o = c.doFinal(texte.toByteArray()); Base64.encodeToString(c.iv + o, Base64.NO_WRAP) } catch (_: Exception) { "" }
    override fun dechiffrer(cle: String, contexte: String, corps: String) = try { val o = Base64.decode(corps, Base64.DEFAULT); String(gcm(Cipher.DECRYPT_MODE, cle, contexte, o.copyOf(12)).doFinal(o, 12, o.size - 12)) } catch (_: Exception) { "" }

    // ---- Réseau : le téléphone reste éveillé le temps de l'envoi ----
    override fun poster(url: String, corps: String, jeton: String, tour: Int) {
        reveil.acquire(35000)
        reseau.execute {
            var statut = 0; var texte = ""
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                try {
                    c.requestMethod = "POST"; c.connectTimeout = 15000; c.readTimeout = 15000; c.doOutput = true; c.setRequestProperty("Content-Type", "application/json"); if (jeton.isNotEmpty()) c.setRequestProperty("Authorization", "Bearer $jeton")
                    c.outputStream.use { it.write(corps.toByteArray()) }; val s = c.responseCode; texte = (if (s < 400) c.inputStream else c.errorStream)?.use { it.readBytes().decodeToString() } ?: ""; statut = s
                } finally { c.disconnect() }
            } catch (_: Exception) { statut = 0 }
            main.post { moteur.recue(tour, statut, texte); if (reveil.isHeld) reveil.release() }
        }
    }
    // Appelé quand l'envoi en route est fini : la file n'a qu'une place à la fois.
    fun apresEnvoi(fini: () -> Unit) { reseau.execute { main.post(fini) } }
    // Dans le canal « ecart » que la page a créé en demandant la permission : son et vibration.
    override fun alerter(titre: String, texte: String) {
        val n = app.getSystemService(NotificationManager::class.java); if (n.getNotificationChannel("ecart") == null) return
        val ouvrir = app.packageManager.getLaunchIntentForPackage(app.packageName)?.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)?.let { PendingIntent.getActivity(app, 1, it, PendingIntent.FLAG_CANCEL_CURRENT or PendingIntent.FLAG_IMMUTABLE) }
        val picto = app.resources.getIdentifier("ic_suivi", "drawable", app.packageName).takeIf { it != 0 } ?: app.applicationInfo.icon
        n.notify(1, Notification.Builder(app, "ecart").setContentTitle(titre).setContentText(texte).setStyle(Notification.BigTextStyle().bigText(texte)).setSmallIcon(picto).setAutoCancel(true).setContentIntent(ouvrir).build())
    }
    override fun partageChange() { surPartage?.invoke(moteur.etatPartage()) }

    companion object { @SuppressLint("StaticFieldLeak") private var seul: MoteurTelephone? = null; fun de(c: Context) = seul ?: MoteurTelephone(c.applicationContext).also { seul = it } }
}
