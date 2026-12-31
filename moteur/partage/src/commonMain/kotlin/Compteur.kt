package upfar.moteur

import kotlin.math.*

private const val FLOU = 60.0; private const val TROU = 90.0; private const val TROU_MAX = 5 * 3600.0

internal class Place(val j: Int, val km: Double, val ecart: Double, val z: Double)
internal class Repere(val lon: Double, val lat: Double, val s: Double, val j: Int, val km: Double, val sur: Boolean)

// Ce qui a été parcouru : mêmes règles que `avancer` dans src/activite.js. L'essai commun vérifie que les deux donnent les mêmes nombres.
class Compteur(val debut: Long, private val type: String, private val libre: Boolean, private val j: Int, trace: String) {
    private var etapes = Etape.lire(trace)
    val pauses = mutableListOf<LongArray>() // début, fin (0 : en cours)
    var km = 0.0; private set
    var dplus = 0.0; private set
    var dmoins = 0.0; private set
    var mouvement = 0.0; private set
    var estime = 0.0; private set
    var points = 0; private set
    var dernier = debut; private set
    internal var la: Repere? = null; private set
    private var coupe = false; private var ref = Double.NaN; private var cale = 0.0; private var lisse = Double.NaN

    val enPause get() = pauses.isNotEmpty() && pauses.last()[1] == 0L
    fun changerTrace(trace: String) { etapes = Etape.lire(trace) }
    fun pause(oui: Boolean, quand: Long) { if (oui && !enPause) pauses.add(longArrayOf(quand, 0)) else if (!oui && enPause) { pauses.last()[1] = quand; coupe = true } }
    private fun dansPause(q: Long) = pauses.any { (x, y) -> q >= x && (y == 0L || q < y) }

    private fun placer(m: Mesure): Place {
        if (etapes.isEmpty()) return Place(j, 0.0, Double.POSITIVE_INFINITY, Double.NaN)
        val l = etapes.mapIndexed { k, e -> e.projeter(m.lon, m.lat, if (la?.j == k) la!!.km * 1000 else Double.NaN).let { Place(k, it.m / 1000, it.ecart, it.z) } }
        val pres = l.minOf { it.ecart }.let { min -> l.filter { it.ecart <= min + 25 } }
        return pres.find { it.j == (la?.j ?: j) } ?: pres.find { it.j == j } ?: pres[0]
    }
    private fun poser(z: Double, reprise: Boolean) {
        points++; if (z.isNaN()) return
        if (reprise || ref.isNaN()) { ref = z; return }
        val d = z - ref; if (abs(d) >= 10) { if (d > 0) dplus += d else dmoins -= d; ref = z }
    }

    // Au bout de l'étape, après en avoir marché au moins la moitié.
    val auBout get() = la.let { d -> d != null && d.sur && d.j == j && j in etapes.indices && etapes[j].cumul.last() / 1000 - d.km < .1 && km > etapes[j].cumul.last() / 2000 }

    fun avancer(m: Mesure): Boolean {
        if (m.precision > FLOU || m.quand < debut || dansPause(m.quand)) return false
        val s = (m.quand - debut) / 1000.0; val d = la; val q = placer(m); val sur = q.ecart <= max(60.0, m.precision * 1.5 + 25)
        if (sur && !m.alt.isNaN() && !q.z.isNaN()) cale = q.z - m.alt
        var z = if (sur && !q.z.isNaN()) q.z else if (!m.alt.isNaN()) m.alt + cale else Double.NaN
        if (libre && !z.isNaN() && !m.baro) { z = if (lisse.isNaN() || d == null || coupe) z else lisse + (z - lisse) * .4; lisse = z }
        val ici = Repere(m.lon, m.lat, s, q.j, q.km, sur)
        if (d == null || coupe) { coupe = false; poser(z, true); la = ici; dernier = m.quand; return true }
        val l = distance(d.lon, d.lat, m.lon, m.lat); val dt = s - d.s
        if (dt <= 0 || l < max(8.0, min(25.0, m.precision * .6))) return false // à l'arrêt, la position tremble
        val long = abs(q.km - d.km) * 1000
        if (dt > TROU && dt <= TROU_MAX && l > 100 && sur && d.sur && q.j == d.j && long >= l * .8 && long / dt <= 3.9) {
            val e = etapes[q.j]; val x = min(d.km, q.km) * 1000; val y = max(d.km, q.km) * 1000; val entre = e.cumul.indices.filter { e.cumul[it] > x + 5 && e.cumul[it] < y - 5 }
            for (k in if (q.km > d.km) entre else entre.reversed()) poser(e.alt[k], false)
            poser(z, false); km += long / 1000; estime += long / 1000; if (long / dt > .25) mouvement += dt
        } else if (l / dt > if (type == "skirando") 25.0 else 7.0) poser(z, true)
        else {
            poser(z, false); km += l / 1000; if (dt > TROU && l > 100) estime += l / 1000
            if (l / dt > if (libre && (type == "ferrata" || type == "alpi")) .08 else .25) mouvement += dt
        }
        la = ici; dernier = m.quand; return true
    }
}
