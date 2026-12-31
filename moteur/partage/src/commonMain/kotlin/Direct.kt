package upfar.moteur

import kotlin.math.*

// La position en direct, juste et sobre : mêmes règles que src/direct.js.
private const val HORIZON = 20.0; private const val ECART = 12.0; private const val MINI = 5000L
const val REGARD = 90000L

class Point(val lon: Double, val lat: Double, val quand: Long)
class Envoi(val t: Long, val quand: Long, val lon: Double, val lat: Double, val v: DoubleArray?, val regarde: Long)

private fun bouge(v: DoubleArray?) = v != null && hypot(v[0], v[1]) >= .6

// Vitesse vers l'est et le nord, sur les dernières secondes. null : on ne sait pas encore.
fun vitesse(l: List<Point>, maintenant: Long): DoubleArray? {
    val b = l.lastOrNull() ?: return null; val a = l.first { b.quand - it.quand <= 20000 }; if (b.quand - a.quand < 5000) return null
    val s = (b.quand - a.quand) / 1000.0; val v = doubleArrayOf((b.lon - a.lon) * 111320 * cos(b.lat * RAD) / s, (b.lat - a.lat) * 111320 / s); val n = hypot(v[0], v[1])
    if (n < .6 || maintenant - b.quand > max(8000.0, 25000 / n)) return doubleArrayOf(0.0, 0.0)
    val k = min(1.0, 9 / n); return DoubleArray(2) { round(v[it] * k * 10) / 10 }
}

fun doitPartir(d: Envoi?, x: Point, v: DoubleArray?, maintenant: Long, vu: Boolean, yeux: Boolean, course: Boolean): Boolean {
    if (d == null) return true
    val age = maintenant - d.t; if (age < MINI) return false; if (yeux && d.regarde < maintenant + 20000) return true
    val m = distance(d.lon, d.lat, x.lon, x.lat)
    if (vu) {
        val s = min(HORIZON, max(0.0, (max(x.quand, if (bouge(v)) 0 else maintenant) - d.quand) / 1000.0))
        val ecart = if (bouge(d.v)) distance(d.lon + d.v!![0] * s / (111320 * cos(d.lat * RAD)), d.lat + d.v[1] * s / 111320, x.lon, x.lat) else m
        return ecart >= ECART || age >= if (bouge(v)) 18000 else 60000
    }
    return if (course) age >= 90000 || (age >= 30000 && m >= 25) else age >= 60000 && (age >= 480000 || m >= 150)
}

internal fun fixe(v: Double, n: Int): String { // écrit un nombre avec n décimales, sans dépendre de la langue du téléphone
    val k = 10.0.pow(n); val x = (abs(v) * k).roundToLong(); val s = x.toString().padStart(n + 1, '0')
    return (if (v < 0 && x > 0) "-" else "") + s.dropLast(n) + "." + s.takeLast(n)
}

// Fil des derniers points, pour les secours : comme `ajouterFil` dans src/groupe.js.
fun ajouterFil(fil: String, lon: Double, lat: Double, quand: Long): String {
    val l = if (fil.isEmpty()) emptyList() else fil.split(';'); val d = l.lastOrNull()?.split(',')
    if (d != null && distance(d[1].toDouble(), d[0].toDouble(), lon, lat) < 80) return fil
    return (l + "${fixe(lat, 5)},${fixe(lon, 5)},${(quand / 60000.0).roundToLong()}").takeLast(40).joinToString(";")
}
