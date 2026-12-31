package upfar.moteur

import kotlin.math.*

// Mêmes calculs que src/geo.js et src/terrain.js : le site et l'application doivent compter pareil.
internal const val RAD = PI / 180
private const val TERRE = 6371008.8

internal fun distance(lon1: Double, lat1: Double, lon2: Double, lat2: Double): Double {
    val a = sin((lat2 - lat1) * RAD / 2); val b = sin((lon2 - lon1) * RAD / 2)
    return 2 * TERRE * asin(min(1.0, sqrt(a * a + cos(lat1 * RAD) * cos(lat2 * RAD) * b * b)))
}

internal class Pied(val ecart: Double, val m: Double, val z: Double, val lon: Double, val lat: Double)

// Une étape de l'itinéraire : longitude, latitude, altitude (NaN si inconnue), et la distance depuis le début.
internal class Etape(val lon: DoubleArray, val lat: DoubleArray, val alt: DoubleArray) {
    val cumul = DoubleArray(lon.size).also { for (i in 1 until lon.size) it[i] = it[i - 1] + distance(lon[i - 1], lat[i - 1], lon[i], lat[i]) }

    private inline fun segments(x: Double, y: Double, voir: (debut: Double, pied: Pied) -> Unit) {
        val kx = 111320 * cos(y * RAD); val ky = 111320.0
        for (i in 1 until lon.size) {
            val ax = (lon[i - 1] - x) * kx; val ay = (lat[i - 1] - y) * ky; val dx = (lon[i] - lon[i - 1]) * kx; val dy = (lat[i] - lat[i - 1]) * ky
            val l = dx * dx + dy * dy; val t = if (l > 0) max(0.0, min(1.0, -(ax * dx + ay * dy) / l)) else 0.0
            val zb = if (alt[i].isNaN()) alt[i - 1] else alt[i]
            voir(hypot(ax, ay), Pied(hypot(ax + t * dx, ay + t * dy), cumul[i - 1] + t * (cumul[i] - cumul[i - 1]), alt[i - 1] + t * (zb - alt[i - 1]), lon[i - 1] + t * (lon[i] - lon[i - 1]), lat[i - 1] + t * (lat[i] - lat[i - 1])))
        }
    }

    // Un aller-retour passe deux fois au même endroit : le bon passage est celui qui suit la dernière position (`suite`, en mètres, NaN si inconnue).
    fun projeter(x: Double, y: Double, suite: Double): Pied {
        var seul = Pied(Double.POSITIVE_INFINITY, 0.0, if (alt.isEmpty()) Double.NaN else alt[0], if (lon.isEmpty()) x else lon[0], if (lat.isEmpty()) y else lat[0])
        segments(x, y) { _, p -> if (p.ecart < seul.ecart) seul = p }
        if (suite.isNaN()) return seul
        val rang = { m: Double -> if (m >= suite) m - suite else 4 * (suite - m) }
        val marge = seul.ecart + 25; var mieux = seul; var ici: Pied? = null
        val finir = { ici?.let { if (rang(it.m) < rang(mieux.m)) mieux = it }; ici = null }
        segments(x, y) { debut, p ->
            if (ici != null && debut > ici!!.ecart + 15) finir()
            if (p.ecart > marge) finir() else if (ici == null || p.ecart < ici!!.ecart) ici = p
        }
        finir(); return mieux
    }

    companion object {
        // « lon,lat,alt lon,lat,alt|… » : une étape par barre.
        fun lire(texte: String): List<Etape> = texte.split('|').filter { it.isNotEmpty() }.map { e ->
            val l = e.split(' ').map { it.split(',') }
            Etape(DoubleArray(l.size) { l[it][0].toDouble() }, DoubleArray(l.size) { l[it][1].toDouble() }, DoubleArray(l.size) { l[it].getOrNull(2)?.toDoubleOrNull() ?: Double.NaN })
        }
    }
}
